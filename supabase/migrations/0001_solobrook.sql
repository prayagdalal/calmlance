-- Solobrook database.
-- Three ideas keep it simple and safe:
--   records: the freelancer's own data. Only they can read or change it.
--   shares:  a cleaned copy of one thing, made to be seen by a client. Nothing private is ever put here.
--   events:  what clients do on a share (open, accept, write). Nobody can edit these.

create table public.records (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text not null check (kind in ('clients','proposals','projects','invoices','expenses','portfolio','profile','timer','meta')),
  id         text not null check (length(id) between 1 and 80),
  data       jsonb,
  deleted    boolean not null default false,
  changed_at bigint not null,
  rev        bigint not null,
  primary key (user_id, kind, id),
  check (pg_column_size(data) < 400000)
);
create sequence public.records_rev;
create index records_pull on public.records (user_id, rev);
create function public.records_stamp() returns trigger language plpgsql set search_path = '' as $$
begin new.rev := nextval('public.records_rev'); return new; end $$;
create trigger records_stamp before insert or update on public.records for each row execute function public.records_stamp();

create table public.shares (
  token      text primary key check (token ~ '^[A-Za-z0-9_-]{22,64}$'),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text not null check (kind in ('proposal','project','invoice','enquiry')),
  ref_id     text not null,
  payload    jsonb not null check (pg_column_size(payload) < 400000),
  live       boolean not null default true,
  accepted   jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, kind, ref_id)
);

create table public.events (
  seq     bigint generated always as identity primary key,
  id      uuid not null default gen_random_uuid() unique,
  user_id uuid not null references auth.users (id) on delete cascade,
  token   text not null,
  share   text not null,
  ref_id  text not null,
  kind    text not null,
  body    jsonb not null default '{}',
  at      timestamptz not null default now()
);
create index events_pull on public.events (user_id, seq);
create index events_rate on public.events (token, at);

create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  month   text not null,
  used    int not null default 0,
  primary key (user_id, month)
);

alter table public.records  enable row level security;
alter table public.shares   enable row level security;
alter table public.events   enable row level security;
alter table public.ai_usage enable row level security;

create policy "own records" on public.records for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own shares"  on public.shares  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "read own events" on public.events for select to authenticated using (user_id = (select auth.uid()));
create policy "read own ai use" on public.ai_usage for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.records, public.shares, public.events, public.ai_usage from anon, authenticated;
grant select on public.records, public.events, public.ai_usage to authenticated;
grant select, delete on public.shares to authenticated;
grant insert (token, kind, ref_id, payload, live), update (payload, live, updated_at) on public.shares to authenticated;
grant insert, update on public.records to authenticated;
grant usage on sequence public.records_rev to authenticated;

-- Once a client has said yes, the proposal they saw is frozen for good.
create function public.shares_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.accepted is not null and old.kind = 'proposal' and new.payload is distinct from old.payload then
    new.payload := old.payload;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger shares_guard before update on public.shares for each row execute function public.shares_guard();

-- Saves many records at once. The latest edit wins, whichever device sends first.
create function public.push_records(items jsonb) returns int language plpgsql security invoker set search_path = '' as $$
declare n int;
begin
  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) > 500 then raise exception 'too many records'; end if;
  insert into public.records as r (user_id, kind, id, data, deleted, changed_at, rev)
  select auth.uid(), x->>'kind', x->>'id', nullif(x->'data', 'null'::jsonb), coalesce((x->>'deleted')::boolean, false),
         least((x->>'changed_at')::bigint, (extract(epoch from now()) * 1000)::bigint + 60000), 0
  from jsonb_array_elements(items) x
  on conflict (user_id, kind, id) do update
    set data = excluded.data, deleted = excluded.deleted, changed_at = excluded.changed_at
    where excluded.changed_at >= r.changed_at;
  get diagnostics n = row_count;
  return n;
end $$;

-- What a client gets when they open a link. Needs the exact token; there is no way to list them.
create function public.share_get(t text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('kind', s.kind, 'payload', s.payload, 'accepted', s.accepted - 'snapshot')
  from public.shares s where s.token = t and s.live;
$$;

-- What a client can do on a link. Every kind is checked, sized and rate limited.
create function public.share_event(t text, k text, b jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.shares; opt jsonb; who text; clean jsonb := '{}'; made uuid;
begin
  select * into s from public.shares where token = t and live for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  if pg_column_size(b) > 24000 then raise exception 'too long'; end if;
  if k <> 'opened' and (select count(*) from public.events e where e.token = t and e.kind <> 'opened' and e.at > now() - interval '1 hour') >= 40 then raise exception 'slow down'; end if;

  if k = 'opened' and s.kind <> 'enquiry' then
    if exists (select 1 from public.events e where e.token = t and e.kind = 'opened' and e.at > now() - interval '10 minutes') then return '{"ok":true}'; end if;
  elsif k = 'accept' and s.kind = 'proposal' then
    if s.accepted is not null then return jsonb_build_object('ok', true, 'accepted', s.accepted - 'snapshot'); end if;
    who := left(trim(b->>'by'), 80);
    if coalesce(who, '') = '' then raise exception 'name needed'; end if;
    select o into opt from jsonb_array_elements(s.payload->'proposal'->'options') o where o->>'id' = b->>'optionId';
    if opt is null then raise exception 'option not found'; end if;
    clean := jsonb_build_object('by', who, 'optionId', opt->>'id', 'price', opt->'price', 'at', (extract(epoch from now()) * 1000)::bigint);
    update public.shares set accepted = clean || jsonb_build_object('snapshot', s.payload) where token = t;
  elsif k = 'message' and s.kind = 'project' then
    clean := jsonb_build_object('text', left(trim(b->>'text'), 4000));
    if coalesce(clean->>'text', '') = '' then raise exception 'empty'; end if;
  elsif k = 'approve' and s.kind = 'project' then
    if not exists (select 1 from jsonb_array_elements(s.payload->'project'->'files') f where f->>'id' = b->>'fileId') then raise exception 'file not found'; end if;
    clean := jsonb_build_object('fileId', b->>'fileId');
  elsif k = 'answers' and s.kind = 'project' then
    select jsonb_build_object('answers', coalesce(jsonb_agg(jsonb_build_object('id', left(x->>'id', 40), 'a', left(x->>'a', 2000))), '[]')) into clean
    from (select value x from jsonb_array_elements(case when jsonb_typeof(b->'answers') = 'array' then b->'answers' else '[]' end) limit 30) q;
  elsif k = 'testimonial' and s.kind = 'project' then
    clean := jsonb_build_object('text', left(trim(b->>'text'), 1500), 'by', left(trim(b->>'by'), 80), 'public', coalesce((b->>'public')::boolean, false));
    if coalesce(clean->>'text', '') = '' then raise exception 'empty'; end if;
  elsif k = 'enquiry' and s.kind = 'enquiry' then
    clean := jsonb_build_object('name', left(trim(b->>'name'), 80), 'company', left(trim(b->>'company'), 80), 'email', left(trim(b->>'email'), 160), 'text', left(trim(b->>'text'), 6000));
    if coalesce(clean->>'name', '') = '' or coalesce(clean->>'email', '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or coalesce(clean->>'text', '') = '' then raise exception 'details missing'; end if;
  else raise exception 'not allowed here'; end if;

  insert into public.events (user_id, token, share, ref_id, kind, body) values (s.user_id, t, s.kind, s.ref_id, k, clean) returning id into made;
  return jsonb_build_object('ok', true, 'id', made) || case when k = 'accept' then jsonb_build_object('accepted', clean) else '{}' end;
end $$;

-- Free AI allowance. Taken before the work, given back if the work fails.
create function public.ai_limit() returns int language sql immutable set search_path = '' as $$ select 40 $$;
create function public.ai_take() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); n int; m text := to_char(now() at time zone 'utc', 'YYYY-MM');
begin
  if u is null then raise exception 'sign in first'; end if;
  insert into public.ai_usage as a (user_id, month, used) values (u, m, 1)
  on conflict (user_id, month) do update set used = a.used + 1 where a.used < public.ai_limit() returning used into n;
  if n is null then return jsonb_build_object('ok', false, 'left', 0); end if;
  return jsonb_build_object('ok', true, 'left', public.ai_limit() - n);
end $$;
create function public.ai_give_back(who uuid) returns void language sql security definer set search_path = '' as $$
  update public.ai_usage set used = greatest(0, used - 1) where user_id = who and month = to_char(now() at time zone 'utc', 'YYYY-MM');
$$;

-- App stores require a way to delete an account from inside the app.
create function public.delete_me() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.share_get(text), public.share_event(text, text, jsonb) to anon, authenticated;
grant execute on function public.push_records(jsonb), public.ai_take(), public.ai_limit(), public.delete_me() to authenticated;
grant execute on function public.ai_give_back(uuid) to service_role;

-- Files live in a private bucket, in a folder named after the owner.
insert into storage.buckets (id, name, public, file_size_limit) values ('files', 'files', false, 26214400) on conflict (id) do nothing;
create policy "own files" on storage.objects for all to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text);
