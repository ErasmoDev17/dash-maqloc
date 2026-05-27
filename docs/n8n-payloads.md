# Integração n8n

Fluxo recomendado:

1. Trigger: Webhook do Meta Ads, Google Ads, Chatwoot ou WhatsApp.
2. Code: normalizar campos, telefone, plataforma e datas.
3. IF: validar telefone para leads ou IDs obrigatórios para métricas.
4. HTTP Request: enviar para a API do dashboard ou direto para Supabase REST.
5. Resposta: retornar `ok: true` e o identificador salvo.

## Payload de lead

Envie localmente para `POST http://localhost:8787/api/ingest/n8n/lead` ou, em producao, para a URL do Cloudflare Worker.

Configure os headers no node HTTP Request:

```text
Authorization: Bearer SEU_INGEST_API_TOKEN
Content-Type: application/json
```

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
  "chatwoot_url": "https://chatwoot.seudominio.com/app/accounts/1/conversations/8841",
  "responded": false,
  "external_id": "chatwoot-8841"
}
```

Para evitar duplicidade, use `external_id` quando existir. Se não houver, o banco mantém `telefone` como chave única. No Supabase direto, use upsert com `on_conflict=telefone` ou `on_conflict=external_id`.

## Payload de métricas

Envie localmente para `POST http://localhost:8787/api/ingest/n8n/metric` ou, em producao, para a URL do Cloudflare Worker, usando os mesmos headers de autorizacao.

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
  "date": "2026-04-30"
}
```

A constraint `platform, campaign_id, adset_id, ad_id, keyword, date` no D1 permite atualizar a mesma linha diaria sem duplicar.

## Code node para normalizar telefone

```js
const body = $json.body ?? $json;
const digits = String(body.telefone || body.phone || body.whatsapp || '').replace(/\D/g, '');
const telefone = digits.length === 11 && !digits.startsWith('55') ? `55${digits}` : digits;

return [{
  json: {
    ...body,
    telefone,
    origem: String(body.origem || body.source || body.utm_source || 'organico').toLowerCase()
  }
}];
```
