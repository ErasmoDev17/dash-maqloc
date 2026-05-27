-- Compatibilidade com o fluxo n8n original.
-- Para o sistema completo, execute `supabase/schema.sql`.

create extension if not exists "pgcrypto";

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  nome text,
  telefone text not null unique,
  email text,
  origem text default 'webhook',
  status text not null default 'novo',
  campanha_id text,
  adset_id text,
  ad_id text,
  chatwoot_conversation_id bigint,
  chatwoot_url text,
  responded boolean not null default false,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  mensagem text,
  external_id text unique,
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_leads_updated_at on public.leads;

create trigger set_leads_updated_at
before update on public.leads
for each row
execute function public.set_updated_at();
