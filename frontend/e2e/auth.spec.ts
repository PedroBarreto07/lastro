import { expect, test } from '@playwright/test';
import { PASSWORD, registerViaUI, uniqueEmail } from './helpers';

test.describe('Fluxo 1 — cadastro e login', () => {
  test('cadastra, vê a carteira vazia, sai e entra novamente', async ({ page }) => {
    const email = uniqueEmail();
    await registerViaUI(page, 'Marina Teste', email);
    await expect(page.getByText(/Marina · Patrimônio total/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Comece a investir em 3 passos' })).toBeVisible();

    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page).toHaveURL(/\/entrar$/);

    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha').fill(PASSWORD);
    await page.getByRole('button', { name: 'Entrar', exact: true }).last().click();
    await expect(page.getByText(/Marina · Patrimônio total/)).toBeVisible();
  });

  test('mostra erro genérico com senha incorreta', async ({ page }) => {
    const email = await registerViaUI(page);
    await page.getByRole('button', { name: 'Sair' }).click();
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha').fill('SenhaErrada1');
    await page.getByRole('button', { name: 'Entrar', exact: true }).last().click();
    await expect(page.getByRole('alert')).toContainText('E-mail ou senha incorretos');
  });

  test('valida senha fraca no cadastro', async ({ page }) => {
    await page.goto('/entrar');
    await page.getByRole('tab', { name: 'Criar conta' }).click();
    await page.getByLabel('Nome').fill('Fraco');
    await page.getByLabel('E-mail').fill(uniqueEmail('fraco'));
    await page.getByLabel('Senha').fill('123');
    await page.getByRole('button', { name: 'Criar conta', exact: true }).last().click();
    await expect(page.getByRole('alert')).toContainText('8 caracteres');
  });

  test('rotas protegidas redirecionam para /entrar', async ({ page }) => {
    await page.goto('/ir');
    await expect(page).toHaveURL(/\/entrar$/);
  });
});
