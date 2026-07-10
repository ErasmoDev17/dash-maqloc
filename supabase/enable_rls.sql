-- Habilita Row Level Security nas tabelas reais de producao do Supabase.
-- DDL dessas tabelas versionado em supabase/schema.sql (Etapa 4.5).
--
-- Sem nenhuma policy: os papeis anon/authenticated ficam bloqueados por padrao
-- (nenhuma linha visivel ou gravavel via PostgREST). Apenas a service_role
-- (usada pelo Worker em SUPABASE_SERVICE_ROLE_KEY e pela credencial n8n
-- "Supabase Maqloc") continua com acesso total, pois service_role sempre
-- ignora RLS no Postgres/Supabase.
--
-- Rodar este script no SQL Editor do painel do Supabase (ou via `supabase db execute`).

alter table public.lead_meta_ads enable row level security;
alter table public.lead_google_ads enable row level security;
alter table public.lead_organico enable row level security;
alter table public.metricas_google_ads enable row level security;
