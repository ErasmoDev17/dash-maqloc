import { describe, expect, it } from 'vitest';
import { buildSupabaseUrl, isDailyGoogleMetric, mapGoogleLead, mapGoogleMetric, mapMetaLead, mapOrganicLead } from './supabaseLeads.js';

describe('buildSupabaseUrl', () => {
  it('usa filtro gte/lte na primeira pagina (sem cursor)', () => {
    const url = new URL(buildSupabaseUrl('https://x.supabase.co', 'lead_meta_ads', {
      startDate: '2026-07-01',
      endDate: '2026-07-08',
      limit: 1000,
      cursor: null,
      dateColumn: 'created_at'
    }));

    expect(url.searchParams.get('order')).toBe('created_at.asc,id.asc');
    expect(url.searchParams.getAll('created_at')).toEqual([
      'gte.2026-07-01T00:00:00-03:00',
      'lte.2026-07-08T23:59:59-03:00'
    ]);
    expect(url.searchParams.has('or')).toBe(false);
  });

  it('troca para filtro de cursor (or) nas paginas seguintes, mantendo o limite superior', () => {
    const url = new URL(buildSupabaseUrl('https://x.supabase.co', 'lead_meta_ads', {
      startDate: '2026-07-01',
      endDate: '2026-07-08',
      limit: 1000,
      cursor: { value: '2026-07-05T10:00:00+00:00', id: 42 },
      dateColumn: 'created_at'
    }));

    expect(url.searchParams.get('or')).toBe(
      '(created_at.gt.2026-07-05T10:00:00+00:00,and(created_at.eq.2026-07-05T10:00:00+00:00,id.gt.42))'
    );
    expect(url.searchParams.getAll('created_at')).toEqual(['lte.2026-07-08T23:59:59-03:00']);
  });

  it('usa id como desempate quando varias linhas tem a mesma data (sem hora)', () => {
    const url = new URL(buildSupabaseUrl('https://x.supabase.co', 'metricas_google_ads', {
      cursor: { value: '2026-07-05', id: 7 },
      limit: 1000,
      dateColumn: 'data_referencia'
    }));

    expect(url.searchParams.get('or')).toBe(
      '(data_referencia.gt.2026-07-05,and(data_referencia.eq.2026-07-05,id.gt.7))'
    );
  });
});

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

  it('ignora o dispositivo (souce) na origem_detalhe para nao classificar WhatsApp Web como Site', () => {
    const lead = mapOrganicLead({ id: 9, telefone: '119', souce: 'web' });
    expect(lead.origem_detalhe).toBe('WhatsApp organico');
  });

  it('mantem conversionSouce como origem_detalhe quando presente (ex.: UTM da bio)', () => {
    const lead = mapOrganicLead({ id: 9, telefone: '119', souce: 'web', conversionSouce: 'instagram-bio' });
    expect(lead.origem_detalhe).toBe('instagram-bio');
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

describe('isDailyGoogleMetric', () => {
  it('mantem linhas diarias e linhas sem tipo_periodo', () => {
    expect(isDailyGoogleMetric({ tipo_periodo: 'diario' })).toBe(true);
    expect(isDailyGoogleMetric({})).toBe(true);
  });

  it('descarta agregados semanais para nao inflar os totais', () => {
    expect(isDailyGoogleMetric({ tipo_periodo: 'semanal' })).toBe(false);
  });
});
