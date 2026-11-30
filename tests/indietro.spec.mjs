import { test, expect } from '@playwright/test';
import { apriApp, vai, pulsantePopup } from './helpers.mjs';

// Il tasto "indietro" di Android equivale al "indietro" del browser
const indietro = page => page.evaluate(() => new Promise(ok => { window.addEventListener('popstate', () => setTimeout(ok, 30), { once: true }); history.back(); }));
const titolo = page => page.locator('#titoloPagina');
const guardie = page => page.evaluate(() => (history.state && Number(history.state.pnIndietro)) || 0);

// Chrome su Android salta le voci aggiunte alla cronologia senza un tocco recente: qui si controlla
// che l'app le aggiunga sempre e solo subito dopo un tocco.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.__pushSenzaTocco = 0;
    const orig = history.pushState.bind(history);
    history.pushState = (...a) => { if (navigator.userActivation && !navigator.userActivation.isActive) window.__pushSenzaTocco++; return orig(...a); };
  });
});
test.afterEach(async ({ page }) => {
  expect(await page.evaluate(() => window.__pushSenzaTocco)).toBe(0);
});
const tile = (page, nome) => page.locator('.folder-tile', { hasText: nome });

async function creaCartella(page, nome) {
  await page.locator('#topNoteActions [aria-label="Altre opzioni"]').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Crea cartella' }).click();
  await page.locator('#formCartella').fill(nome);
  await pulsantePopup(page, 1).click();
  await expect(page.locator('#modalOverlay')).not.toHaveClass(/open/);
}

test('indietro del telefono: da una sezione qualsiasi torna alla sezione iniziale, poi chiuderebbe l\'app', async ({ page }) => {
  await apriApp(page); // parte dai Contatori; la sezione iniziale è la Week
  await page.locator('#titoloPagina').click(); // un tocco qualsiasi
  await indietro(page);
  await expect(page.locator('#page-week')).toHaveClass(/active/);
  // Nella schermata iniziale non resta niente da "consumare": il prossimo indietro chiude l'app
  await expect.poll(() => guardie(page)).toBe(0);

  await vai(page, 'spesa');
  await expect.poll(() => guardie(page)).toBe(1);
  await indietro(page);
  await expect(page.locator('#page-week')).toHaveClass(/active/);
});

test('indietro del telefono nelle Note: nota → cartella → cartella di prima → Note → sezione iniziale', async ({ page }) => {
  await apriApp(page);
  await page.locator('#btnMenu').click();
  await page.locator('.drawer-row .drawer-main').click();
  await creaCartella(page, 'Lavoro');
  await creaCartella(page, 'Casa');
  await tile(page, 'Lavoro').click();
  await creaCartella(page, 'Progetti');
  await tile(page, 'Progetti').click();
  await page.locator('#fabNota').click();
  await page.locator('#notaTitolo').fill('Idea');
  await expect(page.locator('#page-notaEdit')).toHaveClass(/active/);

  await indietro(page); // esce dalla nota
  await expect(page.locator('#page-note')).toHaveClass(/active/);
  await expect(titolo(page)).toContainText('Progetti');
  await indietro(page);
  await expect(titolo(page)).toContainText('Lavoro');
  await indietro(page); // radice delle Note
  await expect(tile(page, 'Casa')).toBeVisible();
  await expect(page.locator('#page-note')).toHaveClass(/active/);
  await indietro(page); // sezione iniziale
  await expect(page.locator('#page-week')).toHaveClass(/active/);
});

test('indietro del telefono chiude prima menu e popup aperti', async ({ page }) => {
  await apriApp(page);
  await vai(page, 'week');
  await page.locator('#btnMenu').click();
  await expect(page.locator('#drawer')).toHaveClass(/open/);
  await indietro(page);
  await expect(page.locator('#drawer')).not.toHaveClass(/open/);
  await expect(page.locator('#page-week')).toHaveClass(/active/);

  await page.locator('#weekTodo .wk-ghost').click();
  await page.keyboard.type('Prova');
  await page.locator('#weekTodo .wk-handle').click();
  await expect(page.locator('#genMenu')).toHaveClass(/open/);
  await indietro(page);
  await expect(page.locator('#genMenu')).not.toHaveClass(/open/);
  await expect(page.locator('#page-week')).toHaveClass(/active/);
  await expect.poll(() => guardie(page)).toBe(0);
});

test('indietro del telefono con le Note come sezione iniziale: dalla cartella torna alle Note', async ({ page }) => {
  await apriApp(page);
  await page.evaluate(() => impostaPaginaIniziale('note'));
  await page.evaluate(() => apriCartella(null));
  await creaCartella(page, 'Viaggi');
  await tile(page, 'Viaggi').click();
  await indietro(page);
  await expect(tile(page, 'Viaggi')).toBeVisible();
  await expect.poll(() => guardie(page)).toBe(0);
});


test('indietro del telefono: cartelle aperte dal menu laterale (Lavoro, Sport, Casa) si ripercorrono tutte, poi Note, poi la sezione iniziale', async ({ page }) => {
  await apriApp(page);
  await page.evaluate(() => {
    const ora = Date.now();
    cartelle.push({ id: 101, nome: 'Lavoro', parentId: null, colore: null, creataIl: ora },
                  { id: 102, nome: 'Sport', parentId: null, colore: null, creataIl: ora },
                  { id: 103, nome: 'Casa', parentId: null, colore: null, creataIl: ora });
    salvaCartelle();
    renderDrawerCartelle();
  });
  await vai(page, 'week'); // sezione iniziale
  await expect.poll(() => guardie(page)).toBe(0);
  for (const nome of ['Lavoro', 'Sport', 'Casa']) {
    // Dentro una cartella il pulsante in alto è la freccia: il menu si apre con lo swipe verso destra
    const cdp = await page.context().newCDPSession(page);
    const punto = x => [{ x, y: 700, id: 1 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: punto(60) });
    for (let i = 1; i <= 12; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: punto(60 + 240 * i / 12) });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
    await expect(page.locator('#drawer')).toHaveClass(/open/);
    await page.locator('#drawer .df-main', { hasText: nome }).click();
    await expect(titolo(page)).toContainText(nome);
  }
  // 4 passi indietro pronti: Sport, Lavoro, Note, Week
  await expect.poll(() => guardie(page)).toBe(4);
  await indietro(page);
  await expect(titolo(page)).toContainText('Sport');
  await indietro(page);
  await expect(titolo(page)).toContainText('Lavoro');
  await indietro(page);
  await expect(page.locator('#page-note')).toHaveClass(/active/);
  await expect(page.locator('#btnMenu')).toHaveAttribute('aria-label', 'Apri menu'); // radice delle Note
  await indietro(page);
  await expect(page.locator('#page-week')).toHaveClass(/active/);
  // Nessuna guardia rimasta: il prossimo indietro chiude l'app
  expect(await guardie(page)).toBe(0);
});

test('indietro del telefono: una sottocartella aperta dal menu laterale torna alle Note', async ({ page }) => {
  await apriApp(page);
  await page.evaluate(() => {
    const ora = Date.now();
    cartelle.push({ id: 201, nome: 'Lavoro', parentId: null, colore: null, creataIl: ora },
                  { id: 202, nome: 'Progetti', parentId: 201, colore: null, creataIl: ora });
    prefNote.espanse = [201];
    salvaCartelle();
    renderDrawerCartelle();
  });
  await vai(page, 'week');
  await page.locator('#btnMenu').click();
  await page.locator('#drawer .df-main', { hasText: 'Progetti' }).click();
  await expect(titolo(page)).toContainText('Progetti');
  await expect.poll(() => guardie(page)).toBe(2);
  await indietro(page);
  await expect(page.locator('#btnMenu')).toHaveAttribute('aria-label', 'Apri menu');
  await indietro(page);
  await expect(page.locator('#page-week')).toHaveClass(/active/);
});

test('indietro con la freccia in alto: le guardie in più vengono tolte', async ({ page }) => {
  await apriApp(page);
  await vai(page, 'week');
  await page.locator('#btnMenu').click();
  await page.locator('.drawer-row .drawer-main').click(); // Note
  await creaCartella(page, 'Uno');
  await tile(page, 'Uno').click();
  await expect.poll(() => guardie(page)).toBe(2);
  await page.locator('#btnMenu').click(); // freccia: torna alle Note
  await expect.poll(() => guardie(page)).toBe(1);
  await indietro(page);
  await expect(page.locator('#page-week')).toHaveClass(/active/);
  expect(await guardie(page)).toBe(0);
});
