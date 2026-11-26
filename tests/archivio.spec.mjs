import { test, expect } from '@playwright/test';
import { attendiPronta, vai, ricarica } from './helpers.mjs';

// Dati come li salvava la versione precedente dell'app (solo localStorage)
const VECCHI_DATI = {
  app_contatori_data_v2: [
    { id: 11, titolo: 'Trazioni', nota: 'Max 7', valore: 87, formulaAttiva: true, formula: '=Valore*2' },
    { id: 12, titolo: 'Dip', nota: 'Aggiungi nota...', valore: 66 }
  ],
  app_contatori_obiettivi: [{ id: 21, titolo: 'Leggere', descrizione: 'Uno al mese', percentuale: 40, note: 'ok' }],
  app_contatori_cestino: [{ id: 31, titolo: 'Vecchio', nota: '', valore: 1, tipo: 'contatore', posizione: 0, eliminatoIl: 1 }],
  app_contatori_spesa_tabs: { attiva: 41, tabs: [{ id: 41, nome: 'Casa', righe: [{ id: 1, testo: 'Latte', check: true }] }] }
};

// Scrive i dati nel localStorage dell'origine prima che l'app venga aperta
async function preparaLocalStorage(page, dati) {
  await page.goto('/manifest.json');
  await page.evaluate(d => {
    for (const [k, v] of Object.entries(d)) localStorage.setItem(k, JSON.stringify(v));
  }, dati);
}

test('al primo avvio copia i vecchi dati da localStorage a IndexedDB', async ({ page }) => {
  await preparaLocalStorage(page, VECCHI_DATI);
  await page.goto('/?pagina=contatori');
  await attendiPronta(page);

  expect(await page.evaluate(() => window.Archivio.modo())).toBe('indexeddb');
  await expect(page.locator('#app .card-title')).toHaveText(['Trazioni', 'Dip']);
  await expect(page.locator('#app .card').first().locator('.formula-result')).toHaveText('174');
  await expect(page.locator('#badgeCestino')).toHaveText('1');

  await vai(page, 'obiettivi');
  await expect(page.locator('#listaObiettivi .ring span')).toHaveText('40%');
  await vai(page, 'spesa');
  await expect(page.locator('#tabSpesa .tab.active')).toContainText('Casa');
  await expect(page.locator('#listaSpesa .note-text')).toHaveValue('Latte');

  // I dati sono davvero in IndexedDB, con la migrazione registrata
  const idb = await page.evaluate(() => new Promise((ok, ko) => {
    const r = indexedDB.open('personal-note');
    r.onsuccess = () => {
      const s = r.result.transaction('dati').objectStore('dati');
      const g = s.get('__meta');
      g.onsuccess = () => {
        const c = s.get('contatori');
        c.onsuccess = () => ok({ meta: g.result, contatori: c.result.length });
      };
    };
    r.onerror = () => ko(r.error);
  }));
  expect(idb.contatori).toBe(2);
  expect(idb.meta.migrazioneLocalStorage.chiavi.sort()).toEqual(['cestino', 'contatori', 'obiettivi', 'spesa']);

  // Il vecchio localStorage resta intatto come riserva
  const ls = await page.evaluate(() => localStorage.getItem('app_contatori_data_v2'));
  expect(JSON.parse(ls)).toHaveLength(2);
});

test('dopo la migrazione le modifiche vengono lette da IndexedDB, non dal vecchio localStorage', async ({ page }) => {
  await preparaLocalStorage(page, VECCHI_DATI);
  await page.goto('/?pagina=contatori');
  await attendiPronta(page);

  const card = page.locator('#app .card', { hasText: 'Dip' });
  await card.locator('.btn-step', { hasText: '+' }).click();
  await expect(card.locator('.counter-input')).toHaveValue('67');

  await ricarica(page);
  await expect(page.locator('#app .card', { hasText: 'Dip' }).locator('.counter-input')).toHaveValue('67');
  // localStorage non viene più aggiornato
  const ls = await page.evaluate(() => JSON.parse(localStorage.getItem('app_contatori_data_v2')));
  expect(ls[1].valore).toBe(66);
});

test('converte la lista della spesa del primissimo formato (lista singola)', async ({ page }) => {
  await preparaLocalStorage(page, { app_contatori_spesa: [{ id: 1, testo: 'Pane', check: false }] });
  await page.goto('/?pagina=contatori');
  await attendiPronta(page);
  await vai(page, 'spesa');
  await expect(page.locator('#tabSpesa .tab.active')).toContainText('Spesa');
  await expect(page.locator('#listaSpesa .note-text')).toHaveValue('Pane');
  await expect(page.locator('#listaSpesa .note-line').first()).not.toHaveClass(/checked/);
});

test('senza IndexedDB l\'app funziona con localStorage', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true });
  });
  await preparaLocalStorage(page, VECCHI_DATI);
  await page.goto('/?pagina=contatori');
  await attendiPronta(page);
  expect(await page.evaluate(() => window.Archivio.modo())).toBe('localstorage');
  await expect(page.locator('#app .card-title')).toHaveText(['Trazioni', 'Dip']);

  const card = page.locator('#app .card', { hasText: 'Dip' });
  await card.locator('.btn-step', { hasText: '+' }).click();
  await ricarica(page);
  await expect(page.locator('#app .card', { hasText: 'Dip' }).locator('.counter-input')).toHaveValue('67');
});
