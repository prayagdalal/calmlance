import { createClient } from 'npm:@supabase/supabase-js@2';
import { handle } from './handler.ts';

const url = Deno.env.get('SUPABASE_URL')!, anon = Deno.env.get('SUPABASE_ANON_KEY')!, admin = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const as = (auth: string) => createClient(url, anon, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });

Deno.serve((req) => handle(req, {
  key: Deno.env.get('ANTHROPIC_API_KEY') ?? '',
  model: Deno.env.get('AI_MODEL') ?? 'claude-sonnet-5-6',
  fetch,
  user: async (auth) => (auth.startsWith('Bearer ') ? (await as(auth).auth.getUser(auth.slice(7))).data.user?.id ?? null : null),
  take: async (auth) => { const { data, error } = await as(auth).rpc('ai_take'); if (error) throw error; return data; },
  giveBack: async (who) => { await createClient(url, admin, { auth: { persistSession: false } }).rpc('ai_give_back', { who }); },
}));
