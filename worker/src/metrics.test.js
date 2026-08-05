import { describe, expect, it } from 'vitest';
import { buildCrmMetrics, buildEvolution, buildFunnel, buildLeadFunnel, buildTopAds, calculateSummary, getActionValue, getDateRange } from './metrics.js';
import { phoneKeyBR } from '../../shared/phone.js';
import { dateOnlyDaysAgo, todayDateOnly } from '../../shared/date.js';

describe('getDateRange', () => {
  it('today cobre um unico dia (hoje)', () => {
    const range = getDateRange({ period: 'today' });
    expect(range).toEqual({ start: todayDateOnly(), end: todayDateOnly() });
  });

  it('yesterday cobre um unico dia (ontem)', () => {
    const range = getDateRange({ period: 'yesterday' });
    const yesterday = dateOnlyDaysAgo(1);
    expect(range).toEqual({ start: yesterday, end: yesterday });
  });

  it('7d cobre os ultimos 7 dias (hoje inclusive)', () => {
    const range = getDateRange({ period: '7d' });
    expect(range).toEqual({ start: dateOnlyDaysAgo(6), end: todayDateOnly() });
  });

  it('30d cobre os ultimos 30 dias (hoje inclusive)', () => {
    const range = getDateRange({ period: '30d' });
    expect(range).toEqual({ start: dateOnlyDaysAgo(29), end: todayDateOnly() });
  });

  it('custom usa as datas informadas diretamente', () => {
    const range = getDateRange({ period: 'custom', startDate: '2026-01-01', endDate: '2026-01-15' });
    expect(range).toEqual({ start: '2026-01-01', end: '2026-01-15' });
  });
});

describe('getActionValue', () => {
  it('soma os valores das actions que batem com os tipos informados', () => {
    const actions = [
      { action_type: 'lead', value: '3' },
      { action_type: 'onsite_conversion.lead_grouped', value: '2' },
      { action_type: 'ignorado', value: '100' }
    ];
    expect(getActionValue(actions, ['lead', 'onsite_conversion.lead_grouped'])).toBe(5);
  });

  it('retorna 0 quando actions nao e um array', () => {
    expect(getActionValue(undefined, ['lead'])).toBe(0);
    expect(getActionValue(null, ['lead'])).toBe(0);
  });
});

describe('calculateSummary', () => {
  it('agrega spend/impressions/clicks e calcula CTR/CPC/CPM', () => {
    const metrics = [
      { spend: 100, impressions: 1000, clicks: 50, reach: 500, conversions: 5, meta_conversations: 0, meta_leads: 0, revenue: 0, roas: 0 },
      { spend: 50, impressions: 500, clicks: 25, reach: 250, conversions: 2, meta_conversations: 0, meta_leads: 0, revenue: 0, roas: 0 }
    ];
    const summary = calculateSummary(metrics, []);

    expect(summary.spend).toBe(150);
    expect(summary.impressions).toBe(1500);
    expect(summary.clicks).toBe(75);
    expect(summary.ctr).toBeCloseTo((75 / 1500) * 100);
    expect(summary.cpc).toBeCloseTo(150 / 75);
    expect(summary.cpm).toBeCloseTo((150 / 1500) * 1000);
  });

  it('metaConversations e metaLeads caem para conversions quando nao ha actions do Meta (ex.: Google Ads)', () => {
    const metrics = [{ spend: 40, impressions: 500, clicks: 20, reach: 0, conversions: 6, meta_conversations: 0, meta_leads: 0, revenue: 0, roas: 0 }];
    const summary = calculateSummary(metrics, []);

    expect(summary.metaConversations).toBe(6);
    expect(summary.metaLeads).toBe(6);
  });

  it('usa leadsChatwoot (telefones distintos) como base do CPL quando disponivel', () => {
    const metrics = [{ spend: 100, impressions: 0, clicks: 0, reach: 0, conversions: 0, meta_conversations: 0, meta_leads: 0, revenue: 0, roas: 0 }];
    const leads = [{ id: 1, telefone: '5511999999999' }, { id: 2, telefone: '5511988888888' }];
    const summary = calculateSummary(metrics, leads);

    expect(summary.leadsChatwoot).toBe(2);
    expect(summary.cpl).toBe(50);
  });

  it('nao conta o mesmo telefone duas vezes quando o cliente aparece em mais de uma origem (item 4.1)', () => {
    const metrics = [{ spend: 100, impressions: 0, clicks: 0, reach: 0, conversions: 0, meta_conversations: 0, meta_leads: 0, revenue: 0, roas: 0 }];
    const leads = [
      { id: 1, telefone: '5511999999999', origem: 'meta' },
      { id: 2, telefone: '5511999999999', origem: 'organico' }
    ];
    const summary = calculateSummary(metrics, leads);

    expect(summary.leadsChatwoot).toBe(1);
    expect(summary.cpl).toBe(100);
  });

  it('roasReal e a razao entre receita e gasto', () => {
    const metrics = [{ spend: 200, impressions: 0, clicks: 0, reach: 0, conversions: 0, meta_conversations: 0, meta_leads: 0, revenue: 600, roas: 0 }];
    const summary = calculateSummary(metrics, []);
    expect(summary.roasReal).toBe(3);
  });

  it('soma valor_venda dos leads (Chatwoot, item 4.2) a receita total', () => {
    const metrics = [{ spend: 100, impressions: 0, clicks: 0, reach: 0, conversions: 0, meta_conversations: 0, meta_leads: 0, revenue: 0, roas: 0 }];
    const leads = [
      { id: 1, telefone: '5511999999999', valor_venda: 300 },
      { id: 2, telefone: '5511988888888', valor_venda: 200 }
    ];
    const summary = calculateSummary(metrics, leads);

    expect(summary.revenue).toBe(500);
    expect(summary.roasReal).toBe(5);
  });

  it('nao soma o mesmo valor_venda duas vezes quando o telefone aparece em mais de uma linha', () => {
    const metrics = [{ spend: 100, impressions: 0, clicks: 0, reach: 0, conversions: 0, meta_conversations: 0, meta_leads: 0, revenue: 0, roas: 0 }];
    const leads = [
      { id: 1, telefone: '5511999999999', origem: 'meta', valor_venda: 300 },
      { id: 2, telefone: '5511999999999', origem: 'organico', valor_venda: 300 }
    ];
    const summary = calculateSummary(metrics, leads);

    expect(summary.revenue).toBe(300);
  });
});

describe('buildEvolution', () => {
  it('agrupa por data e ordena cronologicamente', () => {
    const metrics = [
      { date: '2026-07-02', spend: 100, conversions: 2, roas: 2 },
      { date: '2026-07-01', spend: 50, conversions: 1, roas: 1 },
      { date: '2026-07-01', spend: 50, conversions: 1, roas: 1 }
    ];
    const evolution = buildEvolution(metrics);

    expect(evolution.map((e) => e.date)).toEqual(['07-01', '07-02']);
    expect(evolution[0].conversas).toBe(2);
    expect(evolution[0].cpa).toBe(50);
  });
});

describe('buildFunnel', () => {
  it('separa metricas de meta e google por estagio do funil', () => {
    const metrics = [
      { platform: 'meta', impressions: 1000, reach: 500, clicks: 50, conversions: 5, meta_conversations: 4 },
      { platform: 'google', impressions: 800, reach: 400, clicks: 30, conversions: 3, meta_conversations: 0 }
    ];
    const funnel = buildFunnel(metrics);

    const conversas = funnel.find((f) => f.stage === 'Conversas');
    expect(conversas.meta).toBe(4);
    expect(conversas.google).toBe(3);
  });

  it('retorna as etapas na ordem Impressoes, Alcance, Cliques, Conversas, Custo por Conversas com o total somado', () => {
    const metrics = [
      { platform: 'meta', impressions: 1000, reach: 500, clicks: 50, conversions: 5 },
      { platform: 'google', impressions: 800, reach: 400, clicks: 30, conversions: 3 }
    ];
    const funnel = buildFunnel(metrics);

    expect(funnel.map((f) => f.stage)).toEqual(['Impressoes', 'Alcance', 'Cliques', 'Conversas', 'Custo por Conversas']);
    expect(funnel.find((f) => f.stage === 'Impressoes').total).toBe(1800);
    expect(funnel.find((f) => f.stage === 'Alcance').total).toBe(900);
  });

  it('calcula o custo por conversas por plataforma (gasto / conversoes) e marca isCurrency', () => {
    const metrics = [
      { platform: 'meta', spend: 100, conversions: 5 },
      { platform: 'google', spend: 60, conversions: 3 }
    ];
    const funnel = buildFunnel(metrics);
    const custoPorConversas = funnel.find((f) => f.stage === 'Custo por Conversas');

    expect(custoPorConversas.meta).toBe(20);
    expect(custoPorConversas.google).toBe(20);
    expect(custoPorConversas.total).toBeCloseTo(20);
    expect(custoPorConversas.isCurrency).toBe(true);
  });

  it('nao divide por zero quando nao ha conversoes', () => {
    const metrics = [{ platform: 'meta', spend: 100, conversions: 0 }];
    const funnel = buildFunnel(metrics);
    const custoPorConversas = funnel.find((f) => f.stage === 'Custo por Conversas');

    expect(custoPorConversas.meta).toBe(0);
    expect(custoPorConversas.total).toBe(0);
  });
});

describe('buildTopAds', () => {
  it('filtra por plataforma, calcula CPL e ordena por conversas', () => {
    const metrics = [
      { platform: 'meta', campaign_name: 'A', spend: 100, conversions: 2, ctr: 1, cpc: 1, roas: 1 },
      { platform: 'meta', campaign_name: 'B', spend: 50, conversions: 5, ctr: 2, cpc: 2, roas: 2 },
      { platform: 'google', campaign_name: 'C', spend: 10, conversions: 10, ctr: 1, cpc: 1, roas: 1 }
    ];
    const topAds = buildTopAds(metrics, 'meta');

    expect(topAds).toHaveLength(2);
    expect(topAds[0].campaign).toBe('B');
    expect(topAds[0].cpl).toBe(10);
  });
});

describe('buildLeadFunnel', () => {
  it('conta chegaram/em atendimento/fechados por canal', () => {
    const leads = [
      { channel: 'meta', telefone: '5511987654321', status: 'novo' },
      { channel: 'meta', telefone: '5511987654322', status: 'atendido' },
      { channel: 'google', telefone: '5511987654323', status: 'convertido' },
      { channel: 'whatsapp', telefone: '5511987654324', status: 'qualificado' },
      { channel: 'instagram', telefone: '5511987654325', status: 'agendado' }
    ];
    const funnel = buildLeadFunnel(leads);
    const meta = funnel.find((row) => row.channel === 'meta');
    const google = funnel.find((row) => row.channel === 'google');
    const whatsapp = funnel.find((row) => row.channel === 'whatsapp');
    const instagram = funnel.find((row) => row.channel === 'instagram');

    expect(meta).toEqual({ channel: 'meta', arrived: 2, started: 0, inService: 1, closed: 0 });
    expect(google.closed).toBe(1);
    expect(whatsapp.inService).toBe(1);
    expect(instagram.inService).toBe(1);
  });

  it('conta iniciaram conversa casando o telefone com o Chatwoot, ignorando o nono digito', () => {
    const leads = [
      { channel: 'meta', telefone: '558898738529', status: 'novo' },
      { channel: 'meta', telefone: '5511987654321', status: 'novo' }
    ];
    const chatwootPhoneKeys = new Set([phoneKeyBR('+5588998738529')]);
    const funnel = buildLeadFunnel(leads, chatwootPhoneKeys);
    const meta = funnel.find((row) => row.channel === 'meta');

    expect(meta.arrived).toBe(2);
    expect(meta.started).toBe(1);
  });

  it('classifica canal desconhecido como whatsapp', () => {
    const funnel = buildLeadFunnel([{ channel: 'outro', telefone: '5511987654321', status: 'novo' }]);
    const whatsapp = funnel.find((row) => row.channel === 'whatsapp');

    expect(whatsapp.arrived).toBe(1);
  });
});

describe('buildCrmMetrics', () => {
  it('conta qualificados como qualificado, agendado ou convertido', () => {
    const leads = [
      { status: 'novo', telefone: '1' },
      { status: 'atendido', telefone: '2' },
      { status: 'qualificado', telefone: '3' },
      { status: 'agendado', telefone: '4' },
      { status: 'convertido', telefone: '5' },
      { status: 'perdido', telefone: '6' }
    ];
    const crm = buildCrmMetrics(leads, 300);

    expect(crm.qualifiedCount).toBe(3);
    expect(crm.cplq).toBeCloseTo(100);
  });

  it('soma receita apenas dos negocios ganhos (convertido), 1x por telefone distinto', () => {
    const leads = [
      { status: 'convertido', telefone: '111', valor_venda: 500 },
      { status: 'convertido', telefone: '111', valor_venda: 999 },
      { status: 'convertido', telefone: '222', valor_venda: 300 },
      { status: 'perdido', telefone: '333', valor_venda: 700 }
    ];
    const crm = buildCrmMetrics(leads, 200);

    expect(crm.revenue).toBe(800);
  });

  it('calcula roi como (receita - investimento) / investimento', () => {
    const leads = [{ status: 'convertido', telefone: '1', valor_venda: 300 }];
    const crm = buildCrmMetrics(leads, 100);

    expect(crm.roi).toBeCloseTo(2);
  });

  it('soma oportunidades em aberto (status ainda nao fechado) e ignora convertido/perdido', () => {
    const leads = [
      { status: 'novo', telefone: '1', valor_venda: 100 },
      { status: 'atendido', telefone: '2', valor_venda: 200 },
      { status: 'qualificado', telefone: '3', valor_venda: 300 },
      { status: 'agendado', telefone: '4', valor_venda: 400 },
      { status: 'convertido', telefone: '5', valor_venda: 500 },
      { status: 'perdido', telefone: '6', valor_venda: 600 }
    ];
    const crm = buildCrmMetrics(leads, 0);

    expect(crm.openValue).toBe(1000);
  });

  it('zera cplq e roi quando nao ha investimento (ex.: Link da Bio)', () => {
    const leads = [
      { status: 'qualificado', telefone: '1' },
      { status: 'convertido', telefone: '2', valor_venda: 500 }
    ];
    const crm = buildCrmMetrics(leads, 0);

    expect(crm.cplq).toBe(0);
    expect(crm.roi).toBe(0);
    expect(crm.revenue).toBe(500);
  });
});
