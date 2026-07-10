// n8n Code node - branch "Dados de Mensal" do workflow de relatorio Google Ads.
// Mesmo payload do code-diario.js, mas agrega os ultimos 30 dias (ontem - 29 dias ate ontem).

// 1. Acessa a lista de campanhas
const campanhas = $json.body.campaigns;
const campanhasValidas = campanhas.filter(c => c.isEnabled && Number(c.stats.cost) > 0);

// 2. Logica de Datas (Fuso de Brasilia)
const hoje = new Date();
const timezone = 'America/Sao_Paulo';

// Data Fim: Ontem
const fim = new Date(hoje);
fim.setDate(hoje.getDate() - 1);
const dataFim = fim.toLocaleDateString('pt-BR', { timeZone: timezone });

// Data Inicio: 30 dias atras (contando a partir de ontem)
const inicio = new Date(fim);
inicio.setDate(fim.getDate() - 29);
const dataInicio = inicio.toLocaleDateString('pt-BR', { timeZone: timezone });

// 3. Mapeia cada campanha
return campanhasValidas.map(campanha => {
  const stats = campanha.stats;
  const gasto = Number(stats.cost) || 0;
  const cliques = Number(stats.clicks) || 0;
  const conversoes = Number(stats.conversions) || 0;
  const impressoes = Number(stats.impressions) || 0;

  const custoPorClique = gasto / (cliques || 1);
  const custoPorConversao = gasto / (conversoes || 1);
  const taxaConversao = cliques > 0 ? (conversoes / cliques) * 100 : 0;

  return {
    json: {
      "Data Inicio": dataInicio,
      "Data Fim": dataFim,
      "Periodo": "Últimos 30 Dias",
      "accountName": campanha.accountName,
      "accountId": campanha.accountId,
      "name": campanha.name,
      "type": campanha.type,
      "Valor Usado (R$)": gasto.toFixed(2).replace(".", ","),
      "Cliques": cliques,
      "Custo por Clique (R$)": custoPorClique.toFixed(2).replace(".", ","),
      "Conversões": conversoes,
      "Custo por Conversão (R$)": custoPorConversao.toFixed(2).replace(".", ","),
      "Taxa de Conversão": taxaConversao.toFixed(2).replace(".", ",") + "%",
      "impressoes_num": impressoes,
      "Impressões": impressoes
    }
  };
});
