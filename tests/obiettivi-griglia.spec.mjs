import { test, expect } from '@playwright/test';
import { apriApp, ricarica } from './helpers.mjs';

async function prepara(page) {
  await page.evaluate(async () => {
    Archivio.scrivi('obiettivi', [
      { id: 1, titolo: 'Maratona', descrizione: 'Correre 42 km', percentuale: 30 },
      { id: 2, titolo: 'Inglese B2', percentuale: 60 },
      { id: 3, titolo: 'Risparmiare', percentuale: 10 },
      { id: 4, titolo: 'Leggere 20 libri', percentuale: 85 }]);
    await Archivio.svuota();
  });
  await ricarica(page);
  await page.evaluate(() => mostraPagina('obiettivi'));
}
const titoli = page => page.locator('#listaObiettivi .card-title').allTextContents();
const btnVista = page => page.locator('#btnVistaWorkout');

test('Obiettivi: si passa dalla lista ai riquadri in griglia e la scelta resta', async ({ page }) => {
  await apriApp(page);
  await prepara(page);
  await expect(btnVista(page)).toBeVisible();
  await expect(btnVista(page)).toHaveAttribute('aria-label', 'Vista griglia');
  await expect(page.locator('#listaObiettivi')).not.toHaveClass(/griglia/);

  await btnVista(page).click();
  await expect(page.locator('#listaObiettivi')).toHaveClass(/griglia/);
  await expect(btnVista(page)).toHaveAttribute('aria-label', 'Vista taccuino');
  // Due riquadri per riga
  const [a, b, c] = await page.locator('#listaObiettivi .goal-card').evaluateAll(els => els.slice(0, 3).map(e => e.getBoundingClientRect()));
  expect(Math.abs(a.top - b.top)).toBeLessThan(2);
  expect(b.left).toBeGreaterThan(a.right - 1);
  expect(c.top).toBeGreaterThan(a.bottom - 1);
  // Toccando un riquadro si apre l'obiettivo
  await page.locator('#listaObiettivi .goal-card').nth(1).click();
  expect(await page.evaluate(() => paginaCorrente)).toBe('obiettivo');

  await ricarica(page);
  await page.evaluate(() => mostraPagina('obiettivi'));
  await expect(page.locator('#listaObiettivi')).toHaveClass(/griglia/);
  // Nelle altre sezioni il pulsante non c'è (tranne Week e Workout)
  await page.evaluate(() => mostraPagina('contatori'));
  await expect(btnVista(page)).toBeHidden();
  await page.evaluate(() => mostraPagina('obiettivi'));
  await btnVista(page).click();
  await expect(page.locator('#listaObiettivi')).not.toHaveClass(/griglia/);
});

test('Obiettivi a riquadri: tenendo premuto si trascina un riquadro al posto di un altro', async ({ page }) => {
  await apriApp(page);
  await prepara(page);
  await btnVista(page).click();
  expect(await titoli(page)).toEqual(['Maratona', 'Inglese B2', 'Risparmiare', 'Leggere 20 libri']);
  const card = page.locator('#listaObiettivi .goal-card');
  const da = await card.nth(0).boundingBox();
  const a = await card.nth(3).boundingBox();
  await page.mouse.move(da.x + 20, da.y + 20);
  await page.mouse.down();
  await page.waitForTimeout(650); // pressione prolungata
  await page.mouse.move(da.x + 60, da.y + 60, { steps: 4 });
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => obiettivi.map(o => o.titolo))).toEqual(['Inglese B2', 'Risparmiare', 'Leggere 20 libri', 'Maratona']);
  expect(await titoli(page)).toEqual(['Inglese B2', 'Risparmiare', 'Leggere 20 libri', 'Maratona']);
});
