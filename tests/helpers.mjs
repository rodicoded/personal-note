import { expect } from '@playwright/test';

// Apre l'app pulita (ogni test ha già uno storage vuoto) e attende il primo render
export async function apriApp(page) {
  await page.goto('/');
  await expect(page.locator('#titoloPagina')).toHaveText('I Miei Contatori');
}

// Naviga a una sezione tramite il menu laterale
export async function vai(page, pagina) {
  await page.locator('#btnMenu').click();
  await page.locator(`.drawer-item[data-page="${pagina}"]`).click();
  await expect(page.locator('#drawer')).not.toHaveClass(/open/);
}

// Pulsanti del popup: [0] = Annulla, [1] = Aggiungi/Salva/Conferma
export function pulsantePopup(page, indice) {
  return page.locator('#modalActions .btn').nth(indice);
}

export async function ricarica(page) {
  await page.reload();
  await expect(page.locator('#titoloPagina')).toBeVisible();
}

// Apre il menu ⋮ di una card e sceglie un'azione
export async function azioneCard(page, card, voce) {
  await card.locator('.btn-more').click();
  await page.locator('#popMenu .pop-item', { hasText: voce }).click();
}
