# Maqloc | Dashboard de Campanhas e Leads

Dashboard React para campanhas e leads do WhatsApp, publicado como uma aplicação segura na Cloudflare:

- Frontend e API: Cloudflare Workers Static Assets.
- Banco: Cloudflare D1.
- Segurança: Cloudflare Access + validação JWT no Worker.
- Integrações: n8n e Chatwoot.

## Estrutura

```text
src/                       Frontend React + Tailwind
worker/src/                API Cloudflare Worker
worker/migrations/         Schema versionado do D1
server/                    API Node anterior para desenvolvimento legado
n8n/                       Workflow e integrações
wrangler.jsonc             Configuração do Worker e binding D1
```

## Dashboard

- KPIs de investimento, leads, CPL, receita, ROAS e conversão.
- Evolução, funil, top anúncios Meta/Google e contatos recentes.
- Leads orgânicos vindos do WhatsApp.
- CRM com contatos do Chatwoot.
- Atualização automática a cada 7 segundos.

## Preparar Cloudflare

### 1. Instalar dependências e autenticar

```powershell
npm.cmd install
npx.cmd wrangler login
```

### 2. Banco D1 configurado

O banco `dash-maqloc-db` já está conectado ao Worker pelo binding `DB` em `wrangler.jsonc`.

### 3. Criar as tabelas

Para o banco remoto da Cloudflare:

```powershell
npm.cmd run db:migrate:remote
```

O schema cria:

- `leads`
- `campaign_metrics`
- `meta_sync_logs`

As migrations ficam em `worker/migrations/0001_init.sql`.

### 4. Configurar secrets do Worker

As variáveis públicas do Worker ficam versionadas em `wrangler.jsonc`. Nunca coloque tokens reais no arquivo ou no GitHub. Configure tokens como secrets:

```powershell
npx.cmd wrangler secret put CHATWOOT_API_ACCESS_TOKEN
npx.cmd wrangler secret put INGEST_API_TOKEN
npx.cmd wrangler secret put META_ACCESS_TOKEN
npx.cmd wrangler secret put META_SYNC_TOKEN
```

`INGEST_API_TOKEN` é o token que o n8n enviará no header `Authorization`.

Para a sincronizacao direta com a Meta API, a Etapa 1 prepara estas variaveis:

```text
META_API_VERSION=v23.0
META_AD_ACCOUNT_ID=act_4411009235891500
META_ACCESS_TOKEN=secret no Cloudflare
META_SYNC_TOKEN=secret no Cloudflare
```

`META_API_VERSION` e `META_AD_ACCOUNT_ID` ficam em `wrangler.jsonc`. A conta Meta configurada para este projeto e `act_4411009235891500`. `META_ACCESS_TOKEN` e `META_SYNC_TOKEN` nunca devem entrar no GitHub.

Etapa 2: o modulo `worker/src/metaAds.js` prepara a busca server-side na Meta Marketing API, pagina `paging.next` e normaliza os insights para o formato de `campaign_metrics`.

### 5. Publicar a aplicação Worker

O Worker publica o frontend compilado em `dist` e atende a API em `/api/*` no mesmo domínio. Publique:

```powershell
npm.cmd run deploy:worker
```

URL oficial:

```text
https://dash-maqloc.zyra.dev.br
```

## Login Com Cloudflare Access

Proteja a URL oficial do Worker com login por código enviado ao e-mail:

1. Entre em **Zero Trust** > **Settings** > **Authentication** > **Login methods**.
2. Adicione o provedor **One-time PIN**.
3. Entre em **Access** > **Applications** > **Add an application** > **Self-hosted**.
4. Configure:

```text
Application name: Dashboard Maqloc
Domain: dash-maqloc.zyra.dev.br
Path: deixe vazio
Session duration: 24 hours
```

5. Crie a política **Usuários Maqloc autorizados**, ação **Allow**, incluindo somente:

```text
erasmoads17@gmail.com
joelma.bezerra@maqloc.com.br
f.felipe1411@gmail.com
```

6. Selecione **One-time PIN** como método de login e salve.

A URL Pages antiga e a URL `workers.dev` não devem ser divulgadas nem usadas com dados reais; o dashboard protegido passa a ser o domínio personalizado.

## Validação JWT do Access no Worker

Além da proteção visual do Cloudflare Access, o Worker valida o JWT enviado no header:

```text
Cf-Access-Jwt-Assertion
```

As variáveis públicas usadas nessa validação estão em `wrangler.jsonc`:

```text
REQUIRE_CF_ACCESS=true
ACCESS_AUD=...
ACCESS_JWKS_URL=...
ACCESS_ALLOWED_EMAILS=...
```

Se o `aud` ou a URL JWKs mudar no painel do Access, atualize esses valores no `wrangler.jsonc` e faça novo deploy.

## n8n Com Service Token

Para o n8n acessar endpoints protegidos pelo Access, crie um Service Token:

```text
Zero Trust > Access > Service Auth > Service Tokens
```

Depois, na aplicação `Dashboard Maqloc`, adicione uma política **Allow** para esse Service Token.

No HTTP Request do n8n, envie:

```text
CF-Access-Client-Id: SEU_CLIENT_ID
CF-Access-Client-Secret: SEU_CLIENT_SECRET
Authorization: Bearer SEU_INGEST_API_TOKEN
Content-Type: application/json
```

O Service Token libera a passagem pelo Cloudflare Access. O `INGEST_API_TOKEN` autoriza a escrita na API do dashboard.

## Desenvolvimento Local com D1

Copie os arquivos locais de configuração:

```powershell
Copy-Item .dev.vars.example .dev.vars
Copy-Item .env.local.example .env.local
```

Edite `.dev.vars` com tokens de teste. Em desenvolvimento local, `REQUIRE_CF_ACCESS=false` evita exigir JWT da Cloudflare. Depois, em dois terminais:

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
- `GET /api/meta/sync/logs`
- `POST /api/meta/sync?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD`
- `POST /api/sync/trigger?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD`
- `POST /api/ingest/n8n/lead`
- `POST /api/ingest/n8n/metric`

Rotas de leitura exigem Cloudflare Access valido. As rotas de ingestao do n8n exigem Cloudflare Access valido e:

```http
Authorization: Bearer SEU_INGEST_API_TOKEN
```

A sincronizacao Meta pode ser acionada por usuario autorizado no dashboard ou por automacao com:

```http
Authorization: Bearer SEU_META_SYNC_TOKEN
```

## Sincronizacao Direta Meta Ads

O dashboard pode buscar metricas direto da Meta Marketing API e gravar no D1 em `campaign_metrics`.

Na tela **Meta Ads**, selecione o periodo desejado e clique em **Sincronizar Meta**. O frontend nao recebe token da Meta nem `META_SYNC_TOKEN`; o Worker autoriza a acao pelo login do Cloudflare Access e faz a chamada server-side para a Meta.

A rota principal continua disponivel para automacoes:

```text
POST https://dash-maqloc.zyra.dev.br/api/meta/sync?startDate=2026-06-01&endDate=2026-06-30
```

Tambem existe um alias compativel com a estrutura do outro dashboard:

```text
POST https://dash-maqloc.zyra.dev.br/api/sync/trigger?startDate=2026-06-01&endDate=2026-06-30
```

Para n8n, cron-job.org ou qualquer chamada externa, envie os headers:

```http
Authorization: Bearer SEU_META_SYNC_TOKEN
CF-Access-Client-Id: SEU_CLIENT_ID
CF-Access-Client-Secret: SEU_CLIENT_SECRET
```

Sem `startDate` e `endDate`, o Worker sincroniza ontem ate hoje. Para historico maior, rode mes a mes para evitar limites da Meta API. Veja o guia `docs/meta-ads-backfill.md`.

## Sync Automatico Meta Ads

O Worker tambem possui um Cron Trigger da Cloudflare configurado em `wrangler.jsonc`:

```text
0 8,14,21 * * *
```

Ele roda tres vezes ao dia e sincroniza automaticamente ontem ate hoje. Essa janela pequena ajuda a capturar ajustes tardios da Meta sem reprocessar periodos grandes. O backfill historico continua manual e mes a mes pelo guia `docs/meta-ads-backfill.md`. Os resultados de cada sincronizacao ficam em `meta_sync_logs` e podem ser consultados por `GET /api/meta/sync/logs`.

## n8n

No HTTP Request do n8n, use a URL do Worker:

```text
POST https://dash-maqloc.zyra.dev.br/api/ingest/n8n/lead
POST https://dash-maqloc.zyra.dev.br/api/ingest/n8n/metric
```

Payloads de exemplo estão em `docs/n8n-payloads.md`.

Para importar os dados históricos já existentes no Supabase para o D1, siga `docs/migracao-supabase-d1.md`.

## Segurança

O dashboard exibe nomes e telefones. Antes de popular dados reais no D1:

- Mantenha o domínio `dash-maqloc.zyra.dev.br` protegido pelo Cloudflare Access.
- Não divulgue a URL Pages antiga nem a URL `workers.dev`.
- Configure Service Token para automações do n8n.
- Mantenha `CHATWOOT_API_ACCESS_TOKEN`, `INGEST_API_TOKEN`, `META_ACCESS_TOKEN` e `META_SYNC_TOKEN` somente como secrets.

## Observação

A integração antiga com Supabase permanece na pasta `server/` apenas para referência/compatibilidade local. Em produção na Cloudflare, o frontend consulta o Worker e os dados ficam no D1.