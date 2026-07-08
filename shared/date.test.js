import { describe, expect, it } from 'vitest';
import { dateOnlyDaysAgo, endOfDayInstant, formatDateOnly, shiftDays, startOfDayInstant, todayDateOnly } from './date.js';

describe('formatDateOnly', () => {
  it('retorna a data em Sao Paulo mesmo quando o UTC ja virou o dia seguinte', () => {
    const criticalInstant = new Date('2026-07-07T01:00:00.000Z');
    expect(criticalInstant.toISOString().slice(0, 10)).toBe('2026-07-07');
    expect(formatDateOnly(criticalInstant)).toBe('2026-07-06');
  });

  it('bate com o UTC fora da janela critica (meio do dia)', () => {
    const midday = new Date('2026-07-07T15:00:00.000Z');
    expect(formatDateOnly(midday)).toBe('2026-07-07');
  });
});

describe('shiftDays', () => {
  it('desloca a data em dias inteiros preservando o horario', () => {
    const base = new Date('2026-07-07T12:00:00.000Z');
    expect(shiftDays(base, -1).toISOString()).toBe('2026-07-06T12:00:00.000Z');
    expect(shiftDays(base, 5).toISOString()).toBe('2026-07-12T12:00:00.000Z');
  });
});

describe('startOfDayInstant / endOfDayInstant', () => {
  it('convertem uma data-only para o instante UTC correspondente a meia-noite em Sao Paulo', () => {
    expect(startOfDayInstant('2026-07-06').toISOString()).toBe('2026-07-06T03:00:00.000Z');
    expect(endOfDayInstant('2026-07-06').toISOString()).toBe('2026-07-07T02:59:59.999Z');
  });
});

describe('todayDateOnly / dateOnlyDaysAgo', () => {
  it('retornam strings no formato YYYY-MM-DD', () => {
    expect(todayDateOnly()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(dateOnlyDaysAgo(1)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('dateOnlyDaysAgo(0) e igual a todayDateOnly()', () => {
    expect(dateOnlyDaysAgo(0)).toBe(todayDateOnly());
  });
});
