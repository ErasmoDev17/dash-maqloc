# Meta Ads no n8n

Este guia popula o dashboard com:

- Leads vindos de anúncios Meta Ads para WhatsApp.
- Métricas diárias de campanhas, conjuntos e anúncios.

Os dados entram no D1 pela API Worker.

## Workflow pronto para importar

Arquivo criado:

```text
n8n/meta-ads-metrics-to-d1.workflow.json
```

No n8n:

1. Vá em `Workflows`.
2. Clique em `Import from file`.
3. Selecione `n8n/meta-ads-metrics-to-d1.workflow.json`.
4. Configure as variáveis de ambiente abaixo.
5. Execute primeiro pelo `Manual Trigger`.

Variáveis usadas pelo workflow:

```text
META_API_VERSION=vXX.X
META_AD_ACCOUNT_ID=act_SEU_AD_ACCOUNT_ID
META_ACCESS_TOKEN=SEU_META_ACCESS_TOKEN
DASHBOARD_INGEST_API_TOKEN=SEU_INGEST_API_TOKEN
CF_ACCESS_CLIENT_ID=SEU_CLIENT_ID
CF_ACCESS_CLIENT_SECRET=SEU_CLIENT_SECRET
```

Variáveis opcionais para testar um período específico:

```text
META_SINCE=2026-06-01
META_UNTIL=2026-06-04
```

Se `META_SINCE` e `META_UNTIL` não forem definidas, o workflow consulta ontem até hoje.
## Endpoints do dashboard

```text
POST https://dash-maqloc.zyra.dev.br/api/ingest/n8n/lead
POST https://dash-maqloc.zyra.dev.br/api/ingest/n8n/metric
```

Headers obrigatórios no n8n:

```text
Authorization: Bearer SEU_INGEST_API_TOKEN
Content-Type: application/json
CF-Access-Client-Id: SEU_CLIENT_ID
CF-Access-Client-Secret: SEU_CLIENT_SECRET
```

## Fluxo 1: Leads Meta Ads WhatsApp

Use este fluxo quando o lead chega por WhatsApp/Chatwoot/Evolution e tem origem em anúncio.

```text
Webhook ou Chatwoot Trigger
-> Code Normalizar Lead Meta
-> IF Validar Lead
-> HTTP Request Worker /lead
-> Respond to Webhook ou Log
```

### Code node: Normalizar Lead Meta

```js
const body = $json.body ?? $json;
const contact = body.contact || body.sender || body.meta?.sender || {};

const digits = String(
  body.telefone ||
  body.phone ||
  body.whatsapp ||
  body.phone_number ||
  contact.phone_number ||
  contact.phone ||
  ''
).replace(/\D/g, '');

const telefone = digits.length === 11 && !digits.startsWith('55') ? `55${digits}` : digits;

const campaignId = body.campaign_id || body.campanha_id || body.utm_campaign || body.campaign?.id || null;
const adsetId = body.adset_id || body.ad_group_id || body.utm_content || body.adset?.id || null;
const adId = body.ad_id || body.source_id || body.ad?.id || null;

const conversationId = body.chatwoot_conversation_id || body.conversation_id || body.id || null;
const messageId = body.message_id || body.wamid || body.chatwootMessageId || null;
const sourceId = body.external_id || messageId || conversationId || `${telefone}-${Date.now()}`;

return [{
  json: {
    nome: body.nome || body.name || contact.name || body.profile_name || null,
    telefone,
    origem: 'meta',
    origem_detalhe: body.origem_detalhe || body.platform_position || 'Meta Ads WhatsApp',
    status: body.status || 'novo',
    campaign_id: campaignId,
    adset_id: adsetId,
    ad_id: adId,
    chatwoot_conversation_id: conversationId,
    chatwoot_url: body.chatwoot_url || body.url || null,
    responded: Boolean(body.responded || body.respondido),
    external_id: `meta-${sourceId}`,
    created_at: body.created_at || body.timestamp || new Date().toISOString()
  }
}];
```

### IF Validar Lead

Antes do HTTP Request, valide:

```text
telefone is not empty
external_id is not empty
origem equals meta
```

Se falhar, envie para log. Não envie lead sem telefone.

### HTTP Request /lead

```text
Method: POST
URL: https://dash-maqloc.zyra.dev.br/api/ingest/n8n/lead
Send Body: JSON
Body: {{$json}}
```

## Fluxo 2: Métricas Meta Ads

Use este fluxo em Schedule Trigger, uma vez por dia ou a cada poucas horas.

```text
Schedule Trigger
-> HTTP Request Meta Insights
-> Code Normalizar Métricas Meta
-> Split Out ou Loop Over Items
-> HTTP Request Worker /metric
```

### Consulta Meta Insights

Use nível `ad` para alimentar o Top 10 anúncios:

```text
GET https://graph.facebook.com/vXX.X/act_SEU_AD_ACCOUNT_ID/insights
```

Query params recomendados:

```text
level=ad
fields=date_start,campaign_id,campaign_name,adset_id,adset_name,ad_id,ad_name,impressions,clicks,inline_link_clicks,spend,cpc,ctr,inline_link_click_ctr,actions,action_values,purchase_roas
time_increment=1
time_range[since]=YYYY-MM-DD
time_range[until]=YYYY-MM-DD
access_token=SEU_META_ACCESS_TOKEN
```

Para campanha de mensagens, o campo `actions` costuma trazer o evento de conversa. O Code node abaixo procura por estes action types:

```text
lead
onsite_conversion.lead_grouped
onsite_conversion.messaging_conversation_started_7d
onsite_conversion.messaging_first_reply
messaging_conversation_started_7d
```

### Code node: Normalizar Métricas Meta

```js
const rows = Array.isArray($json.data) ? $json.data : [$json];

function number(value) {
  if (value === null || value === undefined || value === '') return 0;
  if (typeof value === 'number') return value;
  return Number(String(value).replace(',', '.')) || 0;
}

function actionValue(actions, types) {
  if (!Array.isArray(actions)) return 0;
  return actions
    .filter((action) => types.includes(action.action_type))
    .reduce((total, action) => total + number(action.value), 0);
}

return rows.map((row) => {
  const impressions = number(row.impressions);
  const clicks = number(row.inline_link_clicks || row.clicks);
  const spend = number(row.spend);
  const conversions = actionValue(row.actions, [
    'lead',
    'onsite_conversion.lead_grouped',
    'onsite_conversion.messaging_conversation_started_7d',
    'onsite_conversion.messaging_first_reply',
    'messaging_conversation_started_7d'
  ]);
  const revenue = actionValue(row.action_values, ['purchase', 'offsite_conversion.fb_pixel_purchase']);

  return {
    json: {
      platform: 'meta',
      campaign_id: row.campaign_id,
      campaign_name: row.campaign_name,
      adset_id: row.adset_id || '',
      adset_name: row.adset_name || null,
      ad_id: row.ad_id || '',
      ad_name: row.ad_name || null,
      impressions,
      clicks,
      spend,
      cpc: number(row.cpc || (clicks ? spend / clicks : 0)),
      ctr: number(row.inline_link_click_ctr || row.ctr || (impressions ? (clicks / impressions) * 100 : 0)),
      conversions,
      revenue,
      roas: number(row.purchase_roas?.[0]?.value || (spend ? revenue / spend : 0)),
      date: row.date_start
    }
  };
});
```

### HTTP Request /metric

```text
Method: POST
URL: https://dash-maqloc.zyra.dev.br/api/ingest/n8n/metric
Send Body: JSON
Body: {{$json}}
```

## Teste rápido de payload

Lead Meta mínimo:

```json
{
  "nome": "Cliente Teste Meta",
  "telefone": "5599999999999",
  "origem": "meta",
  "campaign_id": "campanha_teste",
  "adset_id": "conjunto_teste",
  "ad_id": "anuncio_teste",
  "external_id": "meta-teste-001",
  "created_at": "2026-06-04T10:00:00-03:00"
}
```

Métrica Meta mínima:

```json
{
  "platform": "meta",
  "campaign_id": "campanha_teste",
  "campaign_name": "Campanha Teste",
  "adset_id": "conjunto_teste",
  "adset_name": "Conjunto Teste",
  "ad_id": "anuncio_teste",
  "ad_name": "Anúncio Teste",
  "impressions": 1000,
  "clicks": 50,
  "spend": 120,
  "conversions": 8,
  "date": "2026-06-04"
}
```

## Conferência no dashboard

Depois de enviar dados:

1. Abra `https://dash-maqloc.zyra.dev.br`.
2. Vá em `Meta Ads`.
3. Selecione o período da data enviada.
4. Confirme KPIs, gráfico, leads e Top 10 anúncios.

## Observações

- Para lead, `external_id` é obrigatório.
- Para métrica, a chave de atualização é `platform + campaign_id + adset_id + ad_id + keyword + date`.
- Para campanhas de mensagem, use `conversions` como conversas iniciadas.
- Se a Meta retornar números como texto, o Worker e o Code node convertem para número.