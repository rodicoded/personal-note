import { test, expect } from '@playwright/test';
import { apriApp, vai } from './helpers.mjs';

// Test con il tocco del dito (tap), come sul telefono, invece del clic del mouse
test('Week: un tocco sui ⋮ apre il menu e resta aperto', async ({ page }) => {
  await apriApp(page);
  await vai(page, 'week');
  const lunedi = page.locator('.wk-day', { has: page.locator('.day-head', { hasText: 'Lunedì' }) });
  await lunedi.locator('.wk-ghost').tap();
  await page.keyboard.type('Palestra');
  await lunedi.locator('.wk-handle').tap();
  await page.waitForTimeout(300);
  await expect(page.locator('#genMenu')).toHaveClass(/open/);
  await expect(page.locator('#genMenu .pop-item')).toHaveText(['Modifica', 'Aggiungi a una nota', 'Sposta in To Do', 'Elimina']);
  await page.locator('#genMenu .pop-item', { hasText: 'Modifica' }).tap();
  await expect(page.locator('#modalTitolo')).toHaveText('Modifica');
});

test('Note: i ⋮ di una voce di checklist aggiungono la voce a To Do della Week', async ({ page }) => {
  await apriApp(page);
  await page.locator('#btnMenu').click();
  await page.locator('.drawer-row .drawer-main').click();
  await page.locator('#fabNota').tap();
  await page.locator('#notaTitolo').fill('Commissioni');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Ritirare pacco');
  // Riga di testo normale: niente ⋮
  await expect(page.locator('#notaRighe .riga-menu')).toHaveCount(0);
  await page.getByRole('button', { name: 'Checklist' }).tap();
  await expect(page.locator('#notaRighe .riga-menu')).toHaveCount(1);
  await page.locator('#notaRighe .riga-menu').tap();
  await page.waitForTimeout(300);
  await expect(page.locator('#genMenu .pop-item')).toHaveText(['Modifica', 'Aggiungi a To Do', 'Elimina']);
  await page.locator('#genMenu .pop-item', { hasText: 'Aggiungi a To Do' }).tap();
  await expect(page.locator('#toast')).toContainText('Aggiunta a To Do');
  // La voce resta anche nella nota
  await expect(page.locator('#notaRighe .riga-nota')).toHaveText('Ritirare pacco');

  await page.locator('#btnMenu').click(); // indietro
  await vai(page, 'week');
  await expect.poll(() => page.locator('#weekTodo .wk-testo').evaluateAll(els => els.map(e => e.textContent))).toEqual(['Ritirare pacco']);
});

test('zoom Piccolo: le pagine occupano comunque tutta la larghezza dello schermo', async ({ page }) => {
  await apriApp(page);
  await vai(page, 'impostazioni');
  await page.locator('#zoomOptions .mode-btn').first().click();
  await expect(page.locator('html')).toHaveCSS('zoom', '0.85');
  for (const pagina of ['contatori', 'week']) {
    await vai(page, pagina);
    const larghezza = page.viewportSize().width;
    const barra = await page.locator('.topbar').boundingBox();
    // Solo i margini laterali (16px ridotti dallo zoom) restano fuori
    expect(barra.width).toBeGreaterThan(larghezza - 2 * 16 - 4);
  }
});

test('la pagina si estende sotto le barre di sistema (barra di navigazione col colore dell\'app)', async ({ page }) => {
  await apriApp(page);
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute('content', /viewport-fit=cover/);
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(244, 246, 248)');
});
