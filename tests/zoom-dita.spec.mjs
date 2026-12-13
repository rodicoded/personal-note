import { test, expect } from '@playwright/test';
import { apriApp, ricarica } from './helpers.mjs';

const viewport = page => page.evaluate(() => document.querySelector('meta[name="viewport"]').content);

test('Impostazioni: "Blocca lo zoom con due dita" spento all\'inizio; acceso resta dopo il riavvio, spento torna normale', async ({ page }) => {
  await apriApp(page);
  await page.evaluate(() => mostraPagina('impostazioni'));
  const sw = page.getByRole('switch', { name: /Blocca lo zoom con due dita/ });
  await expect(sw).not.toBeChecked();
  expect(await viewport(page)).not.toContain('user-scalable=no');

  await sw.check();
  expect(await viewport(page)).toContain('user-scalable=no');
  expect(await viewport(page)).toContain('maximum-scale=1.0');
  expect(await viewport(page)).toContain('viewport-fit=cover');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).touchAction)).toBe('pan-x pan-y');

  // Dopo il riavvio è già bloccato prima che l'app si disegni
  await ricarica(page);
  expect(await viewport(page)).toContain('user-scalable=no');
  await page.evaluate(() => mostraPagina('impostazioni'));
  await expect(page.getByRole('switch', { name: /Blocca lo zoom/ })).toBeChecked();
  // La Mappa tiene i suoi gesti con due dita
  await page.evaluate(() => mostraPagina('mappa'));
  expect(await page.evaluate(() => getComputedStyle(document.getElementById('mappaSvg')).touchAction)).toBe('none');

  await page.evaluate(() => mostraPagina('impostazioni'));
  await page.getByRole('switch', { name: /Blocca lo zoom/ }).uncheck();
  expect(await viewport(page)).toBe('width=device-width, initial-scale=1.0, viewport-fit=cover');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).touchAction)).toBe('auto');
});
