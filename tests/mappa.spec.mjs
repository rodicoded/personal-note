import { test, expect } from '@playwright/test';
import { apriApp, vai, ricarica, pulsantePopup } from './helpers.mjs';

async function apriNote(page) {
  await page.locator('#btnMenu').click();
  await page.locator('.drawer-row .drawer-main').click();
}

async function creaCartella(page, nome) {
  await page.locator('#topNoteActions [aria-label="Altre opzioni"]').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Crea cartella' }).click();
  await page.locator('#formCartella').fill(nome);
  await pulsantePopup(page, 1).click();
}

async function scriviNota(page, titolo) {
  await page.locator('#fabNota').click();
  await page.locator('#notaTitolo').fill(titolo);
  await page.keyboard.press('Enter');
  await page.keyboard.type('testo');
  await page.locator('#btnMenu').click(); // indietro
}

const nodi = page => page.locator('#mappaSvg .mappa-nodo text').allTextContents();
const tile = (page, nome) => page.locator('.folder-tile', { hasText: nome });

test('pallini nella sezione Note (a cascata) e mappa con le sole cose selezionate', async ({ page }) => {
  await apriApp(page);
  await apriNote(page);
  await creaCartella(page, 'Lavoro');
  await creaCartella(page, 'Casa');
  await scriviNota(page, 'Idee sciolte');
  await tile(page, 'Lavoro').click();
  await creaCartella(page, 'Progetti');
  await scriviNota(page, 'Riunione lunedì');
  await tile(page, 'Progetti').click();
  await scriviNota(page, 'Sito nuovo');
  await page.locator('#btnMenu').click();
  await page.locator('#btnMenu').click(); // torna alla radice

  // Mappa vuota finché non si seleziona niente
  await vai(page, 'mappa');
  await expect(page.locator('#mappaVuota')).toBeVisible();
  await page.getByRole('button', { name: 'Vai alle Note' }).click();

  // Pallino su "Lavoro": include anche sottocartella e note (a cascata)
  await tile(page, 'Lavoro').locator('.mappa-dot').click();
  await expect(tile(page, 'Lavoro').locator('.mappa-dot')).toHaveClass(/on/);
  await expect(tile(page, 'Lavoro')).toBeVisible(); // il pallino non apre la cartella
  await tile(page, 'Lavoro').click();
  await expect(tile(page, 'Progetti').locator('.mappa-dot')).toHaveClass(/on/);
  await expect(page.locator('.note-item', { hasText: 'Riunione lunedì' }).locator('.mappa-dot')).toHaveClass(/on/);
  // Tolgo una sola nota
  await page.locator('.note-item', { hasText: 'Riunione lunedì' }).locator('.mappa-dot').click();
  await expect(page.locator('#page-note')).toHaveClass(/active/); // il pallino non apre la nota
  // Una nota nuova dentro una cartella in mappa entra nella mappa
  await scriviNota(page, 'Budget');
  await expect(page.locator('.note-item', { hasText: 'Budget' }).locator('.mappa-dot')).toHaveClass(/on/);
  await page.locator('#btnMenu').click(); // dentro una cartella il pulsante in alto è "indietro": torna alla radice

  await vai(page, 'mappa');
  await expect(page.locator('#mappaArea')).toBeVisible();
  const testi = await nodi(page);
  expect(testi).toEqual(expect.arrayContaining(['Note', '▰ Lavoro', '▰ Progetti', 'Sito nuovo', 'Budget']));
  expect(testi).not.toContain('Riunione lunedì');
  expect(testi).not.toContain('▰ Casa');
  expect(testi).not.toContain('Idee sciolte');
  await expect(page.locator('#mappaInfo')).toContainText('2 cartelle, 2 note');

  // Tocco su un nodo nota: apre la nota
  await page.locator('#mappaSvg .mappa-nodo', { hasText: 'Sito nuovo' }).click();
  await expect(page.locator('#page-notaEdit')).toHaveClass(/active/);
  await expect(page.locator('#notaTitolo')).toHaveValue('Sito nuovo');

  // La selezione resta dopo il riavvio
  await ricarica(page);
  await vai(page, 'mappa');
  expect(await nodi(page)).toEqual(expect.arrayContaining(['▰ Lavoro', 'Sito nuovo', 'Budget']));
});

test('la mappa cambia vista (orizzontale, radiale, verticale) e la scelta resta', async ({ page }) => {
  await apriApp(page);
  await apriNote(page);
  await creaCartella(page, 'A');
  await creaCartella(page, 'B');
  await tile(page, 'A').locator('.mappa-dot').click();
  await tile(page, 'B').locator('.mappa-dot').click();
  await vai(page, 'mappa');
  await expect(page.locator('#btnVistaMappa')).toBeVisible();

  const posizioni = () => page.locator('#mappaSvg .mappa-nodo').evaluateAll(els => els.map(e => e.getAttribute('transform')));
  const orizzontale = await posizioni();
  await page.locator('#btnVistaMappa').click();
  await expect(page.locator('#genMenu .pop-item')).toHaveText([/Mappa mentale \(orizzontale\)/, /Radiale/, /Albero verticale/]);
  await page.locator('#genMenu .pop-item', { hasText: 'Albero verticale' }).click();
  await expect(page.locator('#mappaInfo')).toContainText('Albero verticale');
  expect(await posizioni()).not.toEqual(orizzontale);
  await page.locator('#btnVistaMappa').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Radiale' }).click();
  await expect(page.locator('#mappaInfo')).toContainText('Radiale');

  await ricarica(page);
  await vai(page, 'mappa');
  await expect(page.locator('#mappaInfo')).toContainText('Radiale');

  // Zoom con i pulsanti
  const scala = () => page.locator('#mappaContenuto').getAttribute('transform');
  const prima = await scala();
  await page.getByRole('button', { name: 'Ingrandisci' }).click();
  expect(await scala()).not.toBe(prima);
  await page.getByRole('button', { name: 'Centra la mappa' }).click();
  expect(await scala()).toBe(prima);
});
