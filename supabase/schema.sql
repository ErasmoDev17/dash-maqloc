create extension if not exists "pgcrypto";

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now()
);

insert into public.clients (name, slug)
values ('Maqloc - Locação de Equipamentos', 'maqloc')
on conflict (slug) do nothing;

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients(id),
  nome text,
  telefone text not null,
  email text,
  origem text not null default 'organico',
  status text not null default 'novo' check (status in ('novo', 'atendido', 'qualificado', 'agendado', 'convertido', 'perdido')),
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
  external_id text,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (telefone),
  unique (external_id)
);

create table if not exists public.campaign_metrics (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients(id),
  platform text not null check (platform in ('meta', 'google')),
  campaign_id text not null,
  campaign_name text,
  adset_id text not null default '',
  adset_name text,
  ad_group_name text,
  ad_id text not null default '',
  ad_name text,
  keyword text not null default '',
  impressions integer not null default 0,
  clicks integer not null default 0,
  spend numeric(14, 2) not null default 0,
  cpc numeric(14, 4) not null default 0,
  ctr numeric(10, 4) not null default 0,
  conversions integer not null default 0,
  revenue numeric(14, 2) not null default 0,
  roas numeric(10, 4) not null default 0,
  date date not null,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (platform, campaign_id, adset_id, ad_id, keyword, date)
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

drop trigger if exists set_campaign_metrics_updated_at on public.campaign_metrics;
create trigger set_campaign_metrics_updated_at
before update on public.campaign_metrics
for each row
execute function public.set_updated_at();

create or replace view public.v_campaign_daily_summary as
select
  platform,
  date,
  sum(impressions)::integer as impressions,
  sum(clicks)::integer as clicks,
  sum(spend)::numeric(14, 2) as spend,
  sum(conversions)::integer as conversions,
  sum(revenue)::numeric(14, 2) as revenue,
  case when sum(clicks) > 0 then (sum(spend) / sum(clicks)) else 0 end as cpc,
  case when sum(impressions) > 0 then (sum(clicks)::numeric / sum(impressions)) * 100 else 0 end as ctr,
  case when sum(conversions) > 0 then (sum(spend) / sum(conversions)) else 0 end as cpl,
  case when sum(spend) > 0 then (sum(revenue) / sum(spend)) else 0 end as roas
from public.campaign_metrics
group by platform, date;

create or replace view public.v_leads_daily_summary as
select
  origem,
  date_trunc('day', created_at)::date as date,
  count(*)::integer as leads,
  count(*) filter (where status in ('qualificado', 'agendado', 'convertido'))::integer as qualified_leads,
  count(*) filter (where status = 'convertido')::integer as converted_leads,
  count(*) filter (where responded = true)::integer as responded_leads
from public.leads
group by origem, date_trunc('day', created_at)::date;
