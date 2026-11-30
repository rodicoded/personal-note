import { test, expect } from '@playwright/test';
import { apriApp, vai, ricarica } from './helpers.mjs';

async function nuovaNota(page, titolo, righe) {
  await page.evaluate(() => apriCartella(null));
  await page.locator('#fabNota').click();
  await page.locator('#notaTitolo').fill(titolo);
  await page.keyboard.press('Enter');
  for (let i = 0; i < righe.length; i++) {
    if (i > 0) await page.keyboard.press('Enter');
    await page.keyboard.type(righe[i]);
  }
}
const righe = page => page.evaluate(() => trovaNota(notaAperta).righe.map(r => ({ testo: r.testo, check: r.check })));
const interruttore = (page, nome) => page.getByRole('switch', { name: nome });

test('Impostazioni avanzate: due interruttori spenti all\'inizio, la scelta resta dopo il riavvio', async ({ page }) => {
  await apriApp(page);
  await vai(page, 'impostazioni');
  await expect(page.locator('.settings-group-title', { hasText: 'Impostazioni avanzate' })).toBeVisible();
  const link = interruttore(page, /Mostra collegamenti nelle note/);
  const chk = interruttore(page, /Trasforma \[ \] e \[v\] in checkbox/);
  await expect(link).not.toBeChecked();
  await expect(chk).not.toBeChecked();
  await link.check();
  await ricarica(page);
  await vai(page, 'impostazioni');
  await expect(interruttore(page, /Mostra collegamenti nelle note/)).toBeChecked();
  await expect(interruttore(page, /Trasforma/)).not.toBeChecked();
});

test('Mostra collegamenti: indirizzi web, email e telefono diventano collegamenti toccabili, ma non vengono salvati come tali', async ({ page }) => {
  await apriApp(page);
  await nuovaNota(page, 'Link', ['Guarda www.caltopo.com per la mappa', 'scrivi a mario.rossi@example.com', 'tel +39 333 1234567', 'misure 34,5 e 27,5']);
  // Spento: niente collegamenti
  await expect(page.locator('#notaRighe a.link-nota')).toHaveCount(0);

  await page.evaluate(() => { impostaAvanzata('collegamenti', true); apriNota(notaAperta); });
  const link = page.locator('#notaRighe a.link-nota');
  await expect(link).toHaveCount(3);
  await expect(link.nth(0)).toHaveText('www.caltopo.com');
  await expect(link.nth(0)).toHaveAttribute('href', 'https://www.caltopo.com');
  await expect(link.nth(1)).toHaveAttribute('href', 'mailto:mario.rossi@example.com');
  await expect(link.nth(2)).toHaveAttribute('href', 'tel:+393331234567');
  await expect(link.nth(0)).toHaveCSS('text-decoration-line', 'underline');
  // Anche gli indirizzi senza www (es. Caltopo.com), ma non date, misure o nomi di file
  expect(await page.evaluate(() => linkifica('-Caltopo.com mappa'))).toContain('href="https://Caltopo.com"');
  expect(await page.evaluate(() => linkifica('del 30/11/2026, 34,5 e foto.jpg'))).not.toContain('<a');
  // Il testo salvato resta normale
  const dati = await page.evaluate(() => trovaNota(notaAperta).righe.map(r => r.html));
  expect(dati.every(h => !h || !h.includes('<a'))).toBe(true);

  // Toccandolo si apre in una nuova scheda
  const nuova = page.context().waitForEvent('page');
  await page.route('https://www.caltopo.com/**', r => r.fulfill({ body: 'ok' }));
  await page.context().route('https://www.caltopo.com/**', r => r.fulfill({ body: 'ok' }));
  await link.nth(0).click();
  const scheda = await nuova;
  expect(scheda.url()).toContain('caltopo.com');
});

test('[ ] e [v] diventano checkbox scrivendo, incollando e nelle note già presenti; spegnendo non si torna indietro', async ({ page }) => {
  await apriApp(page);
  // Nota già presente, scritta prima di accendere l'opzione
  await nuovaNota(page, 'Importata', ['[ ] Comprare corona', '[v] Smontare ventola', 'testo [ ] in mezzo']);
  await expect.poll(() => righe(page)).toEqual([
    { testo: '[ ] Comprare corona', check: null }, { testo: '[v] Smontare ventola', check: null }, { testo: 'testo [ ] in mezzo', check: null }]);

  await page.evaluate(() => mostraPagina('impostazioni'));
  await interruttore(page, /Trasforma/).check();
  await expect(page.locator('#toast')).toContainText('2 righe trasformate');
  await page.evaluate(() => apriNota(note[0].id));
  await expect.poll(() => righe(page)).toEqual([
    { testo: 'Comprare corona', check: false }, { testo: 'Smontare ventola', check: true }, { testo: 'testo [ ] in mezzo', check: null }]);
  await expect(page.locator('#notaRighe .riga-nota.lista')).toHaveCount(2);
  await expect(page.locator('#notaRighe .riga-nota').nth(1).locator('input[type=checkbox]')).toBeChecked();

  // Scrivendo: "[ ] " all'inizio di una riga nuova
  await page.locator('#notaRighe .riga-nota').nth(2).click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('[ ] Lavare le scarpe');
  await expect.poll(async () => (await righe(page))[3]).toEqual({ testo: 'Lavare le scarpe', check: false });
  await expect(page.locator('#notaRighe .riga-nota').nth(3)).toHaveText('Lavare le scarpe');

  // Incollando un elenco da un'altra app
  await page.keyboard.press('Enter');
  await page.evaluate(() => {
    const dt = new DataTransfer();
    dt.setData('text/plain', '[v] Fatto\n[ ] Da fare\nnormale');
    document.getElementById('notaRighe').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await expect.poll(async () => (await righe(page)).slice(-3)).toEqual([
    { testo: 'Fatto', check: true }, { testo: 'Da fare', check: false }, { testo: 'normale', check: null }]);

  // Spento: le caselle restano, e "[ ]" scritto ora resta testo
  await page.evaluate(() => mostraPagina('impostazioni'));
  await interruttore(page, /Trasforma/).uncheck();
  await page.evaluate(() => apriNota(note[0].id));
  await expect(page.locator('#notaRighe .riga-nota.lista')).toHaveCount(5);
  await page.locator('#notaRighe .riga-nota').last().click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('[ ] resta testo');
  await expect.poll(async () => (await righe(page)).slice(-1)).toEqual([{ testo: '[ ] resta testo', check: null }]);
});

test('[ ] all\'avvio: con l\'opzione accesa le note importate da un backup vengono trasformate', async ({ page }) => {
  await apriApp(page);
  await page.evaluate(async () => {
    const ora = Date.now();
    Archivio.scrivi('note', [{ id: 1, titolo: 'Da backup', righe: [{ id: 2, testo: '[x] Bollette', check: null }, { id: 3, testo: '[] Dentista', check: null }], creataIl: ora, modificataIl: ora }]);
    Archivio.scrivi('preferenzeApp', { ...prefApp, avanzate: { collegamenti: false, checkboxDaTesto: true } });
    await Archivio.svuota();
  });
  await ricarica(page);
  expect(await page.evaluate(() => note[0].righe.map(r => [r.testo, r.check]))).toEqual([['Bollette', true], ['Dentista', false]]);
});

test('[ ] incollato da altre app con spazi "speciali" (non separabili, tab, doppi) diventa comunque checkbox', async ({ page }) => {
  await apriApp(page);
  await page.evaluate(() => impostaAvanzata('checkboxDaTesto', true));
  await nuovaNota(page, 'Appunti', ['Titolo lista']);
  await page.keyboard.press('Enter');
  const testo = ['[\u00a0] Spazio non separabile', '[v]\u00a0Fatto con nbsp', '[  ] Due spazi', '[\t] Tab', '\u00a0[ ] Rientrata', '[ V ] Maiuscola con spazi', 'riga normale'].join('\r\n');
  await page.evaluate(t => {
    const dt = new DataTransfer();
    dt.setData('text/plain', t);
    document.getElementById('notaRighe').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, testo);
  await expect.poll(async () => (await righe(page)).slice(1)).toEqual([
    { testo: 'Spazio non separabile', check: false },
    { testo: 'Fatto con nbsp', check: true },
    { testo: 'Due spazi', check: false },
    { testo: 'Tab', check: false },
    { testo: 'Rientrata', check: false },
    { testo: 'Maiuscola con spazi', check: true },
    { testo: 'riga normale', check: null }]);
});

test('[ ] con spazio non separabile già salvato in una nota viene trasformato all\'avvio', async ({ page }) => {
  await apriApp(page);
  await page.evaluate(async () => {
    const ora = Date.now();
    Archivio.scrivi('note', [{ id: 1, titolo: 'Vecchia', righe: [{ id: 2, testo: '[\u00a0] Da fare', check: null }], creataIl: ora, modificataIl: ora }]);
    Archivio.scrivi('preferenzeApp', { ...prefApp, avanzate: { collegamenti: false, checkboxDaTesto: true } });
    await Archivio.svuota();
  });
  await ricarica(page);
  expect(await page.evaluate(() => note[0].righe.map(r => [r.testo, r.check]))).toEqual([['Da fare', false]]);
});
