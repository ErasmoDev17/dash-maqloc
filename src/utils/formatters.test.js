import { describe, expect, it } from 'vitest';
import { formatCurrency, formatNumber, formatPercent, formatRatio } from './formatters.js';

describe('formatNumber', () => {
  it('arredonda para inteiro em vez de mostrar 3 casas decimais (bug real: "34,999" lido como 34999)', () => {
    // Google Ads reporta conversoes fracionadas (ex.: atribuicao parcial). Sem limitar
    // as casas decimais, Intl.NumberFormat('pt-BR') mostrava "34,999" para o valor 34.999,
    // que parece "trinta e quatro mil" pra quem le com a convencao de virgula = milhar.
    expect(formatNumber(34.999)).toBe('35');
    expect(formatNumber(0.999438)).toBe('1');
  });

  it('ainda formata milhares com ponto (separador correto em pt-BR)', () => {
    expect(formatNumber(12345)).toBe('12.345');
  });
});

describe('formatCurrency / formatPercent / formatRatio', () => {
  it('mantem o comportamento existente', () => {
    expect(formatCurrency(1234)).toBe('R$ 1.234');
    expect(formatPercent(12.345)).toBe('12,3%');
    expect(formatRatio(1.5)).toBe('1,50');
  });
});
