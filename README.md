# Maqloc | Dashboard de Campanhas e Leads

Sistema fullstack para monitorar campanhas de Meta Ads, Google Ads e leads capturados via WhatsApp/Chatwoot em tempo real.

## Estrutura

```text
.
|-- server/                  # API Node.js + Express
|   |-- index.js
|   |-- services/
|   `-- utils/
|-- src/                     # Frontend React + Tailwind
|   |-- components/
|   |-- services/
|   `-- utils/
|-- supabase/
|   |-- schema.sql           # tabelas, constraints, triggers e views
|   |-- leads.sql            # compatibilidade com fluxo n8n original
|   `-- examples.sql         # queries úteis para análise
|-- n8n/
|   `-- save-lead-supabase.workflow.json
|-- docs/
|   `-- n8n-payloads.md
`-- .env.example
```

## Funcionalidades

- Dashboard com tema escuro padrão e tema claro opcional.
- Filtros por período e plataforma.
- KPIs: investimento, leads, CPL, receita, ROAS e taxa de conversão.
- Gráfico de evolução com CPA, ROAS e conversas.
- Funil: impressões, cliques, conversas, qualificados e agendamentos.
- Top 10 anúncios separados por Meta Ads e Google Ads.
- Contatos recentes com status, origem, resposta e link do Chatwoot.
- Polling automático a cada 7 segundos.
- API preparada para receber payloads do n8n.
- Supabase com constraints para upsert e evitar duplicidade.

## Como rodar localmente

1. Instale dependências:

```bash
npm install
```

2. Copie o ambiente:

```bash
cp .env.example .env
```

No Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

3. Configure Supabase e Chatwoot no `.env`.

Sem essas variáveis, a aplicação roda com dados mock para validação visual.

4. Execute o SQL no Supabase:

```text
supabase/schema.sql
```

5. Inicie frontend e backend:

```bash
npm run dev
```

URLs padrão:

- Frontend: `http://localhost:5173`
- API: `http://localhost:3333/api`

## Endpoints principais

- `GET /api/dashboard?period=7d&platform=all`
- `GET /api/leads/recent`
- `PATCH /api/leads/:id/status`
- `GET /api/chatwoot/conversations`
- `POST /api/ingest/n8n/lead`
- `POST /api/ingest/n8n/metric`

## Supabase

Execute `supabase/schema.sql` para criar:

- `clients`
- `leads`
- `campaign_metrics`
- `v_campaign_daily_summary`
- `v_leads_daily_summary`

Consultas prontas ficam em `supabase/examples.sql`.

## n8n

O fluxo existente `n8n/save-lead-supabase.workflow.json` continua disponível para salvar leads direto no Supabase.

Para a arquitetura completa, o n8n também pode enviar dados para:

- `POST /api/ingest/n8n/lead`
- `POST /api/ingest/n8n/metric`

Veja exemplos e código de normalização em `docs/n8n-payloads.md`.
