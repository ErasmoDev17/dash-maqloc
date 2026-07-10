# Escala e performance (quando revisitar)

Este documento existe pra registrar uma decisao consciente: **materialized
views / tabelas de agregados diarios nao foram implementadas** (item 4.10 do
plano de auditoria original), porque o volume de dados hoje nao justifica.

## Volume medido em 2026-07-10

```
leads:            955 linhas
campaign_metrics: 515 linhas
meta_sync_logs:   144 linhas (com retencao de 90 dias desde a Etapa 4.8)
```

Nessa escala, as consultas do dashboard (`worker/src/repository.js`,
`worker/src/metrics.js`) ja sao rapidas: os indices existentes
(`idx_leads_created_at`, `idx_leads_origem_created_at`, `idx_metrics_date`,
`idx_metrics_platform_date`) cobrem os filtros por periodo/plataforma que o
dashboard usa, e nenhuma consulta varre a tabela inteira - sempre ha um
filtro de data. Consultas manuais via `wrangler d1 execute` durante a
auditoria mostraram tempos de execucao na casa de 1-3ms.

## Quando revisitar

Considere implementar agregados pre-calculados (tabela `daily_summary` ou
similar, atualizada por um cron, seguindo o mesmo padrao dos outros jobs em
`worker/src/index.js`) quando **qualquer um** destes sinais aparecer:

- `leads` ou `campaign_metrics` passarem de ~50.000 linhas.
- O tempo de resposta de `GET /api/dashboard` (visivel no Sentry, ja
  instrumentado via `@sentry/cloudflare`) passar de forma consistente de
  ~200-300ms para o periodo de 30 dias.
- Alguem pedir uma visao "todo o historico" (sem filtro de periodo) com
  frequencia - hoje isso nao existe e forcaria varrer a tabela inteira.

## Se for implementar

O caminho mais simples, dado o padrao ja estabelecido no projeto: uma
tabela `campaign_metrics_daily` (platform, date, sums pre-calculados),
atualizada via `INSERT OR REPLACE` a cada sync do Meta/Supabase (nos
mesmos pontos que ja gravam em `campaign_metrics`), lida no lugar de
`findMetrics()` quando o filtro de periodo for maior que N dias. Evite
materialized views nativas do D1 (SQLite nao tem esse recurso builtin
como o Postgres) - a alternativa e uma tabela normal mantida por
aplicacao, como descrito acima.
