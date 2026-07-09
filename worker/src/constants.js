export const LEAD_STATUSES = ['novo', 'atendido', 'qualificado', 'agendado', 'convertido', 'perdido'];

export const META_CONVERSATION_ACTION_TYPES = [
  'onsite_conversion.messaging_conversation_started_7d',
  'onsite_conversion.messaging_first_reply',
  'messaging_conversation_started_7d'
];

export const META_LEAD_ACTION_TYPES = [
  'lead',
  'onsite_conversion.lead_grouped'
];

export const META_REVENUE_ACTION_TYPES = [
  'purchase',
  'offsite_conversion.fb_pixel_purchase',
  'omni_purchase'
];

export function normalizePhoneBR(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return String(rawPhone || '');
  return digits.length === 11 && !digits.startsWith('55') ? `55${digits}` : digits;
}
