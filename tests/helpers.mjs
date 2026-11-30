import { expect } from '@playwright/test';

// Attende che l'app abbia caricato i dati dall'archivio e disegnato la prima pagina
export async function attendiPronta(page) {
  await expect(page.locator('body')).toHaveAttribute('data-pronto', 'true');
}

// Apre l'app pulita (ogni test ha già uno storage vuoto)
export async function apriApp(page) {
  await page.goto('/?pagina=contatori');
  await attendiPronta(page);
  await expect(page.locator('#titoloPagina')).toHaveText('I Miei Contatori');
}

// Naviga a una sezione tramite il menu laterale
export async function vai(page, pagina) {
  await page.locator('#btnMenu').click();
  const voce = page.locator(`.drawer-item[data-page="${pagina}"]`);
  // Con molte cartelle il menu è lungo e scorre: porta la voce sullo schermo prima di toccarla
  await voce.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await voce.click();
  await expect(page.locator('#drawer')).not.toHaveClass(/open/);
}

// Pulsanti del popup: [0] = Annulla, [1] = Aggiungi/Salva/Conferma
export function pulsantePopup(page, indice) {
  return page.locator('#modalActions .btn').nth(indice);
}

// Ricarica dopo aver atteso che tutte le scritture siano su disco
export async function ricarica(page) {
  await page.evaluate(() => window.Archivio && window.Archivio.svuota());
  // Lascia finire il riordino della cronologia del tasto indietro (avviene poco dopo ogni tocco)
  await page.waitForTimeout(150);
  await page.reload();
  await attendiPronta(page);
}

// Apre il menu ⋮ di una card e sceglie un'azione
export async function azioneCard(page, card, voce) {
  await card.locator('.btn-more').click();
  await page.locator('#popMenu .pop-item', { hasText: voce }).click();
}
