import { expect, test } from '@playwright/test';
import { loginDemo } from './helpers';

test.describe('Fluxo 3 — carteira demo: tempo real, detalhe do ativo, IR e alertas', () => {
  test.beforeEach(async ({ page }) => loginDemo(page));

  test('cotações chegam pelo stream e o patrimônio é atualizado', async ({ page }) => {
    await expect(page.getByTestId('market-status').first()).not.toContainText(/Conectando|Reconectando/);
    await expect(page.getByRole('region', { name: 'Cotações ao vivo' })).toBeVisible();
    expect(await page.getByTestId('position').count()).toBeGreaterThan(3);
  });

  test('gráfico navegável pelo teclado', async ({ page }) => {
    const chart = page.getByRole('slider', { name: /Evolução do patrimônio/ });
    await chart.focus();
    await page.keyboard.press('Home');
    const first = await chart.getAttribute('aria-valuetext');
    await page.keyboard.press('End');
    const last = await chart.getAttribute('aria-valuetext');
    expect(first).not.toEqual(last);
    expect(first).toMatch(/patrimônio R\$/);
  });

  test('abre a página do ativo com gráfico profissional e salva tese cifrada', async ({ page }) => {
    await page.getByTestId('position').filter({ hasText: 'WEGE3' }).getByRole('button').click();
    await expect(page).toHaveURL(/ativo\/WEGE3/);
    await expect(page.getByTestId('pro-chart')).toBeVisible();
    await page.getByTestId('pro-chart').getByText('Máx', { exact: true }).click();
    await expect(page.getByText(/no período/)).toBeVisible();
    const thesis = page.getByRole('textbox', { name: /Tese de investimento para WEGE3/ });
    await expect(thesis).toHaveValue(/\S/);
    await thesis.fill(`Tese atualizada no teste E2E em ${Date.now()}.`);
    await page.getByRole('button', { name: 'Salvar tese' }).click();
    await expect(page.getByText('Tese salva (cifrada)')).toBeVisible();
  });

  test('oculta e mostra os valores da conta (persistindo ao recarregar)', async ({ page }) => {
    const blurred = () => page.getByTestId('available').evaluate((el) => getComputedStyle(el).filter !== 'none');
    expect(await blurred()).toBe(false);
    await page.getByTestId('privacy-toggle').locator('visible=true').first().click();
    await expect(page.locator('html')).toHaveClass(/privado/);
    await expect.poll(blurred).toBe(true);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/privado/);
    await page.keyboard.press('Shift+H');
    await expect(page.locator('html')).not.toHaveClass(/privado/);
  });

  test('alterna entre tema claro e escuro', async ({ page }) => {
    const isDark = () => page.locator('html').evaluate((el) => el.classList.contains('dark'));
    const before = await isDark();
    await page.getByTestId('theme-toggle').first().click();
    await expect.poll(isDark).toBe(!before);
  });

  test('IR do ano mostra DARF de operação comum e de day trade', async ({ page }) => {
    await page.goto('/ir');
    await expect(page.getByTestId('tax-month').first()).toBeVisible();
    await expect(page.getByText('DARF a pagar').first()).toBeVisible();
    await expect(page.getByText('Prejuízo a compensar').first()).toBeVisible();
  });

  test('cria e exclui um alerta (atualização otimista)', async ({ page }) => {
    await page.goto('/alertas?ticker=ITUB4');
    await expect(page.getByText(/Agora: R\$/)).toBeVisible();
    const before = await page.getByTestId('alert-row').count();
    await page.getByRole('button', { name: 'Criar alerta' }).click();
    await expect(page.getByText('Alerta de ITUB4 criado')).toBeVisible();
    await expect(page.getByTestId('alert-row')).toHaveCount(before + 1);
    await page.getByRole('button', { name: 'Excluir alerta de ITUB4' }).first().click();
    await expect(page.getByTestId('alert-row')).toHaveCount(before);
  });
});
