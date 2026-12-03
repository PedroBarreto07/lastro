import { expect, test } from '@playwright/test';
import { deposit, hold, registerViaUI, ticket } from './helpers';

test.describe('Fluxo 2 — corretora: depositar, comprar, vender só o que tem e ver extrato e IR', () => {
  test('saldo e posição são validados antes de cada ordem', async ({ page, isMobile }) => {
    await registerViaUI(page);
    await expect(page.getByTestId('onboarding')).toBeVisible();
    await deposit(page, 10_000);
    await expect(page.getByTestId('available')).toHaveText('R$ 10.000,00');

    await page.goto('/ativo/WEGE3');
    if (isMobile) await page.getByRole('button', { name: 'Comprar', exact: true }).click();
    const t = ticket(page);

    // Venda de ativo que não está na carteira é bloqueada
    await t.getByText('Vender', { exact: true }).click();
    await t.getByLabel('Quantidade', { exact: true }).fill('10');
    await expect(t.getByRole('alert')).toContainText('Você não tem WEGE3 em carteira');
    await expect(t.getByRole('button', { name: 'Revisar venda' })).toBeDisabled();

    // Compra acima do saldo é bloqueada e oferece o depósito da diferença
    await t.getByText('Comprar', { exact: true }).click();
    await t.getByLabel('Quantidade', { exact: true }).fill('100000');
    await expect(t.getByRole('alert')).toContainText('Saldo insuficiente');
    await expect(t.getByRole('button', { name: /Depositar R\$/ })).toBeVisible();

    // Compra válida
    await t.getByLabel('Quantidade', { exact: true }).fill('100');
    await t.getByRole('button', { name: 'Revisar compra' }).click();
    await t.getByTestId('confirm-buy').click();
    await expect(t.getByText('Compra executada!')).toBeVisible();

    // Venda maior que a posição é bloqueada
    await t.getByRole('button', { name: 'Nova ordem' }).click();
    await t.getByText('Vender', { exact: true }).click();
    await t.getByLabel('Quantidade', { exact: true }).fill('150');
    await expect(t.getByRole('alert')).toContainText('Você tem 100 WEGE3 disponíveis');

    // Soltar antes do tempo NÃO vende; segurar até o fim vende
    await t.getByLabel('Quantidade', { exact: true }).fill('40');
    await t.getByRole('button', { name: 'Revisar venda' }).click();
    await hold(page, 400);
    await expect(t.getByText('Venda executada!')).toBeHidden();
    await hold(page, 1500);
    await expect(t.getByText('Venda executada!')).toBeVisible();

    // Ordens e extrato
    await page.goto('/ordens');
    await expect(page.getByTestId('order-row')).toHaveCount(2);
    await page.goto('/conta');
    await expect(page.getByTestId('statement').locator('li')).toHaveCount(3);

    // IR: vendas pequenas de ações → sem DARF
    await page.goto('/ir');
    await expect(page.getByTestId('darf-total')).toHaveText('R$ 0,00');
  });

  test('ordem limitada fica aberta e pode ser cancelada', async ({ page, isMobile }) => {
    test.skip(isMobile, 'boleta embutida validada no desktop');
    await registerViaUI(page);
    await deposit(page, 5_000);
    await page.goto('/ativo/ITUB4');
    const t = ticket(page);
    await t.getByText('Limitada', { exact: true }).click();
    await t.getByLabel('Preço limite').fill('100'); // R$ 1,00: bem abaixo do mercado
    await t.getByLabel('Quantidade', { exact: true }).fill('10');
    await t.getByRole('button', { name: 'Revisar compra' }).click();
    await t.getByTestId('confirm-buy').click();
    await expect(t.getByText('Ordem enviada')).toBeVisible();

    await page.goto('/ordens?status=PENDING');
    await expect(page.getByTestId('order-row')).toHaveCount(1);
    await page.getByTestId('order-row').getByRole('button').first().click();
    await page.getByRole('button', { name: 'Cancelar ordem' }).click();
    await expect(page.getByText('Ordem de compra de ITUB4 cancelada')).toBeVisible();
  });
});
