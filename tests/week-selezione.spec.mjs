import { test, expect } from '@playwright/test';
import { apriApp, vai, ricarica } from './helpers.mjs';

const giorno = (page, nome) => page.locator('.wk-day', { has: page.locator('.day-head', { hasText: nome }) });
const testi = lista => lista.locator('.wk-item:not(.nascosta) .wk-testo').allTextContents();

async function scriviVoci(page, contenitore, voci) {
  await contenitore.locator('.wk-ghost').click();
  for (let i = 0; i < voci.length; i++) {
    if (i > 0) await page.keyboard.press('Enter');
    await page.keyboard.type(voci[i]);
  }
}

// Seleziona dal carattere "da" della voce idA al carattere "a" della voce idB
async function seleziona(page, testoA, da, testoB, a) {
  await page.evaluate(([testoA, da, testoB, a]) => {
    const tutte = [...week.todo, ...Object.values(week.giorni).flat()];
    const va = tutte.find(v => v.testo === testoA), vb = tutte.find(v => v.testo === testoB);
    impostaSelezioneWeek({ inizio: { id: String(va.id), off: da }, fine: { id: String(vb.id), off: a } });
  }, [testoA, da, testoB, a]);
}

test('Week: si selezionano più righe e Backspace le cancella', async ({ page }) => {
  await apriApp(page);
  await vai(page, 'week');
  const lun = giorno(page, 'Lunedì');
  await scriviVoci(page, lun, ['Palestra', 'Spesa', 'Bollette', 'Dentista']);
  await expect.poll(() => testi(lun)).toEqual(['Palestra', 'Spesa', 'Bollette', 'Dentista']);
  // Da "Spesa" (inizio) a "Bollette" (fine): restano Palestra, una riga vuota e Dentista
  await seleziona(page, 'Spesa', 0, 'Bollette', 8);
  expect(await page.evaluate(() => window.getSelection().toString())).toContain('Spesa');
  await page.keyboard.press('Backspace');
  await expect.poll(() => testi(lun)).toEqual(['Palestra', '', 'Dentista']);
  // Backspace sulla riga rimasta vuota la toglie
  await page.keyboard.press('Backspace');
  await expect.poll(() => testi(lun)).toEqual(['Palestra', 'Dentista']);
  await ricarica(page);
  expect(await page.evaluate(() => week.giorni.lun.map(v => v.testo))).toEqual(['Palestra', 'Dentista']);
});

test('Week: più voci selezionate hanno un solo ⋮ per spostarle o eliminarle', async ({ page }) => {
  await apriApp(page);
  await vai(page, 'week');
  const lun = giorno(page, 'Lunedì');
  await scriviVoci(page, lun, ['Uno', 'Due', 'Tre']);
  await seleziona(page, 'Uno', 1, 'Due', 2);
  const btn = page.locator('#menuGruppoWeek');
  await expect(btn).toBeVisible();
  await expect(page.locator('#menuGruppoWeekN')).toHaveText('2 voci');
  await expect(page.locator('#page-week .wk-item.in-gruppo')).toHaveCount(2);
  await btn.click();
  await expect(page.locator('#genMenu .pop-item')).toHaveText(['Sposta in To Do', 'Sposta nella settimana', 'Elimina (2)']);
  await page.locator('#genMenu .pop-item', { hasText: 'Sposta nella settimana' }).click();
  await page.locator('#genMenu .pop-item', { hasText: 'Venerdì' }).click();
  await expect.poll(() => testi(lun)).toEqual(['Tre']);
  await expect.poll(() => testi(giorno(page, 'Venerdì'))).toEqual(['Uno', 'Due']);

  // Elimina in blocco
  await seleziona(page, 'Uno', 0, 'Due', 3);
  await btn.click();
  await page.locator('#genMenu .pop-item', { hasText: 'Elimina (2)' }).click();
  await expect(giorno(page, 'Venerdì').locator('.wk-ghost')).toBeVisible();
  expect(await page.evaluate(() => week.giorni.ven.length)).toBe(0);
});

test('Week: tenendo premuto il ⋮ unico si spostano più voci in un altro giorno', async ({ page }) => {
  await apriApp(page);
  await vai(page, 'week');
  await scriviVoci(page, giorno(page, 'Lunedì'), ['A', 'B', 'C']);
  await scriviVoci(page, giorno(page, 'Martedì'), ['X', 'Y']);
  await seleziona(page, 'A', 0, 'B', 1);
  const btn = page.locator('#menuGruppoWeek');
  await expect(btn).toBeVisible();
  const da = await btn.boundingBox();
  const bersaglio = await giorno(page, 'Martedì').locator('.wk-item', { has: page.locator('.wk-testo', { hasText: /^Y$/ }) }).boundingBox();
  await page.mouse.move(da.x + da.width / 2, da.y + da.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(500);
  const passi = 14;
  for (let k = 1; k <= passi; k++) {
    await page.mouse.move(da.x + da.width / 2, da.y + (bersaglio.y + bersaglio.height * 0.25 - da.y) * k / passi);
  }
  await page.mouse.up();
  await expect.poll(() => testi(giorno(page, 'Martedì'))).toEqual(['X', 'A', 'B', 'Y']);
  await expect.poll(() => testi(giorno(page, 'Lunedì'))).toEqual(['C']);
});

test('Week: nella vista estesa il testo lungo va a capo, con una sola casella all\'inizio', async ({ page }) => {
  await apriApp(page);
  await vai(page, 'week');
  const lun = giorno(page, 'Lunedì');
  const lungo = 'Chiamare il meccanico per la revisione della macchina e chiedere anche il preventivo per le gomme invernali';
  await scriviVoci(page, lun, [lungo]);
  const voce = lun.locator('.wk-item').first();
  const hTesto = (await voce.locator('.wk-testo').boundingBox()).height;
  expect(hTesto).toBeGreaterThan(40); // almeno due righe
  await expect(voce.locator('.chk')).toHaveCount(1);
  const chk = await voce.locator('.chk').boundingBox();
  const testo = await voce.locator('.wk-testo').boundingBox();
  expect(chk.y).toBeLessThan(testo.y + 30); // la casella è in alto, alla prima riga
  await expect(voce.locator('.wk-testo')).toHaveText(lungo);

  // Nella griglia resta su una riga
  await page.locator('#btnVistaWorkout').click();
  await expect(page.locator('#page-week')).toHaveClass(/vista-griglia/);
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  const hGriglia = (await voce.locator('.wk-testo').boundingBox()).height;
  expect(hGriglia).toBeLessThan(38); // una riga sola (due righe sarebbero oltre 45)
});

test('Week: con il filtro attivo selezionare e cancellare non tocca le voci nascoste', async ({ page }) => {
  await apriApp(page);
  await vai(page, 'week');
  const todo = page.locator('#weekTodo');
  await scriviVoci(page, todo, ['Mail', 'Spesa', 'Report']);
  // "Spesa" con il tag Casa, le altre con Lavoro
  await page.evaluate(() => { week.todo.forEach(v => { v.tag = [v.testo === 'Spesa' ? 'Casa' : 'Lavoro']; }); salvaWeek(); renderWeek(); });
  await page.locator('#weekFiltro .filtro-chip', { hasText: 'Lavoro' }).click();
  await expect.poll(() => testi(todo)).toEqual(['Mail', 'Report']);
  await seleziona(page, 'Mail', 0, 'Report', 6);
  await page.keyboard.press('Backspace');
  await page.locator('#weekFiltro .filtro-chip', { hasText: 'Tutti' }).click();
  await expect.poll(() => page.evaluate(() => week.todo.map(v => v.testo))).toEqual(['', 'Spesa']);
});
