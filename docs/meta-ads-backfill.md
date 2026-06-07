# Backfill Meta Ads no D1

Use este guia para popular o historico de metricas Meta Ads no D1 usando a rota direta do Worker.

## Antes de rodar

Confirme que estes secrets existem no Worker da Cloudflare:

```powershell
npx.cmd wrangler secret put META_ACCESS_TOKEN
npx.cmd wrangler secret put META_SYNC_TOKEN
```

Confirme tambem que o `wrangler.jsonc` tem a conta correta:

```text
META_AD_ACCOUNT_ID=act_4411009235891500
```

## Teste com 1 dia

Troque os valores abaixo pelos tokens reais. Nao salve os tokens no GitHub.

```powershell
$BaseUrl = "https://dash-maqloc.zyra.dev.br/api/meta/sync"
$MetaSyncToken = "COLE_SEU_META_SYNC_TOKEN"
$CfClientId = "COLE_SEU_CF_ACCESS_CLIENT_ID"
$CfClientSecret = "COLE_SEU_CF_ACCESS_CLIENT_SECRET"

$Headers = @{
  Authorization = "Bearer $MetaSyncToken"
  "CF-Access-Client-Id" = $CfClientId
  "CF-Access-Client-Secret" = $CfClientSecret
}

Invoke-RestMethod -Method Post -Uri "$BaseUrl?startDate=2026-06-05&endDate=2026-06-05" -Headers $Headers
```

Resposta esperada:

```json
{
  "ok": true,
  "source": "meta",
  "synced": 10,
  "dateRange": { "since": "2026-06-05", "until": "2026-06-05", "days": 1 }
}
```

## Backfill mes a mes

A rota limita cada chamada a 31 dias para evitar erros da Meta API. Para buscar ate 1 ano, rode em blocos mensais.

```powershell
$Ranges = @(
  @{ Start = "2025-06-01"; End = "2025-06-30" },
  @{ Start = "2025-07-01"; End = "2025-07-31" },
  @{ Start = "2025-08-01"; End = "2025-08-31" },
  @{ Start = "2025-09-01"; End = "2025-09-30" },
  @{ Start = "2025-10-01"; End = "2025-10-31" },
  @{ Start = "2025-11-01"; End = "2025-11-30" },
  @{ Start = "2025-12-01"; End = "2025-12-31" },
  @{ Start = "2026-01-01"; End = "2026-01-31" },
  @{ Start = "2026-02-01"; End = "2026-02-28" },
  @{ Start = "2026-03-01"; End = "2026-03-31" },
  @{ Start = "2026-04-01"; End = "2026-04-30" },
  @{ Start = "2026-05-01"; End = "2026-05-31" },
  @{ Start = "2026-06-01"; End = "2026-06-06" }
)

foreach ($Range in $Ranges) {
  $Uri = "$BaseUrl?startDate=$($Range.Start)&endDate=$($Range.End)"
  Write-Host "Sincronizando $($Range.Start) ate $($Range.End)..."
  Invoke-RestMethod -Method Post -Uri $Uri -Headers $Headers
  Start-Sleep -Seconds 2
}
```

## Conferencia

Depois de rodar, abra o dashboard e selecione o periodo importado em Meta Ads. No D1, a tabela populada e:

```text
campaign_metrics
```

A chave de upsert evita duplicidade por:

```text
platform + campaign_id + adset_id + ad_id + keyword + date
```

## Logs de sincronizacao

Para conferir as ultimas execucoes:

```powershell
Invoke-RestMethod -Method Get -Uri "https://dash-maqloc.zyra.dev.br/api/meta/sync/logs?limit=20" -Headers @{
  "CF-Access-Client-Id" = $CfClientId
  "CF-Access-Client-Secret" = $CfClientSecret
}
```

Os logs ficam na tabela `meta_sync_logs`.
