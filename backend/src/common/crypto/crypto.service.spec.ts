import { ConfigService } from '@nestjs/config';
import { CryptoService } from './crypto.service';

const KEY = 'a'.repeat(64);
const makeService = (key = KEY) =>
  new CryptoService({ getOrThrow: () => key } as unknown as ConfigService);

describe('CryptoService (AES-256-GCM)', () => {
  const service = makeService();

  it('cifra e decifra de volta o texto original (round-trip)', () => {
    const text = 'Querido eu do futuro: você conseguiu! 🚀 Acentuação: ção, ü, ñ';
    const payload = service.encrypt(text);
    expect(service.decrypt(payload)).toBe(text);
  });

  it('não armazena o texto em claro no ciphertext', () => {
    const payload = service.encrypt('segredo-super-secreto');
    expect(payload.ciphertext).not.toContain('segredo');
    expect(Buffer.from(payload.ciphertext, 'base64').toString('utf8')).not.toContain('segredo');
  });

  it('gera IV de 12 bytes e authTag de 16 bytes', () => {
    const payload = service.encrypt('x');
    expect(Buffer.from(payload.iv, 'base64')).toHaveLength(12);
    expect(Buffer.from(payload.authTag, 'base64')).toHaveLength(16);
  });

  it('usa IV aleatório: mesmo texto gera ciphertexts diferentes', () => {
    const a = service.encrypt('mesma mensagem');
    const b = service.encrypt('mesma mensagem');
    expect(a.iv).not.toBe(b.iv);
    expect(a.ciphertext).not.toBe(b.ciphertext);
  });

  it('detecta adulteração do ciphertext (integridade)', () => {
    const payload = service.encrypt('conteúdo íntegro');
    const tampered = Buffer.from(payload.ciphertext, 'base64');
    tampered[0] ^= 0xff;
    expect(() =>
      service.decrypt({ ...payload, ciphertext: tampered.toString('base64') }),
    ).toThrow();
  });

  it('detecta authTag inválido', () => {
    const payload = service.encrypt('conteúdo');
    const badTag = Buffer.alloc(16, 0).toString('base64');
    expect(() => service.decrypt({ ...payload, authTag: badTag })).toThrow();
  });

  it('vincula o conteúdo ao AAD (dono) — AAD diferente falha', () => {
    const payload = service.encrypt('carta privada', 'user-1');
    expect(service.decrypt(payload, 'user-1')).toBe('carta privada');
    expect(() => service.decrypt(payload, 'user-2')).toThrow();
  });

  it('falha ao decifrar com outra chave', () => {
    const payload = service.encrypt('texto');
    const other = makeService('b'.repeat(64));
    expect(() => other.decrypt(payload)).toThrow();
  });

  it('rejeita chave com tamanho inválido', () => {
    expect(() => makeService('abcd')).toThrow(/32 bytes/);
  });

  describe('formato compacto (seal/open) e índice cego', () => {
    it('seal/open faz round-trip e não contém o texto em claro', () => {
      const sealed = service.seal('ana@lastro.dev', 'user:1:email');
      expect(sealed).toMatch(/^v1\.[\w-]+\.[\w-]+\.[\w-]+$/);
      expect(sealed).not.toContain('ana');
      expect(service.open(sealed, 'user:1:email')).toBe('ana@lastro.dev');
    });

    it('open falha se o valor for movido para outro usuário ou coluna (AAD)', () => {
      const sealed = service.seal('ana@lastro.dev', 'user:1:email');
      expect(() => service.open(sealed, 'user:2:email')).toThrow();
      expect(() => service.open(sealed, 'user:1:name')).toThrow();
    });

    it('open recusa valores não cifrados ou adulterados', () => {
      expect(() => service.open('texto puro', 'x')).toThrow();
      const sealed = service.seal('abc', 'x');
      const parts = sealed.split('.');
      parts[3] = Buffer.from('xyz').toString('base64url');
      expect(() => service.open(parts.join('.'), 'x')).toThrow();
    });

    it('blindIndex é determinístico, separa finalidades e depende da chave', () => {
      expect(service.blindIndex('a@b.c', 'email')).toBe(service.blindIndex('a@b.c', 'email'));
      expect(service.blindIndex('a@b.c', 'email')).not.toBe(service.blindIndex('a@b.c', 'outro'));
      expect(makeService('b'.repeat(64)).blindIndex('a@b.c', 'email')).not.toBe(service.blindIndex('a@b.c', 'email'));
      expect(service.blindIndex('a@b.c', 'email')).toMatch(/^[0-9a-f]{64}$/);
    });

    it('tokens aleatórios têm 256 bits e o hash é estável', () => {
      const t = CryptoService.randomToken();
      expect(Buffer.from(t, 'base64url')).toHaveLength(32);
      expect(CryptoService.hashToken(t)).toBe(CryptoService.hashToken(t));
      expect(CryptoService.safeEqual('abc', 'abc')).toBe(true);
      expect(CryptoService.safeEqual('abc', 'abd')).toBe(false);
    });
  });
});
