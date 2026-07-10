// n8n Code node - branch "Dados de Diario" do workflow de relatorio Google Ads.
// Recebe o payload do webhook (Google Apps Script -> webhooks.zyra.dev.br) e
// transforma cada campanha numa linha para a planilha/Supabase.
// Roda todo dia, sempre com os dados de ontem.

// 1. Acessa a lista de campanhas
const campanhas = $json.body.campaigns;

// 2. Define data de ontem (Fuso Brasil)
const hoje = new Date();
const timezone = 'America/Sao_Paulo';
const ontem = new Date(hoje);
ontem.setDate(hoje.getDate() - 1);

// Formato BR
const dataBR = ontem.toLocaleDateString('pt-BR', { timeZone: timezone });

// Formato ISO
const dataISO = ontem.toISOString().split('T')[0];

// 3. Transforma cada campanha
return campanhas.map(c => {

  const custo = Number(c.stats.cost) || 0;
  const cliques = Number(c.stats.clicks) || 0;
  const conversoes = Number(c.stats.conversions) || 0;
  const impressoes = Number(c.stats.impressions) || 0;

  const cpc = cliques > 0 ? custo / cliques : 0;
  const cpa = conversoes > 0 ? custo / conversoes : 0;
  const taxaConv = cliques > 0 ? (conversoes / cliques) * 100 : 0;

  return {
    json: {
      accountName: c.accountName,
      accountId: c.accountId,
      "Data Inicio": dataBR,
      "Data Fim": dataBR,
      data_iso: dataISO,
      Periodo: "Ontem",
      name_campanha: c.name,
      type_campanha: c.type,
      valor_num: custo,
      cliques_num: cliques,
      cpc_num: cpc,
      conv_num: conversoes,
      cpa_num: cpa,
      taxa_num: taxaConv,
      impressoes_num: impressoes,
      "Valor Usado (R$)": custo.toFixed(2).replace('.', ','),
      "Cliques": cliques,
      "Custo por Clique (R$)": cpc.toFixed(2).replace('.', ','),
      "Conversões": conversoes,
      "Custo por Conversão (R$)": cpa.toFixed(2).replace('.', ','),
      "Taxa de Conversão": taxaConv.toFixed(2).replace('.', ',') + '%',
      "Impressões": impressoes
    }
  };
});
