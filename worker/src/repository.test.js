import { describe, expect, it } from 'vitest';
import { classifyChannel, eraseLead, mapLeadRow, normalizeLead, normalizeMetric } from './repository.js';

function makeDb({ changes = 1, row = null } = {}) {
  return {
    prepare: (sql) => ({
      bind: (...args) => ({
        run: async () => ({ meta: { changes } }),
        first: async () => row
      }),
      _sql: sql
    })
  };
}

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

  it('trata numeros no formato brasileiro com virgula decimal', () => {
    const metric = normalizeMetric({ platform: 'google', spend: '1234,56' });
    expect(metric.spend).toBeCloseTo(1234.56);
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

describe('mapLeadRow', () => {
  it('nao inclui raw_payload na saida', () => {
    const row = { id: '1', nome: 'Fulano', telefone: '5511999999999', responded: 0, raw_payload: '{"cidade":"Recife"}' };
    const lead = mapLeadRow(row);
    expect(lead.raw_payload).toBeUndefined();
  });

  it('preenche nome/telefone/chatwoot_url a partir do raw_payload quando as colunas estao vazias', () => {
    const row = {
      id: '1',
      nome: null,
      telefone: '',
      chatwoot_url: null,
      responded: 0,
      raw_payload: JSON.stringify({ nome: 'Fulano', telefone: '5511999999999', link_whatsapp: 'https://wa.me/5511999999999' })
    };
    const lead = mapLeadRow(row);
    expect(lead.nome).toBe('Fulano');
    expect(lead.telefone).toBe('5511999999999');
    expect(lead.chatwoot_url).toBe('https://wa.me/5511999999999');
  });

  it('nao sobrescreve colunas ja preenchidas com o conteudo do raw_payload', () => {
    const row = { id: '1', nome: 'Nome Real', telefone: '5511999999999', responded: 0, raw_payload: JSON.stringify({ nome: 'Nome Antigo' }) };
    const lead = mapLeadRow(row);
    expect(lead.nome).toBe('Nome Real');
  });

  it('extrai cidade/estado e display_id do raw_payload', () => {
    const row = { id: 'uuid-1', external_id: 'ext-1', responded: 1, raw_payload: JSON.stringify({ cidade: 'Recife', estado: 'PE', id: 'chatwoot-9' }) };
    const lead = mapLeadRow(row);
    expect(lead.cidade).toBe('Recife');
    expect(lead.estado).toBe('PE');
    expect(lead.display_id).toBe('chatwoot-9');
    expect(lead.responded).toBe(true);
  });

  it('usa external_id e depois id como fallback de display_id quando o raw_payload nao tem id', () => {
    const row = { id: 'uuid-1', external_id: 'ext-1', responded: 0, raw_payload: '{}' };
    expect(mapLeadRow(row).display_id).toBe('ext-1');

    const rowSemExternalId = { id: 'uuid-1', external_id: null, responded: 0, raw_payload: '{}' };
    expect(mapLeadRow(rowSemExternalId).display_id).toBe('uuid-1');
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

describe('eraseLead', () => {
  it('anonimiza nome/telefone/email/chatwoot_url/raw_payload e retorna o lead atualizado', async () => {
    const anonymizedRow = { id: 'lead-1', nome: null, telefone: 'anonimizado:lead-1', email: null, chatwoot_url: null, raw_payload: '{}', origem: 'meta', status: 'convertido' };
    const db = makeDb({ changes: 1, row: anonymizedRow });

    const result = await eraseLead(db, 'lead-1');

    expect(result).toEqual(anonymizedRow);
  });

  it('lanca 404 quando o lead nao existe', async () => {
    const db = makeDb({ changes: 0 });

    await expect(eraseLead(db, 'inexistente')).rejects.toMatchObject({ status: 404 });
  });
});
