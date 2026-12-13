import { test, expect } from '@playwright/test';
import { apriApp, vai, ricarica } from './helpers.mjs';

const giorno = (page, nome) => page.locator('.wk-day', { has: page.locator('.day-head', { hasText: nome }) });
const testi = lista => lista.locator('.wk-testo');
// Attende che i campi di una lista contengano esattamente questi testi, in quest'ordine
const valori = (lista, attesi) =>
  expect.poll(() => lista.locator('.wk-testo').evaluateAll(els => els.map(e => e.textContent))).toEqual(attesi);

// Scrive più voci in un giorno vuoto: si scrive direttamente sulla riga libera, poi Invio
async function scriviVoci(page, contenitore, voci) {
  await contenitore.locator('.wk-ghost').click();
  for (let i = 0; i < voci.length; i++) {
    if (i > 0) await page.keyboard.press('Enter');
    await page.keyboard.type(voci[i]);
  }
}

// Tiene premuti i ⋮ di una voce e la trascina fino al punto indicato
// (si mira al terzo superiore del bersaglio: "sopra" la sua metà = prima di lui)
async function trascina(page, voce, verso) {
  // Al centro dello schermo, lontano dai bordi dove parte lo scorrimento automatico
  await voce.evaluate(el => el.scrollIntoView({ block: 'center' }));
  const h = await voce.locator('.wk-handle').boundingBox();
  const da = { x: h.x + h.width / 2, y: h.y + h.height / 2 };
  const t = await verso.boundingBox();
  const a = { x: da.x, y: t.y + t.height * 0.3 };
  await page.mouse.move(da.x, da.y);
  await page.mouse.down();
  await page.waitForTimeout(500);
  const passi = 15;
  for (let i = 1; i <= passi; i++) await page.mouse.move(da.x, da.y + (a.y - da.y) * i / passi);
  await page.waitForTimeout(100);
  await page.mouse.up();
}

test.describe('Workout', () => {
  test('esercizi per giorno, note e vista griglia restano dopo il riavvio', async ({ page }) => {
    await apriApp(page);
    await vai(page, 'workout');
    await expect(page.locator('#titoloPagina')).toHaveText('Workout');
    await expect(page.locator('.wo-day .day-head')).toHaveText([/Lunedì/, /Martedì/, /Mercoledì/, /Giovedì/, /Venerdì/, /Sabato/, /Domenica/]);
    await expect(page.locator('.wo-day.oggi .day-badge')).toHaveText('Oggi');

    await page.locator('.wo-testo[data-g="lun"]').fill('Panca 4x8\nTrazioni 3x6');
    await page.locator('.wo-testo[data-g="gio"]').fill('Gambe');
    await page.locator('#workoutNote').fill('Riscaldamento 10 minuti');

    await page.locator('#btnVistaWorkout').click();
    await expect(page.locator('#page-workout')).toHaveClass(/vista-griglia/);
    await expect(page.locator('#btnVistaWorkout')).toHaveAttribute('aria-label', 'Vista taccuino');

    await ricarica(page);
    await vai(page, 'workout');
    await expect(page.locator('#page-workout')).toHaveClass(/vista-griglia/);
    await expect(page.locator('.wo-testo[data-g="lun"]')).toHaveValue('Panca 4x8\nTrazioni 3x6');
    await expect(page.locator('.wo-testo[data-g="gio"]')).toHaveValue('Gambe');
    await expect(page.locator('#workoutNote')).toHaveValue('Riscaldamento 10 minuti');

    await page.locator('#btnVistaWorkout').click();
    await expect(page.locator('#page-workout')).not.toHaveClass(/vista-griglia/);
  });
});

test.describe('Week', () => {
  test('checklist per giorno e To Do, spunte e menu ⋮ per spostare ed eliminare', async ({ page }) => {
    await apriApp(page);
    await vai(page, 'week');
    await expect(page.locator('#titoloPagina')).toHaveText('Week');

    await scriviVoci(page, giorno(page, 'Lunedì'), ['Palestra', 'Chiamare Ludo', 'Bollette']);
    await valori(giorno(page, 'Lunedì'), ['Palestra', 'Chiamare Ludo', 'Bollette']);
    await giorno(page, 'Lunedì').locator('.wk-item').first().locator('input[type=checkbox]').check();
    await expect(giorno(page, 'Lunedì').locator('.wk-item').first()).toHaveClass(/done/);

    // Tocco sui ⋮ di una voce del giorno: Elimina / Sposta in To Do
    await giorno(page, 'Lunedì').locator('.wk-item', { has: page.locator('.wk-testo', { hasText: /^Chiamare Ludo$/ }) }).locator('.wk-handle').click();
    await expect(page.locator('#genMenu .pop-item')).toHaveText(['Modifica', 'Aggiungi a una nota', 'Sposta in To Do', 'Elimina']);
    await page.locator('#genMenu .pop-item', { hasText: 'Sposta in To Do' }).click();
    await valori(page.locator('#weekTodo'), ['Chiamare Ludo']);

    // Tocco sui ⋮ di una voce di To Do: Elimina / Sposta nella settimana → giorno
    await page.locator('#weekTodo .wk-handle').click();
    await expect(page.locator('#genMenu .pop-item')).toHaveText(['Modifica', 'Aggiungi a una nota', 'Sposta nella settimana', 'Elimina']);
    await page.locator('#genMenu .pop-item', { hasText: 'Sposta nella settimana' }).click();
    await page.locator('#genMenu .pop-item', { hasText: 'Mercoledì' }).click();
    await valori(giorno(page, 'Mercoledì'), ['Chiamare Ludo']);
    await expect(page.locator('#weekTodo .wk-item')).toHaveCount(0);

    // Elimina
    await giorno(page, 'Lunedì').locator('.wk-item', { has: page.locator('.wk-testo', { hasText: /^Bollette$/ }) }).locator('.wk-handle').click();
    await page.locator('#genMenu .pop-item', { hasText: 'Elimina' }).click();
    await valori(giorno(page, 'Lunedì'), ['Palestra']);

    // To Do: aggiungi voci
    await scriviVoci(page, page.locator('#weekTodo'), ['Rinnovare passaporto', 'Comprare regalo']);

    await ricarica(page);
    await vai(page, 'week');
    await valori(giorno(page, 'Lunedì'), ['Palestra']);
    await expect(giorno(page, 'Lunedì').locator('.wk-item').first()).toHaveClass(/done/);
    await valori(giorno(page, 'Mercoledì'), ['Chiamare Ludo']);
    await valori(page.locator('#weekTodo'), ['Rinnovare passaporto', 'Comprare regalo']);
  });

  test('tenendo premuti i ⋮ una voce si sposta da un giorno all\'altro e si riordina', async ({ page }) => {
    await apriApp(page);
    await vai(page, 'week');
    await scriviVoci(page, giorno(page, 'Lunedì'), ['A', 'B', 'C']);
    await scriviVoci(page, giorno(page, 'Martedì'), ['D']);

    // Riordino nello stesso giorno: "C" sopra "A"
    await trascina(page, giorno(page, 'Lunedì').locator('.wk-item').nth(2), giorno(page, 'Lunedì').locator('.wk-item').first());
    await valori(giorno(page, 'Lunedì'), ['C', 'A', 'B']);

    // Da lunedì a martedì, sotto "D"
    const martediD = giorno(page, 'Martedì').locator('.wk-item').first();
    const box = await martediD.boundingBox();
    await trascina(page, giorno(page, 'Lunedì').locator('.wk-item', { has: page.locator('.wk-testo', { hasText: /^A$/ }) }), {
      boundingBox: async () => ({ ...box, y: box.y + box.height * 0.8, height: 1 })
    });
    await valori(giorno(page, 'Lunedì'), ['C', 'B']);
    await valori(giorno(page, 'Martedì'), ['D', 'A']);

    // In un giorno vuoto (mercoledì)
    await trascina(page, giorno(page, 'Lunedì').locator('.wk-item').first(), giorno(page, 'Mercoledì').locator('.wk-list'));
    await valori(giorno(page, 'Mercoledì'), ['C']);

    await ricarica(page);
    await vai(page, 'week');
    await valori(giorno(page, 'Lunedì'), ['B']);
    await valori(giorno(page, 'Martedì'), ['D', 'A']);
    await valori(giorno(page, 'Mercoledì'), ['C']);
  });

  test('le voci di To Do si riordinano solo dentro To Do', async ({ page }) => {
    await apriApp(page);
    await vai(page, 'week');
    await scriviVoci(page, page.locator('#weekTodo'), ['Uno', 'Due', 'Tre']);
    const todo = page.locator('#weekTodo');
    await trascina(page, todo.locator('.wk-item').nth(2), todo.locator('.wk-item').first());
    await valori(todo, ['Tre', 'Uno', 'Due']);

    // Trascinandola sopra, verso i giorni, resta comunque in To Do
    await trascina(page, todo.locator('.wk-item').nth(1), page.locator('.blocco-note h3', { hasText: 'To Do' }));
    await valori(todo, ['Uno', 'Tre', 'Due']);
    await expect(testi(todo)).toHaveCount(3);
    await expect(giorno(page, 'Domenica').locator('.wk-item')).toHaveCount(0);
  });

  test('Backspace su una voce vuota la elimina', async ({ page }) => {
    await apriApp(page);
    await vai(page, 'week');
    await scriviVoci(page, giorno(page, 'Venerdì'), ['Cena']);
    await page.keyboard.press('Enter');
    await expect(giorno(page, 'Venerdì').locator('.wk-item')).toHaveCount(2);
    await page.keyboard.press('Backspace');
    await expect(giorno(page, 'Venerdì').locator('.wk-item')).toHaveCount(1);
  });
});

test.describe('Week: novità', () => {
  test('si scrive direttamente nel giorno; toccando lo spazio libero si aggiunge una riga', async ({ page }) => {
    await apriApp(page);
    await vai(page, 'week');
    await expect(page.locator('.wk-add')).toHaveCount(0);
    await expect(giorno(page, 'Sabato').locator('.wk-ghost')).toHaveAttribute('placeholder', 'Scrivi...');
    await giorno(page, 'Sabato').locator('.wk-ghost').click();
    await page.keyboard.type('Cena');
    await valori(giorno(page, 'Sabato'), ['Cena']);
    await expect(giorno(page, 'Sabato').locator('.wk-ghost')).toHaveCount(0);
    // Tocco sul titolo del giorno (spazio libero): nuova riga in fondo
    await giorno(page, 'Sabato').locator('.day-head').click();
    await page.keyboard.type('Cinema');
    await valori(giorno(page, 'Sabato'), ['Cena', 'Cinema']);
  });

  test('Modifica: orario tra casella e testo, tag, data di creazione; tutto resta dopo il riavvio', async ({ page }) => {
    await apriApp(page);
    await vai(page, 'week');
    await scriviVoci(page, giorno(page, 'Martedì'), ['Riunione']);
    await giorno(page, 'Martedì').locator('.wk-handle').click();
    await page.locator('#genMenu .pop-item', { hasText: 'Modifica' }).click();
    await expect(page.locator('#modalTitolo')).toHaveText('Modifica');
    await expect(page.locator('.mv-info')).toContainText(/Creato: \S+ \d+ \S+ \d{4} alle \d{2}:\d{2}/);
    await expect(page.locator('.mv-info')).toContainText('In: Martedì');

    await page.locator('#mvOra').fill('08:30');
    await page.locator('#mvNuovoTag').fill('Lavoro');
    await page.keyboard.press('Enter');
    await page.locator('#mvNuovoTag').fill('Urgente');
    await page.locator('#modalActions .btn', { hasText: 'Salva' }).click();

    const voce = giorno(page, 'Martedì').locator('.wk-item');
    await expect(voce.locator('.wk-ora')).toHaveText('08:30');
    await expect(voce.locator('.wk-tag')).toHaveText(['Lavoro', 'Urgente']);
    // L'orario sta tra la casella e il testo
    const x = async sel => (await voce.locator(sel).boundingBox()).x;
    expect(await x('.chk')).toBeLessThan(await x('.wk-ora'));
    expect(await x('.wk-ora')).toBeLessThan(await x('.wk-testo'));

    // Il tag già usato viene proposto su un'altra voce
    await scriviVoci(page, page.locator('#weekTodo'), ['Mail']);
    await page.locator('#weekTodo .wk-handle').click();
    await page.locator('#genMenu .pop-item', { hasText: 'Modifica' }).click();
    await page.locator('#mvSugg .mv-tag', { hasText: 'Lavoro' }).click();
    await expect(page.locator('#mvTags .mv-tag')).toHaveText(['Lavoro ✕']);
    await page.locator('#modalActions .btn', { hasText: 'Salva' }).click();
    await expect(page.locator('#weekTodo .wk-tag')).toHaveText(['Lavoro']);

    await ricarica(page);
    await vai(page, 'week');
    await expect(giorno(page, 'Martedì').locator('.wk-ora')).toHaveText('08:30');
    await expect(giorno(page, 'Martedì').locator('.wk-tag')).toHaveText(['Lavoro', 'Urgente']);

    // Togliere l'orario
    await giorno(page, 'Martedì').locator('.wk-handle').click();
    await page.locator('#genMenu .pop-item', { hasText: 'Modifica' }).click();
    await page.locator('.mv-ora .btn', { hasText: 'Nessuno' }).click();
    await page.locator('#modalActions .btn', { hasText: 'Salva' }).click();
    await expect(giorno(page, 'Martedì').locator('.wk-ora')).toHaveCount(0);
  });

  test('vista griglia anche nella Week, indipendente dal Workout, e trascinamento tra giorni affiancati', async ({ page }) => {
    await apriApp(page);
    await vai(page, 'week');
    await expect(page.locator('#btnVistaWorkout')).toBeVisible();
    await scriviVoci(page, giorno(page, 'Lunedì'), ['A', 'B']);
    await page.locator('#btnVistaWorkout').click();
    await expect(page.locator('#page-week')).toHaveClass(/vista-griglia/);

    // Lunedì e Martedì sono affiancati: si trascina "B" verso destra, nel Martedì vuoto
    const b = giorno(page, 'Lunedì').locator('.wk-item').nth(1);
    await b.evaluate(el => el.scrollIntoView({ block: 'center' }));
    const h = await b.locator('.wk-handle').boundingBox();
    const dest = await giorno(page, 'Martedì').locator('.wk-list').boundingBox();
    const da = { x: h.x + h.width / 2, y: h.y + h.height / 2 };
    const a = { x: dest.x + dest.width / 2, y: dest.y + dest.height / 2 };
    await page.mouse.move(da.x, da.y);
    await page.mouse.down();
    await page.waitForTimeout(500);
    for (let i = 1; i <= 12; i++) await page.mouse.move(da.x + (a.x - da.x) * i / 12, da.y + (a.y - da.y) * i / 12);
    await page.mouse.up();
    await valori(giorno(page, 'Lunedì'), ['A']);
    await valori(giorno(page, 'Martedì'), ['B']);

    await ricarica(page);
    await vai(page, 'week');
    await expect(page.locator('#page-week')).toHaveClass(/vista-griglia/);
    await vai(page, 'workout');
    await expect(page.locator('#page-workout')).not.toHaveClass(/vista-griglia/);
  });
});

test.describe('Impostazioni: zoom e barre di sistema', () => {
  test('lo zoom scelto si applica a tutta l\'app e resta dopo il riavvio', async ({ page }) => {
    await apriApp(page);
    await vai(page, 'impostazioni');
    await expect(page.locator('#zoomOptions .mode-btn')).toHaveText([/Piccolo/, /Normale/, /Grande/, /Molto grande/]);
    await expect(page.locator('#zoomOptions .mode-btn.selected')).toContainText('Normale');
    const prima = await page.locator('#titoloPagina').boundingBox();
    await page.locator('#zoomOptions .mode-btn').nth(2).click();
    await expect(page.locator('html')).toHaveCSS('zoom', '1.15');
    const dopo = await page.locator('#titoloPagina').boundingBox();
    expect(dopo.height).toBeGreaterThan(prima.height);
    await ricarica(page);
    await expect(page.locator('html')).toHaveCSS('zoom', '1.15');
  });

  test('il colore delle barre di sistema segue lo sfondo del tema', async ({ page }) => {
    await apriApp(page);
    const colore = () => page.locator('meta[name="theme-color"]').getAttribute('content');
    expect(await colore()).toBe('#f4f6f8');
    await vai(page, 'impostazioni');
    await page.locator('.mode-btn', { hasText: 'Scuro' }).click();
    expect(await colore()).toBe('#121418');
    await page.locator('.swatch', { hasText: 'Arancio' }).click();
    expect(await colore()).toBe('#121418');
    await ricarica(page);
    expect(await colore()).toBe('#121418');
  });
});
