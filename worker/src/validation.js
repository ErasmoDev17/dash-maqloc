import { z } from 'zod';
import { httpError } from './utils.js';

export const MAX_INGEST_BODY_BYTES = 100 * 1024;

// z.looseObject aceita campos extras (passthrough) - listar mais apelidos
// aqui so documenta melhor o contrato real de entrada (ver LeadIngestPayload
// em worker/src/repository.js), nao torna a validacao mais restritiva.
export const leadIngestSchema = z.looseObject({
  telefone: z.union([z.string(), z.number()]).optional(),
  phone: z.union([z.string(), z.number()]).optional(),
  whatsapp: z.union([z.string(), z.number()]).optional(),
  phone_number: z.union([z.string(), z.number()]).optional(),
  contactPhone: z.union([z.string(), z.number()]).optional(),
  wa_id: z.union([z.string(), z.number()]).optional(),
  nome: z.string().optional(),
  name: z.string().optional(),
  external_id: z.union([z.string(), z.number()]).optional(),
  message_id: z.union([z.string(), z.number()]).optional(),
  chatwootMessageId: z.union([z.string(), z.number()]).optional(),
  origem: z.string().optional(),
  source: z.string().optional(),
  status: z.string().optional()
});

export const metricIngestSchema = z.looseObject({
  platform: z.string().optional(),
  plataforma: z.string().optional(),
  campaign_id: z.union([z.string(), z.number()]).optional(),
  campanha_id: z.union([z.string(), z.number()]).optional(),
  date: z.string().optional(),
  data_referencia: z.string().optional(),
  spend: z.union([z.string(), z.number()]).optional(),
  valor_usado: z.union([z.string(), z.number()]).optional(),
  conversions: z.union([z.string(), z.number()]).optional(),
  conversas: z.union([z.string(), z.number()]).optional()
});

export async function readValidatedJson(request, schema, maxBytes = MAX_INGEST_BODY_BYTES) {
  const text = await request.text();

  if (new TextEncoder().encode(text).length > maxBytes) {
    throw httpError(413, `Corpo da requisicao excede o limite de ${maxBytes} bytes.`);
  }

  let body;
  try {
    body = JSON.parse(text);
  } catch (_) {
    throw httpError(400, 'JSON invalido.');
  }

  const result = schema.safeParse(body);
  if (!result.success) {
    throw httpError(400, `Payload invalido: ${result.error.issues.map((issue) => issue.message).join(', ')}`);
  }

  return result.data;
}
