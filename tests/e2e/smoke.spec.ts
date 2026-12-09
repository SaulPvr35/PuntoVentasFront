import { expect, test } from '@playwright/test';

test('carga la base tecnica y expone el manifest PWA', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle(/PuntoVentas POS/);
  await expect(
    page.getByRole('heading', {
      name: /Entorno Frontend POS Offline-First configurado/i,
    }),
  ).toBeVisible();

  const enlaceManifest = page.locator('link[rel="manifest"]');
  await expect(enlaceManifest).toHaveAttribute('href', /manifest\.webmanifest$/);
});
