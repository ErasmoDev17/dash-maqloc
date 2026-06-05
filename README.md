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

As migrations ficam em `worker/migrations/0001_init.sql`.

### 4. Configurar secrets do Worker

As variáveis públicas do Worker ficam versionadas em `wrangler.jsonc`. Nunca coloque tokens reais no arquivo ou no GitHub. Configure tokens como secrets:

```powershell
npx.cmd wrangler secret put CHATWOOT_API_ACCESS_TOKEN
npx.cmd wrangler secret put INGEST_API_TOKEN
```

`INGEST_API_TOKEN` é o token que o n8n enviará no header `Authorization`.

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
- `POST /api/ingest/n8n/lead`
- `POST /api/ingest/n8n/metric`

Rotas de leitura exigem Cloudflare Access válido. Rotas de escrita exigem Cloudflare Access válido e:

```http
Authorization: Bearer SEU_INGEST_API_TOKEN
```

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
- Mantenha `CHATWOOT_API_ACCESS_TOKEN` e `INGEST_API_TOKEN` somente como secrets.

## Observação

A integração antiga com Supabase permanece na pasta `server/` apenas para referência/compatibilidade local. Em produção na Cloudflare, o frontend consulta o Worker e os dados ficam no D1.