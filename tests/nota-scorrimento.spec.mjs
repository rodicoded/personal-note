import { test, expect } from '@playwright/test';
import { apriApp } from './helpers.mjs';

test('con la tastiera aperta si scorre liberamente; scrivendo una lettera il cursore torna in vista', async ({ page }) => {
  await apriApp(page);
  await page.evaluate(async () => {
    const ora = Date.now();
    const righe = Array.from({ length: 80 }, (_, i) => ({ id: i + 2, testo: 'Riga numero ' + (i + 1), check: null }));
    Archivio.scrivi('note', [{ id: 1, titolo: 'Lunga', righe, creataIl: ora, modificataIl: ora }]);
    await Archivio.svuota();
  });
  await page.reload();
  await page.waitForSelector('body[data-pronto="true"]');
  await page.evaluate(() => apriNota(1));
  // Cursore in fondo alla nota
  await page.locator('#notaRighe .riga-nota').last().click();
  await page.keyboard.press('End');
  const vistaCursore = () => page.evaluate(() => {
    const r = document.createRange(); const s = getSelection();
    r.setStart(s.focusNode, s.focusOffset);
    const rect = r.getClientRects()[0] || s.focusNode.parentElement.getBoundingClientRect();
    return rect.top >= 0 && rect.bottom <= innerHeight;
  });

  // Si sale in cima e poi si scende un poco: la pagina non deve saltare al cursore,
  // anche se il telefono segnala che la parte visibile si è mossa (succede scorrendo con la tastiera aperta)
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.evaluate(() => window.scrollBy(0, 40));
  await page.evaluate(() => { visualViewport.dispatchEvent(new Event('scroll')); visualViewport.dispatchEvent(new Event('resize')); });
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => scrollY)).toBe(40);
  expect(await vistaCursore()).toBe(false);

  // Premendo una lettera il cursore torna in vista
  await page.keyboard.type('x');
  await expect.poll(vistaCursore).toBe(true);
  await expect(page.locator('#notaRighe .riga-nota').last()).toHaveText('Riga numero 80x');
});
