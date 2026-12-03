import { expect, type Page } from '@playwright/test';

export const PASSWORD = 'Carteira@2026';

export function uniqueEmail(prefix = 'investidor'): string {
  return `${prefix}.${Date.now()}.${Math.floor(Math.random() * 1e6)}@e2e.dev`;
}

export async function registerViaUI(page: Page, name = 'Investidora E2E', email = uniqueEmail()) {
  await page.goto('/entrar');
  await page.getByRole('tab', { name: 'Criar conta' }).click();
  await page.getByLabel('Nome').fill(name);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(PASSWORD);
  await page.getByRole('button', { name: 'Criar conta', exact: true }).last().click();
  await expect(page.getByText(/Patrimônio total/)).toBeVisible();
  return email;
}

export async function loginDemo(page: Page) {
  await page.goto('/entrar');
  await page.getByRole('button', { name: 'Preencher com a conta demo' }).click();
  await page.getByRole('button', { name: 'Entrar', exact: true }).last().click();
  await expect(page.getByText(/Patrimônio total/)).toBeVisible();
}

/** Deposita pelo Pix simulado (a partir de qualquer tela com o botão "Depositar"). */
export async function deposit(page: Page, reais: number) {
  await page.getByRole('button', { name: 'Depositar', exact: true }).locator('visible=true').first().click();
  const sheet = page.getByTestId('money-sheet');
  await sheet.getByLabel('Valor').fill(String(reais * 100));
  await sheet.getByRole('button', { name: /^Depositar R\$/ }).click();
  await expect(sheet.getByText('Depósito confirmado!')).toBeVisible({ timeout: 10_000 });
  await sheet.getByRole('button', { name: 'Concluir' }).click();
  await expect(sheet).toBeHidden();
}

/** Boleta visível na tela (embutida no desktop ou em sheet no mobile). */
export function ticket(page: Page) {
  return page.getByTestId('order-ticket').locator('visible=true').first();
}

/** Segura o botão de confirmar venda por `ms`. */
export async function hold(page: Page, ms: number) {
  const box = await page.getByTestId('hold-sell').locator('visible=true').first().boundingBox();
  if (!box) throw new Error('botão de segurar não encontrado');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}
