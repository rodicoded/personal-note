import { test, expect } from '@playwright/test';
import { apriApp, vai, ricarica, pulsantePopup } from './helpers.mjs';

const righe = page => page.locator('#listaSpesa .note-text');
const valori = page => righe(page).evaluateAll(els => els.map(e => e.value));
const nomiTab = page => page.locator('#tabSpesa .tab:not(.tab-add) .tab-nome').allTextContents();

async function scriviRighe(page, voci) {
  await righe(page).last().click();
  for (let i = 0; i < voci.length; i++) {
    if (i > 0 || (await righe(page).last().inputValue())) {
      await page.keyboard.press('End');
      await page.keyboard.press('Enter');
    }
    await page.keyboard.type(voci[i]);
  }
}

// Tiene premuto un elemento e lo trascina fino a un punto
async function trascinaA(page, daBox, aX, aY) {
  const x = daBox.x + daBox.width / 2, y = daBox.y + daBox.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(550);
  for (let i = 1; i <= 12; i++) await page.mouse.move(x + (aX - x) * i / 12, y + (aY - y) * i / 12);
  await page.mouse.up();
}

test('una voce lunga va a capo nella stessa riga, con una sola casella', async ({ page }) => {
  await apriApp(page);
  await vai(page, 'spesa');
  const lungo = 'Formaggio grattugiato stagionato 24 mesi da comprare al banco del mercato coperto';
  await righe(page).first().fill(lungo);
  await expect(page.locator('#listaSpesa .note-line')).toHaveCount(1);
  await expect(page.locator('#listaSpesa input[type=checkbox]')).toHaveCount(1);
  const altezza = await righe(page).first().evaluate(el => el.getBoundingClientRect().height);
  expect(altezza).toBeGreaterThan(40); // almeno due righe di testo
  // Tutto il testo è visibile: niente scorrimento interno nascosto
  expect(await righe(page).first().evaluate(el => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  await ricarica(page);
  await vai(page, 'spesa');
  await expect(righe(page).first()).toHaveValue(lungo);
});

test('le voci si riordinano tenendo premuti i ⋮ a destra', async ({ page }) => {
  await apriApp(page);
  await vai(page, 'spesa');
  await scriviRighe(page, ['Latte', 'Pane', 'Uova']);
  expect(await valori(page)).toEqual(['Latte', 'Pane', 'Uova']);
  const maniglia = await page.locator('#listaSpesa .note-line').nth(2).locator('.sp-handle').boundingBox();
  const prima = await page.locator('#listaSpesa .note-line').first().boundingBox();
  await trascinaA(page, maniglia, maniglia.x + maniglia.width / 2, prima.y + prima.height * 0.2);
  await expect.poll(() => valori(page)).toEqual(['Uova', 'Latte', 'Pane']);
  await ricarica(page);
  await vai(page, 'spesa');
  await expect.poll(() => valori(page)).toEqual(['Uova', 'Latte', 'Pane']);
});

test('le tab si riordinano tenendole premute; la tab con voci spuntate ha il contorno colorato', async ({ page }) => {
  await apriApp(page);
  await vai(page, 'spesa');
  await page.locator('#tabSpesa .tab-add').click();
  await page.locator('#tabSpesa .tab-input').fill('Farmacia');
  await page.keyboard.press('Enter');
  await page.locator('#tabSpesa .tab-add').click();
  await page.locator('#tabSpesa .tab-input').fill('Casa');
  await page.keyboard.press('Enter');
  expect(await nomiTab(page)).toEqual(['Spesa', 'Farmacia', 'Casa']);

  // Tab vuote: nessun contorno. Scrivendo una voce (spuntata di default) il contorno compare
  const tabCasa = page.locator('#tabSpesa .tab', { hasText: 'Casa' });
  await expect(tabCasa).not.toHaveClass(/con-spunte/);
  await righe(page).first().fill('Detersivo');
  await expect(tabCasa).toHaveClass(/con-spunte/);
  await page.locator('#listaSpesa input[type=checkbox]').first().uncheck();
  await expect(tabCasa).not.toHaveClass(/con-spunte/);
  await page.locator('#listaSpesa input[type=checkbox]').first().check();

  // "Casa" trascinata a sinistra, prima di "Spesa"
  const casa = await tabCasa.boundingBox();
  const spesa = await page.locator('#tabSpesa .tab', { hasText: 'Spesa' }).boundingBox();
  await trascinaA(page, casa, spesa.x + spesa.width * 0.2, casa.y + casa.height / 2);
  await expect.poll(() => nomiTab(page)).toEqual(['Casa', 'Spesa', 'Farmacia']);
  // Il trascinamento non apre la modifica del nome
  await expect(page.locator('#tabSpesa .tab-input')).toHaveCount(0);

  await ricarica(page);
  await vai(page, 'spesa');
  expect(await nomiTab(page)).toEqual(['Casa', 'Spesa', 'Farmacia']);
  await expect(page.locator('#tabSpesa .tab', { hasText: 'Casa' })).toHaveClass(/con-spunte/);
});

test('Condividi è solo un\'icona; Importa spunta le voci che ci sono già e mette le altre in "Importati"', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await apriApp(page);
  await vai(page, 'spesa');
  await expect(page.locator('#btnCondividi')).not.toContainText('Condividi');
  await expect(page.locator('#btnCondividi .top-icon')).toHaveCount(2);

  // Lista attuale: "Latte" non spuntato
  await scriviRighe(page, ['Latte', 'Pane']);
  await page.locator('#listaSpesa input[type=checkbox]').first().uncheck();

  // Messaggio ricevuto in chat da un'altra persona
  const ricevuto = '🛒 Supermercato\n- latte\n- Mele\n- Mele\n\n🛒 Farmacia\n- Aspirina\n';
  await page.locator('#btnCondividi [aria-label="Importa una lista ricevuta"]').click();
  await expect(page.locator('#modalTitolo')).toHaveText('Importa nella lista');
  await page.locator('#testoImporta').fill(ricevuto);
  await pulsantePopup(page, 1).click();

  await expect(page.locator('#toast')).toContainText('2 aggiunte in Importati');
  await expect(page.locator('#toast')).toContainText('1 già presente spuntata');
  expect(await nomiTab(page)).toEqual(['Spesa', 'Importati']);
  await expect(page.locator('#tabSpesa .tab.active')).toContainText('Importati');
  expect(await valori(page)).toEqual(['Mele', 'Aspirina']);
  await expect(page.locator('#listaSpesa .note-line.checked')).toHaveCount(2);

  // "Latte" nella tab Spesa ora è spuntato (il confronto ignora maiuscole)
  await page.locator('#tabSpesa .tab', { hasText: 'Spesa' }).click();
  await expect(page.locator('#listaSpesa .note-line').first()).toHaveClass(/checked/);

  // Importando di nuovo la stessa lista non si creano doppioni
  await page.locator('#btnCondividi [aria-label="Importa una lista ricevuta"]').click();
  await page.locator('#testoImporta').fill(ricevuto);
  await pulsantePopup(page, 1).click();
  await expect(page.locator('#toast')).toContainText('3 già presenti spuntate');
  await page.locator('#tabSpesa .tab', { hasText: 'Importati' }).click();
  expect(await valori(page)).toEqual(['Mele', 'Aspirina']);

  // Il testo copiato con Condividi si può reimportare (andata e ritorno)
  await page.locator('#btnCondividi [aria-label="Condividi"]').click();
  await page.locator('#shareMenu .pop-item', { hasText: 'Condividi Tutto' }).click();
  const copiato = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
  expect(copiato).toContain('🛒 Importati\n- Mele\n- Aspirina');
});

test('Importa: testo vuoto o senza voci mostra un avviso e non cambia niente', async ({ page }) => {
  await apriApp(page);
  await vai(page, 'spesa');
  await page.locator('#btnCondividi [aria-label="Importa una lista ricevuta"]').click();
  await page.locator('#testoImporta').fill('🛒 Spesa\n\n   \n');
  await pulsantePopup(page, 1).click();
  await expect(page.locator('#erroreImporta')).toContainText('Non ho trovato voci');
  await expect(page.locator('#modalOverlay')).toHaveClass(/open/);
  await pulsantePopup(page, 0).click();
  expect(await nomiTab(page)).toEqual(['Spesa']);
});
