# Maqloc | Dashboard de Campanhas e Leads

Dashboard React para campanhas e leads do WhatsApp, preparado para publicar na Cloudflare:

- Frontend: Cloudflare Pages.
- API: Cloudflare Workers.
- Banco: Cloudflare D1.
- Integracoes: n8n e Chatwoot.

## Estrutura

```text
src/                       Frontend React + Tailwind
worker/src/                API Cloudflare Worker
worker/migrations/         Schema versionado do D1
server/                    API Node anterior para desenvolvimento legado
n8n/                       Workflow e integracoes
wrangler.jsonc             Configuracao do Worker e binding D1
```

## Dashboard

- KPIs de investimento, leads, CPL, receita, ROAS e conversao.
- Evolucao, funil, top anuncios Meta/Google e contatos recentes.
- Leads organicos vindos do WhatsApp.
- Atualizacao automatica a cada 7 segundos.

## Preparar Cloudflare

### 1. Instalar dependencias e autenticar

```powershell
npm.cmd install
npx.cmd wrangler login
```

### 2. Banco D1 configurado

O banco `dash-maqloc-db` ja esta conectado ao Worker pelo binding `DB` em `wrangler.jsonc`.

### 3. Criar as tabelas

Para o banco remoto da Cloudflare:

```powershell
npm.cmd run db:migrate:remote
```

O schema cria:

- `leads`
- `campaign_metrics`

As migrations ficam em `worker/migrations/0001_init.sql`.

### 4. Configurar secrets do Worker

As variaveis publicas `CHATWOOT_BASE_URL` e `CHATWOOT_ACCOUNT_ID` ficam versionadas em `wrangler.jsonc`, pois o deploy do Wrangler substitui as variaveis de texto configuradas pelo painel. Nunca coloque tokens reais no arquivo ou no GitHub. Configure tokens como secrets:

```powershell
npx.cmd wrangler secret put CHATWOOT_API_ACCESS_TOKEN
npx.cmd wrangler secret put INGEST_API_TOKEN
```

`INGEST_API_TOKEN` e o token que o n8n enviara no header `Authorization`.

### 5. Publicar a API Worker

O frontend Pages publicado esta autorizado no Worker por CORS:

```json
"CORS_ORIGIN": "https://dash-maqloc.pages.dev"
```

Depois publique:

```powershell
npm.cmd run deploy:worker
```

Guarde a URL retornada, por exemplo:

```text
https://dash-maqloc.SUA-CONTA.workers.dev
```

## Publicar o Frontend no Pages

Como o repositorio esta no GitHub, no painel Cloudflare:

1. Entre em **Workers & Pages** > **Create application** > **Pages**.
2. Importe `ErasmoDev17/dash-maqloc`.
3. Configure `npm run build` como build command.
4. Configure `dist` como build output directory.
5. Adicione a variavel de ambiente:

```text
VITE_API_URL=https://dash-maqloc.SUA-CONTA.workers.dev/api
```

6. Clique em **Save and Deploy**.

O Pages reconstrui o frontend em cada push para a branch principal.

## Desenvolvimento Local com D1

Copie os arquivos locais de configuracao:

```powershell
Copy-Item .dev.vars.example .dev.vars
Copy-Item .env.local.example .env.local
```

Edite `.dev.vars` com tokens de teste. Depois, em dois terminais:

```powershell
npm.cmd run db:migrate:local
npm.cmd run dev:worker
```

```powershell
npm.cmd run dev:web
```

URLs locais:

- Frontend: `http://localhost:5173`
- Worker API: `http://localhost:8787/api`

## Rotas da API Worker

- `GET /api/health`
- `GET /api/dashboard?period=7d&platform=all`
- `GET /api/leads/recent`
- `PATCH /api/leads/:id/status`
- `GET /api/chatwoot/conversations`
- `POST /api/ingest/n8n/lead`
- `POST /api/ingest/n8n/metric`

As rotas `POST /api/ingest/n8n/*` exigem:

```http
Authorization: Bearer SEU_INGEST_API_TOKEN
```

A rota `PATCH /api/leads/:id/status` tambem exige esse header, pois altera dados.

## n8n

No HTTP Request do n8n, use a URL do Worker:

```text
POST https://dash-maqloc.SUA-CONTA.workers.dev/api/ingest/n8n/lead
POST https://dash-maqloc.SUA-CONTA.workers.dev/api/ingest/n8n/metric
```

Configure o header:

```text
Authorization = Bearer SEU_INGEST_API_TOKEN
Content-Type = application/json
```

Payloads de exemplo estao em `docs/n8n-payloads.md`.

Para importar os dados historicos ja existentes no Supabase para o D1, siga `docs/migracao-supabase-d1.md`.

## Seguranca

O dashboard exibe nomes e telefones. Antes de usar dados reais em producao, proteja o projeto Pages e a URL do Worker com uma politica do **Cloudflare Access**, permitindo acesso somente a usuarios autorizados da Maqloc.

## Observacao

A integracao antiga com Supabase permanece na pasta `server/` apenas para referencia/compatibilidade local. Em producao na Cloudflare, o frontend consulta o Worker e os dados ficam no D1.
