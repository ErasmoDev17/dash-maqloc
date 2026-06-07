# Mapeamento de Metricas Meta Ads para o Dashboard Maqloc

Este documento organiza quais metricas podem vir direto da Meta Marketing API, quais devem ser calculadas no Worker e quais dependem de CRM, Pixel ou Conversions API.

## 1. Estrutura de Consulta Recomendada

Endpoint usado pelo Worker:

```text
GET /{META_AD_ACCOUNT_ID}/insights
```

Parametros recomendados:

```text
level=ad
time_increment=1
time_range={"since":"YYYY-MM-DD","until":"YYYY-MM-DD"}
fields=...
```

Niveis possiveis:

| Nivel | Uso no dashboard |
|---|---|
| `account` | Resumo geral da conta |
| `campaign` | Performance por campanha |
| `adset` | Performance por conjunto/publico |
| `ad` | Top anuncios, criativos e leads por anuncio |

Hoje o Dash-Maqloc usa `level=ad`, que e o melhor para detalhar campanha, conjunto e anuncio.

## 2. Metricas Basicas de Midia

| KPI / Campo | Campo Meta API | Campo D1 atual | Status | Observacao |
|---|---|---|---|---|
| Plataforma | fixo `meta` | `platform` | Ja existe | Identifica origem dos dados |
| Data | `date_start` | `date` | Ja existe | Base dos filtros do dashboard |
| Campanha ID | `campaign_id` | `campaign_id` | Ja existe | Chave para evitar duplicidade |
| Campanha | `campaign_name` | `campaign_name` | Ja existe | Nome visivel no dashboard |
| Conjunto ID | `adset_id` | `adset_id` | Ja existe | Publico/conjunto |
| Conjunto | `adset_name` | `adset_name` | Ja existe | Nome do conjunto |
| Anuncio ID | `ad_id` | `ad_id` | Ja existe | Criativo/anuncio |
| Anuncio | `ad_name` | `ad_name` | Ja existe | Nome do anuncio |
| Impressoes | `impressions` | `impressions` | Ja existe | Funil e volume |
| Alcance | `reach` | novo campo ou `raw_payload` | Recomendado | Pessoas unicas alcançadas |
| Frequencia | `frequency` | novo campo ou calculado | Recomendado | Media de vezes por pessoa |
| Valor usado | `spend` | `spend` | Ja existe | Exibir como **Valor Usado** |

## 3. Metricas de Clique e Trafego

| KPI / Campo | Campo Meta API | Campo D1 atual | Status | Observacao |
|---|---|---|---|---|
| Cliques totais | `clicks` | `clicks` | Parcial | Inclui varios tipos de clique |
| Cliques no link | `inline_link_clicks` | `clicks` | Ja usado | Melhor para campanhas com destino externo/WhatsApp |
| CTR geral | `ctr` | `ctr` | Ja existe | CTR de todos os cliques |
| CTR link | `inline_link_click_ctr` | `ctr` | Ja usado | Mais util para anuncios de mensagem |
| CPC | `cpc` | `cpc` | Ja existe | Pode vir da Meta ou ser calculado |
| CPM | `cpm` | novo campo ou calculado | Recomendado | `spend / impressions * 1000` |
| Custo por 1.000 pessoas alcancadas | `cpp` | novo campo | Opcional | Util para topo de funil |

## 4. Metricas de Conversa, Lead e WhatsApp

A Meta retorna eventos em arrays como `actions` e, em alguns casos, `cost_per_action_type`.

| KPI / Campo | Campo Meta API | Action types possiveis | Campo D1 atual | Status |
|---|---|---|---|---|
| Conversas iniciadas | `actions` | `onsite_conversion.messaging_conversation_started_7d`, `messaging_conversation_started_7d` | `conversions` | Ja usado |
| Primeira resposta/mensagem | `actions` | `onsite_conversion.messaging_first_reply` | `conversions` | Ja usado |
| Leads Meta | `actions` | `lead`, `onsite_conversion.lead_grouped` | `conversions` | Ja usado |
| Custo por conversa | `cost_per_action_type` ou calculado | mesmos action types acima | calculado como CPL/CPA | Recomendado |
| Leads reais no WhatsApp | Chatwoot/D1 leads | origem `meta` | `leads` | Ja existe, depende do fluxo |

Para Maqloc, o KPI principal de campanhas de mensagem deve ser:

```text
Conversas WhatsApp = actions de mensagem da Meta + leads confirmados no Chatwoot/D1
```

Mas para tomada de decisao, o dashboard deve mostrar os dois quando possivel:

| Metrica | Fonte | Motivo |
|---|---|---|
| Conversas Meta | Meta Ads | Mostra resultado atribuido pela plataforma |
| Leads WhatsApp | Chatwoot/D1 | Mostra contato real recebido no atendimento |

## 5. Receita, Valor Usado e ROAS

| KPI / Campo | Campo Meta API | Campo D1 atual | Status | Observacao |
|---|---|---|---|---|
| Valor usado | `spend` | `spend` | Ja existe | Substitui o card antigo Receita |
| Valor de compra | `action_values` | `revenue` | Condicional | So vem se Pixel/CAPI enviar valor |
| ROAS de compra | `purchase_roas` | `roas` | Preparado | So vem se houver evento de compra/valor |
| ROAS site | `website_purchase_roas` | `roas` | Preparado | Alternativa comum para compra no site |
| Receita real CRM | Chatwoot/CRM/manual | `revenue` ou nova tabela | Futuro | Melhor para locacao/servicos |

Regra recomendada para o Dash-Maqloc:

```text
ROAS Meta = purchase_roas ou website_purchase_roas, quando a Meta retornar
ROAS Real = receita confirmada no CRM / valor usado
```

Como campanhas de mensagem nem sempre possuem evento de compra com valor, o ROAS pode ficar `0,00` na Meta mesmo com leads bons. Para Maqloc, o ROAS mais confiavel tende a vir do CRM: lead convertido, valor da locacao e status comercial.

## 6. Metricas de Qualidade Comercial

Estas nao vem completas da Meta Ads. Devem vir do Chatwoot, CRM ou fluxo n8n.

| KPI | Fonte | Campo sugerido | Observacao |
|---|---|---|---|
| Leads qualificados | Chatwoot/n8n | `status = qualificado` | Etapa do funil |
| Agendamentos | Chatwoot/n8n | `status = agendado` | Etapa comercial |
| Convertidos | Chatwoot/n8n | `status = convertido` | Venda/locacao fechada |
| Valor da locacao | CRM/n8n | `deal_value` ou `revenue` | Base do ROAS real |
| Tempo de resposta | Chatwoot | novo campo | Atendimento impacta conversao |
| Responsavel | Chatwoot | `assigneeName` | Performance por atendente |
| Etiquetas | Chatwoot | `labels` | Origem, status e campanha |

## 7. Novos Campos Recomendados no D1

A tabela `campaign_metrics` atual ja suporta a maioria dos KPIs principais. Para evoluir, recomendo adicionar depois:

```sql
ALTER TABLE campaign_metrics ADD COLUMN reach INTEGER NOT NULL DEFAULT 0;
ALTER TABLE campaign_metrics ADD COLUMN frequency REAL NOT NULL DEFAULT 0;
ALTER TABLE campaign_metrics ADD COLUMN cpm REAL NOT NULL DEFAULT 0;
ALTER TABLE campaign_metrics ADD COLUMN cost_per_result REAL NOT NULL DEFAULT 0;
ALTER TABLE campaign_metrics ADD COLUMN result_type TEXT;
```

Para receita real comercial, recomendo criar uma tabela separada futuramente:

```sql
CREATE TABLE lead_revenue (
  id TEXT PRIMARY KEY,
  lead_id TEXT NOT NULL,
  platform TEXT NOT NULL,
  campaign_id TEXT,
  adset_id TEXT,
  ad_id TEXT,
  value REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pendente',
  closed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

## 8. Priorizacao para o Proximo Passo

### Prioridade 1 - Ja usar no dashboard

- Valor usado (`spend`)
- Impressoes
- Cliques no link
- Conversas Meta
- Leads WhatsApp reais
- CPL
- CTR
- CPC
- Top campanhas/conjuntos/anuncios

### Prioridade 2 - Adicionar na proxima evolucao

- Alcance (`reach`)
- Frequencia (`frequency`)
- CPM (`cpm`)
- Custo por conversa via `cost_per_action_type`
- Resultado principal via `actions`

### Prioridade 3 - ROAS real para Maqloc

- Criar campo/tabela para valor de locacao
- Atualizar lead como convertido no CRM
- Calcular `ROAS Real = valor fechado / valor usado`
- Separar ROAS Meta de ROAS Real

## 9. Observacao Importante Sobre ROAS

Se a Meta API nao retornar `purchase_roas`, `website_purchase_roas` ou `action_values` com valor de compra, o dashboard nao consegue mostrar ROAS Meta real. Isso nao e erro do dashboard: significa que a conta/campanha nao tem receita atribuida pela Meta naquele periodo ou naquele nivel de quebra.

Para campanhas de mensagem/WhatsApp, o caminho mais confiavel e calcular ROAS pelo CRM:

```text
Valor fechado no atendimento / valor usado em anuncios
```