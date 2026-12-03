import { Transform } from 'class-transformer';

/**
 * Remove tags HTML, caracteres de controle e espaços nas pontas.
 * Defesa em profundidade contra XSS armazenado — o frontend React também
 * escapa tudo por padrão (nunca usamos dangerouslySetInnerHTML).
 */
export function sanitizeText(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  return value
    .replace(/<\/?[a-z][^>]*>/gi, '') // tags HTML
    .replace(/javascript:/gi, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '') // controle (mantém \n \r \t)
    .trim();
}

export const Sanitize = () => Transform(({ value }) => sanitizeText(value));

export const SanitizeArray = () =>
  Transform(({ value }) =>
    Array.isArray(value) ? value.map((v) => sanitizeText(v)) : value,
  );
