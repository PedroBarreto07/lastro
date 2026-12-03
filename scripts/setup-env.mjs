// Cria backend/.env a partir do .env.example com segredos aleatórios fortes.
// Não sobrescreve um .env existente.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const example = join(root, 'backend', '.env.example');
const target = join(root, 'backend', '.env');

if (existsSync(target)) {
  console.log('✔ backend/.env já existe — mantido.');
} else {
  const content = readFileSync(example, 'utf8')
    .replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${randomBytes(48).toString('base64url')}`)
    .replace(/^ENCRYPTION_KEY=.*$/m, `ENCRYPTION_KEY=${randomBytes(32).toString('hex')}`);
  writeFileSync(target, content);
  console.log('✔ backend/.env criado com JWT_SECRET e ENCRYPTION_KEY aleatórios.');
  console.log('  Guarde a ENCRYPTION_KEY: sem ela, nomes, e-mails, notas e teses já gravados não podem ser decifrados.');
}
