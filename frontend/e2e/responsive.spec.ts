import { expect, test } from '@playwright/test';
import { loginDemo } from './helpers';

test.describe('Fluxo 4 — responsividade mobile × desktop', () => {
  test('layout se adapta ao dispositivo', async ({ page, isMobile }) => {
    await loginDemo(page);
    const list = page.getByTestId('positions');
    await expect(page.getByTestId('position').first()).toBeVisible();
    const display = await list.evaluate((el) => getComputedStyle(el).display);
    const bottomNav = page.getByTestId('bottom-nav');

    if (isMobile) {
      // Mobile-first: posições em carrossel com scroll-snap + navegação inferior com botão central
      expect(display).toBe('flex');
      expect(await list.evaluate((el) => getComputedStyle(el).scrollSnapType)).toContain('x');
      await expect(bottomNav).toBeVisible();
      await expect(bottomNav.getByRole('button', { name: 'Negociar' })).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'Principal' })).toBeHidden();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    } else {
      // Desktop: tabela de posições + navegação no cabeçalho
      expect(display).toBe('block');
      await expect(bottomNav).toBeHidden();
      await expect(page.getByRole('navigation', { name: 'Principal' })).toBeVisible();
    }
  });

  test('boleta abre como sheet e fecha com Esc', async ({ page }) => {
    await loginDemo(page);
    await page.getByRole('button', { name: 'Negociar', exact: true }).locator('visible=true').first().click();
    const sheet = page.getByTestId('trade-sheet');
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'Fechar' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
  });
});
