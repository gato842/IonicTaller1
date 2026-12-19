import { expect, test } from '@playwright/test';

test('visits the app root url', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Consulta tus préstamos' })).toBeVisible();
  await expect(page.getByLabel('Usuario')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Contraseña' })).toBeVisible();
});

test('lists and annuls an authenticated return', async ({ page }) => {
  const expiration = Math.floor(Date.now() / 1000) + 3600;
  const payload = Buffer.from(JSON.stringify({ exp: expiration })).toString('base64url');
  const token = `e30.${payload}.signature`;
  await page.addInitScript((sessionToken) => {
    localStorage.setItem('prestamos.session.token', sessionToken);
    localStorage.setItem('prestamos.session.username', 'ana');
  }, token);

  let listRequests = 0;
  await page.route('**/mdevol/get**', async (route) => {
    listRequests += 1;
    const state = listRequests === 1 ? 1 : 0;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          codd: 31,
          fecha: '2026-12-18T10:00:00.000Z',
          estado: state,
          mprestamo: { codp: 20, ci: { ci: 1234, persona: { codper: 2, nombre: 'Ana', ap: 'Paz', am: null } } },
          usuario: { username: 'ana' },
          detalles: [{ coddv: 44, ejemplar: { codinv: 71, estado: 1, disponible: 1, texto: { codt: 9, titulo: 'Libro', isbn: '123' } } }],
        },
      ]),
    });
  });
  await page.route('**/mdevol/31/anular', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        codd: 31,
        fecha: '2026-12-18T10:00:00.000Z',
        estado: 0,
        mprestamo: null,
        usuario: { username: 'ana' },
        detalles: [],
      }),
    });
  });

  page.on('request', (request) => console.log('REQUEST', request.url()));
  page.on('requestfailed', (request) => console.log('REQUEST FAILED', request.url(), request.failure()?.errorText));
  await page.goto('/anular-devoluciones');
  await expect(page.getByRole('heading', { name: 'Anulación de devoluciones' })).toBeVisible();
  page.on('request', (request) => console.log('REQUEST', request.url()));
  page.on('requestfailed', (request) => console.log('REQUEST FAILED', request.url(), request.failure()?.errorText));
  await expect(page.getByText('Ana Paz')).toBeVisible();
  await expect(page.getByText('Libro')).toBeVisible();
  await page.getByRole('button', { name: 'Anular devolución' }).click();
  await page.getByRole('button', { name: 'Anular', exact: true }).click();
  await expect(page.getByText('La devolución 31 fue anulada.')).toBeVisible();
  await expect.poll(() => listRequests).toBeGreaterThan(1);
});