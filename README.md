# Maqloc | Dashboard de Campanhas e Leads

Dashboard React para campanhas e leads do WhatsApp, publicado como uma aplicaÃ§Ã£o segura na Cloudflare:

- Frontend e API: Cloudflare Workers Static Assets.
- Banco: Cloudflare D1.
- SeguranÃ§a: Cloudflare Access + validaÃ§Ã£o JWT no Worker.
- IntegraÃ§Ãµes: n8n e Chatwoot.

## Estrutura

```text
src/                       Frontend React + Tailwind
worker/src/                API Cloudflare Worker
worker/migrations/         Schema versionado do D1
n8n/                       Workflow e integraÃ§Ãµes
wrangler.jsonc             ConfiguraÃ§Ã£o do Worker e binding D1
```

## Dashboard

Paginas e o que cada uma mostra:

- **Dashboard (Visao Geral)**: funil de leads por canal no topo (Leads Recebidos, Iniciaram Conversa, Em Atendimento, Fecharam - com grafico de barras e tabela por canal de entrada), contatos por canal, evolucao, funil de aquisicao e a tabela Todos os Leads.
- **Meta Ads e Google Ads**: KPIs de trafego (Impressoes, Alcance, Cliques, CPC, CPM, CTR, Frequencia), WhatsApp e Leads (Conversas Iniciadas, Custo por Conversas, Leads Chatwoot), Financeiro (Valor Usado, ROAS), tabela de leads do periodo e Top 10 anuncios.
- **Leads Organicos**: contatos do WhatsApp direto e do link da bio do Instagram, com KPIs de Contatos Unicos, Convertidos, Perdidos e Receita.
- **CRM**: conversas do Chatwoot em tempo real, com filtro por inbox.

Comportamentos comuns:

- A coluna Conversa das tabelas de leads abre a conversa correspondente no Chatwoot (casamento pelo telefone do lead; fallback para o link do WhatsApp).
- O KPI "Iniciaram Conversa" do funil casa o telefone do lead com os contatos do Chatwoot no Worker (cache de 60s); "Em Atendimento" soma os status atendido, qualificado e agendado; "Fecharam" conta o status convertido.
- Atualizacao automatica a cada 60 segundos (botao de atualizar para refresh imediato; apos sincronizar, o dashboard recarrega sozinho).

O historico de mudancas e melhorias do dashboard esta em `docs/changelog-dashboard.md`.

## Preparar Cloudflare

### 1. Instalar dependÃªncias e autenticar

```powershell
npm.cmd install
npx.cmd wrangler login
```

### 2. Banco D1 configurado

O banco `dash-maqloc-db` jÃ¡ estÃ¡ conectado ao Worker pelo binding `DB` em `wrangler.jsonc`.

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

As variÃ¡veis pÃºblicas do Worker ficam versionadas em `wrangler.jsonc`. Nunca coloque tokens reais no arquivo ou no GitHub. Configure tokens como secrets:

```powershell
npx.cmd wrangler secret put CHATWOOT_API_ACCESS_TOKEN
npx.cmd wrangler secret put INGEST_API_TOKEN
npx.cmd wrangler secret put META_ACCESS_TOKEN
npx.cmd wrangler secret put META_SYNC_TOKEN
npx.cmd wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx.cmd wrangler secret put SUPABASE_SYNC_TOKEN
```

`INGEST_API_TOKEN` Ã© o token que o n8n enviarÃ¡ no header `Authorization`.

Para a sincronizacao direta com a Meta API, a Etapa 1 prepara estas variaveis:

```text
META_API_VERSION=v23.0
META_AD_ACCOUNT_ID=act_4411009235891500
META_ACCESS_TOKEN=secret no Cloudflare
META_SYNC_TOKEN=secret no Cloudflare
```

`META_API_VERSION` e `META_AD_ACCOUNT_ID` ficam em `wrangler.jsonc`. A conta Meta configurada para este projeto e `act_4411009235891500`. `META_ACCESS_TOKEN` e `META_SYNC_TOKEN` nunca devem entrar no GitHub.

Etapa 2: o modulo `worker/src/metaAds.js` prepara a busca server-side na Meta Marketing API, pagina `paging.next` e normaliza os insights para o formato de `campaign_metrics`.

### 5. Publicar a aplicaÃ§Ã£o Worker

O Worker publica o frontend compilado em `dist` e atende a API em `/api/*` no mesmo domÃ­nio. Publique:

```powershell
npm.cmd run deploy:worker
```

URL oficial:

```text
https://dash-maqloc.zyra.dev.br
```



## Login Com Cloudflare Access

Proteja a URL oficial do Worker com login por cÃ³digo enviado ao e-mail:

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

5. Crie a polÃ­tica **UsuÃ¡rios Maqloc autorizados**, aÃ§Ã£o **Allow**, incluindo somente:

```text
erasmoads17@gmail.com
joelma.bezerra@maqloc.com.br
f.felipe1411@gmail.com
alisson@maqloc.com.br
gustavobarbosa@leadlandagency.com
```

6. Selecione **One-time PIN** como mÃ©todo de login e salve.

A URL Pages antiga e a URL `workers.dev` nÃ£o devem ser divulgadas nem usadas com dados reais; o dashboard protegido passa a ser o domÃ­nio personalizado.

## ValidaÃ§Ã£o JWT do Access no Worker

AlÃ©m da proteÃ§Ã£o visual do Cloudflare Access, o Worker valida o JWT enviado no header:

```text
Cf-Access-Jwt-Assertion
```

As variÃ¡veis pÃºblicas usadas nessa validaÃ§Ã£o estÃ£o em `wrangler.jsonc`:

```text
REQUIRE_CF_ACCESS=true
ACCESS_AUD=...
ACCESS_JWKS_URL=...
ACCESS_ALLOWED_EMAILS=...
```

Se o `aud` ou a URL JWKs mudar no painel do Access, atualize esses valores no `wrangler.jsonc` e faÃ§a novo deploy.

## n8n Com Service Token

Para o n8n acessar endpoints protegidos pelo Access, crie um Service Token:

```text
Zero Trust > Access > Service Auth > Service Tokens
```

Depois, na aplicaÃ§Ã£o `Dashboard Maqloc`, adicione uma polÃ­tica **Allow** para esse Service Token.

No HTTP Request do n8n, envie:

```text
CF-Access-Client-Id: SEU_CLIENT_ID
CF-Access-Client-Secret: SEU_CLIENT_SECRET
Authorization: Bearer SEU_INGEST_API_TOKEN
Content-Type: application/json
```

O Service Token libera a passagem pelo Cloudflare Access. O `INGEST_API_TOKEN` autoriza a escrita na API do dashboard.

## Desenvolvimento Local com D1

Copie os arquivos locais de configuraÃ§Ã£o:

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

## Validar Antes do Deploy (staging local)

O projeto nao tem um ambiente de staging separado na Cloudflare (D1 e Worker
proprios) - para um projeto mantido por uma pessoa, o custo de manter um
segundo conjunto de secrets/banco nao compensou frente ao ganho. Em vez
disso, valide mudancas assim antes de subir para `main`:

1. **Local, contra D1 local** (mesmo fluxo de "Desenvolvimento Local com D1"
   acima) - roda o Worker de verdade, mas contra um banco D1 local, sem
   tocar em producao. `REQUIRE_CF_ACCESS=false` no `.dev.vars` evita exigir
   login da Cloudflare.
2. **`npx wrangler deploy --dry-run`** - builda e valida o Worker (bindings,
   secrets obrigatorios, rotas) sem publicar nada. O CI (`.github/workflows/deploy.yml`)
   roda esse passo automaticamente antes do deploy real, entao um erro de
   configuracao falha o pipeline antes de qualquer coisa ir ao ar.

## Rotas da API Worker

- `GET /api/health`
- `GET /api/dashboard?period=7d&platform=all`
- `GET /api/leads/recent`
- `PATCH /api/leads/:id/status`
- `PATCH /api/leads/:id/erase`
- `GET /api/chatwoot/conversations`
- `GET /api/meta/sync/logs`
- `POST /api/meta/sync?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD`
- `POST /api/sync/trigger?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD`
- `POST /api/supabase/leads/sync?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD`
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

Payloads de exemplo estÃ£o em `docs/n8n-payloads.md`.

Para importar os dados histÃ³ricos jÃ¡ existentes no Supabase para o D1, siga `docs/migracao-supabase-d1.md`.

## SeguranÃ§a

O dashboard exibe nomes e telefones. Antes de popular dados reais no D1:

- Mantenha o domÃ­nio `dash-maqloc.zyra.dev.br` protegido pelo Cloudflare Access.
- NÃ£o divulgue a URL Pages antiga nem a URL `workers.dev`.
- Configure Service Token para automaÃ§Ãµes do n8n.
- Mantenha `CHATWOOT_API_ACCESS_TOKEN`, `INGEST_API_TOKEN`, `META_ACCESS_TOKEN` e `META_SYNC_TOKEN` somente como secrets.

## Sincronização de Leads do Supabase

O Worker pode importar leads das tabelas `lead_meta_ads`, `lead_google_ads` e `lead_organico` do Supabase para a tabela `leads` do D1.

Configure no Cloudflare Worker:

```text
SUPABASE_URL=https://seu-projeto.supabase.co
SUPABASE_SERVICE_ROLE_KEY=secret no Cloudflare
SUPABASE_SYNC_TOKEN=secret no Cloudflare
```

Rota manual/automação:

```http
POST /api/supabase/leads/sync?startDate=2026-04-01&endDate=2026-06-30
Authorization: Bearer SEU_SUPABASE_SYNC_TOKEN
```

Mapeamento atual:

- `lead_meta_ads` vira origem `meta`.
- `lead_google_ads` vira origem `google`.
- `lead_organico` vira origem `organico`.
- A chave única fica como `supabase:nome_da_tabela:id`, evitando duplicidade em reprocessamentos.

Regras de sincronizacao (validadas na auditoria de 13/07/2026):

- Leads sem telefone sao descartados (telefone e obrigatorio na tabela `leads` do D1).
- Em `lead_organico`, o campo `souce` guarda o dispositivo do WhatsApp (android/ios/web) e NAO entra na classificacao de canal - antes, leads do WhatsApp Web caiam indevidamente no canal Site. A UTM (`conversionSouce`), quando presente, e usada e permite classificar leads da bio do Instagram.
- Em `metricas_google_ads`, somente linhas com `tipo_periodo = 'diario'` (ou sem o campo) sao importadas; agregados semanais/mensais sao descartados porque caiam na mesma chave de upsert das linhas diarias e inflavam gasto, cliques e conversoes. Recomendacao: o fluxo do n8n deve gravar apenas metricas diarias nessa tabela, sempre com `tipo_periodo` preenchido.
