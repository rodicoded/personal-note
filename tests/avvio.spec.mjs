import { test, expect } from '@playwright/test';
import { apriApp, attendiPronta, vai, ricarica } from './helpers.mjs';

const vociMenu = page => page.locator('#drawer > .drawer-item').evaluateAll(els => els.map(e => e.dataset.page));

test('all\'avvio si apre la Week, che è anche la prima voce del menu', async ({ page }) => {
  await page.goto('/');
  await attendiPronta(page);
  await expect(page.locator('#titoloPagina')).toHaveText('Week');
  expect(await vociMenu(page)).toEqual(['week', 'contatori', 'note', 'obiettivi', 'workout', 'spesa', 'cestino', 'impostazioni']);
});

test('Impostazioni: riordino del menu e sezione all\'avvio restano dopo il riavvio', async ({ page }) => {
  await apriApp(page);
  await vai(page, 'impostazioni');
  const righe = page.locator('#ordineMenu .ordine-riga .ordine-nome');
  await expect(righe).toHaveText([/Week/, 'I miei contatori', 'Note', 'Obiettivi', 'Workout', 'Lista della Spesa', 'Cestino']);
  await expect(page.locator('#ordineMenu .ordine-riga').first().locator('.ordine-avvio')).toHaveText("all'avvio");

  // Lista della Spesa su di due posti
  await page.getByRole('button', { name: 'Sposta su Lista della Spesa' }).click();
  await page.getByRole('button', { name: 'Sposta su Lista della Spesa' }).click();
  await expect(righe).toHaveText([/Week/, 'I miei contatori', 'Note', 'Lista della Spesa', 'Obiettivi', 'Workout', 'Cestino']);
  expect(await vociMenu(page)).toEqual(['week', 'contatori', 'note', 'spesa', 'obiettivi', 'workout', 'cestino', 'impostazioni']);
  // L'albero delle cartelle resta subito sotto la voce Note
  expect(await page.evaluate(() => document.querySelector('.drawer-row').nextElementSibling.id)).toBe('drawerCartelle');

  await page.locator('#selPaginaIniziale').selectOption('spesa');
  await page.evaluate(() => window.Archivio.svuota());

  await page.goto('/');
  await attendiPronta(page);
  await expect(page.locator('#titoloPagina')).toHaveText('Lista della Spesa');
  expect(await vociMenu(page)).toEqual(['week', 'contatori', 'note', 'spesa', 'obiettivi', 'workout', 'cestino', 'impostazioni']);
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
  // Un secondo "Aggiungi a To Do" non crea doppioni
  await page.locator('#notaRighe .riga-menu').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Aggiungi a To Do' }).click();
  await expect(page.locator('#toast')).toContainText('È già nella Week');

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
  await voce.locator('.wk-testo').fill('Preparare slide finali');
  await voce.locator('.chk').check();

  // Spostata in un giorno: il collegamento resta
  await voce.locator('.wk-handle').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Sposta nella settimana' }).click();
  await page.locator('#genMenu .pop-item', { hasText: 'Giovedì' }).click();

  // Nella nota si vedono le modifiche fatte nella Week
  await apriNotaProgetto(page);
  const riga = page.locator('#notaRighe .riga-nota').first();
  await expect(riga.locator('.riga-testo')).toHaveValue('Preparare slide finali');
  await expect(riga.locator('.wk-tag')).toHaveText(['Lavoro', 'Urgente']);
  await expect(riga.locator('.riga-ora')).toHaveText('09:15');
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
  await expect(page.locator('#notaRighe .riga-testo')).toHaveValue('Preparare slide');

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
  await expect(page.locator('#notaRighe .riga-testo')).toHaveCount(1);
  await expect(page.locator('#notaRighe .riga-testo')).toHaveValue('');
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
