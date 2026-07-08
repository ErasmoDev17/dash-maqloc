import { describe, expect, it } from 'vitest';
import { classifyChannel, normalizeLead, normalizeMetric } from './repository.js';

describe('normalizeLead', () => {
  it('normaliza telefone de 11 digitos adicionando o DDI 55', () => {
    const lead = normalizeLead({ telefone: '11987654321', origem: 'meta' });
    expect(lead.telefone).toBe('5511987654321');
  });

  it('nao duplica o DDI se o telefone ja comecar com 55', () => {
    const lead = normalizeLead({ telefone: '5511987654321', origem: 'meta' });
    expect(lead.telefone).toBe('5511987654321');
  });

  it('usa origem "organico" como padrao quando nao informado', () => {
    const lead = normalizeLead({ telefone: '11987654321' });
    expect(lead.origem).toBe('organico');
    expect(lead.origem_detalhe).toBe('WhatsApp');
  });

  it('extrai o external_id da primeira fonte disponivel na ordem de prioridade', () => {
    const lead = normalizeLead({ telefone: '119', message_id: 'msg-1', chatwoot_conversation_id: 'conv-2' });
    expect(lead.external_id).toBe('msg-1');
  });

  it('retorna external_id nulo quando nenhuma fonte esta presente', () => {
    const lead = normalizeLead({ telefone: '119' });
    expect(lead.external_id).toBeNull();
  });

  it('marca responded como true a partir de "respondido" (variante em portugues)', () => {
    const lead = normalizeLead({ telefone: '119', respondido: true });
    expect(lead.responded).toBe(true);
  });
});

describe('normalizeMetric', () => {
  it('normaliza platform a partir de variantes (facebook/instagram -> meta)', () => {
    expect(normalizeMetric({ platform: 'facebook' }).platform).toBe('meta');
    expect(normalizeMetric({ platform: 'instagram' }).platform).toBe('meta');
    expect(normalizeMetric({ platform: 'google' }).platform).toBe('google');
  });

  // BUG CONHECIDO (item 3.3 do plano): normalizeMetric usa Number() puro, sem tratar
  // virgula decimal como o toNumber() usado em metaAds.js/supabaseLeads.js. Numeros no
  // formato brasileiro ("1234,56") viram NaN aqui. Documentado, correcao fica pra Etapa 3.
  it('NAO trata numeros com virgula decimal (bug conhecido, ver item 3.3 do plano)', () => {
    const metric = normalizeMetric({ platform: 'google', spend: '1234,56' });
    expect(metric.spend).toBeNaN();
  });

  it('calcula cpc/cpm/ctr quando nao informados diretamente', () => {
    const metric = normalizeMetric({ platform: 'meta', spend: 100, clicks: 50, impressions: 1000 });
    expect(metric.cpc).toBeCloseTo(2);
    expect(metric.cpm).toBeCloseTo(100);
    expect(metric.ctr).toBeCloseTo(5);
  });

  it('trunca a data para os primeiros 10 caracteres (YYYY-MM-DD)', () => {
    const metric = normalizeMetric({ platform: 'meta', date: '2026-07-08T00:00:00.000Z' });
    expect(metric.date).toBe('2026-07-08');
  });
});

describe('classifyChannel', () => {
  it('classifica como google quando o texto menciona google', () => {
    expect(classifyChannel('organico', null, { utm_source: 'google' })).toBe('google');
  });

  it('classifica como meta quando o texto menciona facebook ou meta', () => {
    expect(classifyChannel('meta', null, {})).toBe('meta');
    expect(classifyChannel('organico', null, { source: 'facebook' })).toBe('meta');
  });

  it('classifica como instagram quando mencionado', () => {
    expect(classifyChannel('organico', null, { inboxName: 'Instagram Direct' })).toBe('instagram');
  });

  it('classifica como site quando mencionado', () => {
    expect(classifyChannel('organico', null, { channel: 'website chat' })).toBe('site');
  });

  it('cai para whatsapp quando nada mais bate (padrao)', () => {
    expect(classifyChannel('organico', null, {})).toBe('whatsapp');
  });
});
