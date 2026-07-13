/**
 * Normaliza um telefone BR para uma chave de comparacao: DDI 55 + DDD + 8
 * ultimos digitos. Ignora o nono digito extra do celular, para casar
 * telefones gravados com e sem ele (ex.: lead do Supabase vs contato do
 * Chatwoot).
 */
export function phoneKeyBR(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (!digits) return '';
  if (!digits.startsWith('55')) digits = `55${digits}`;
  if (digits.length < 12) return digits;
  return digits.slice(0, 4) + digits.slice(-8);
}
