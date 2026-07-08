import { describe, expect, it } from 'vitest';
import { getMetaDateRange } from './metaAds.js';
import { dateOnlyDaysAgo, todayDateOnly } from '../../shared/date.js';

describe('getMetaDateRange', () => {
  it('usa ontem ate hoje quando nenhuma data e informada', () => {
    const range = getMetaDateRange({});
    expect(range.since).toBe(dateOnlyDaysAgo(1));
    expect(range.until).toBe(todayDateOnly());
    expect(range.days).toBe(2);
  });

  it('respeita startDate/endDate explicitos', () => {
    const range = getMetaDateRange({ startDate: '2026-06-01', endDate: '2026-06-10' });
    expect(range).toEqual({ since: '2026-06-01', until: '2026-06-10', days: 10 });
  });

  it('rejeita startDate maior que endDate', () => {
    expect(() => getMetaDateRange({ startDate: '2026-06-10', endDate: '2026-06-01' }))
      .toThrow('startDate nao pode ser maior que endDate.');
  });

  it('rejeita periodo maior que o limite de sincronizacao', () => {
    expect(() => getMetaDateRange({ startDate: '2026-01-01', endDate: '2026-12-31' }))
      .toThrow(/Periodo maximo/);
  });

  it('ignora startDate/endDate com formato invalido e usa o padrao', () => {
    const range = getMetaDateRange({ startDate: 'nao-e-uma-data', endDate: '' });
    expect(range.since).toBe(dateOnlyDaysAgo(1));
    expect(range.until).toBe(todayDateOnly());
  });
});
