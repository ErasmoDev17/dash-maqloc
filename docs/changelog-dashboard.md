# Changelog do Dashboard

Historico das mudancas e melhorias feitas no dashboard, mais recente primeiro.
Cada item referencia o commit correspondente na branch `main`.

## 2026-07-17

### Performance e erro 1102 do Worker

- **Atualizacao automatica de 7s para 60s**: o polling do dashboard e o cache
  do Worker (`DASHBOARD_CACHE_TTL_MS`) passaram de 7s para 60s. O botao de
  atualizar continua fazendo refresh imediato e, apos uma sincronizacao
  manual, o dashboard recarrega sozinho.
- **Menos CPU por requisicao no `GET /api/dashboard`**: `findLeads` devolve
  as linhas cruas do D1 e o `mapLeadRow` (que parseia o `raw_payload` de
  cada lead) roda apenas nas fatias retornadas ao frontend (ate ~133 linhas)
  em vez de todos os leads do periodo. As agregacoes (summary, funil por
  canal) usam somente colunas reais da tabela.
- Contexto: com periodos personalizados longos (ex.: 3,5 meses na
  ressincronizacao), o dashboard estourava o limite de CPU da Cloudflare
  (erro 1102, "Worker exceeded resource limits"), exibido como "A
  sincronizacao ficou pesada para o Worker". A sincronizacao em si concluia;
  o erro vinha do carregamento do dashboard no periodo longo.

## 2026-07-13 e 2026-07-14

### Dashboard (Visao Geral)

- **Funil de leads por canal** (`4e82d64`, `d3d4ebd`): nova secao no topo da
  pagina com a jornada dos leads no periodo selecionado:
  - 4 KPIs: **Leads Recebidos** (todos os leads que chegaram), **Iniciaram
    Conversa** (lead com conversa localizada no Chatwoot, casada pelo
    telefone), **Em Atendimento** (status atendido, qualificado ou agendado)
    e **Fecharam** (status convertido).
  - Grafico de barras agrupadas por canal de entrada (Meta Ads, Google Ads,
    Organico, Instagram, Site) em cada etapa.
  - Tabela com uma coluna por canal e linha por etapa, com total geral.
  - No Worker, `buildLeadFunnel` (worker/src/metrics.js) agrega os leads por
    canal x etapa; `getChatwootPhoneKeys` (worker/src/index.js) busca os
    telefones das conversas do Chatwoot com cache de 60s. Se o Chatwoot
    estiver indisponivel, o dashboard continua funcionando e a coluna
    "Iniciaram" fica zerada ate ele voltar.
  - Importante para a operacao: "Em Atendimento" e "Fecharam" dependem da
    equipe atualizar o status dos leads no proprio dashboard.
- **Secoes enxugadas** (`5d3d35e`, `e2be24b`): removidas do Dashboard as
  secoes Top 10 Meta Ads, Top 10 Google Ads, Contatos Recentes e Leads
  Organicos - esses dados ja existem nas paginas Meta Ads, Google Ads e
  Leads Organicos.
- **Alinhamento visual** (`3aff5e0`, `e09dd27`): todas as linhas do Dashboard
  passaram a usar duas colunas iguais (50/50), com a divisoria vertical
  alinhada de cima a baixo com a linha entre os cards de KPI.

### Paginas Meta Ads e Google Ads

- **Cards de KPI compactos** (`6ad6dc5`): variante `compact` no componente
  KpiCard (padding, fontes e anel menores) e grid com ate 6 colunas em telas
  largas. A pagina CRM mantem os cards no tamanho original.
- **Subtitulos** (`3f7a211`): as duas paginas passaram a usar o subtitulo
  "Leads e Metricas".
- **KPIs de trafego reordenados + Cliques** (`62da06a`): nova ordem
  Impressoes, Alcance, Cliques (metrica nova na tela; o dado ja existia no
  backend), CPC, CPM, CTR, Frequencia.
- **Custo por Conversas** (`c611851` Meta, `40e84ec` Google): na secao
  WhatsApp e Leads, o card Custo por Conversas (valor usado / conversas
  iniciadas) substituiu Leads Meta / Leads Google. Sequencia nas duas
  paginas: Conversas Iniciadas, Custo por Conversas, Leads Chatwoot. Para a
  plataforma Google, Conversas Iniciadas usa o total da coluna `conversoes`
  de `metricas_google_ads`.
- **Top 10 Meta Ads** (`2a47746`): colunas de metricas trocadas para
  Impressoes, Alcance, Cliques, Custo por Cliques, Conversas e Custo por
  Conversas (antes CTR, CPC, CPL, Conversas, ROAS). O Worker passou a enviar
  impressions/reach/clicks por anuncio em `buildTopAds`.
- **Top 10 Google Ads** (`0757879`): removida a coluna Objetivo de Campanha.
- **Link do Chatwoot na coluna Conversa** (`2a47746` Meta, `0757879` Google):
  a coluna Conversa das tabelas de leads abre a conversa no Chatwoot. Como os
  leads do Supabase so trazem o link do WhatsApp (`link_whatsapp`), o
  frontend busca as conversas do Chatwoot (mesma API segura do CRM) e casa o
  telefone do lead com o contato da conversa - helper `phoneKeyBR` em
  `shared/phone.js`, que ignora o nono digito do celular. Sem
  correspondencia, mantem o link do WhatsApp como fallback.

### Nova pagina Leads Organicos

- **Criacao** (`ba56ece`, `dd15899`): pagina no menu lateral entre Google Ads
  e CRM, para leads do WhatsApp direto e do link da bio do Instagram
  (subtitulo "Contatos Whatsapp").
  - KPIs: Contatos Unicos (telefones distintos), Convertidos, Perdidos e
    Receita (valor de venda fechado no Chatwoot).
  - Tabela "Leads Whatsapp" com status editavel e link para a conversa no
    Chatwoot, respeitando o filtro de periodo.
  - O backend ja suportava o filtro `platform=organico`; nao houve mudanca de
    Worker.

### Correcoes de dados (auditoria Supabase x D1 x Dashboard)

Auditoria completa em 13/07/2026 cruzando Supabase (fonte), D1 (banco do
dashboard) e a tela. Leads estavam corretos (246 no periodo de 30 dias,
batendo com o Supabase, descontados 4 leads sem telefone descartados por
regra). Dois problemas encontrados e corrigidos (`f60202f` + reparo no D1):

- **Metricas do Google infladas (~76%)**: a tabela `metricas_google_ads` do
  Supabase mistura linhas diarias e agregados semanais/mensais
  (`tipo_periodo`). Os agregados caiam na mesma chave de upsert das linhas
  diarias no D1 e sobrescreviam os valores. Correcao: o sync passou a
  importar somente linhas diarias (`isDailyGoogleMetric` em
  worker/src/supabaseLeads.js); 26 linhas semanais foram removidas do D1.
  Recomendacao registrada: o fluxo do n8n deve gravar apenas metricas
  diarias nessa tabela.
- **Leads do WhatsApp Web classificados como "Site"**: o campo `souce` de
  `lead_organico` guarda o dispositivo (android/ios/web) e era usado na
  classificacao de canal - 44 leads (175 no historico todo) do WhatsApp Web
  caiam no canal Site. Correcao: `mapOrganicLead` ignora o dispositivo; 175
  leads foram reclassificados para o canal Organico no D1.
- Observacao em aberto: o canal Instagram so passa a ser detectado quando o
  n8n gravar a UTM da bio em `conversionSouce` na tabela `lead_organico` (na
  auditoria, o campo estava nulo em 100% dos leads dos ultimos 30 dias).

### Infra e tooling

- **Typecheck funcional com TypeScript 7** (`61b1e28`): `jsconfig.json`
  renomeado para `tsconfig.json` - o compilador nativo do TS 7 nao descobre
  `jsconfig.json`, e o `npm run typecheck` falhava sem analisar nada. Mesmas
  opcoes de verificacao (checkJs leve).
- **Helper de telefone compartilhado** (`4e82d64`, `1b08d4d`): `phoneKeyBR`
  movido de `src/utils/phone.js` para `shared/phone.js`, usado pelo frontend
  (links do Chatwoot) e pelo Worker (funil de leads).
- Suite de testes: 106 testes (novos testes para o funil por canal, filtro de
  metricas diarias e classificacao de leads organicos).
