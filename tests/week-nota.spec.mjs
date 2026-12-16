import { test, expect } from '@playwright/test';
import { apriApp, ricarica } from './helpers.mjs';

// Week con due voci in To Do (una arrivata da una nota) e una nota "Spesa" senza collegamenti
async function prepara(page) {
  await page.evaluate(async () => {
    const ora = Date.now();
    Archivio.scrivi('note', [
      { id: 1, titolo: 'Bici', righe: [{ id: 2, testo: 'Titolo', check: null }, { id: 3, testo: 'Corona', check: false, inToDo: 10 }], creataIl: ora, modificataIl: ora },
      { id: 5, titolo: 'Spesa', righe: [{ id: 6, testo: 'Pane', check: false }], creataIl: ora, modificataIl: ora - 1000 }]);
    const giorni = Object.fromEntries(GIORNI.map(g => [g.id, []]));
    giorni.mar = [{ id: 12, testo: 'Dentista', check: false }];
    Archivio.scrivi('week', { vista: 'taccuino', giorni, ultimaPulizia: chiaveGiorno(),
      todo: [{ id: 10, testo: 'Corona', check: false, daNota: 1, daRiga: 3 }, { id: 11, testo: 'Latte', check: false, tag: ['Casa'], ora: '18:00' }] });
    await Archivio.svuota();
  });
  await ricarica(page);
  await page.evaluate(() => mostraPagina('week'));
}
const voce = (page, testo) => page.locator('.wk-item', { has: page.locator('.wk-testo', { hasText: testo }) });
const voceMenu = (page, testo) => page.locator('#genMenu .pop-item', { hasText: testo });

test('tastiera chiusa: toccando la casella il campo smette di essere attivo (la tastiera non si riapre)', async ({ page }) => {
  await apriApp(page);
  await prepara(page);
  await voce(page, 'Latte').locator('.wk-testo').click();
  expect(await page.evaluate(() => document.activeElement.isContentEditable)).toBe(true);
  // Tastiera chiusa (col tasto Indietro): il cursore è ancora nel campo
  await voce(page, 'Latte').locator('.wk-ctrl-chk input').click();
  await expect(voce(page, 'Latte').locator('.wk-ctrl-chk input')).toBeChecked();
  expect(await page.evaluate(() => week.todo[1].check)).toBe(true);
  expect(await page.evaluate(() => !!document.activeElement.isContentEditable)).toBe(false);

  // Con la tastiera aperta (mentre si scrive) la casella non toglie il cursore
  await voce(page, 'Corona').locator('.wk-testo').click();
  await page.evaluate(() => document.body.classList.add('tastiera-su'));
  await voce(page, 'Corona').locator('.wk-ctrl-chk input').click();
  expect(await page.evaluate(() => document.activeElement.isContentEditable)).toBe(true);
  await page.evaluate(() => document.body.classList.remove('tastiera-su'));
});

test('tastiera chiusa: dal campo "Scrivi..." di un giorno vuoto, toccando una casella la tastiera non si riapre', async ({ page }) => {
  await apriApp(page);
  await prepara(page);
  const vuoto = page.locator('.wk-ghost[data-key="lun"]');
  await vuoto.click();
  expect(await page.evaluate(() => document.activeElement.classList.contains('wk-ghost'))).toBe(true);
  await voce(page, 'Dentista').locator('.wk-ctrl-chk input').click();
  await expect(voce(page, 'Dentista').locator('.wk-ctrl-chk input')).toBeChecked();
  expect(await page.evaluate(() => document.activeElement.classList.contains('wk-ghost'))).toBe(false);
  // Anche con i ⋮
  await vuoto.click();
  await voce(page, 'Latte').locator('.wk-handle').click();
  expect(await page.evaluate(() => document.activeElement.classList.contains('wk-ghost'))).toBe(false);
});

test('"Apri nella nota" apre la nota sulla riga collegata; indietro torna alla Week', async ({ page }) => {
  await apriApp(page);
  await prepara(page);
  await voce(page, 'Corona').locator('.wk-handle').click();
  await expect(voceMenu(page, 'Aggiungi a una nota')).toHaveCount(0);
  await voceMenu(page, 'Apri nella nota').click();
  expect(await page.evaluate(() => [paginaCorrente, notaAperta])).toEqual(['notaEdit', 1]);
  await expect(page.locator('#notaRighe .riga-nota').nth(1)).toHaveClass(/riga-lampo/);
  // La freccia in alto riporta alla Week (e così il tasto indietro)
  await page.locator('#btnMenu').click();
  expect(await page.evaluate(() => paginaCorrente)).toBe('week');
  await voce(page, 'Corona').locator('.wk-handle').click();
  await voceMenu(page, 'Apri nella nota').click();
  await page.evaluate(() => history.back());
  await expect.poll(() => page.evaluate(() => paginaCorrente)).toBe('week');
});

test('"Aggiungi a una nota": si sceglie la nota e la voce diventa una riga collegata', async ({ page }) => {
  await apriApp(page);
  await prepara(page);
  await voce(page, 'Latte').locator('.wk-handle').click();
  await expect(voceMenu(page, 'Apri nella nota')).toHaveCount(0);
  await voceMenu(page, 'Aggiungi a una nota').click();
  await expect(page.locator('#modalTitolo')).toHaveText('Aggiungi a una nota');
  await expect(page.locator('#elencoNotaVoce .dest-row')).toHaveText([/Bici/, /Spesa/]);
  await page.locator('#cercaNotaVoce').fill('spe');
  await expect(page.locator('#elencoNotaVoce .dest-row')).toHaveText([/Spesa/]);
  await page.locator('#elencoNotaVoce .dest-row').click();
  await expect(page.locator('#toast')).toContainText('Aggiunta alla nota «Spesa»');

  const dati = await page.evaluate(() => ({ righe: note[1].righe.map(r => [r.testo, r.check, r.ora, r.tag]), voce: week.todo[1] }));
  expect(dati.righe).toEqual([['Pane', false, undefined, undefined], ['Latte', false, '18:00', ['Casa']]]);
  expect(dati.voce.daNota).toBe(5);

  // Ora è un'unica attività: spuntata nella Week, si spunta anche nella nota; e il menu offre "Apri nella nota"
  await voce(page, 'Latte').locator('.wk-ctrl-chk input').click();
  expect(await page.evaluate(() => note[1].righe[1].check)).toBe(true);
  await voce(page, 'Latte').locator('.wk-handle').click();
  await voceMenu(page, 'Apri nella nota').click();
  await expect(page.locator('#notaRighe .riga-nota').nth(1)).toHaveClass(/in-todo/);
  await expect(page.locator('#notaRighe .riga-nota').nth(1)).toHaveText('Latte');
});

test('"Aggiungi a una nota" anche da un giorno della settimana', async ({ page }) => {
  await apriApp(page);
  await prepara(page);
  await voce(page, 'Dentista').locator('.wk-handle').click();
  await expect(page.locator('#genMenu .pop-item')).toHaveText(['Modifica', 'Aggiungi a una nota', 'Sposta in To Do', 'Elimina']);
  await voceMenu(page, 'Aggiungi a una nota').click();
  await page.locator('#elencoNotaVoce .dest-row', { hasText: 'Bici' }).click();
  expect(await page.evaluate(() => note[0].righe.map(r => r.testo))).toEqual(['Titolo', 'Corona', 'Dentista']);
  await ricarica(page);
  expect(await page.evaluate(() => [week.giorni.mar[0].daNota, note[0].righe[2].inToDo])).toEqual([1, 12]);
});

test('"Aggiungi a una nota": con l\'interruttore "Cartelle" si entra nelle cartelle come in Esplora risorse; la scelta resta', async ({ page }) => {
  await apriApp(page);
  await prepara(page);
  // Cartelle: Lavoro > Progetti con la nota "Bici"; "Spesa" resta fuori dalle cartelle
  await page.evaluate(async () => {
    cartelle = [{ id: 20, nome: 'Lavoro', parentId: null }, { id: 21, nome: 'Progetti', parentId: 20 }];
    salvaCartelle();
    note[0].cartellaId = 21;
    salvaNote();
    await Archivio.svuota();
  });
  await voce(page, 'Latte').locator('.wk-handle').click();
  await voceMenu(page, 'Aggiungi a una nota').click();
  const modo = testo => page.locator('#modoNotaVoce button', { hasText: testo });
  await expect(modo('Nomi')).toHaveClass(/attivo/);
  await expect(page.locator('#cercaNotaVoce')).toBeVisible();

  await modo('Cartelle').click();
  await expect(modo('Cartelle')).toHaveClass(/attivo/);
  await expect(page.locator('#cercaNotaVoce')).toHaveCount(0);
  const righe = page.locator('#corpoNotaVoce .dest-row');
  // Livello più alto: la cartella Lavoro (con 1 nota dentro) e la nota Spesa
  await expect(righe).toHaveText([/Lavoro\s*1\s*›/, /Spesa/]);
  await righe.filter({ hasText: 'Lavoro' }).click();
  await expect(page.locator('#corpoNotaVoce .esplora-percorso')).toHaveText(/Note\s*›\s*Lavoro/);
  await expect(righe).toHaveText([/Progetti/]);
  await righe.filter({ hasText: 'Progetti' }).click();
  await expect(righe).toHaveText([/Bici/]);
  // ‹ torna su di un livello, il percorso porta direttamente a un livello
  await page.locator('#corpoNotaVoce .esplora-su').click();
  await expect(righe).toHaveText([/Progetti/]);
  await righe.filter({ hasText: 'Progetti' }).click();
  await righe.filter({ hasText: 'Bici' }).click();
  await expect(page.locator('#toast')).toContainText('Aggiunta alla nota «Bici»');
  expect(await page.evaluate(() => note[0].righe.map(r => r.testo))).toEqual(['Titolo', 'Corona', 'Latte']);

  // La prossima volta il popup si apre già in "Cartelle", dal livello più alto
  await ricarica(page);
  await page.evaluate(() => mostraPagina('week'));
  await voce(page, 'Dentista').locator('.wk-handle').click();
  await voceMenu(page, 'Aggiungi a una nota').click();
  await expect(modo('Cartelle')).toHaveClass(/attivo/);
  await expect(righe).toHaveText([/Lavoro/, /Spesa/]);
});

test('nota: "Rimuovi da To Do" toglie la voce dalla Week (To Do o giorno) ma la riga resta; poi si può riaggiungere', async ({ page }) => {
  await apriApp(page);
  await prepara(page);
  // "Corona" della nota Bici è nei To Do; la spostiamo in martedì per provare anche i giorni
  await page.evaluate(() => { spostaVoceIn(10, 'mar'); apriNota(1); });
  const riga = page.locator('#notaRighe .riga-nota').nth(1);
  await expect(riga).toHaveClass(/in-todo/);
  await riga.locator('.riga-menu').click();
  await expect(page.locator('#genMenu .pop-item')).toHaveText(['Modifica', 'Rimuovi da To Do', 'Elimina']);
  await voceMenu(page, 'Rimuovi da To Do').click();
  await expect(page.locator('#toast')).toContainText('Tolta da Martedì della Week');
  await expect(riga).not.toHaveClass(/in-todo/);
  await expect(riga).toHaveText('Corona');
  expect(await page.evaluate(() => [week.giorni.mar.map(v => v.testo), week.todo.map(v => v.testo), note[0].righe[1].inToDo ?? null]))
    .toEqual([['Dentista'], ['Latte'], null]);

  // Di nuovo "Aggiungi a To Do": torna nei To Do, collegata
  await riga.locator('.riga-menu').click();
  await voceMenu(page, 'Aggiungi a To Do').click();
  await expect(riga).toHaveClass(/in-todo/);
  await ricarica(page);
  expect(await page.evaluate(() => { const v = week.todo.find(x => x.testo === 'Corona'); return v && [v.daNota, note[0].righe[1].inToDo === v.id]; }))
    .toEqual([1, true]);
});
