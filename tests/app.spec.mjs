import { test, expect } from '@playwright/test';
import { apriApp, vai, pulsantePopup, ricarica, azioneCard } from './helpers.mjs';

test.describe('Contatori', () => {
  test('aggiungi, incrementa e il valore resta dopo il riavvio', async ({ page }) => {
    await apriApp(page);
    await page.locator('#btnNuovo').click();
    await page.locator('#formTitolo').fill('Trazioni');
    await page.locator('#formNota').fill('Max 7');
    await page.locator('#formValore').fill('5');
    await pulsantePopup(page, 1).click();

    const card = page.locator('#app .card', { hasText: 'Trazioni' });
    await expect(card).toBeVisible();
    await card.locator('.btn-step', { hasText: '+' }).click();
    await card.locator('.btn-step', { hasText: '+' }).click();
    await card.locator('.btn-step', { hasText: '-' }).click();
    await expect(card.locator('.counter-input')).toHaveValue('6');

    await ricarica(page);
    const dopo = page.locator('#app .card', { hasText: 'Trazioni' });
    await expect(dopo.locator('.counter-input')).toHaveValue('6');
    await expect(dopo.locator('.card-note')).toHaveText('Max 7');
  });

  test('titolo obbligatorio nel popup', async ({ page }) => {
    await apriApp(page);
    await page.locator('#btnNuovo').click();
    await pulsantePopup(page, 1).click();
    await expect(page.locator('#modalOverlay')).toHaveClass(/open/);
    await expect(page.locator('#formTitolo')).toHaveClass(/invalid/);
  });

  test('modifica e formula mostrano il risultato sotto il valore', async ({ page }) => {
    await apriApp(page);
    const card = page.locator('#app .card').first();
    await azioneCard(page, card, 'Modifica');
    await expect(page.locator('#modalTitolo')).toHaveText('Modifica contatore');
    await expect(pulsantePopup(page, 1)).toHaveText('Salva');
    await page.locator('#formValore').fill('10');
    await page.locator('#advToggle').click();
    await page.locator('#formFormulaAttiva').check();
    await page.locator('#formFormula').fill('=Valore*3');
    await expect(page.locator('#formulaPreview')).toHaveText('Risultato: 30');
    await pulsantePopup(page, 1).click();

    await expect(card.locator('.formula-result')).toHaveText('30');
    await card.locator('.btn-step', { hasText: '+' }).click();
    await expect(page.locator('#app .card').first().locator('.formula-result')).toHaveText('33');

    await ricarica(page);
    await expect(page.locator('#app .card').first().locator('.formula-result')).toHaveText('33');
  });

  test('formula non valida blocca il salvataggio', async ({ page }) => {
    await apriApp(page);
    await azioneCard(page, page.locator('#app .card').first(), 'Modifica');
    await page.locator('#advToggle').click();
    await page.locator('#formFormulaAttiva').check();
    await page.locator('#formFormula').fill('=Valore*');
    await expect(page.locator('#formulaPreview')).toHaveText('Formula incompleta');
    await pulsantePopup(page, 1).click();
    await expect(page.locator('#modalOverlay')).toHaveClass(/open/);
  });

  test('sposta con le frecce e l\'ordine resta dopo il riavvio', async ({ page }) => {
    await apriApp(page);
    for (const nome of ['Secondo', 'Terzo']) {
      await page.locator('#btnNuovo').click();
      await page.locator('#formTitolo').fill(nome);
      await pulsantePopup(page, 1).click();
    }
    const titoli = page.locator('#app .card-title');
    await expect(titoli).toHaveText(['Flessioni', 'Secondo', 'Terzo']);

    await azioneCard(page, page.locator('#app .card', { hasText: 'Terzo' }), 'Sposta');
    await page.locator('#app .card.moving [aria-label="Sposta su"]').click();
    await page.locator('#app .card.moving [aria-label="Sposta su"]').click();
    await page.locator('#app .card.moving .btn-done').click();
    await expect(titoli).toHaveText(['Terzo', 'Flessioni', 'Secondo']);

    await ricarica(page);
    await expect(page.locator('#app .card-title')).toHaveText(['Terzo', 'Flessioni', 'Secondo']);
  });

  test('elimina va nel cestino e il ripristino lo rimette al suo posto', async ({ page }) => {
    await apriApp(page);
    await page.locator('#btnNuovo').click();
    await page.locator('#formTitolo').fill('Dip');
    await pulsantePopup(page, 1).click();

    await azioneCard(page, page.locator('#app .card', { hasText: 'Flessioni' }), 'Elimina');
    await expect(page.locator('#app .card-title')).toHaveText(['Dip']);
    await expect(page.locator('#badgeCestino')).toHaveText('1');

    await ricarica(page);
    await vai(page, 'cestino');
    const voce = page.locator('#trashList .card', { hasText: 'Flessioni' });
    await expect(voce).toContainText('Contatore');
    await voce.getByRole('button', { name: 'Ripristina' }).click();
    await expect(page.locator('#trashList')).toContainText('Il cestino è vuoto');

    await vai(page, 'contatori');
    await expect(page.locator('#app .card-title')).toHaveText(['Flessioni', 'Dip']);
  });

  test('eliminazione definitiva dal cestino chiede conferma', async ({ page }) => {
    await apriApp(page);
    await azioneCard(page, page.locator('#app .card').first(), 'Elimina');
    await vai(page, 'cestino');
    await page.locator('#trashList .card').getByRole('button', { name: 'Elimina' }).click();
    await expect(page.locator('#modalTitolo')).toHaveText('Elimina definitivamente');
    await pulsantePopup(page, 1).click();
    await expect(page.locator('#trashList')).toContainText('Il cestino è vuoto');
    await ricarica(page);
    await vai(page, 'cestino');
    await expect(page.locator('#trashList')).toContainText('Il cestino è vuoto');
  });
});

test.describe('Obiettivi', () => {
  test('crea, apri il dettaglio, slider, note e titolo restano salvati', async ({ page }) => {
    await apriApp(page);
    await vai(page, 'obiettivi');
    await page.locator('#btnNuovo').click();
    await expect(page.locator('#modalTitolo')).toHaveText('Nuovo obiettivo');
    await page.locator('#formTitolo').fill('Leggere 12 libri');
    await page.locator('#formDescrizione').fill('Uno al mese');
    await pulsantePopup(page, 1).click();

    await page.locator('#listaObiettivi .card', { hasText: 'Leggere 12 libri' }).click();
    await expect(page.locator('#titoloPagina')).toHaveText('Leggere 12 libri');
    await expect(page.locator('#goalDesc')).toHaveText('Uno al mese');

    await page.locator('#goalSlider').fill('65');
    await expect(page.locator('#topPercent')).toHaveText('65%');
    await page.locator('#goalNotes').fill('Settimana 1: 2 libri');

    // Titolo modificato direttamente nella barra in alto
    await page.locator('#titoloPagina').click();
    await page.keyboard.press('Control+A');
    await page.keyboard.type('Leggere 15 libri');
    await page.keyboard.press('Enter');

    await page.locator('#btnMenu').click(); // freccia indietro
    const card = page.locator('#listaObiettivi .card', { hasText: 'Leggere 15 libri' });
    await expect(card.locator('.ring span')).toHaveText('65%');

    await ricarica(page);
    await vai(page, 'obiettivi');
    await page.locator('#listaObiettivi .card', { hasText: 'Leggere 15 libri' }).click();
    await expect(page.locator('#topPercent')).toHaveText('65%');
    await expect(page.locator('#goalNotes')).toHaveValue('Settimana 1: 2 libri');
  });

  test('modifica dal menu ⋮ usa il pannello con Salva', async ({ page }) => {
    await apriApp(page);
    await vai(page, 'obiettivi');
    await page.locator('#btnNuovo').click();
    await page.locator('#formTitolo').fill('Correre');
    await pulsantePopup(page, 1).click();
    await azioneCard(page, page.locator('#listaObiettivi .card').first(), 'Modifica');
    await expect(pulsantePopup(page, 1)).toHaveText('Salva');
    await page.locator('#formTitolo').fill('Correre 5 km');
    await pulsantePopup(page, 1).click();
    await expect(page.locator('#listaObiettivi .card-title')).toHaveText(['Correre 5 km']);
  });
});

test.describe('Lista della Spesa', () => {
  test('righe, spunte, tab e condivisione delle sole voci spuntate', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await apriApp(page);
    await vai(page, 'spesa');

    await page.locator('#listaSpesa .note-text').first().fill('Latte');
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Pane');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Uova');
    await expect(page.locator('#listaSpesa .note-text')).toHaveCount(3);

    // Togli la spunta a "Pane"
    await page.locator('#listaSpesa .note-line').nth(1).locator('input[type=checkbox]').uncheck();

    // Nuova tab, rinominata
    await page.locator('#tabSpesa .tab-add').click();
    await page.locator('#tabSpesa .tab-input').fill('Farmacia');
    await page.keyboard.press('Enter');
    await page.locator('#listaSpesa .note-text').first().fill('Aspirina');

    await page.locator('#btnCondividi [aria-label="Condividi"]').click();
    await page.locator('#shareMenu .pop-item', { hasText: 'Condividi Tutto' }).click();
    await expect(page.locator('#toast')).toContainText('Lista copiata');
    // Windows converte gli a capo degli appunti in \r\n
    const testo = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
    expect(testo).toBe('🛒 Spesa\n- Latte\n- Uova\n\n🛒 Farmacia\n- Aspirina');

    await ricarica(page);
    await vai(page, 'spesa');
    await expect(page.locator('#tabSpesa .tab')).toHaveCount(3); // 2 tab + "+"
    await expect(page.locator('#tabSpesa .tab.active')).toContainText('Farmacia');
    await page.locator('#tabSpesa .tab', { hasText: 'Spesa' }).click();
    await expect(page.locator('#listaSpesa .note-text')).toHaveCount(3);
    await expect(page.locator('#listaSpesa .note-line').nth(1)).not.toHaveClass(/checked/);
  });
});

test.describe('Impostazioni e menu', () => {
  test('tema scuro e colore restano dopo il riavvio', async ({ page }) => {
    await apriApp(page);
    await vai(page, 'impostazioni');
    await page.locator('.mode-btn', { hasText: 'Scuro' }).click();
    await page.locator('.swatch', { hasText: 'Viola' }).click();
    await ricarica(page);
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
    await expect(page.locator('html')).toHaveAttribute('data-palette', 'viola');
  });

  test('il menu si chiude con uno swipe verso sinistra', async ({ page }) => {
    await apriApp(page);
    await page.locator('#btnMenu').click();
    await expect(page.locator('#drawer')).toHaveClass(/open/);
    await page.mouse.move(300, 400);
    await page.mouse.down();
    for (let x = 300; x >= 100; x -= 20) await page.mouse.move(x, 402);
    await page.mouse.up();
    await expect(page.locator('#drawer')).not.toHaveClass(/open/);
  });
});
