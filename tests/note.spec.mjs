import { test, expect } from '@playwright/test';
import { apriApp, vai, pulsantePopup, ricarica } from './helpers.mjs';

// ----- Aiuti specifici per la sezione Note -----
async function apriNote(page) {
  await page.locator('#btnMenu').click();
  await page.locator('.drawer-row .drawer-main').click();
  await expect(page.locator('#page-note')).toHaveClass(/active/);
}

async function menuNote(page, voce) {
  await page.locator('#topNoteActions [aria-label="Altre opzioni"]').click();
  await page.locator('#genMenu .pop-item', { hasText: voce }).click();
}

async function creaCartella(page, nome) {
  await menuNote(page, 'Crea cartella');
  await page.locator('#formCartella').fill(nome);
  await pulsantePopup(page, 1).click();
  await expect(page.locator('#modalOverlay')).not.toHaveClass(/open/);
}

// Pressione prolungata: nei test si usa il clic destro (stesso comportamento del long-press)
async function menuCartella(page, nome, voce) {
  await page.locator('.folder-tile', { hasText: nome }).click({ button: 'right' });
  await page.locator('#genMenu .pop-item', { hasText: voce }).click();
}

async function scriviNota(page, titolo, righe) {
  await page.locator('#fabNota').click();
  await expect(page.locator('#page-notaEdit')).toHaveClass(/active/);
  await page.locator('#notaTitolo').fill(titolo);
  await page.keyboard.press('Enter');
  for (let i = 0; i < righe.length; i++) {
    if (i > 0) await page.keyboard.press('Enter');
    await page.keyboard.type(righe[i]);
  }
}

async function indietro(page) {
  await page.locator('#btnMenu').click();
}

const tile = (page, nome) => page.locator('.folder-tile', { hasText: nome });

test.describe('Cartelle', () => {
  test('crea cartella e nota dentro, con conteggi, e tutto resta dopo il riavvio', async ({ page }) => {
    await apriApp(page);
    await apriNote(page);
    await expect(page.locator('#noteHeroSub')).toHaveText('0 cartelle, 0 note');

    await creaCartella(page, 'Workout');
    await expect(tile(page, 'Workout').locator('.ft-count')).toHaveText('0');
    await expect(page.locator('#noteHeroSub')).toHaveText('1 cartella, 0 note');

    await tile(page, 'Workout').click();
    await expect(page.locator('#noteHeroTitolo')).toHaveText('Workout');
    await scriviNota(page, 'Lunedì', ['Panca 3x10', 'Squat 4x8']);
    await indietro(page);
    await expect(page.locator('.note-item .note-titolo')).toHaveText(['Lunedì']);
    await expect(page.locator('.note-item .note-card')).toContainText('Squat 4x8');
    await expect(page.locator('.note-gruppo').first()).toHaveText('Oggi');

    await indietro(page); // torna alla radice
    await expect(tile(page, 'Workout').locator('.ft-count')).toHaveText('1');
    await expect(page.locator('#badgeNote')).toHaveText('1'); // 1 cartella + 0 note fuori dalle cartelle

    await ricarica(page);
    await apriNote(page);
    await tile(page, 'Workout').click();
    await page.locator('.note-item', { hasText: 'Lunedì' }).click();
    await expect(page.locator('#notaTitolo')).toHaveValue('Lunedì');
    await expect(page.locator('#notaRighe .riga-testo')).toHaveCount(2);
    await expect(page.locator('#notaRighe .riga-testo').nth(1)).toHaveValue('Squat 4x8');
  });

  test('sottocartelle su più livelli: conteggi sommati, percorso e albero nel menu', async ({ page }) => {
    await apriApp(page);
    await apriNote(page);
    await creaCartella(page, 'Casa');
    await menuCartella(page, 'Casa', 'Crea sottocartella');
    await page.locator('#formCartella').fill('Cucina');
    await pulsantePopup(page, 1).click();

    await tile(page, 'Casa').click();
    await menuCartella(page, 'Cucina', 'Crea sottocartella');
    await page.locator('#formCartella').fill('Ricette');
    await pulsantePopup(page, 1).click();
    await tile(page, 'Cucina').click();
    await tile(page, 'Ricette').click();
    await scriviNota(page, 'Carbonara', ['Guanciale']);
    await expect(page.locator('#titoloPagina')).toHaveText('Casa › Cucina › Ricette');
    await indietro(page);

    await indietro(page);
    await expect(tile(page, 'Ricette').locator('.ft-count')).toHaveText('1');
    await indietro(page);
    await expect(tile(page, 'Cucina').locator('.ft-count')).toHaveText('1');
    await indietro(page);
    await expect(tile(page, 'Casa').locator('.ft-count')).toHaveText('1');

    // Nel menu laterale: creando una sottocartella la cartella che la contiene si apre già;
    // le freccette chiudono e riaprono i livelli
    await page.locator('#btnMenu').click();
    const albero = page.locator('#drawerCartelle');
    await expect(albero.locator('.df-nome')).toHaveText(['Casa', 'Cucina', 'Ricette']);
    await albero.locator('.drawer-folder', { hasText: 'Casa' }).locator('.df-toggle').click();
    await expect(albero.locator('.df-nome')).toHaveText(['Casa']);
    await albero.locator('.drawer-folder', { hasText: 'Casa' }).locator('.df-toggle').click();
    await expect(albero.locator('.df-nome')).toHaveText(['Casa', 'Cucina', 'Ricette']);
    await albero.locator('.drawer-folder', { hasText: 'Ricette' }).locator('.df-main').click();
    await expect(page.locator('#noteHeroTitolo')).toHaveText('Ricette');
  });

  test('nome vuoto o già usato nella stessa cartella non viene accettato', async ({ page }) => {
    await apriApp(page);
    await apriNote(page);
    await creaCartella(page, 'Dati');
    await menuNote(page, 'Crea cartella');
    await pulsantePopup(page, 1).click();
    await expect(page.locator('#erroreCartella')).toHaveText('Inserisci un nome');
    await page.locator('#formCartella').fill('  dati ');
    await pulsantePopup(page, 1).click();
    await expect(page.locator('#erroreCartella')).toHaveText('Esiste già una cartella con questo nome qui');
    await expect(page.locator('#modalOverlay')).toHaveClass(/open/);
  });

  test('rinomina e cambia colore dal menu della cartella', async ({ page }) => {
    await apriApp(page);
    await apriNote(page);
    await creaCartella(page, 'Task');
    await menuCartella(page, 'Task', 'Rinomina');
    await expect(page.locator('#formCartella')).toHaveValue('Task');
    await page.locator('#formCartella').fill('Attività');
    await pulsantePopup(page, 1).click();
    await expect(page.locator('.folder-tile .ft-nome')).toHaveText(['Attività']);

    await menuCartella(page, 'Attività', 'Cambia colore cartella');
    await page.locator('#modalBody .swatch', { hasText: 'Arancio' }).click();
    await expect(tile(page, 'Attività')).toHaveAttribute('style', /--fc:#ff9800/);
    await ricarica(page);
    await apriNote(page);
    await expect(tile(page, 'Attività')).toHaveAttribute('style', /--fc:#ff9800/);
  });

  test('eliminare una cartella la manda nel cestino con sottocartelle e note, e si ripristina tutta', async ({ page }) => {
    await apriApp(page);
    await apriNote(page);
    await creaCartella(page, 'Viaggi');
    await tile(page, 'Viaggi').click();
    await creaCartella(page, 'Giappone');
    await tile(page, 'Giappone').click();
    await scriviNota(page, 'Tokyo', ['Shibuya']);
    await indietro(page);
    await indietro(page);
    await indietro(page);

    await menuCartella(page, 'Viaggi', 'Elimina');
    await expect(page.locator('#modalBody')).toContainText('1 sottocartella e 1 nota');
    await pulsantePopup(page, 1).click();
    await expect(page.locator('.folder-tile')).toHaveCount(0);
    await expect(page.locator('#badgeCestino')).toHaveText('1');

    await vai(page, 'cestino');
    const voce = page.locator('#trashList .card', { hasText: 'Viaggi' });
    await expect(voce).toContainText('Cartella · 1 sottocartella · 1 nota');
    await voce.getByRole('button', { name: 'Ripristina' }).click();

    await apriNote(page);
    await tile(page, 'Viaggi').click();
    await tile(page, 'Giappone').click();
    await expect(page.locator('.note-item .note-titolo')).toHaveText(['Tokyo']);
  });

  test('Gestisci cartelle: riordino trascinando la maniglia e Sposta in… non permette di entrare in sé stessa', async ({ page }) => {
    await apriApp(page);
    await apriNote(page);
    for (const n of ['Uno', 'Due', 'Tre']) await creaCartella(page, n);
    await menuNote(page, 'Gestisci cartelle');
    await expect(page.locator('#titoloPagina')).toHaveText('Gestisci cartelle');
    const nomi = page.locator('#treeCartelle > .tree-node > .tree-row .tree-nome');
    await expect(nomi).toHaveText(['Uno', 'Due', 'Tre']);

    // Trascina "Tre" in cima
    const maniglia = page.locator('.tree-node', { hasText: 'Tre' }).locator('.tree-handle');
    const box = await maniglia.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    for (let dy = 0; dy <= 120; dy += 10) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - dy);
    await page.mouse.up();
    await expect(nomi).toHaveText(['Tre', 'Uno', 'Due']);

    // Sposta "Uno" dentro "Due" con la selezione
    await page.locator('#btnSelCartelle').click();
    await page.locator('.tree-row', { hasText: 'Uno' }).click();
    await page.locator('#barraSelCartelle button', { hasText: 'Sposta in' }).click();
    await expect(page.locator('#modalBody .dest-nome')).toHaveText(['Tre', 'Due']); // "Uno" non compare
    await page.locator('#modalBody .dest-row', { hasText: 'Due' }).click();
    await pulsantePopup(page, 1).click(); // Sposta qui
    await expect(nomi).toHaveText(['Tre', 'Due']);
    await expect(page.locator('.tree-node', { hasText: 'Due' }).locator('.tree-children .tree-nome')).toHaveText(['Uno']);

    await ricarica(page);
    await apriNote(page);
    await expect(page.locator('.folder-tile .ft-nome')).toHaveText(['Tre', 'Due']);
  });

  test('Gestisci cartelle: tocco su una cartella → Sposta, si naviga tra le cartelle e si sceglie "Sposta qui"', async ({ page }) => {
    await apriApp(page);
    await apriNote(page);
    for (const n of ['Lavoro', 'Casa', 'Viaggi']) await creaCartella(page, n);
    await tile(page, 'Lavoro').click();
    await creaCartella(page, 'Progetti');
    await page.locator('#btnMenu').click(); // indietro
    await menuNote(page, 'Gestisci cartelle');

    await page.locator('.tree-row', { hasText: 'Viaggi' }).click();
    await expect(page.locator('#genMenu .pop-item')).toContainText(['Sposta']);
    await page.locator('#genMenu .pop-item', { hasText: /^\s*Sposta\s*$/ }).click();
    await expect(page.locator('#modalTitolo')).toHaveText('Sposta "Viaggi"');
    // Si parte dal primo livello, la cartella da spostare non compare
    await expect(page.locator('#modalBody .dest-nome')).toHaveText(['Lavoro', 'Casa']);
    await expect(page.locator('.esplora-su')).toBeDisabled();
    // Entro in Lavoro, poi in Progetti
    await page.locator('#modalBody .dest-row', { hasText: 'Lavoro' }).click();
    await expect(page.locator('.esplora-tappa')).toHaveText(['Cartelle', 'Lavoro']);
    await expect(page.locator('#modalBody .dest-nome')).toHaveText(['Progetti']);
    await page.locator('#modalBody .dest-row', { hasText: 'Progetti' }).click();
    await expect(page.locator('.esplora-vuota')).toBeVisible();
    // Torno su di un livello con la freccia e poi scelgo Progetti dal percorso
    await page.locator('.esplora-su').click();
    await expect(page.locator('.esplora-tappa')).toHaveText(['Cartelle', 'Lavoro']);
    await page.locator('#modalBody .dest-row', { hasText: 'Progetti' }).click();
    await pulsantePopup(page, 1).click(); // Sposta qui
    await expect(page.locator('#modalOverlay')).not.toHaveClass(/open/);
    const progetti = page.locator('.tree-node', { hasText: 'Progetti' }).last();
    await expect(progetti.locator('.tree-children .tree-nome')).toHaveText(['Viaggi']);
    await expect(page.locator('#treeCartelle > .tree-node > .tree-row .tree-nome')).toHaveText(['Lavoro', 'Casa']);

    // Spostarla dove già si trova non cambia niente
    await page.locator('.tree-row', { hasText: 'Viaggi' }).click();
    await page.locator('#genMenu .pop-item', { hasText: /^\s*Sposta\s*$/ }).click();
    await expect(page.locator('.esplora-tappa')).toHaveText(['Cartelle', 'Lavoro', 'Progetti']); // parte da dove si trova
    await pulsantePopup(page, 1).click();
    await expect(page.locator('#toast')).toContainText('già qui');
  });
});

test.describe('Note', () => {
  test('una nota lasciata vuota viene scartata', async ({ page }) => {
    await apriApp(page);
    await apriNote(page);
    await page.locator('#fabNota').click();
    await indietro(page);
    await expect(page.locator('.note-item')).toHaveCount(0);
    await expect(page.locator('#noteLista')).toContainText('Nessuna nota');
  });

  test('checklist: righe spuntabili, Invio continua la lista, anteprima barrata', async ({ page }) => {
    await apriApp(page);
    await apriNote(page);
    await scriviNota(page, 'Spesa veloce', ['Arance']);
    await page.getByRole('button', { name: 'Checklist' }).click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Legumi');
    await expect(page.locator('#notaRighe .riga-nota.lista')).toHaveCount(2);
    await page.locator('#notaRighe .riga-nota').first().locator('input[type=checkbox]').check();
    // Invio su una voce vuota della lista torna al testo normale
    await page.keyboard.press('End');
    await page.locator('#notaRighe .riga-testo').nth(1).click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect(page.locator('#notaRighe .riga-nota')).toHaveCount(3);
    await expect(page.locator('#notaRighe .riga-nota').nth(2)).not.toHaveClass(/lista/);

    await indietro(page);
    const card = page.locator('.note-item .note-card');
    await expect(card.locator('.pv.done')).toHaveText('☑Arance');
  });

  test('nota eliminata va nel cestino; se la cartella non esiste più torna fra le note', async ({ page }) => {
    await apriApp(page);
    await apriNote(page);
    await creaCartella(page, 'Temp');
    await tile(page, 'Temp').click();
    await scriviNota(page, 'Promemoria', ['chiamare']);
    await page.locator('#btnNotaMenu').click();
    await page.locator('#genMenu .pop-item', { hasText: 'Elimina' }).click();
    await expect(page.locator('#page-note')).toHaveClass(/active/);
    await expect(page.locator('.note-item')).toHaveCount(0);

    await indietro(page);
    await menuCartella(page, 'Temp', 'Elimina');
    await pulsantePopup(page, 1).click();
    await vai(page, 'cestino');
    await page.locator('#trashList .card', { hasText: 'Promemoria' }).getByRole('button', { name: 'Ripristina' }).click();
    await expect(page.locator('#toast')).toContainText('nota ripristinata in Note');
    await apriNote(page);
    await expect(page.locator('.note-item .note-titolo')).toHaveText(['Promemoria']);
  });

  test('viste, ordinamento e preferiti in alto restano dopo il riavvio', async ({ page }) => {
    await apriApp(page);
    await apriNote(page);
    await scriviNota(page, 'Banana', ['b']);
    await indietro(page);
    await scriviNota(page, 'Ananas', ['a']);
    await indietro(page);
    await scriviNota(page, 'Ciliegia', ['c']);
    await page.locator('#btnNotaMenu').click();
    await page.locator('#genMenu .pop-item', { hasText: 'Aggiungi ai preferiti' }).click();
    await indietro(page);

    await menuNote(page, 'Ordina');
    await page.locator('#genMenu .pop-item', { hasText: 'Titolo' }).click();
    await menuNote(page, 'Ordina');
    await page.locator('#genMenu .pop-item', { hasText: 'A → Z' }).click();
    await menuNote(page, 'Vedi');
    await page.locator('#genMenu .pop-item', { hasText: 'Elenco semplice' }).click();

    await expect(page.locator('#page-note')).toHaveClass(/vista-elenco-semplice/);
    await expect(page.locator('.note-gruppo')).toHaveText(['Preferiti', 'Altre note']);
    await expect(page.locator('.note-item .note-titolo')).toHaveText(['Ciliegia', 'Ananas', 'Banana']);

    await ricarica(page);
    await apriNote(page);
    await expect(page.locator('#page-note')).toHaveClass(/vista-elenco-semplice/);
    await expect(page.locator('.note-item .note-titolo')).toHaveText(['Ciliegia', 'Ananas', 'Banana']);

    await menuNote(page, 'Blocca preferiti in alto');
    await expect(page.locator('.note-item .note-titolo')).toHaveText(['Ananas', 'Banana', 'Ciliegia']);
  });

  test('ricerca: ignora maiuscole e accenti, mostra il percorso ed evidenzia', async ({ page }) => {
    await apriApp(page);
    await apriNote(page);
    await creaCartella(page, 'Workout');
    await tile(page, 'Workout').click();
    await scriviNota(page, 'Lunedì', ['Panca piana', 'Così così']);
    await indietro(page);
    await indietro(page);
    await scriviNota(page, 'Altro', ['niente']);
    await indietro(page);

    await page.locator('#topNoteActions [aria-label="Cerca nelle note"]').click();
    await page.locator('#noteSearchInput').fill('LUNEDI');
    const risultato = page.locator('#noteLista .note-item');
    await expect(risultato).toHaveCount(1);
    await expect(risultato.locator('.note-path')).toHaveText('Workout');
    await expect(risultato.locator('mark')).toHaveText('Lunedì');

    await page.locator('#noteSearchInput').fill('cosi');
    await expect(risultato.locator('.note-row-prev mark')).toHaveText(['Così', 'così']);
    await page.locator('#noteSearch [aria-label="Chiudi ricerca"]').click();
    await expect(page.locator('.folder-tile')).toHaveCount(1);
  });

  test('selezione multipla: sposta più note in una cartella', async ({ page }) => {
    await apriApp(page);
    await apriNote(page);
    await creaCartella(page, 'Archivio');
    await scriviNota(page, 'Prima', ['1']);
    await indietro(page);
    await scriviNota(page, 'Seconda', ['2']);
    await indietro(page);

    await page.locator('.note-item', { hasText: 'Prima' }).click({ button: 'right' });
    await expect(page.locator('#barraSelNote')).toBeVisible();
    await page.locator('.note-item', { hasText: 'Seconda' }).click();
    await expect(page.locator('#titoloPagina')).toHaveText('2 selezionate');
    await page.locator('#barraSelNote button', { hasText: 'Sposta' }).click();
    await page.locator('#modalBody .dest-row', { hasText: 'Archivio' }).click();
    await expect(page.locator('#barraSelNote')).toBeHidden();
    await expect(page.locator('.note-item')).toHaveCount(0);
    await expect(tile(page, 'Archivio').locator('.ft-count')).toHaveText('2');
  });
});
