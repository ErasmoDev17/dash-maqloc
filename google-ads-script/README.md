# Pipeline de metricas do Google Ads

O Google Ads Marketing API exige aprovacao de "developer token" da Google,
que costuma ser negada para contas/agencias menores. Por isso, diferente do
Meta Ads (integracao direta via `worker/src/metaAds.js`), as metricas do
Google Ads chegam ao dashboard por um caminho alternativo:

```
Google Ads Script (Apps Script, roda dentro da conta do Google Ads)
  -> POST para webhook do n8n (https://webhooks.zyra.dev.br/webhook/maqloc-google-ads-*)
  -> Code node do n8n transforma o payload (arquivos deste diretorio)
  -> grava na tabela metricas_google_ads do Supabase
  -> Worker sincroniza do Supabase para o D1 (worker/src/supabaseLeads.js, mapGoogleMetric)
```

## Arquivos

- `code-diario.js` - roda todo dia, dados de ontem.
- `code-semanal.js` - agrega os ultimos 7 dias.
- `code-mensal.js` - agrega os ultimos 30 dias.

Os 3 fazem parte do mesmo workflow n8n (branches "Dados de Diario",
"Dados de Semanal", "Dados de Mensal" -> "Roteamento de Periodo"), disparado
pelo mesmo webhook. Nao sao arquivos executados por este repositorio -
precisam ser colados manualmente no editor de Code node do n8n quando
alterados.

## O que falta documentar aqui

O Google Apps Script que roda **dentro da conta do Google Ads** e gera o
payload original (`body.campaigns[].stats`) ainda nao esta versionado - so
o resultado dele (o JSON recebido pelo webhook) e conhecido. Se for
localizado, deve entrar neste diretorio como `apps-script-google-ads.js`
para fechar o rastreamento ponta a ponta.

## Payload esperado pelo webhook

```json
{
  "body": {
    "campaigns": [
      {
        "accountName": "Maqloc",
        "accountId": "939-506-4456",
        "name": "Nome da campanha",
        "isEnabled": true,
        "type": "PERFORMANCE_MAX | SEARCH | DISPLAY",
        "stats": {
          "averageCpc": 0,
          "averageCpm": 0,
          "ctr": 0,
          "averageCpv": 0,
          "conversions": 0,
          "clicks": 0,
          "cost": 0,
          "impressions": 0
        }
      }
    ]
  }
}
```

## Coluna `impressoes` no Supabase

O campo `stats.impressions` sempre existiu no payload, mas os 3 Code nodes
nunca extraiam nem repassavam esse valor - por isso a tabela
`metricas_google_ads` nunca teve dado de impressoes/CTR do Google Ads no
dashboard. Corrigido em 2026-07-09: os 3 arquivos deste diretorio agora
extraem `impressoes_num`, e a coluna `impressoes` foi adicionada na tabela
via `ALTER TABLE metricas_google_ads ADD COLUMN IF NOT EXISTS impressoes
numeric DEFAULT 0;`. O node "Adiciona Metricas" (e equivalentes) do n8n
precisa mapear `impressoes` -> `{{ $json.impressoes_num }}` para o valor
chegar ao Supabase.

`worker/src/supabaseLeads.js` (`mapGoogleMetric`) ja le `row.impressoes` -
nao precisa de nenhuma mudanca de codigo quando esse dado comecar a chegar.

## Por que nao existe integracao direta (Etapa 4.4 do plano de auditoria)

Foi avaliado fazer a integracao direta com a Google Ads API (paridade com o
Meta Ads), mas o requisito de aprovacao de developer token da Google e uma
barreira externa ao projeto, nao um problema de codigo. Esse pipeline via
Apps Script + webhook e a alternativa viavel enquanto isso nao muda.
