# Migracao Supabase para Cloudflare D1

Os dados existentes no Supabase devem entrar no D1 pela API Worker. Isso garante a mesma regra de normalizacao usada pelo dashboard e evita inserir diretamente em tabelas internas.

## Destino

```text
POST https://dash-maqloc.erasmoads17.workers.dev/api/ingest/n8n/lead
POST https://dash-maqloc.erasmoads17.workers.dev/api/ingest/n8n/metric
```

Headers no node HTTP Request:

```text
Authorization: Bearer SEU_INGEST_API_TOKEN
Content-Type: application/json
```

## Fluxo n8n para migracao historica

Crie um workflow separado por tabela:

```text
Manual Trigger -> Supabase Get Many Rows -> Code Normalizar -> Loop Over Items -> HTTP Request Worker
```

No Supabase, use paginacao se a tabela tiver muitos registros. No HTTP Request, envie o item atual como JSON.

## Leads organicos

Origem: `lead_organico`

Node Code:

```js
return items.map(({ json: row }) => ({
  json: {
    nome: row.nome || null,
    telefone: row.telefone,
    origem: 'organico',
    origem_detalhe: row.conversionSouce || row.souceApp || row.souce || 'WhatsApp',
    status: 'novo',
    chatwoot_conversation_id: row.chatwootConversationId || null,
    responded: Boolean(row.chatwootMessageId),
    external_id: `lead_organico-${row.id}`,
    created_at: row.created_at || row.data
  }
}));
```

## Leads Meta Ads

Origem: `lead_meta_ads`

Node Code:

```js
return items.map(({ json: row }) => ({
  json: {
    nome: row.nome || null,
    telefone: row.telefone,
    origem: 'meta',
    status: 'novo',
    campaign_id: row.campanha || null,
    adset_id: row.conjunto_de_anuncio || null,
    ad_id: row.source_id ? String(row.source_id) : null,
    chatwoot_url: row.link_whatsapp || null,
    external_id: `lead_meta_ads-${row.id}`,
    created_at: row.created_at
  }
}));
```

## Leads Google Ads

Origem: `lead_google_ads`

Node Code:

```js
return items.map(({ json: row }) => ({
  json: {
    nome: row.nome || null,
    telefone: row.telefone,
    origem: 'google',
    status: 'novo',
    campaign_id: row.utm_campaing || null,
    adset_id: row.utm_content || null,
    ad_id: row.gclid || null,
    external_id: `lead_google_ads-${row.id}`,
    created_at: row.created_at
  }
}));
```

## Metricas Google Ads

Origem: `metricas_google_ads`

Node Code:

```js
return items.map(({ json: row }) => ({
  json: {
    platform: 'google',
    campaign_id: `${row.account_name || 'conta'}:${row.campanha_nome}:${row.tipo_campanha || ''}`,
    campaign_name: row.campanha_nome,
    ad_group_name: row.tipo_campanha || null,
    impressions: 0,
    clicks: Number(row.cliques || 0),
    spend: Number(row.valor_usado || 0),
    cpc: Number(row.custo_por_cliques || 0),
    conversions: Number(row.conversoes || 0),
    date: row.data_referencia
  }
}));
```

Antes de importar, confira `data_referencia`: ela deve estar no formato `YYYY-MM-DD`. Se a origem tiver trocado dia e mes, corrija no node Code antes do envio.

## Metricas Meta Ads

Origem: `metricas_meta_ads`

Node Code para usar assim que o fluxo tiver registros:

```js
return items.map(({ json: row }) => ({
  json: {
    platform: 'meta',
    campaign_id: row.cliente || `meta-${row.id}`,
    campaign_name: row.cliente || 'Meta Ads',
    impressions: Number(row.impressoes || 0),
    clicks: Number(row.clique_no_link || 0),
    spend: Number(row.valor_usado || 0),
    cpc: Number(row.cpc || 0),
    ctr: Number(row.ctr || 0),
    conversions: Number(row.lead || row.contatos || row.mensagens || 0),
    date: String(row.data_inicio || row.created_at).slice(0, 10)
  }
}));
```

## Evitar duplicidade

- Para leads, sempre envie `external_id` com o nome da tabela e o ID original.
- Para metricas, a API atualiza a linha existente por plataforma, campanha, anuncio/palavra-chave e data.
- Rodar novamente o workflow de migracao nao duplica registros quando esses identificadores sao enviados.

## Fluxo continuo

Depois da carga historica, altere os fluxos que hoje escrevem no Supabase para tambem chamar o endpoint Worker. Assim o D1 e atualizado automaticamente e o dashboard Pages passa a refletir novos dados.
