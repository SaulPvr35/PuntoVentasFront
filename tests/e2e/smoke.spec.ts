import { expect, test } from '@playwright/test';

test('carga la interfaz principal del POS y expone el manifest PWA', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle(/PuntoVentas POS/);
  await expect(
    page.getByLabel(/Buscar producto por nombre, SKU o escanear codigo de barras/i),
  ).toBeVisible();

  const enlaceManifest = page.locator('link[rel="manifest"]');
  await expect(enlaceManifest).toHaveAttribute('href', /manifest\.webmanifest$/);
});
