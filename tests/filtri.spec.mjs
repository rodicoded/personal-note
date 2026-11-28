import { test, expect } from '@playwright/test';
import { apriApp, vai, ricarica } from './helpers.mjs';

const valori = (lista, attesi) =>
  expect.poll(() => lista.locator('.wk-item:not(.nascosta) .wk-testo').evaluateAll(els => els.map(e => e.textContent))).toEqual(attesi);

async function modificaVoce(page, voce, { ora, tag = [] }) {
  await voce.locator('.wk-handle, .riga-menu').first().click();
  await page.locator('#genMenu .pop-item', { hasText: 'Modifica' }).click();
  if (ora) await page.locator('#mvOra').fill(ora);
  for (const t of tag) {
    await page.locator('#mvNuovoTag').fill(t);
    await page.keyboard.press('Enter');
  }
  await page.locator('#modalActions .btn', { hasText: 'Salva' }).click();
}

async function swipe(page, da, a, y = 520) {
  await page.mouse.move(da, y);
  await page.mouse.down();
  const passi = 12;
  for (let i = 1; i <= passi; i++) await page.mouse.move(da + (a - da) * i / passi, y + 2);
  await page.mouse.up();
}

test('Week: filtro per tag in cima a To Do', async ({ page }) => {
  await apriApp(page);
  await vai(page, 'week');
  const todo = page.locator('#weekTodo');
  await expect(page.locator('#weekFiltro')).toBeHidden(); // nessun tag ancora

  await todo.locator('.wk-ghost').click();
  await page.keyboard.type('Mail al capo');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Spesa');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Report');
  await modificaVoce(page, todo.locator('.wk-item').nth(0), { tag: ['Lavoro'] });
  await modificaVoce(page, todo.locator('.wk-item').nth(1), { tag: ['Casa'] });
  await modificaVoce(page, todo.locator('.wk-item').nth(2), { tag: ['Lavoro'] });

  const chip = page.locator('#weekFiltro .filtro-chip');
  await expect(chip).toHaveText(['Tutti', 'Casa', 'Lavoro']);
  await chip.filter({ hasText: 'Lavoro' }).click();
  await valori(todo, ['Mail al capo', 'Report']);

  // Una voce scritta con il filtro attivo prende il tag del filtro e resta visibile
  await todo.locator('.wk-item:not(.nascosta)').last().locator('.wk-testo').click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Riunione');
  await valori(todo, ['Mail al capo', 'Report', 'Riunione']);

  await chip.filter({ hasText: 'Tutti' }).click();
  await valori(todo, ['Mail al capo', 'Spesa', 'Report', 'Riunione']);
  await expect(todo.locator('.wk-item').nth(3).locator('.wk-tag')).toHaveText(['Lavoro']);

  // Toccando di nuovo il filtro attivo si torna a "Tutti"
  await chip.filter({ hasText: 'Casa' }).click();
  await valori(todo, ['Spesa']);
  await chip.filter({ hasText: 'Casa' }).click();
  await valori(todo, ['Mail al capo', 'Spesa', 'Report', 'Riunione']);
});

test('Week: riordinare con il filtro attivo non perde le voci nascoste', async ({ page }) => {
  await apriApp(page);
  await vai(page, 'week');
  const todo = page.locator('#weekTodo');
  await todo.locator('.wk-ghost').click();
  for (const [i, t] of ['A', 'B', 'C'].entries()) {
    if (i) await page.keyboard.press('Enter');
    await page.keyboard.type(t);
  }
  await modificaVoce(page, todo.locator('.wk-item').nth(0), { tag: ['X'] });
  await modificaVoce(page, todo.locator('.wk-item').nth(2), { tag: ['X'] });
  await page.locator('#weekFiltro .filtro-chip', { hasText: 'X' }).click();
  await valori(todo, ['A', 'C']);

  const c = todo.locator('.wk-item:not(.nascosta)').nth(1);
  await c.evaluate(el => el.scrollIntoView({ block: 'center' }));
  const h = await c.locator('.wk-handle').boundingBox();
  const a = await todo.locator('.wk-item:not(.nascosta)').first().boundingBox();
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(500);
  for (let i = 1; i <= 10; i++) await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2 + (a.y + a.height * 0.2 - h.y - h.height / 2) * i / 10);
  await page.mouse.up();
  await valori(todo, ['C', 'A']);

  await page.locator('#weekFiltro .filtro-chip', { hasText: 'Tutti' }).click();
  await expect.poll(() => todo.locator('.wk-testo').evaluateAll(els => els.map(e => e.textContent).sort())).toEqual(['A', 'B', 'C']);
});

test('Note: Modifica sulle voci di checklist e collegamento con To Do nel box "In:"', async ({ page }) => {
  await apriApp(page);
  await page.locator('#btnMenu').click();
  await page.locator('.drawer-row .drawer-main').click();
  await page.locator('#fabNota').click();
  await page.locator('#notaTitolo').fill('Commissioni');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Ritirare pacco');
  await page.getByRole('button', { name: 'Checklist' }).click();

  const riga = page.locator('#notaRighe .riga-nota').first();
  await riga.locator('.riga-menu').click();
  await expect(page.locator('#genMenu .pop-item')).toHaveText(['Modifica', 'Aggiungi a To Do', 'Elimina']);
  await page.locator('#genMenu .pop-item', { hasText: 'Modifica' }).click();
  await expect(page.locator('.mv-info')).toContainText('Creato:');
  await expect(page.locator('.mv-info')).toContainText('In: Commissioni');
  await expect(page.locator('.mv-info')).not.toContainText('To Do');
  await page.locator('#mvOra').fill('17:00');
  await page.locator('#mvNuovoTag').fill('Commissioni');
  await page.keyboard.press('Enter');
  await page.locator('#modalActions .btn', { hasText: 'Salva' }).click();
  await expect(riga).toHaveAttribute('data-ora', '17:00');
  await expect(riga).toHaveAttribute('data-tag', 'Commissioni');

  // Aggiunta a To Do: la copia porta orario e tag, e ricorda la nota
  await riga.locator('.riga-menu').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Aggiungi a To Do' }).click();
  await riga.locator('.riga-menu').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Modifica' }).click();
  await expect(page.locator('.mv-info')).toContainText('In: Commissioni, To Do');
  await page.locator('#modalActions .btn', { hasText: 'Annulla' }).click();

  await page.locator('#btnMenu').click(); // indietro
  await vai(page, 'week');
  const voce = page.locator('#weekTodo .wk-item').first();
  await expect(voce.locator('.wk-ora')).toHaveText('17:00');
  await expect(voce.locator('.wk-tag')).toHaveText(['Commissioni']);
  await voce.locator('.wk-handle').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Modifica' }).click();
  await expect(page.locator('.mv-info')).toContainText('In: To Do, Commissioni');
  await page.locator('#modalActions .btn', { hasText: 'Annulla' }).click();

  await ricarica(page);
  await vai(page, 'week');
  await expect(page.locator('#weekTodo .wk-tag')).toHaveText(['Commissioni']);
});

// Swipe con il dito (eventi touch veri, come sul telefono)
async function swipeDito(page, da, a, y) {
  const cdp = await page.context().newCDPSession(page);
  const punto = x => [{ x, y, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: punto(da) });
  const passi = 12;
  for (let i = 1; i <= passi; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: punto(da + (a - da) * i / passi) });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

test('swipe verso destra apre il menu da qualsiasi sezione, verso sinistra lo chiude', async ({ page }) => {
  await apriApp(page);
  const drawer = page.locator('#drawer');
  await swipeDito(page, 60, 300, 520);
  await expect(drawer).toHaveClass(/open/);
  await swipeDito(page, 300, 60, 520);
  await expect(drawer).not.toHaveClass(/open/);

  // Da varie sezioni, anche partendo da un campo di testo (es. "Scrivi..." della Week)
  for (const pagina of ['week', 'impostazioni', 'spesa', 'workout']) {
    await vai(page, pagina);
    await page.waitForTimeout(300);
    for (const y of [160, 420]) {
      await swipeDito(page, 60, 300, y);
      await expect(drawer).toHaveClass(/open/);
      await swipeDito(page, 300, 60, y);
      await expect(drawer).not.toHaveClass(/open/);
    }
  }

  // Uno swipe corto non apre il menu
  await swipeDito(page, 60, 90, 420);
  await page.waitForTimeout(300);
  await expect(drawer).not.toHaveClass(/open/);
});

test('swipe con il mouse sul computer (fuori dai campi di testo)', async ({ page }) => {
  await apriApp(page);
  const drawer = page.locator('#drawer');
  await swipe(page, 60, 300, 700);
  await expect(drawer).toHaveClass(/open/);
  await swipe(page, 300, 60, 700);
  await expect(drawer).not.toHaveClass(/open/);
  // Uno swipe verticale non apre il menu
  await page.mouse.move(200, 300);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(205, 300 + i * 20);
  await page.mouse.up();
  await expect(drawer).not.toHaveClass(/open/);
});
