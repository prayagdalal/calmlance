import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

/** A real Postgres with just enough of Supabase around it to run our migration. */
export async function startDb(users: string[]) {
  const db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth; create schema storage; grant usage on schema auth, public, storage to anon, authenticated, service_role;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint);
    create table storage.objects (id uuid default gen_random_uuid() primary key, bucket_id text, name text); alter table storage.objects enable row level security;
    grant all on storage.objects to authenticated, anon;
    create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;`);
  for (const u of users) await db.query('insert into auth.users values ($1)', [u]);
  await db.exec(readFileSync('supabase/migrations/0001_solobrook.sql', 'utf8'));
  /** Runs one query exactly as that visitor would: signed in as someone, or as nobody. */
  const as = <R = Record<string, unknown>>(who: string | null, sql: string, args: unknown[] = []) => db.transaction(async (tx) => {
    await tx.query(`select set_config('request.uid', $1, true)`, [who ?? '']);
    await tx.exec(`set local role ${who ? 'authenticated' : 'anon'}`);
    return (await tx.query<R>(sql, args)).rows;
  }) as Promise<R[]>;
  return { db, as };
}
