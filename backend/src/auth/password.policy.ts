import { registerDecorator, ValidationArguments, ValidationOptions } from 'class-validator';

/**
 * Senhas mais vazadas (listas públicas de breaches), já normalizadas em minúsculas.
 * Mesmo cumprindo "maiúscula + minúscula + número", estas caem em segundos num ataque de dicionário.
 */
const COMMON = new Set([
  'password1', 'password12', 'password123', 'passw0rd', 'qwerty123', 'qwerty1234', 'abc12345', 'abcd1234',
  'senha123', 'senha1234', 'senha12345', 'mudar123', 'trocar123', 'admin123', 'admin1234', 'welcome1',
  'welcome123', 'iloveyou1', 'brasil123', 'brasil2026', 'flamengo1', 'corinthians1', 'palmeiras1',
  'q1w2e3r4', 'q1w2e3r4t5', '1q2w3e4r', '1q2w3e4r5t', 'zaq12wsx', 'letmein1', 'monkey123', 'dragon123',
  'football1', 'baseball1', 'sunshine1', 'princess1', 'master123', 'changeme1', 'lastro123', 'lastro2026',
  'demo2026', 'teste123', 'teste1234', 'test1234', 'usuario1', 'aa123456', 'a1234567', 'a12345678',
]);

export function passwordWeakness(password: string, context: { email?: string; name?: string } = {}): string | null {
  const lower = password.toLowerCase();
  if (COMMON.has(lower) || COMMON.has(lower.replace(/[^a-z0-9]/g, ''))) {
    return 'Esta senha aparece em listas de senhas vazadas — escolha outra';
  }
  if (/(.)\1{3,}/.test(password)) return 'A senha não pode repetir o mesmo caractere 4 vezes seguidas';
  const local = context.email?.split('@')[0]?.toLowerCase();
  if (local && local.length >= 4 && lower.includes(local)) return 'A senha não pode conter o seu e-mail';
  const first = context.name?.trim().split(/\s+/)[0]?.toLowerCase();
  if (first && first.length >= 4 && lower.includes(first)) return 'A senha não pode conter o seu nome';
  return null;
}

/** Validador class-validator: rejeita senhas comuns ou que contenham e-mail/nome do próprio DTO. */
export function IsStrongPassword(options?: ValidationOptions) {
  return (object: object, propertyName: string) =>
    registerDecorator({
      name: 'isStrongPassword',
      target: object.constructor,
      propertyName,
      options,
      validator: {
        validate(value: unknown, args: ValidationArguments) {
          if (typeof value !== 'string') return false;
          const o = args.object as { email?: string; name?: string };
          return passwordWeakness(value, o) === null;
        },
        defaultMessage(args: ValidationArguments) {
          const o = args.object as { email?: string; name?: string };
          return passwordWeakness(String(args.value ?? ''), o) ?? 'Senha fraca';
        },
      },
    });
}
