import { describe, expect, it } from 'vitest';
import { mapGoogleLead, mapGoogleMetric, mapMetaLead, mapOrganicLead } from './supabaseLeads.js';

describe('mapMetaLead', () => {
  it('monta o external_id prefixado pela tabela de origem', () => {
    const lead = mapMetaLead({ id: 42, nome: 'Fulano', telefone: '119', campanha: 'Campanha X' });
    expect(lead.external_id).toBe('supabase:lead_meta_ads:42');
    expect(lead.origem).toBe('meta');
    expect(lead.raw_table).toBe('lead_meta_ads');
  });

  it('usa o link_whatsapp da linha como chatwoot_url', () => {
    const lead = mapMetaLead({ id: 1, link_whatsapp: 'https://wa.me/5511999999999' });
    expect(lead.chatwoot_url).toBe('https://wa.me/5511999999999');
  });

  it('nao deixa a linha bruta sobrescrever os campos calculados (item 2.9)', () => {
    const lead = mapMetaLead({ id: 42, origem: 'valor-da-linha-bruta', raw_table: 'valor-da-linha-bruta' });
    expect(lead.origem).toBe('meta');
    expect(lead.raw_table).toBe('lead_meta_ads');
  });
});

describe('mapGoogleLead', () => {
  it('gera um nome descritivo quando a linha nao tem nome mas tem localizacao', () => {
    const lead = mapGoogleLead({ id: 7, cidade: 'Sao Paulo', estado: 'SP' });
    expect(lead.nome).toBe('Lead Google - Sao Paulo / SP');
    expect(lead.telefone).toBe('google-7');
  });

  it('preserva nome e telefone reais quando presentes', () => {
    const lead = mapGoogleLead({ id: 7, nome: 'Ciclano', telefone: '11988887777' });
    expect(lead.nome).toBe('Ciclano');
    expect(lead.telefone).toBe('11988887777');
  });

  it('ignora utm "empty" (placeholder do formulario)', () => {
    const lead = mapGoogleLead({ id: 7, utm_source: 'empty' });
    expect(lead.origem_detalhe).toBe('Google Ads');
  });
});

describe('mapOrganicLead', () => {
  it('monta o external_id prefixado e usa "WhatsApp organico" como fallback de origem_detalhe', () => {
    const lead = mapOrganicLead({ id: 9, nome: 'Beltrano', telefone: '119' });
    expect(lead.external_id).toBe('supabase:lead_organico:9');
    expect(lead.origem).toBe('organico');
    expect(lead.origem_detalhe).toBe('WhatsApp organico');
  });

  it('nao deixa a linha bruta sobrescrever os campos calculados (item 2.9)', () => {
    const lead = mapOrganicLead({ id: 9, origem: 'valor-da-linha-bruta', raw_table: 'valor-da-linha-bruta' });
    expect(lead.origem).toBe('organico');
    expect(lead.raw_table).toBe('lead_organico');
  });
});

describe('mapGoogleMetric', () => {
  it('calcula frequency a partir de impressoes/alcance quando nao informado', () => {
    const metric = mapGoogleMetric({ impressoes: 1000, alcance: 500, data_referencia: '2026-07-08' });
    expect(metric.frequency).toBe(2);
    expect(metric.platform).toBe('google');
    expect(metric.date).toBe('2026-07-08');
  });

  it('aceita valores com virgula decimal (formato brasileiro)', () => {
    const metric = mapGoogleMetric({ valor_usado: '123,45' });
    expect(metric.spend).toBeCloseTo(123.45);
  });

  it('nao deixa a linha bruta sobrescrever os campos calculados (item 2.9)', () => {
    const metric = mapGoogleMetric({ platform: 'valor-da-linha-bruta', raw_table: 'valor-da-linha-bruta' });
    expect(metric.platform).toBe('google');
    expect(metric.raw_table).toBe('metricas_google_ads');
  });
});
