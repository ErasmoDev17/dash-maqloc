# Supabase

Este projeto usa um projeto Supabase existente como camada de captura para
leads e metricas do Google Ads, alimentado por workflows n8n externos a este
repositorio. O Worker le essas tabelas periodicamente e sincroniza para o D1
(`worker/src/supabaseLeads.js`, `syncSupabaseLeads()`).

## Tabelas usadas por este projeto

DDL real em `schema.sql` (versionado em 2026-07-10, via introspecao da API -
ver Etapa 4.5 do plano de auditoria):

- `lead_meta_ads` - leads capturados via Meta Ads (Click to WhatsApp).
- `lead_google_ads` - leads capturados via Google Ads.
- `lead_organico` - leads organicos vindos do WhatsApp sem anuncio.
- `metricas_google_ads` - metricas diarias/semanais/mensais do Google Ads
  (ver `google-ads-script/README.md` para o pipeline completo).

`enable_rls.sql` habilita Row Level Security nessas 4 tabelas (sem policies -
so a `service_role` tem acesso, usada pelo Worker e pelo n8n).

## Tabelas que existem no mesmo projeto Supabase mas NAO sao usadas aqui

Descobertas durante a introspecao da API. Documentadas aqui so para quem for
mexer no projeto Supabase nao apagar/alterar sem saber o que sao - nenhuma
delas e lida ou escrita pelo Worker deste repositorio:

- `metricas_meta_ads` - parece uma via antiga/paralela de metricas do Meta
  Ads (colunas como `lp_view`, `connect_rate`, `custo_por_mensagens` sugerem
  outro formato de relatorio). O Meta Ads deste dashboard vem direto da
  Marketing API (`worker/src/metaAds.js`), nao passa por aqui.
- `contatos_chatwoot_1` - lista de contatos do Chatwoot, proposito nao
  identificado neste projeto.
- `analise-ads` e `analise_campanhas` - armazenam a saida do agente de IA
  que analisa as campanhas (prompt discutido na Etapa 4.2/4.3 das conversas
  com o cliente). Nao consumidas pelo dashboard.
- `metricas_KPIS` - tabela minima (so `id`, `created_at`, `cliente`),
  proposito nao identificado.
- `n8n_chat_histories` - tabela de memoria de conversas do proprio n8n
  (usada por nodes de AI Agent), infraestrutura do n8n, nao do dashboard.

## Deduplicacao (fora do escopo desta etapa)

As 4 tabelas usadas por este projeto nao tem nenhuma constraint UNIQUE alem
da chave primaria `id`. A deduplicacao real acontece do lado do D1
(`idx_leads_origin_external` em `worker/migrations/0001_init.sql`), entao um
lead duplicado no Supabase nao vira um lead duplicado no dashboard - so gera
uma sincronizacao redundante. Adicionar constraints aqui exigiria auditar os
workflows n8n que gravam nessas tabelas para garantir que uma constraint
nova nao rejeite uma insercao legitima; avaliar como item futuro separado
se a duplicacao no Supabase virar um problema real (custo de storage,
confusao ao consultar direto no Supabase, etc.).
