import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { apriApp, attendiPronta, vai, pulsantePopup } from './helpers.mjs';

async function aggiungiContatore(page, titolo, valore) {
  await page.locator('#btnNuovo').click();
  await page.locator('#formTitolo').fill(titolo);
  await page.locator('#formValore').fill(String(valore));
  await pulsantePopup(page, 1).click();
}

async function esporta(page) {
  await vai(page, 'backup');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Esporta backup' }).click()
  ]);
  const percorso = await download.path();
  return { nome: download.suggestedFilename(), percorso, json: JSON.parse(await readFile(percorso, 'utf-8')) };
}

test('la voce "Esporta/Importa backup" sta nel menu subito sopra Impostazioni', async ({ page }) => {
  await apriApp(page);
  const voci = await page.locator('#drawer > .drawer-item').evaluateAll(els => els.map(e => e.dataset.page));
  expect(voci.slice(-2)).toEqual(['backup', 'impostazioni']);
  await vai(page, 'backup');
  await expect(page.locator('#titoloPagina')).toHaveText('Backup');
  await expect(page.locator('#ultimoBackup')).toHaveText('Non hai ancora esportato nessun backup.');
});

test('Esporta backup: scarica un file con tutti i dati', async ({ page }) => {
  await apriApp(page);
  await aggiungiContatore(page, 'Trazioni', 42);
  await vai(page, 'week');
  await page.locator('#weekTodo .wk-ghost').click();
  await page.keyboard.type('Chiamare il dentista');
  await vai(page, 'impostazioni');
  await page.locator('.mode-btn', { hasText: 'Scuro' }).click();

  const { nome, json } = await esporta(page);
  expect(nome).toMatch(/^personal-note-backup_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}\.json$/);
  expect(json.formato).toBe('personal-note-backup');
  expect(json.versione).toBe(1);
  expect(json.dati.contatori.map(c => c.titolo)).toEqual(['Flessioni', 'Trazioni']);
  expect(json.dati.week.todo.map(v => v.testo)).toEqual(['Chiamare il dentista']);
  expect(json.tema.mode).toBe('dark');
  expect(Object.keys(json.dati).some(k => k.startsWith('__'))).toBe(false);
  await expect(page.locator('#ultimoBackup')).toContainText('Ultimo backup esportato:');
  await expect(page.locator('#contenutoBackup')).toContainText('2 contatori');
});

test('Importa backup: chiede conferma e rimette i dati del file', async ({ page }) => {
  await apriApp(page);
  await aggiungiContatore(page, 'Trazioni', 42);
  const { percorso } = await esporta(page);

  // Dopo il backup i dati cambiano: un contatore in più e tema chiaro
  await vai(page, 'contatori');
  await aggiungiContatore(page, 'Da togliere', 1);
  await expect(page.locator('#app .card-title')).toHaveText(['Flessioni', 'Trazioni', 'Da togliere']);

  await vai(page, 'backup');
  await page.locator('#fileBackup').setInputFiles(percorso);
  await expect(page.locator('#modalTitolo')).toHaveText('Importa backup');
  await expect(page.locator('#modalBody')).toContainText('2 contatori');
  await expect(page.locator('#modalBody')).toContainText('sostituiti');

  // Annulla non cambia niente
  await pulsantePopup(page, 0).click();
  await vai(page, 'contatori');
  await expect(page.locator('#app .card-title')).toHaveText(['Flessioni', 'Trazioni', 'Da togliere']);

  await vai(page, 'backup');
  await page.locator('#fileBackup').setInputFiles(percorso);
  await page.locator('#modalActions .btn', { hasText: 'Sostituisci i dati' }).click();
  await page.waitForURL(/\/$|\/index\.html$|\/\?|\/$/);
  await attendiPronta(page);
  await expect(page.locator('#toast')).toContainText('Backup importato');
  await vai(page, 'contatori');
  await expect(page.locator('#app .card-title')).toHaveText(['Flessioni', 'Trazioni']);

  // I dati di prima dell'importazione restano salvati per sicurezza
  const prima = await page.evaluate(() => new Promise(ok => {
    const r = indexedDB.open('personal-note');
    r.onsuccess = () => {
      const g = r.result.transaction('dati').objectStore('dati').get('__primaDellImport');
      g.onsuccess = () => ok(g.result.dati.contatori.map(c => c.titolo));
    };
  }));
  expect(prima).toEqual(['Flessioni', 'Trazioni', 'Da togliere']);
});

test('Importa backup: un file che non è un backup viene rifiutato senza toccare i dati', async ({ page }) => {
  await apriApp(page);
  await vai(page, 'backup');
  await page.locator('#fileBackup').setInputFiles({ name: 'altro.json', mimeType: 'application/json', buffer: Buffer.from('{"ciao": 1}') });
  await expect(page.locator('#modalTitolo')).toHaveText('File non valido');
  await pulsantePopup(page, 0).click();
  await page.locator('#fileBackup').setInputFiles({ name: 'rotto.json', mimeType: 'application/json', buffer: Buffer.from('non è json') });
  await expect(page.locator('#modalTitolo')).toHaveText('File non valido');
  await pulsantePopup(page, 0).click();
  await vai(page, 'contatori');
  await expect(page.locator('#app .card-title')).toHaveText(['Flessioni']);
});
