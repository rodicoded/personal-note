import { test, expect } from '@playwright/test';
import { apriApp, attendiPronta, vai, ricarica } from './helpers.mjs';

const vociMenu = page => page.locator('#drawer > .drawer-item').evaluateAll(els => els.map(e => e.dataset.page));

test('all\'avvio si apre la Week, che è anche la prima voce del menu', async ({ page }) => {
  await page.goto('/');
  await attendiPronta(page);
  await expect(page.locator('#titoloPagina')).toHaveText('Week');
  expect(await vociMenu(page)).toEqual(['week', 'contatori', 'note', 'obiettivi', 'workout', 'spesa', 'mappa', 'cestino', 'backup', 'impostazioni']);
});

test('Impostazioni delle sezioni: occhio, bandierina all\'avvio e riordino con i ⋮; tutto resta dopo il riavvio', async ({ page }) => {
  await apriApp(page);
  await vai(page, 'impostazioni');
  await expect(page.locator('#page-impostazioni h3', { hasText: 'Impostazioni delle sezioni' })).toBeVisible();
  await expect(page.locator('#page-impostazioni')).not.toContainText("Sezione all'avvio");
  const nomi = page.locator('#ordineMenu .sez-riga .sez-nome');
  await expect(nomi).toHaveText([/Week/, 'I miei contatori', 'Note', 'Obiettivi', 'Workout', 'Lista della Spesa', 'Mappa', 'Cestino']);
  const riga = nome => page.locator('#ordineMenu .sez-riga', { has: page.locator('.sez-nome', { hasText: nome }) });
  await expect(riga('Week').locator('.ordine-avvio')).toHaveText("all'avvio");
  // Ordine degli elementi della riga: occhio, nome, bandierina, ⋮
  const ordine = await riga('Note').evaluate(el => [...el.children].map(c => c.classList[1] || c.classList[0]));
  expect(ordine).toEqual(['sez-occhio', 'sez-nome', 'sez-avvio', 'sez-handle']);

  // Riordino: "Lista della Spesa" trascinata sopra "Obiettivi" tenendo premuti i ⋮
  const h = await riga('Lista della Spesa').locator('.sez-handle').boundingBox();
  const dest = await riga('Obiettivi').boundingBox();
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(500);
  for (let i = 1; i <= 10; i++) await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2 + (dest.y + dest.height * 0.2 - h.y - h.height / 2) * i / 10);
  await page.mouse.up();
  await expect(nomi).toHaveText([/Week/, 'I miei contatori', 'Note', 'Lista della Spesa', 'Obiettivi', 'Workout', 'Mappa', 'Cestino']);
  expect(await vociMenu(page)).toEqual(['week', 'contatori', 'note', 'spesa', 'obiettivi', 'workout', 'mappa', 'cestino', 'backup', 'impostazioni']);
  expect(await page.evaluate(() => document.querySelector('.drawer-row').nextElementSibling.id)).toBe('drawerCartelle');

  // Occhio: nasconde Obiettivi e Note (con il suo albero) dal menu
  await riga('Obiettivi').locator('.sez-occhio').click();
  await riga('Note').locator('.sez-occhio').click();
  await expect(riga('Obiettivi')).toHaveClass(/nascosta/);
  await page.locator('#btnMenu').click();
  await expect(page.locator('#drawer .drawer-item[data-page="obiettivi"]')).toBeHidden();
  await expect(page.locator('#drawer .drawer-item[data-page="note"]')).toBeHidden();
  await expect(page.locator('#drawerCartelle')).toBeHidden();
  await expect(page.locator('#drawer .drawer-item[data-page="workout"]')).toBeVisible();
  await page.locator('#drawerOverlay').click({ position: { x: 380, y: 400 } });

  // La sezione all'avvio non si può nascondere
  await riga('Week').locator('.sez-occhio').click();
  await expect(page.locator('#toast')).toContainText("si apre all'avvio");
  await expect(riga('Week')).not.toHaveClass(/nascosta/);

  // Bandierina: Lista della Spesa all'avvio
  await riga('Lista della Spesa').locator('.sez-avvio').click();
  await expect(riga('Lista della Spesa').locator('.ordine-avvio')).toHaveText("all'avvio");
  await expect(riga('Week').locator('.ordine-avvio')).toHaveCount(0);
  // Scegliere all'avvio una sezione nascosta la rende di nuovo visibile
  await riga('Note').locator('.sez-avvio').click();
  await expect(riga('Note')).not.toHaveClass(/nascosta/);
  await riga('Lista della Spesa').locator('.sez-avvio').click();
  await page.evaluate(() => window.Archivio.svuota());

  await page.goto('/');
  await attendiPronta(page);
  await expect(page.locator('#titoloPagina')).toHaveText('Lista della Spesa');
  expect(await vociMenu(page)).toEqual(['week', 'contatori', 'note', 'spesa', 'obiettivi', 'workout', 'mappa', 'cestino', 'backup', 'impostazioni']);
  await page.locator('#btnMenu').click();
  await expect(page.locator('#drawer .drawer-item[data-page="obiettivi"]')).toBeHidden();
  await expect(page.locator('#drawer .drawer-item[data-page="note"]')).toBeVisible();
});

// ----- Collegamento tra una voce di checklist di una nota e la sua copia nella Week -----
async function preparaCollegamento(page) {
  await apriApp(page);
  await page.locator('#btnMenu').click();
  await page.locator('.drawer-row .drawer-main').click();
  await page.locator('#fabNota').click();
  await page.locator('#notaTitolo').fill('Progetto');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Preparare slide');
  await page.getByRole('button', { name: 'Checklist' }).click();
  await page.locator('#notaRighe .riga-menu').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Modifica' }).click();
  await page.locator('#mvNuovoTag').fill('Lavoro');
  await page.keyboard.press('Enter');
  await page.locator('#modalActions .btn', { hasText: 'Salva' }).click();
  await page.locator('#notaRighe .riga-menu').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Aggiungi a To Do' }).click();
}

async function apriNotaProgetto(page) {
  await page.locator('#btnMenu').click();
  await page.locator('.drawer-row .drawer-main').click();
  await page.locator('.note-item', { hasText: 'Progetto' }).click();
}

test('collegamento nota ↔ To Do: "In:" su una riga, tag e dati sincronizzati nei due sensi, anche spostando nei giorni', async ({ page }) => {
  await preparaCollegamento(page);
  // Già nella Week: il menu della riga offre "Rimuovi da To Do" al posto di "Aggiungi a To Do"
  await page.locator('#notaRighe .riga-menu').click();
  await expect(page.locator('#genMenu .pop-item')).toHaveText(['Modifica', 'Rimuovi da To Do', 'Elimina']);
  await page.evaluate(() => chiudiAzioni());

  await page.locator('#btnMenu').click(); // indietro
  await vai(page, 'week');
  const voce = page.locator('#weekTodo .wk-item');
  await expect(voce).toHaveCount(1);
  await expect(voce.locator('.wk-tag')).toHaveText(['Lavoro']);

  // Modifica dalla Week: un solo "In:" con il posto e il nome della nota
  await voce.locator('.wk-handle').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Modifica' }).click();
  await expect(page.locator('.mv-info')).toContainText('In: To Do, Progetto');
  await expect(page.locator('.mv-info')).not.toContainText('Nota «');
  await expect(page.locator('.mv-info b', { hasText: 'In:' })).toHaveCount(1);
  await page.locator('#mvNuovoTag').fill('Urgente');
  await page.keyboard.press('Enter');
  await page.locator('#mvOra').fill('09:15');
  await page.locator('#modalActions .btn', { hasText: 'Salva' }).click();
  // Spunta e testo modificati nella Week
  await voce.locator('.wk-testo').click();
  await page.keyboard.press('End');
  await page.keyboard.type(' finali');
  await voce.locator('.chk').check();

  // Spostata in un giorno: il collegamento resta
  await voce.locator('.wk-handle').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Sposta nella settimana' }).click();
  await page.locator('#genMenu .pop-item', { hasText: 'Giovedì' }).click();

  // Nella nota si vedono le modifiche fatte nella Week
  await apriNotaProgetto(page);
  const riga = page.locator('#notaRighe .riga-nota').first();
  await expect(riga).toHaveText('Preparare slide finali');
  await expect(riga).toHaveAttribute('data-tag', 'Lavoro · Urgente');
  await expect(riga).toHaveAttribute('data-ora', '09:15');
  await expect(riga.locator('input[type=checkbox]')).toBeChecked();
  await riga.locator('.riga-menu').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Modifica' }).click();
  await expect(page.locator('.mv-info')).toContainText('In: Progetto, Giovedì');

  // Tag aggiunto dalla nota → compare nella Week
  await page.locator('#mvNuovoTag').fill('Casa');
  await page.keyboard.press('Enter');
  await page.locator('#modalActions .btn', { hasText: 'Salva' }).click();
  await page.locator('#btnMenu').click();
  await vai(page, 'week');
  const giovedi = page.locator('.wk-day', { has: page.locator('.day-head', { hasText: 'Giovedì' }) });
  await expect(giovedi.locator('.wk-tag')).toHaveText(['Lavoro', 'Urgente']); // la riga mostra i primi due
  await expect(giovedi.locator('.wk-tag-piu')).toHaveText('+1');

  await ricarica(page);
  await vai(page, 'week');
  await giovedi.locator('.wk-handle').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Modifica' }).click();
  await expect(page.locator('#mvTags .mv-tag')).toHaveText(['Lavoro ✕', 'Urgente ✕', 'Casa ✕']);
  await expect(page.locator('.mv-info')).toContainText('In: Giovedì, Progetto');
});

test('Elimina da To Do di una voce collegata: chiede se eliminarla solo da To Do o anche dalla nota', async ({ page }) => {
  await preparaCollegamento(page);
  await page.locator('#btnMenu').click();
  await vai(page, 'week');

  // "Solo da To Do": la voce resta nella nota, scollegata
  await page.locator('#weekTodo .wk-handle').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Elimina' }).click();
  await expect(page.locator('#modalTitolo')).toHaveText('Elimina attività');
  await expect(page.locator('#modalBody')).toContainText('collegata alla nota «Progetto»');
  await expect(page.locator('#modalActions .btn')).toHaveText(['Annulla', 'Solo da To Do', 'Anche dalla nota']);
  await page.locator('#modalActions .btn', { hasText: 'Solo da To Do' }).click();
  await expect(page.locator('#weekTodo .wk-item')).toHaveCount(0);
  await apriNotaProgetto(page);
  await expect(page.locator('#notaRighe .riga-nota')).toHaveText('Preparare slide');

  // Di nuovo in To Do (il collegamento era stato tolto, quindi si può riaggiungere), poi "Anche dalla nota"
  await page.locator('#notaRighe .riga-menu').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Aggiungi a To Do' }).click();
  await expect(page.locator('#toast')).toContainText('Aggiunta a To Do');
  await page.locator('#btnMenu').click();
  await vai(page, 'week');
  await page.locator('#weekTodo .wk-handle').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Elimina' }).click();
  await page.locator('#modalActions .btn', { hasText: 'Anche dalla nota' }).click();
  await expect(page.locator('#weekTodo .wk-item')).toHaveCount(0);
  await apriNotaProgetto(page);
  await expect(page.locator('#notaRighe .riga-nota')).toHaveCount(1);
  await expect(page.locator('#notaRighe .riga-nota')).toHaveText('');
});

test('Elimina di una voce non collegata non chiede niente', async ({ page }) => {
  await apriApp(page);
  await vai(page, 'week');
  await page.locator('#weekTodo .wk-ghost').click();
  await page.keyboard.type('Libera');
  await page.locator('#weekTodo .wk-handle').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Elimina' }).click();
  await expect(page.locator('#modalOverlay')).not.toHaveClass(/open/);
  await expect(page.locator('#weekTodo .wk-item')).toHaveCount(0);
});
