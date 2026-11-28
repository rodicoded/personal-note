import { test, expect } from '@playwright/test';
import { apriApp, vai, pulsantePopup, ricarica } from './helpers.mjs';

async function apriNote(page) {
  await page.locator('#btnMenu').click();
  await page.locator('.drawer-row .drawer-main').click();
  await expect(page.locator('#page-note')).toHaveClass(/active/);
}

async function creaCartella(page, nome) {
  await page.locator('#topNoteActions [aria-label="Altre opzioni"]').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Crea cartella' }).click();
  await page.locator('#formCartella').fill(nome);
  await pulsantePopup(page, 1).click();
  await expect(page.locator('#modalOverlay')).not.toHaveClass(/open/);
}

const tile = (page, nome) => page.locator('.folder-tile', { hasText: nome });
const titolo = page => page.locator('#titoloPagina');

// Scrive una nota con una checklist di più voci
async function notaConChecklist(page, titoloNota, voci) {
  await page.locator('#fabNota').click();
  await page.locator('#notaTitolo').fill(titoloNota);
  await page.keyboard.press('Enter');
  await page.keyboard.type(voci[0]);
  await page.locator('.editor-toolbar .btn', { hasText: 'Checklist' }).click();
  for (const v of voci.slice(1)) { await page.keyboard.press('Enter'); await page.keyboard.type(v); }
}
const testiRighe = page => page.locator('#notaRighe .riga-testo').evaluateAll(els => els.map(e => e.value));

test('colori delle note: più tinte e un colore scelto a piacere, con testo leggibile', async ({ page }) => {
  await apriApp(page);
  await apriNote(page);
  await page.locator('#fabNota').click();
  await page.locator('#notaTitolo').fill('Colorata');
  await page.locator('#btnNotaMenu').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Colore nota' }).click();
  expect(await page.locator('#modalBody .swatch').count()).toBeGreaterThanOrEqual(20);
  await page.locator('#modalBody .swatch', { hasText: 'Notte' }).click();
  // Su un colore scuro il testo diventa chiaro
  await expect(page.locator('#editorNota')).toHaveCSS('--nt', '#f3f3f3');
  // Colore personalizzato
  await page.locator('#btnNotaMenu').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Colore nota' }).click();
  await page.locator('#modalBody .input-colore').evaluate(el => { el.value = '#ffe0f0'; el.dispatchEvent(new Event('change', { bubbles: true })); });
  await expect(page.locator('#editorNota')).toHaveCSS('--nc', '#ffe0f0');
  await expect(page.locator('#editorNota')).toHaveCSS('--nt', '#232323');
  await ricarica(page);
  expect(await page.evaluate(() => Archivio.leggi('note', [])[0].colore)).toBe('#ffe0f0');
});

test('indietro torna alla cartella da cui si veniva, anche arrivando dal menu laterale', async ({ page }) => {
  await apriApp(page);
  await apriNote(page);
  await creaCartella(page, 'Lavoro');
  await creaCartella(page, 'Casa');
  await tile(page, 'Lavoro').click();
  await creaCartella(page, 'Progetti');
  await tile(page, 'Progetti').click();
  await expect(titolo(page)).toContainText('Progetti');

  // Dal menu laterale salto in "Casa"
  await page.evaluate(() => apriMenu());
  await page.locator('#drawer .df-main', { hasText: 'Casa' }).click();
  await expect(titolo(page)).toContainText('Casa');

  // Indietro: torna a Progetti (dove ero), non al primo livello
  await page.locator('#btnMenu').click();
  await expect(titolo(page)).toContainText('Progetti');
  await page.locator('#btnMenu').click();
  await expect(titolo(page)).toContainText('Lavoro');
  await page.locator('#btnMenu').click();
  await expect(page.locator('#btnMenu')).toHaveAttribute('aria-label', 'Apri menu');
  await expect(tile(page, 'Casa')).toBeVisible();
});

test('i ⋮ delle checkbox hanno Elimina, che chiede se togliere la voce anche dalla Week', async ({ page }) => {
  await apriApp(page);
  await apriNote(page);
  await notaConChecklist(page, 'Spesa bici', ['Corona', 'Catena', 'Pedali']);
  await expect.poll(() => testiRighe(page)).toEqual(['Corona', 'Catena', 'Pedali']);

  const menuDi = async testo => {
    await page.locator('#notaRighe .riga-nota', { has: page.locator(`textarea:text-is("${testo}")`) }).locator('.riga-menu').click();
  };
  await menuDi('Catena');
  await expect(page.locator('#genMenu .pop-item')).toHaveText(['Modifica', 'Aggiungi a To Do', 'Elimina']);
  await page.locator('#genMenu .pop-item', { hasText: 'Elimina' }).click();
  await expect.poll(() => testiRighe(page)).toEqual(['Corona', 'Pedali']);

  // Una voce già nella Week: chiede cosa fare
  await menuDi('Pedali');
  await page.locator('#genMenu .pop-item', { hasText: 'Aggiungi a To Do' }).click();
  await menuDi('Pedali');
  await page.locator('#genMenu .pop-item', { hasText: 'Elimina' }).click();
  await expect(page.locator('#modalTitolo')).toHaveText('Elimina voce');
  await page.locator('#modalActions .btn', { hasText: 'Anche da To Do' }).click();
  await expect.poll(() => testiRighe(page)).toEqual(['Corona']);
  expect(await page.evaluate(() => Archivio.leggi('week', {}).todo.length)).toBe(0);
});

test('tenendo premuti i ⋮ si riordinano le voci della checklist', async ({ page }) => {
  await apriApp(page);
  await apriNote(page);
  await notaConChecklist(page, 'Ordine', ['Uno', 'Due', 'Tre']);
  await expect.poll(() => testiRighe(page)).toEqual(['Uno', 'Due', 'Tre']);
  const maniglia = page.locator('#notaRighe .riga-menu').nth(2);
  const box = await maniglia.boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(550);
  for (let dy = 0; dy <= 90; dy += 10) await page.mouse.move(x, y - dy);
  await page.mouse.up();
  await expect.poll(() => testiRighe(page)).toEqual(['Tre', 'Uno', 'Due']);
  await expect(page.locator('#genMenu')).not.toHaveClass(/open/); // il trascinamento non apre il menu
  await ricarica(page);
  expect(await page.evaluate(() => Archivio.leggi('note', [])[0].righe.map(r => r.testo))).toEqual(['Tre', 'Uno', 'Due']);
});
