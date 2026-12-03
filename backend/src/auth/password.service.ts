import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

const scryptAsync = (password: string, salt: Buffer, keylen: number, opts: ScryptOptions) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize('NFKC'), salt, keylen, opts, (err, key) => (err ? reject(err) : resolve(key))),
  );

const KEY_LEN = 32;
const SALT_LEN = 16;

/**
 * Hash de senhas com scrypt (memory-hard, nativo do Node — resiste a GPU/ASIC melhor que bcrypt
 * e não trunca senhas em 72 bytes).
 * Formato: `$scrypt$ln=<log2 N>,r=<r>,p=<p>$<salt b64>$<hash b64>`.
 * Hashes bcrypt antigos continuam válidos e são migrados no próximo login (`needsRehash`).
 */
@Injectable()
export class PasswordService {
  private readonly logN: number;
  private readonly r = 8;
  private readonly p = 1;

  constructor(config: ConfigService) {
    // SCRYPT_LOG_N=15 → N=32768, 32 MiB por hash (~60–120 ms). Testes podem baixar para acelerar.
    this.logN = Number(config.get('SCRYPT_LOG_N') ?? 15);
  }

  private opts(logN: number, r: number, p: number): ScryptOptions {
    const N = 2 ** logN;
    return { N, r, p, maxmem: 256 * N * r + 1024 * 1024 };
  }

  async hash(plain: string): Promise<string> {
    const salt = randomBytes(SALT_LEN);
    const key = await scryptAsync(plain, salt, KEY_LEN, this.opts(this.logN, this.r, this.p));
    return `$scrypt$ln=${this.logN},r=${this.r},p=${this.p}$${salt.toString('base64')}$${key.toString('base64')}`;
  }

  async verify(plain: string, stored: string): Promise<boolean> {
    if (stored.startsWith('$2')) return bcrypt.compare(plain, stored); // legado
    const m = /^\$scrypt\$ln=(\d{1,2}),r=(\d{1,2}),p=(\d{1,2})\$([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+)$/.exec(stored);
    if (!m) return false;
    const [, ln, r, p, saltB64, hashB64] = m;
    const expected = Buffer.from(hashB64, 'base64');
    if (Number(ln) > 20 || expected.length !== KEY_LEN) return false;
    const key = await scryptAsync(plain, Buffer.from(saltB64, 'base64'), KEY_LEN, this.opts(Number(ln), Number(r), Number(p)));
    return timingSafeEqual(key, expected);
  }

  /** true se o hash usa algoritmo/custo antigo e deve ser regravado após um login válido. */
  needsRehash(stored: string): boolean {
    return !stored.startsWith(`$scrypt$ln=${this.logN},r=${this.r},p=${this.p}$`);
  }
}
