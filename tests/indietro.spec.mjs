import { test, expect } from '@playwright/test';
import { apriApp, vai, pulsantePopup } from './helpers.mjs';

// Il tasto "indietro" di Android equivale al "indietro" del browser
const indietro = page => page.evaluate(() => new Promise(ok => { window.addEventListener('popstate', () => setTimeout(ok, 30), { once: true }); history.back(); }));
const titolo = page => page.locator('#titoloPagina');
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
  await indietro(page);
  await expect(page.locator('#page-week')).toHaveClass(/active/);
  // Nella schermata iniziale non resta niente da "consumare": il prossimo indietro chiude l'app
  await expect.poll(() => page.evaluate(() => !!(history.state && history.state.pnIndietro))).toBe(false);

  await vai(page, 'spesa');
  await expect.poll(() => page.evaluate(() => !!(history.state && history.state.pnIndietro))).toBe(true);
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
  await expect.poll(() => page.evaluate(() => !!(history.state && history.state.pnIndietro))).toBe(false);
});

test('indietro del telefono con le Note come sezione iniziale: dalla cartella torna alle Note', async ({ page }) => {
  await apriApp(page);
  await page.evaluate(() => impostaPaginaIniziale('note'));
  await page.evaluate(() => apriCartella(null));
  await creaCartella(page, 'Viaggi');
  await tile(page, 'Viaggi').click();
  await indietro(page);
  await expect(tile(page, 'Viaggi')).toBeVisible();
  await expect.poll(() => page.evaluate(() => !!(history.state && history.state.pnIndietro))).toBe(false);
});
