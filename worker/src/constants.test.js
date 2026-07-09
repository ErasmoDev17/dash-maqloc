import { describe, expect, it } from 'vitest';
import { LEAD_STATUSES, normalizePhoneBR } from './constants.js';

describe('LEAD_STATUSES', () => {
  it('inclui os 6 status validos, incluindo perdido', () => {
    expect(LEAD_STATUSES).toEqual(['novo', 'atendido', 'qualificado', 'agendado', 'convertido', 'perdido']);
  });
});

describe('normalizePhoneBR', () => {
  it('adiciona o DDI 55 a um telefone de 11 digitos sem DDI', () => {
    expect(normalizePhoneBR('11987654321')).toBe('5511987654321');
  });

  it('nao duplica o DDI se o telefone ja comecar com 55', () => {
    expect(normalizePhoneBR('5511987654321')).toBe('5511987654321');
  });

  it('remove caracteres nao numericos antes de aplicar a regra', () => {
    expect(normalizePhoneBR('(11) 98765-4321')).toBe('5511987654321');
  });

  it('retorna o valor original quando nao ha nenhum digito', () => {
    expect(normalizePhoneBR('sem-telefone')).toBe('sem-telefone');
  });

  it('retorna vazio quando o valor de entrada e vazio', () => {
    expect(normalizePhoneBR('')).toBe('');
  });
});
