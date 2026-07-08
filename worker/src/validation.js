import { z } from 'zod';

export const MAX_INGEST_BODY_BYTES = 100 * 1024;

export const leadIngestSchema = z.looseObject({
  telefone: z.union([z.string(), z.number()]).optional(),
  phone: z.union([z.string(), z.number()]).optional(),
  nome: z.string().optional(),
  external_id: z.union([z.string(), z.number()]).optional(),
  origem: z.string().optional()
});

export const metricIngestSchema = z.looseObject({
  platform: z.string().optional(),
  campaign_id: z.union([z.string(), z.number()]).optional(),
  date: z.string().optional()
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

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}
