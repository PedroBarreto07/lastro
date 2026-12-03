import { passwordWeakness } from './password.policy';

describe('passwordWeakness', () => {
  it('aceita uma senha forte e única', () => {
    expect(passwordWeakness('Carteira@2026', { email: 'ana@x.dev', name: 'Ana Souza' })).toBeNull();
  });

  it('recusa senhas de listas de vazamentos, mesmo com maiúscula/número', () => {
    expect(passwordWeakness('Senha123')).toMatch(/vazadas/);
    expect(passwordWeakness('Password1!')).toMatch(/vazadas/);
  });

  it('recusa caracteres repetidos em sequência', () => {
    expect(passwordWeakness('Aaaaa1234x')).toMatch(/repetir/);
  });

  it('recusa senha que contém o e-mail ou o nome', () => {
    expect(passwordWeakness('Marina2026x', { email: 'marina@x.dev' })).toMatch(/e-mail/);
    expect(passwordWeakness('Roberto2026', { name: 'Roberto Lima' })).toMatch(/nome/);
  });
});
