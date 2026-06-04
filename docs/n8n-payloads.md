# Integração n8n

Fluxo recomendado:

1. Trigger: Webhook do Meta Ads, Google Ads, Chatwoot ou WhatsApp.
2. Code: normalizar telefone, origem, datas, números e `external_id`.
3. IF: validar telefone, origem e `external_id` para leads; validar campanha/data para métricas.
4. HTTP Request: enviar para a API do dashboard pela Cloudflare Worker.
5. Resposta: retornar `ok: true` e guardar o identificador salvo, se necessário.

## Endpoint de produção

```text
POST https://dash-maqloc.zyra.dev.br/api/ingest/n8n/lead
POST https://dash-maqloc.zyra.dev.br/api/ingest/n8n/metric
```

Configure os headers no node HTTP Request:

```text
Authorization: Bearer SEU_INGEST_API_TOKEN
Content-Type: application/json
```

Se o Cloudflare Access estiver protegendo também os endpoints do n8n, adicione os headers do Service Token:

```text
CF-Access-Client-Id: SEU_CLIENT_ID
CF-Access-Client-Secret: SEU_CLIENT_SECRET
```

## Regra contra duplicidade

Para leads, `external_id` é obrigatório. Sem esse campo, a API recusa o payload para evitar criar contatos duplicados.

Use um identificador estável da origem:

- Chatwoot: `chatwoot-${conversation_id}` ou `chatwoot-message-${message_id}`.
- WhatsApp/n8n: `whatsapp-${message_id}`.
- Meta Ads: `lead_meta_ads-${id_original}`.
- Google Ads: `lead_google_ads-${id_original}`.
- Orgânico: `lead_organico-${id_original}`.

No D1, o lead fica idempotente pelo ID interno `origem:external_id`. Se o mesmo evento chegar de novo, o registro é atualizado em vez de duplicado.

## Payload de lead

Envie localmente para `POST http://localhost:8787/api/ingest/n8n/lead` ou, em produção, para a URL oficial da Cloudflare Worker.

```json
{
  "nome": "Maria Silva",
  "telefone": "(11) 99999-9999",
  "origem": "meta",
  "status": "novo",
  "campaign_id": "238000000",
  "adset_id": "238000001",
  "ad_id": "238000002",
  "chatwoot_conversation_id": 8841,
  "chatwoot_url": "https://chat.zyra.dev.br/app/accounts/2/conversations/8841",
  "responded": false,
  "external_id": "chatwoot-8841",
  "created_at": "2026-06-04T09:30:00-03:00"
}
```

Campos mínimos para lead:

```json
{
  "telefone": "5511999999999",
  "origem": "organico",
  "external_id": "chatwoot-8841"
}
```

## Payload de métricas

Envie localmente para `POST http://localhost:8787/api/ingest/n8n/metric` ou, em produção, para a URL oficial da Cloudflare Worker, usando os mesmos headers de autorização.

```json
{
  "platform": "google",
  "campaign_id": "123",
  "campaign_name": "Aluguel de Equipamentos",
  "ad_group_id": "456",
  "ad_group_name": "Locação de Munck",
  "ad_id": "789",
  "ad_name": "WhatsApp direto",
  "keyword": "locação de munck",
  "impressions": 12000,
  "clicks": 440,
  "spend": 1840.55,
  "cpc": 4.18,
  "ctr": 3.66,
  "conversions": 61,
  "revenue": 47500,
  "roas": 25.8,
  "date": "2026-06-04"
}
```

A constraint `platform, campaign_id, adset_id, ad_id, keyword, date` no D1 permite atualizar a mesma linha diária sem duplicar.

## Code node para normalizar lead

Use este Code node antes do HTTP Request:

```js
const body = $json.body ?? $json;

const digits = String(body.telefone || body.phone || body.whatsapp || '').replace(/\D/g, '');
const telefone = digits.length === 11 && !digits.startsWith('55') ? `55${digits}` : digits;

const origem = String(body.origem || body.source || body.utm_source || 'organico').toLowerCase();
const normalizedOrigem = origem.includes('meta') || origem.includes('facebook') || origem.includes('instagram')
  ? 'meta'
  : origem.includes('google')
    ? 'google'
    : 'organico';

const sourceId =
  body.external_id ||
  body.message_id ||
  body.chatwootMessageId ||
  body.chatwoot_conversation_id ||
  body.conversation_id ||
  body.id;

if (!telefone) {
  throw new Error('Lead sem telefone. Verifique o payload recebido antes de enviar ao dashboard.');
}

if (!sourceId) {
  throw new Error('Lead sem external_id. Use ID da conversa, mensagem, formulário ou linha original.');
}

return [{
  json: {
    ...body,
    telefone,
    origem: normalizedOrigem,
    external_id: String(sourceId)
  }
}];
```

## IF de validação recomendado

Antes do HTTP Request, use um IF com as condições:

```text
telefone is not empty
external_id is not empty
origem is not empty
```

Se cair no ramo falso, envie para um log ou alerte a equipe. Não envie lead sem `external_id` para o dashboard.
