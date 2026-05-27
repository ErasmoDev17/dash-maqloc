import { subDays, formatISO } from 'date-fns';

const platforms = ['meta', 'google'];
const campaigns = {
  meta: ['Locação Munck - WhatsApp', 'Retroescavadeira Região', 'Geradores Obra Rápida'],
  google: ['Aluguel de Equipamentos', 'Locação Maqloc Pesquisa', 'WhatsApp Máquinas']
};

export function mockMetrics() {
  const rows = [];

  for (let day = 13; day >= 0; day -= 1) {
    for (const platform of platforms) {
      campaigns[platform].forEach((campaign, index) => {
        const impressions = 3200 + index * 820 + day * 65;
        const clicks = Math.round(impressions * (platform === 'meta' ? 0.021 + index * 0.003 : 0.034 + index * 0.004));
        const spend = clicks * (platform === 'meta' ? 2.8 + index * 0.45 : 4.2 + index * 0.55);
        const conversions = Math.max(2, Math.round(clicks * (platform === 'meta' ? 0.18 : 0.13)));
        const revenue = conversions * (platform === 'meta' ? 620 + index * 90 : 760 + index * 110);

        rows.push({
          platform,
          campaign_id: `${platform}-camp-${index + 1}`,
          campaign_name: campaign,
          adset_id: `${platform}-group-${index + 1}`,
          adset_name: platform === 'meta' ? `Conjunto ${index + 1}` : null,
          ad_group_name: platform === 'google' ? `Grupo ${index + 1}` : null,
          ad_id: `${platform}-ad-${index + 1}`,
          ad_name: index === 0 ? 'Mensagem direta' : index === 1 ? 'Equipamento em obra' : 'Entrega rápida',
          keyword: platform === 'google' ? ['locação de munck', 'aluguel retroescavadeira', 'gerador para obra'][index] : null,
          impressions,
          clicks,
          spend,
          cpc: spend / clicks,
          ctr: (clicks / impressions) * 100,
          conversions,
          revenue,
          roas: revenue / spend,
          date: formatISO(subDays(new Date(), day), { representation: 'date' })
        });
      });
    }
  }

  return rows;
}

export function mockLeads() {
  return [
    ['Carlos Andrade', '5511999990101', 'meta', 'novo', false],
    ['Marina Souza', '5511988880202', 'google', 'atendido', true],
    ['João Pereira', '5511977770303', 'organico', 'convertido', true],
    ['Renata Lima', '5511966660404', 'meta', 'qualificado', true],
    ['Obras Delta', '5511955550505', 'google', 'agendado', false],
    ['Fernanda Costa', '5511944440606', 'meta', 'novo', false]
  ].map(([nome, telefone, origem, status, responded], index) => ({
    id: `mock-${index + 1}`,
    nome,
    telefone,
    origem,
    status,
    responded,
    chatwoot_conversation_id: 1200 + index,
    chatwoot_url: `https://chatwoot.example.com/app/accounts/1/conversations/${1200 + index}`,
    created_at: subDays(new Date(), index).toISOString()
  }));
}
