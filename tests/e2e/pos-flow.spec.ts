import { expect, test } from '@playwright/test';

test('flujo comercial critico: escaneo, cobro en efectivo y persistencia tras recarga', async ({
  page,
}) => {
  await page.goto('/pos');

  const buscador = page.getByLabel(
    /Buscar producto por nombre, SKU o escanear codigo de barras/i,
  );
  await expect(buscador).toBeVisible();

  // Escanear Agua Natural 600ml ($14.00) + Enter
  await buscador.fill('7501000000011');
  await buscador.press('Enter');

  await expect(page.getByTestId('pos-total-venta')).toHaveText('$14.00');

  // Cobrar en efectivo
  await page.getByRole('button', { name: /Cobrar/i }).click();
  await page.getByLabel(/Importe/i).fill('20.00');
  await page.getByRole('button', { name: /Confirmar cobro/i }).click();

  await expect(page.getByText(/Venta V-.*registrada/i)).toBeVisible();

  // Recargar la pagina y verificar que la venta persiste en Operaciones recientes
  await page.reload();
  await page.getByRole('button', { name: /Recientes \(1\)/i }).click();
  await expect(
    page.getByText(/Operaciones recientes \(Local IndexedDB\)/i),
  ).toBeVisible();
});
