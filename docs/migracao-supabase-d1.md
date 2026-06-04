# Migração Supabase para Cloudflare D1

Os dados existentes no Supabase devem entrar no D1 pela API Worker. Isso garante a mesma regra de normalização usada pelo dashboard e evita inserir diretamente em tabelas internas.

## Destino

```text
POST https://dash-maqloc.zyra.dev.br/api/ingest/n8n/lead
POST https://dash-maqloc.zyra.dev.br/api/ingest/n8n/metric
```

Headers no node HTTP Request:

```text
Authorization: Bearer SEU_INGEST_API_TOKEN
Content-Type: application/json
```

Se o Cloudflare Access estiver protegendo os endpoints do n8n, adicione também:

```text
CF-Access-Client-Id: SEU_CLIENT_ID
CF-Access-Client-Secret: SEU_CLIENT_SECRET
```

## Fluxo n8n para migração histórica

Crie um workflow separado por tabela:

```text
Manual Trigger -> Supabase Get Many Rows -> Code Normalizar -> IF Validar -> Loop Over Items -> HTTP Request Worker
```

No Supabase, use paginação se a tabela tiver muitos registros. No HTTP Request, envie o item atual como JSON.

## Regra de deduplicação

Para leads, o campo `external_id` é obrigatório. Ele deve ser estável e único por origem.

Formato recomendado:

```text
lead_organico-ID_ORIGINAL
lead_meta_ads-ID_ORIGINAL
lead_google_ads-ID_ORIGINAL
```

No D1, a API salva o lead com ID interno `origem:external_id`. Rodar a migração novamente atualiza o mesmo registro, sem duplicar.

## Leads orgânicos

Origem: `lead_organico`

Node Code:

```js
return items.map(({ json: row }) => ({
  json: {
    nome: row.nome || null,
    telefone: row.telefone,
    origem: 'organico',
    origem_detalhe: row.conversionSouce || row.souceApp || row.souce || 'WhatsApp',
    status: row.status || 'novo',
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
    status: row.status || 'novo',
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
    status: row.status || 'novo',
    campaign_id: row.utm_campaing || row.utm_campaign || null,
    adset_id: row.utm_content || null,
    ad_id: row.gclid || null,
    external_id: `lead_google_ads-${row.id}`,
    created_at: row.created_at
  }
}));
```

## IF de validação para leads

Antes do HTTP Request, valide:

```text
telefone is not empty
external_id is not empty
origem is not empty
```

Se algum item falhar, envie para um log e corrija a origem. Não envie lead sem `external_id`, porque a API vai recusar para evitar duplicidade.

## Métricas Google Ads

Origem: `metricas_google_ads`

Node Code:

```js
return items.map(({ json: row }) => ({
  json: {
    platform: 'google',
    campaign_id: `${row.account_name || 'conta'}:${row.campanha_nome}:${row.tipo_campanha || ''}`,
    campaign_name: row.campanha_nome,
    ad_group_name: row.tipo_campanha || null,
    impressions: Number(row.impressoes || 0),
    clicks: Number(row.cliques || 0),
    spend: Number(row.valor_usado || 0),
    cpc: Number(row.custo_por_cliques || 0),
    conversions: Number(row.conversoes || 0),
    date: row.data_referencia
  }
}));
```

Antes de importar, confira `data_referencia`: ela deve estar no formato `YYYY-MM-DD`. Se a origem tiver trocado dia e mês, corrija no node Code antes do envio.

## Métricas Meta Ads

Origem: `metricas_meta_ads`

Node Code para usar assim que o fluxo tiver registros:

```js
return items.map(({ json: row }) => ({
  json: {
    platform: 'meta',
    campaign_id: row.campanha_id || row.cliente || `meta-${row.id}`,
    campaign_name: row.campanha_nome || row.cliente || 'Meta Ads',
    adset_id: row.adset_id || '',
    ad_id: row.ad_id || '',
    impressions: Number(row.impressoes || 0),
    clicks: Number(row.clique_no_link || row.cliques || 0),
    spend: Number(row.valor_usado || 0),
    cpc: Number(row.cpc || 0),
    ctr: Number(row.ctr || 0),
    conversions: Number(row.lead || row.contatos || row.mensagens || 0),
    date: String(row.data_inicio || row.created_at).slice(0, 10)
  }
}));
```

## Evitar duplicidade

- Leads: sempre envie `external_id` com o nome da tabela e o ID original.
- Métricas: a API atualiza a linha existente por plataforma, campanha, anúncio/palavra-chave e data.
- Rodar novamente o workflow de migração não duplica registros quando esses identificadores são enviados.

## Fluxo contínuo

Depois da carga histórica, altere os fluxos que hoje escrevem no Supabase para chamar também o endpoint Worker. Assim o D1 é atualizado automaticamente e o dashboard no domínio `dash-maqloc.zyra.dev.br` passa a refletir novos dados.
