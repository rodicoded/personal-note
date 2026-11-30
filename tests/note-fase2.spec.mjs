import { test, expect } from '@playwright/test';
import { apriApp, ricarica } from './helpers.mjs';

// ----- Aiuti -----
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
const righe = page => page.locator('#notaRighe .riga-nota');
const testi = page => righe(page).allTextContents();
const datiNota = page => page.evaluate(() => JSON.parse(JSON.stringify(trovaNota(notaAperta))));

// Seleziona dal carattere "da" della riga i al carattere "a" della riga j
async function seleziona(page, i, da, j, a) {
  await page.evaluate(([i, da, j, a]) => {
    const n = trovaNota(notaAperta);
    impostaSelezione({ inizio: { id: String(n.righe[i].id), off: da }, fine: { id: String(n.righe[j].id), off: a } });
  }, [i, da, j, a]);
}

test('il testo si seleziona su più righe: Backspace cancella il pezzo e unisce le righe', async ({ page }) => {
  await apriApp(page);
  await nuovaNota(page, 'Prova', ['Prima riga', 'Seconda riga', 'Terza riga']);
  await expect.poll(() => testi(page)).toEqual(['Prima riga', 'Seconda riga', 'Terza riga']);
  await seleziona(page, 0, 5, 2, 6);
  expect(await page.evaluate(() => window.getSelection().toString())).toContain('Seconda riga');
  await page.keyboard.press('Backspace');
  await expect.poll(() => testi(page)).toEqual(['Primariga']);
  await page.keyboard.type('X ');
  await expect.poll(() => testi(page)).toEqual(['PrimaX riga']);
  await ricarica(page);
  expect((await page.evaluate(() => Archivio.leggi('note', [])[0].righe.map(r => r.testo)))).toEqual(['PrimaX riga']);
});

test('Backspace a inizio riga unisce alla riga sopra; incollare più righe crea più righe', async ({ page }) => {
  await apriApp(page);
  await nuovaNota(page, 'Prova', ['Uno', 'Due']);
  await seleziona(page, 1, 0, 1, 0);
  await page.keyboard.press('Backspace');
  await expect.poll(() => testi(page)).toEqual(['UnoDue']);
  await page.keyboard.press('End');
  await page.evaluate(() => {
    const dt = new DataTransfer();
    dt.setData('text/plain', ' a\nb\nc');
    document.getElementById('notaRighe').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await expect.poll(() => testi(page)).toEqual(['UnoDue a', 'b', 'c']);
});

test('Checklist trasforma tutte le righe selezionate; più voci selezionate hanno un solo ⋮', async ({ page }) => {
  await apriApp(page);
  await nuovaNota(page, 'Bici', ['Corona', 'Catena', 'Pedali', 'Sella']);
  await seleziona(page, 0, 0, 2, 3);
  await page.getByRole('button', { name: 'Checklist' }).click();
  await expect(page.locator('#notaRighe .riga-nota.lista')).toHaveCount(3);
  await expect(righe(page).nth(3)).not.toHaveClass(/lista/);

  // Selezione su 3 voci: le righe si colorano e compare "⋮ 3 voci"
  await seleziona(page, 0, 2, 2, 2);
  await expect(page.locator('#menuGruppo')).toBeVisible();
  await expect(page.locator('#menuGruppoN')).toHaveText('3 voci');
  await expect(page.locator('#notaRighe .in-gruppo')).toHaveCount(3);
  await page.locator('#menuGruppo').click();
  await expect(page.locator('#genMenu .pop-item')).toHaveText(['Modifica (3)', 'Aggiungi a To Do (3)', 'Elimina (3)']);
  await page.locator('#genMenu .pop-item', { hasText: 'Aggiungi a To Do' }).click();
  await expect(page.locator('#toast')).toContainText('3 voci aggiunte');
  expect(await page.evaluate(() => week.todo.map(v => v.testo))).toEqual(['Corona', 'Catena', 'Pedali']);

  // Elimina in blocco: chiede se togliere anche dalla Week
  await seleziona(page, 0, 0, 1, 3);
  await page.locator('#menuGruppo').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Elimina (2)' }).click();
  await page.locator('#modalActions .btn', { hasText: 'Anche da Week' }).click();
  await expect.poll(() => testi(page)).toEqual(['Pedali', 'Sella']);
  expect(await page.evaluate(() => week.todo.map(v => v.testo))).toEqual(['Pedali']);
});

test('tenendo premuto il ⋮ unico si spostano insieme più voci', async ({ page }) => {
  await apriApp(page);
  await nuovaNota(page, 'Ordine', ['A', 'B', 'C', 'D']);
  await seleziona(page, 0, 0, 3, 1);
  await page.getByRole('button', { name: 'Checklist' }).click();
  await seleziona(page, 2, 0, 3, 1); // C e D
  const btn = page.locator('#menuGruppo');
  await expect(btn).toBeVisible();
  const box = await btn.boundingBox();
  const primo = await righe(page).nth(0).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(550);
  const passi = 12;
  for (let k = 1; k <= passi; k++) await page.mouse.move(box.x + box.width / 2, box.y + (primo.y + 4 - box.y) * k / passi);
  await page.mouse.up();
  await expect.poll(() => testi(page)).toEqual(['C', 'D', 'A', 'B']);
  await expect(page.locator('#genMenu')).not.toHaveClass(/open/);
});

test('Annulla e Ripeti nella barra degli strumenti', async ({ page }) => {
  await apriApp(page);
  await nuovaNota(page, 'Prova', ['Ciao']);
  await expect(page.getByRole('button', { name: 'Annulla' })).toBeEnabled();
  await page.keyboard.press('Enter');
  await page.keyboard.type('mondo');
  await expect.poll(() => testi(page)).toEqual(['Ciao', 'mondo']);
  await page.waitForTimeout(950); // le lettere scritte di seguito contano come una modifica sola
  await page.getByRole('button', { name: 'Annulla' }).click();
  await expect.poll(() => testi(page)).toEqual(['Ciao', '']);
  await page.getByRole('button', { name: 'Annulla' }).click();
  await expect.poll(() => testi(page)).toEqual(['Ciao']);
  await page.getByRole('button', { name: 'Ripeti' }).click();
  await page.getByRole('button', { name: 'Ripeti' }).click();
  await expect.poll(() => testi(page)).toEqual(['Ciao', 'mondo']);
  await expect(page.getByRole('button', { name: 'Ripeti' })).toBeDisabled();
});

test('stile (Aa), dimensione, colore e sfondo del testo restano salvati', async ({ page }) => {
  await apriApp(page);
  await nuovaNota(page, 'Formattata', ['Titolo grande', 'testo colorato qui']);
  // Aa → Titolo 2 sulla prima riga
  await seleziona(page, 0, 3, 0, 3);
  await page.getByRole('button', { name: 'Stile del testo' }).click();
  await expect(page.locator('#pbCorpo .pb-voce')).toHaveText(['Titolo 2', 'Titolo 3', 'Corpo 1', /Corpo 2/]);
  await page.locator('#pbCorpo .pb-voce', { hasText: 'Titolo 2' }).click();
  await expect(righe(page).nth(0)).toHaveAttribute('data-stile', 't2');

  // "colorato": colore rosso; "qui": sfondo giallo e dimensione 24
  await seleziona(page, 1, 6, 1, 14);
  await page.getByRole('button', { name: 'Colore del testo' }).click();
  await page.locator('#pbCorpo .pb-col[aria-label="Colore #d50000"]').click();
  await seleziona(page, 1, 15, 1, 18);
  await page.getByRole('button', { name: 'Sfondo del testo' }).click();
  await page.locator('#pbCorpo .pb-col[aria-label="Colore #ffee33"]').click();
  await page.getByRole('button', { name: 'Dimensione del testo' }).click();
  await page.locator('#pbCorpo .pb-dim', { hasText: /^24$/ }).click();
  await expect.poll(() => testi(page)).toEqual(['Titolo grande', 'testo colorato qui']);
  const html = (await datiNota(page)).righe[1].html;
  expect(html).toMatch(/color:\s*rgb\(213, 0, 0\)[^>]*>colorato/);
  expect(html).toMatch(/background-color:\s*rgb\(255, 238, 51\)/);
  expect(html).toMatch(/font-size:\s*24px/);
  expect(html).not.toContain('<font');

  // "Automatico" toglie il colore
  await seleziona(page, 1, 6, 1, 14);
  await page.getByRole('button', { name: 'Colore del testo' }).click();
  await page.locator('#pbCorpo .pb-nessuno').click();
  expect((await datiNota(page)).righe[1].html).not.toMatch(/(^|;|")color:\s*rgb\(213/);

  await ricarica(page);
  await page.evaluate(() => apriNota(Archivio.leggi('note', [])[0].id));
  await expect(righe(page).nth(0)).toHaveAttribute('data-stile', 't2');
  await expect(righe(page).nth(1).locator('span[style*="font-size"]')).toHaveText('qui');
});

test('menu ⋮ della nota: icone, Stile della nota e lucchetto che impedisce le modifiche', async ({ page }) => {
  await apriApp(page);
  await nuovaNota(page, 'Bloccami', ['testo']);
  await page.locator('#btnNotaMenu').click();
  await expect(page.locator('#genMenu .pop-item')).toHaveText(['Stile della nota', 'Sposta in cartella', 'Colore nota', 'Imposta Tag', 'Copia testo']);
  for (const nome of ['Aggiungi ai preferiti', 'Blocca la nota', 'Condividi', 'Elimina']) {
    await expect(page.locator(`#genMenu .pop-icona[aria-label="${nome}"]`)).toBeVisible();
  }

  // Stile della nota: a righe
  await page.locator('#genMenu .pop-item', { hasText: 'Stile della nota' }).click();
  await expect(page.locator('#modalBody .stile-pagina')).toHaveCount(6);
  await page.locator('#modalBody .stile-pagina').filter({ has: page.locator('.stile-nome', { hasText: /^A righe$/ }) }).click();
  await expect(page.locator('#editorNota')).toHaveAttribute('data-sfondo', 'righe');

  // Lucchetto
  await page.locator('#btnNotaMenu').click();
  await page.locator('#genMenu .pop-icona[aria-label="Blocca la nota"]').click();
  await expect(page.locator('#notaRighe')).toHaveAttribute('contenteditable', 'false');
  await expect(page.locator('#notaTitolo')).toHaveJSProperty('readOnly', true);
  await expect(page.locator('#notaMeta')).toContainText('Bloccata');
  await page.locator('#notaRighe .riga-nota').first().click();
  await page.keyboard.type('XYZ');
  await expect.poll(() => testi(page)).toEqual(['testo']);
  await page.getByRole('button', { name: 'Checklist' }).click();
  await expect(page.locator('#toast')).toContainText('Nota bloccata');

  await ricarica(page);
  await page.evaluate(() => apriNota(Archivio.leggi('note', [])[0].id));
  await expect(page.locator('#editorNota')).toHaveAttribute('data-sfondo', 'righe');
  await expect(page.locator('#notaRighe')).toHaveAttribute('contenteditable', 'false');
  await page.locator('#btnNotaMenu').click();
  await page.locator('#genMenu .pop-icona[aria-label="Sblocca la nota"]').click();
  await expect(page.locator('#notaRighe')).toHaveAttribute('contenteditable', 'true');
});

test('la barra degli strumenti sta in fondo e sale sopra la tastiera', async ({ page }) => {
  await apriApp(page);
  await nuovaNota(page, 'Barra', ['riga']);
  const barra = page.locator('#barraNota');
  await expect(barra).toBeVisible();
  const vh = page.viewportSize().height;
  let b = await barra.boundingBox();
  expect(Math.round(b.y + b.height)).toBe(vh);
  // Tastiera di 300px (simulata)
  await page.evaluate(() => document.documentElement.style.setProperty('--tastiera', '300px'));
  b = await barra.boundingBox();
  expect(Math.round(b.y + b.height)).toBe(vh - 300);
  // Il cursore in fondo alla nota resta sopra la barra
  for (let k = 0; k < 25; k++) { await page.keyboard.press('Enter'); await page.keyboard.type('r' + k); }
  await page.evaluate(() => assicuraCursoreVisibile());
  await page.waitForTimeout(150);
  const cur = await page.evaluate(() => { const r = window.getSelection().getRangeAt(0).getClientRects()[0]; return r ? r.bottom : null; });
  b = await barra.boundingBox();
  expect(cur).not.toBeNull();
  expect(cur).toBeLessThanOrEqual(b.y);
});

test('col dito: tocco sui ⋮ apre il menu, pressione lunga e trascinamento sposta la voce', async ({ page }) => {
  await apriApp(page);
  await nuovaNota(page, 'Dito', ['Uno', 'Due', 'Tre']);
  await seleziona(page, 0, 0, 2, 3);
  await page.getByRole('button', { name: 'Checklist' }).tap();
  await seleziona(page, 2, 3, 2, 3);
  const menu = righe(page).nth(2).locator('.riga-menu');
  await menu.tap();
  await page.waitForTimeout(300);
  await expect(page.locator('#genMenu')).toHaveClass(/open/);
  await page.waitForTimeout(400); // lo sfondo ignora i tocchi subito dopo l'apertura del menu
  await page.locator('#popOverlay').click({ force: true });
  await expect(page.locator('#genMenu')).not.toHaveClass(/open/);

  const b = await menu.boundingBox();
  const primo = await righe(page).nth(0).boundingBox();
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const punto = yy => [{ x, y: yy, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: punto(y) });
  await page.waitForTimeout(550);
  for (let k = 1; k <= 10; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: punto(y + (primo.y + 3 - y) * k / 10) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
  await expect.poll(() => testi(page)).toEqual(['Tre', 'Uno', 'Due']);
  await page.waitForTimeout(300);
  await expect(page.locator('#genMenu')).not.toHaveClass(/open/);
});
