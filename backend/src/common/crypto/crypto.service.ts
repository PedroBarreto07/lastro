import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  hkdfSync,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

export interface EncryptedPayload {
  ciphertext: string; // base64
  iv: string; // base64 (12 bytes — recomendado para GCM)
  authTag: string; // base64 (16 bytes)
}

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
/** Prefixo do formato compacto (uma coluna): `v1.<iv>.<tag>.<ciphertext>` em base64url. */
const SEALED_PREFIX = 'v1.';

/**
 * Criptografia simétrica autenticada (AES-256-GCM) com o módulo nativo `crypto`.
 *
 * - IV aleatório por mensagem (nunca reutilizado com a mesma chave).
 * - authTag garante integridade: qualquer alteração no banco invalida a leitura.
 * - AAD (Additional Authenticated Data) vincula o ciphertext a um contexto
 *   (ex.: id do dono), impedindo que um conteúdo seja "transplantado" para
 *   outro registro/usuário.
 * - Índice cego (blind index): HMAC-SHA256 com uma subchave derivada por HKDF,
 *   para buscar por igualdade (ex.: e-mail no login) sem guardar o valor em claro.
 */
@Injectable()
export class CryptoService {
  private readonly key: Buffer;
  private readonly indexKey: Buffer;

  constructor(config: ConfigService) {
    const hex = config.getOrThrow<string>('ENCRYPTION_KEY');
    this.key = Buffer.from(hex, 'hex');
    if (this.key.length !== 32) {
      throw new Error('ENCRYPTION_KEY deve ter 32 bytes (64 caracteres hex)');
    }
    // Subchave independente: vazar um HMAC não ajuda a quebrar a cifra e vice-versa.
    this.indexKey = Buffer.from(hkdfSync('sha256', this.key, Buffer.alloc(0), 'lastro/blind-index/v1', 32));
  }

  encrypt(plaintext: string, aad?: string): EncryptedPayload {
    const iv = randomBytes(IV_LENGTH);
    const cipher = createCipheriv(ALGORITHM, this.key, iv, { authTagLength: AUTH_TAG_LENGTH });
    if (aad) cipher.setAAD(Buffer.from(aad, 'utf8'));
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    return {
      ciphertext: encrypted.toString('base64'),
      iv: iv.toString('base64'),
      authTag: cipher.getAuthTag().toString('base64'),
    };
  }

  decrypt(payload: EncryptedPayload, aad?: string): string {
    const iv = Buffer.from(payload.iv, 'base64');
    const tag = Buffer.from(payload.authTag, 'base64');
    if (iv.length !== IV_LENGTH || tag.length !== AUTH_TAG_LENGTH) {
      throw new Error('Payload cifrado malformado');
    }
    const decipher = createDecipheriv(ALGORITHM, this.key, iv, { authTagLength: AUTH_TAG_LENGTH });
    if (aad) decipher.setAAD(Buffer.from(aad, 'utf8'));
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(payload.ciphertext, 'base64')),
      decipher.final(), // lança erro se authTag/AAD não conferirem
    ]);
    return decrypted.toString('utf8');
  }

  /** Cifra para uma única coluna de texto (`v1.iv.tag.ct`). */
  seal(plaintext: string, aad: string): string {
    const { ciphertext, iv, authTag } = this.encrypt(plaintext, aad);
    const b64url = (b64: string) => Buffer.from(b64, 'base64').toString('base64url');
    return `${SEALED_PREFIX}${b64url(iv)}.${b64url(authTag)}.${b64url(ciphertext)}`;
  }

  open(sealed: string, aad: string): string {
    if (!CryptoService.isSealed(sealed)) throw new Error('Valor não está cifrado');
    const [iv, tag, ct] = sealed.slice(SEALED_PREFIX.length).split('.');
    if (iv === undefined || tag === undefined || ct === undefined) throw new Error('Payload cifrado malformado');
    const b64 = (s: string) => Buffer.from(s, 'base64url').toString('base64');
    return this.decrypt({ iv: b64(iv), authTag: b64(tag), ciphertext: b64(ct) }, aad);
  }

  static isSealed(value: string): boolean {
    return value.startsWith(SEALED_PREFIX) && value.split('.').length === 4;
  }

  /** HMAC determinístico por finalidade — usado como índice único/buscável. */
  blindIndex(value: string, purpose: string): string {
    return createHmac('sha256', this.indexKey).update(`${purpose}\0${value}`, 'utf8').digest('hex');
  }

  /** SHA-256 de um token aleatório de alta entropia (refresh token) para guardar no banco. */
  static hashToken(token: string): string {
    return createHash('sha256').update(token, 'utf8').digest('hex');
  }

  /** Token opaco aleatório (256 bits), seguro para URL/cookie. */
  static randomToken(bytes = 32): string {
    return randomBytes(bytes).toString('base64url');
  }

  /** Comparação em tempo constante de duas strings. */
  static safeEqual(a: string, b: string): boolean {
    const ba = Buffer.from(a, 'utf8');
    const bb = Buffer.from(b, 'utf8');
    return ba.length === bb.length && timingSafeEqual(ba, bb);
  }
}
