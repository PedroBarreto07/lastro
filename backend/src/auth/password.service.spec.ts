import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { PasswordService } from './password.service';

describe('PasswordService (scrypt)', () => {
  // custo 14 para manter o teste rápido; em produção use 15+
  const service = new PasswordService({ get: () => 14 } as unknown as ConfigService);

  it('gera hash scrypt que não contém a senha em claro', async () => {
    const hash = await service.hash('Senha@Forte123');
    expect(hash).toMatch(/^\$scrypt\$ln=14,r=8,p=1\$/);
    expect(hash).not.toContain('Senha@Forte123');
  });

  it('valida a senha correta e rejeita a incorreta', async () => {
    const hash = await service.hash('Senha@Forte123');
    await expect(service.verify('Senha@Forte123', hash)).resolves.toBe(true);
    await expect(service.verify('senha@forte123', hash)).resolves.toBe(false);
  });

  it('usa salt aleatório: mesma senha gera hashes diferentes', async () => {
    const [a, b] = await Promise.all([service.hash('igual'), service.hash('igual')]);
    expect(a).not.toBe(b);
  });

  it('não trunca senhas longas (bcrypt ignorava o que passasse de 72 bytes)', async () => {
    const base = 'A1'.repeat(40); // 80 caracteres
    const hash = await service.hash(`${base}x`);
    await expect(service.verify(`${base}y`, hash)).resolves.toBe(false);
  });

  it('aceita hashes bcrypt legados e sinaliza que precisam ser regravados', async () => {
    const legacy = await bcrypt.hash('Antiga123', 10);
    await expect(service.verify('Antiga123', legacy)).resolves.toBe(true);
    expect(service.needsRehash(legacy)).toBe(true);
    expect(service.needsRehash(await service.hash('Nova123'))).toBe(false);
  });

  it('rejeita hashes malformados ou com custo absurdo (DoS)', async () => {
    await expect(service.verify('x', 'qualquer-coisa')).resolves.toBe(false);
    await expect(service.verify('x', '$scrypt$ln=30,r=8,p=1$AAAA$AAAA')).resolves.toBe(false);
  });
});
