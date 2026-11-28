import { test, expect } from '@playwright/test';
import { apriApp, ricarica } from './helpers.mjs';

const PNG_ROSSO = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');

async function nuovaNota(page, titolo, righe = ['testo']) {
  await page.evaluate(() => apriCartella(null));
  await page.locator('#fabNota').click();
  await page.locator('#notaTitolo').fill(titolo);
  await page.keyboard.press('Enter');
  for (let i = 0; i < righe.length; i++) {
    if (i > 0) await page.keyboard.press('Enter');
    await page.keyboard.type(righe[i]);
  }
}
const tratti = page => page.evaluate(() => JSON.parse(JSON.stringify((trovaNota(notaAperta).disegno || { tratti: [] }).tratti)));

// Traccia una linea col mouse sul foglio (coordinate relative al foglio del disegno)
async function traccia(page, punti) {
  const box = await page.locator('#disegnoNota').boundingBox();
  await page.mouse.move(box.x + punti[0][0], box.y + punti[0][1]);
  await page.mouse.down();
  for (const [x, y] of punti.slice(1)) await page.mouse.move(box.x + x, box.y + y, { steps: 4 });
  await page.mouse.up();
}
const linea = (x0, y0, x1, y1) => [[x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2], [x1, y1]];

test('modalità disegno: penna, annulla/ripeti, e il disegno resta salvato', async ({ page }) => {
  await apriApp(page);
  await nuovaNota(page, 'Schizzo');
  await page.getByRole('button', { name: 'Modalità disegno' }).click();
  await expect(page.locator('#barraNota')).toHaveClass(/disegno/);
  await expect(page.getByRole('button', { name: 'Penna' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Checklist' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Modalità scrittura' })).toBeVisible();

  await traccia(page, linea(20, 60, 200, 80));
  await expect.poll(async () => (await tratti(page)).length).toBe(1);
  await expect(page.locator('#disegnoTratti .tratto')).toHaveCount(1);
  await page.getByRole('button', { name: 'Annulla' }).click();
  await expect(page.locator('#disegnoTratti .tratto')).toHaveCount(0);
  await page.getByRole('button', { name: 'Ripeti' }).click();
  await expect(page.locator('#disegnoTratti .tratto')).toHaveCount(1);

  // Penna rossa e spessa dal pannello (secondo tocco sulla penna)
  await page.getByRole('button', { name: 'Penna' }).click();
  await expect(page.locator('#pannelloBarra')).toBeVisible();
  await page.locator('#pbCorpo [aria-label="Colore #d50000"]').click();
  await page.getByRole('button', { name: 'Penna' }).click();
  await page.locator('#pbCorpo [aria-label="Spessore 6"]').click();
  await traccia(page, linea(20, 120, 220, 140));
  const t = await tratti(page);
  expect(t[1]).toMatchObject({ tipo: 'penna', colore: '#d50000', spessore: 6 });

  // Evidenziatore
  await page.getByRole('button', { name: 'Evidenziatore' }).click();
  await traccia(page, linea(20, 170, 220, 170));
  expect((await tratti(page))[2].tipo).toBe('evidenziatore');

  // Tornando a scrivere il testo si modifica come prima
  await page.getByRole('button', { name: 'Modalità scrittura' }).click();
  await expect(page.getByRole('button', { name: 'Checklist' })).toBeVisible();
  await page.keyboard.type(' in più');
  await expect(page.locator('#notaRighe .riga-nota').first()).toHaveText('testo in più');

  await ricarica(page);
  await page.evaluate(() => apriNota(Archivio.leggi('note', [])[0].id));
  await expect(page.locator('#disegnoTratti .tratto')).toHaveCount(3);
});

test('la gomma cancella i tratti toccati; una nota col solo disegno non viene scartata', async ({ page }) => {
  await apriApp(page);
  await page.evaluate(() => apriCartella(null));
  await page.locator('#fabNota').click();
  await page.getByRole('button', { name: 'Modalità disegno' }).click();
  await traccia(page, linea(30, 40, 250, 40));
  await traccia(page, linea(30, 120, 250, 120));
  await expect.poll(async () => (await tratti(page)).length).toBe(2);
  await page.getByRole('button', { name: 'Gomma' }).click();
  await traccia(page, [[140, 20], [140, 40], [140, 60]]);
  await expect.poll(async () => (await tratti(page)).length).toBe(1);
  expect((await tratti(page))[0].punti[0][1]).toBe(120);

  await page.locator('#btnMenu').click(); // indietro
  await expect(page.locator('.note-item')).toHaveCount(1);
  await expect(page.locator('.note-item .note-card')).toContainText('Disegno');
});

test('lazo: seleziona, sposta, ingrandisci, copia/incolla, cambia stile ed elimina', async ({ page }) => {
  await apriApp(page);
  await nuovaNota(page, 'Lazo');
  await page.getByRole('button', { name: 'Modalità disegno' }).click();
  await traccia(page, linea(60, 80, 160, 80));
  await traccia(page, linea(60, 260, 160, 260)); // fuori dal lazo
  await page.getByRole('button', { name: 'Selezione a lazo' }).click();
  await traccia(page, [[40, 50], [190, 50], [190, 110], [40, 110], [40, 52]]);
  await expect(page.locator('#selezioneBox .sel-box')).toHaveCount(1);
  await expect(page.locator('#barraLazo button')).toHaveText(['Taglia', 'Copia', 'Elimina', 'Cambia stile']);
  expect(await page.evaluate(() => selezioneDisegno.length)).toBe(1);

  // Sposta trascinando dentro il riquadro
  await traccia(page, [[110, 80], [130, 100], [150, 120]]);
  let t = await tratti(page);
  expect(t[0].punti[0][0]).toBeCloseTo(100, 0);
  expect(t[0].punti[0][1]).toBeCloseTo(120, 0);
  expect(t[1].punti[0][1]).toBe(260); // l'altro tratto non si muove

  // Ingrandisce con la maniglia in basso a destra
  const lungPrima = t[0].punti[2][0] - t[0].punti[0][0];
  const box = await page.evaluate(() => boxSelezione());
  await traccia(page, [[box.x1 + 10, box.y1 + 10], [box.x1 + 60, box.y1 + 20], [box.x1 + 110, box.y1 + 30]]);
  t = await tratti(page);
  expect(t[0].punti[2][0] - t[0].punti[0][0]).toBeGreaterThan(lungPrima * 1.3);

  // Copia e incolla: compare una copia (selezionata)
  await page.locator('#barraLazo button', { hasText: 'Copia' }).click();
  await page.locator('#barraLazo button', { hasText: 'Incolla' }).click();
  await expect.poll(async () => (await tratti(page)).length).toBe(3);

  // Cambia stile della copia selezionata
  await page.locator('#barraLazo button', { hasText: 'Cambia stile' }).click();
  await page.locator('#pbCorpo [aria-label="Colore #2962ff"]').click();
  t = await tratti(page);
  expect(t[2].colore).toBe('#2962ff');
  expect(t[0].colore).toBe('auto');

  // Elimina la selezione, poi annulla
  await page.locator('#barraLazo button', { hasText: 'Elimina' }).click();
  await expect.poll(async () => (await tratti(page)).length).toBe(2);
  await page.getByRole('button', { name: 'Annulla' }).click();
  await expect.poll(async () => (await tratti(page)).length).toBe(3);
});

test('menu +: immagine dalla galleria, dimensione ed eliminazione', async ({ page }) => {
  await apriApp(page);
  await nuovaNota(page, 'Foto', ['Prima', 'Dopo']);
  await page.locator('#btnNotaPiu').click();
  await expect(page.locator('#genMenu .pop-item')).toHaveText(['Immagine', 'Camera', 'Tabella']);
  const scelta = page.waitForEvent('filechooser');
  await page.locator('#genMenu .pop-item', { hasText: 'Immagine' }).click();
  await (await scelta).setFiles({ name: 'rosso.png', mimeType: 'image/png', buffer: PNG_ROSSO });
  const img = page.locator('#notaRighe .riga-img img');
  await expect(img).toHaveCount(1);
  await expect(img).toHaveAttribute('src', /^data:image\/png;base64,/);
  // L'immagine va sotto la riga col cursore ("Dopo")
  expect(await page.evaluate(() => trovaNota(notaAperta).righe.map(r => r.tipo || r.testo))).toEqual(['Prima', 'Dopo', 'immagine', '']);

  // La fotocamera usa lo stesso selettore con capture
  await expect(page.locator('#inputCamera')).toHaveAttribute('capture', 'environment');

  await page.locator('#notaRighe .riga-img .blocco-menu').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Piccola' }).click();
  await expect(img).toHaveAttribute('style', /width:\s*33%/);

  await ricarica(page);
  await page.evaluate(() => apriNota(Archivio.leggi('note', [])[0].id));
  await expect(page.locator('#notaRighe .riga-img img')).toHaveCount(1);
  await page.locator('#notaRighe .riga-img .blocco-menu').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Elimina immagine' }).click();
  await expect(page.locator('#notaRighe .riga-img')).toHaveCount(0);
  await page.getByRole('button', { name: 'Annulla' }).click();
  await expect(page.locator('#notaRighe .riga-img')).toHaveCount(1);
});

test('menu +: tabella, si scrive nelle celle e Invio passa alla cella dopo', async ({ page }) => {
  await apriApp(page);
  await nuovaNota(page, 'Misure', ['Bici']);
  await page.locator('#btnNotaPiu').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Tabella' }).click();
  const celle = page.locator('#notaRighe .riga-tabella td');
  await expect(celle).toHaveCount(9);
  await page.keyboard.type('Gomma');
  await page.keyboard.press('Enter');
  await page.keyboard.type('34,5');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await page.keyboard.type(',5');
  await expect(celle.nth(0)).toHaveText('Gomma');
  await expect(celle.nth(1)).toHaveText('34,5');
  // Backspace a inizio cella non rompe la tabella
  await celle.nth(2).click();
  await page.keyboard.press('Backspace');
  await expect(celle).toHaveCount(9);
  let r = await page.evaluate(() => trovaNota(notaAperta).righe.find(x => x.tipo === 'tabella'));
  expect(r.celle[0]).toEqual(['Gomma', '34,5', '']);

  await page.locator('#notaRighe .riga-tabella .blocco-menu').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Aggiungi riga' }).click();
  await expect(celle).toHaveCount(12);
  await page.locator('#notaRighe .riga-tabella .blocco-menu').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Aggiungi colonna' }).click();
  await expect(celle).toHaveCount(16);

  await page.locator('#btnMenu').click(); // indietro
  await expect(page.locator('.note-item .note-card')).toContainText('Gomma | 34,5');
  await ricarica(page);
  await page.evaluate(() => apriNota(Archivio.leggi('note', [])[0].id));
  await expect(page.locator('#notaRighe .riga-tabella td').first()).toHaveText('Gomma');
});

test('nota bloccata: niente disegno e niente menu +', async ({ page }) => {
  await apriApp(page);
  await nuovaNota(page, 'Ferma');
  await page.locator('#btnNotaMenu').click();
  await page.locator('#genMenu .pop-icona[aria-label="Blocca la nota"]').click();
  await page.getByRole('button', { name: 'Modalità disegno' }).click();
  await expect(page.locator('#barraNota')).not.toHaveClass(/disegno/);
  await expect(page.locator('#toast')).toContainText('Nota bloccata');
  await page.waitForTimeout(400);
  await page.locator('#btnNotaPiu').click();
  await expect(page.locator('#genMenu')).not.toHaveClass(/open/);
});

test('col dito: un dito disegna, due dita scorrono la pagina senza disegnare', async ({ page }) => {
  await apriApp(page);
  await nuovaNota(page, 'Dita', Array.from({ length: 30 }, (_, i) => 'riga ' + i));
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole('button', { name: 'Modalità disegno' }).tap();
  const box = await page.locator('#disegnoNota').boundingBox();
  const cdp = await page.context().newCDPSession(page);
  const tocco = (type, punti) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: punti });
  const x = box.x + 60, y = box.y + 80;
  // Un dito
  await tocco('touchStart', [{ x, y, id: 1 }]);
  for (let k = 1; k <= 8; k++) await tocco('touchMove', [{ x: x + k * 15, y: y + k * 3, id: 1 }]);
  await tocco('touchEnd', []);
  await expect.poll(async () => (await tratti(page)).length).toBe(1);
  // Due dita verso l'alto: la pagina scorre in giù e non si disegna niente
  const y2 = 600;
  await tocco('touchStart', [{ x: 120, y: y2, id: 1 }, { x: 220, y: y2, id: 2 }]);
  for (let k = 1; k <= 8; k++) await tocco('touchMove', [{ x: 120, y: y2 - k * 30, id: 1 }, { x: 220, y: y2 - k * 30, id: 2 }]);
  await tocco('touchEnd', []);
  await cdp.detach();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  expect((await tratti(page)).length).toBe(1);
});
