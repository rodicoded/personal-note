import { test, expect } from '@playwright/test';
import { apriApp, ricarica } from './helpers.mjs';

// Lavoro (in mappa) > Progetti (in mappa) > nota "Piano"; Lavoro > nota "Riunione"; Casa (in mappa) > nota "Spesa"
async function prepara(page, inMappa = true) {
  await page.evaluate(async inMappa => {
    const ora = Date.now();
    const nota = (id, titolo, cartellaId) => ({ id, titolo, cartellaId, righe: [{ id: id * 10, testo: 'x', check: null }], creataIl: ora, modificataIl: ora });
    Archivio.scrivi('cartelle', [{ id: 1, nome: 'Lavoro', parentId: null }, { id: 2, nome: 'Progetti', parentId: 1 }, { id: 3, nome: 'Casa', parentId: null }]);
    Archivio.scrivi('note', [nota(11, 'Piano', 2), nota(12, 'Riunione', 1), nota(13, 'Spesa', 3)]);
    Archivio.scrivi('mappa', inMappa ? { cartelle: [1, 2, 3], note: [11, 12, 13], vista: 'orizzontale' } : { cartelle: [3], note: [13], vista: 'orizzontale' });
    await Archivio.svuota();
  }, inMappa);
  await ricarica(page);
}
const nodi = page => page.locator('#mappaSvg .mappa-nodo text').allTextContents();
const menuNote = page => page.locator('#topNoteActions [aria-label="Altre opzioni"]');
const voceMenu = (page, testo) => page.locator('#genMenu .pop-item', { hasText: testo });

test('dentro una cartella in mappa il menu ⋮ ha "Mappa", che mostra solo l\'albero da lì in giù', async ({ page }) => {
  await apriApp(page);
  await prepara(page);
  // Nella pagina Note (fuori dalle cartelle) la voce non c'è
  await page.evaluate(() => apriCartella(null));
  await menuNote(page).click();
  await expect(voceMenu(page, 'Mappa')).toHaveCount(0);
  await page.evaluate(() => chiudiAzioni());

  await page.evaluate(() => apriCartella(1));
  await menuNote(page).click();
  await voceMenu(page, 'Mappa').click();
  expect(await page.evaluate(() => paginaCorrente)).toBe('mappa');
  await expect(page.locator('#titoloPagina')).toHaveText('Mappa · Lavoro');
  await expect(page.locator('#mappaInfo')).toContainText('Da «Lavoro» in giù · 1 cartella, 2 note');
  expect((await nodi(page)).sort()).toEqual(['Lavoro', 'Piano', 'Riunione', '▰ Progetti'].sort());

  // La freccia in alto riporta nella cartella
  await page.locator('#btnMenu').click();
  expect(await page.evaluate(() => [paginaCorrente, cartellaCorrente])).toEqual(['note', 1]);

  // La mappa dal menu laterale è di nuovo quella intera
  await page.evaluate(() => apriCartella(2));
  await menuNote(page).click();
  await voceMenu(page, 'Mappa').click();
  expect((await nodi(page)).sort()).toEqual(['Piano', 'Progetti'].sort());
  await page.evaluate(() => { radiceMappa = null; mostraPagina('mappa'); });
  await expect(page.locator('#titoloPagina')).toHaveText('Mappa');
  expect((await nodi(page)).length).toBe(7);
});

test('tasto indietro dalla mappa della cartella: torna alla cartella, poi come sempre', async ({ page }) => {
  await apriApp(page);
  await prepara(page);
  await page.evaluate(() => apriCartella(1));
  await menuNote(page).click();
  await voceMenu(page, 'Mappa').click();
  await page.locator('#mappaSvg').click({ position: { x: 5, y: 5 } }); // un tocco: le guardie dell'indietro si aggiornano
  await page.evaluate(() => history.back());
  await expect.poll(() => page.evaluate(() => [paginaCorrente, cartellaCorrente])).toEqual(['note', 1]);
  // Toccando la radice della mappa si apre la cartella
  await menuNote(page).click();
  await voceMenu(page, 'Mappa').click();
  await page.locator('#mappaSvg .mappa-nodo.radice').click();
  expect(await page.evaluate(() => [paginaCorrente, cartellaCorrente])).toEqual(['note', 1]);
});

test('una cartella non inclusa nella mappa non ha la voce "Mappa"', async ({ page }) => {
  await apriApp(page);
  await prepara(page, false);
  await page.evaluate(() => apriCartella(1));
  await menuNote(page).click();
  await expect(voceMenu(page, 'Ordina')).toBeVisible();
  await expect(voceMenu(page, 'Mappa')).toHaveCount(0);
  await page.evaluate(() => chiudiAzioni());
  await page.evaluate(() => apriCartella(3));
  await menuNote(page).click();
  await expect(voceMenu(page, 'Mappa')).toHaveCount(1);
});
