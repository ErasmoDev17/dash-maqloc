import { describe, expect, it } from 'vitest';
import { CHANNEL_COLORS, CHANNEL_LABELS, LEAD_STATUS_CLASSES } from './constants.js';

describe('LEAD_STATUS_CLASSES', () => {
  it('tem uma classe para cada status possivel, incluindo perdido', () => {
    ['novo', 'atendido', 'qualificado', 'agendado', 'convertido', 'perdido'].forEach((status) => {
      expect(LEAD_STATUS_CLASSES[status]).toBeTruthy();
    });
  });

  it('perdido tem uma cor propria (nao reaproveita a de novo)', () => {
    expect(LEAD_STATUS_CLASSES.perdido).not.toBe(LEAD_STATUS_CLASSES.novo);
  });
});

describe('CHANNEL_COLORS / CHANNEL_LABELS', () => {
  it('tem cor e label para cada canal', () => {
    Object.keys(CHANNEL_COLORS).forEach((key) => {
      expect(CHANNEL_LABELS[key]).toBeTruthy();
    });
  });
});
