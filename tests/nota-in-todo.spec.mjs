import { test, expect } from '@playwright/test';
import { apriApp, ricarica } from './helpers.mjs';

test('i checkbox già nella Week hanno un alone intorno alla casella', async ({ page }) => {
  await apriApp(page);
  await page.evaluate(() => apriCartella(null));
  await page.locator('#fabNota').click();
  await page.locator('#notaTitolo').fill('Bici');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Checklist' }).click();
  await page.keyboard.type('Corona');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Catena');
  const righe = page.locator('#notaRighe .riga-nota');
  await expect(righe).toHaveCount(2);
  await expect(page.locator('#notaRighe .in-todo')).toHaveCount(0);

  // Aggiunta a To Do dal ⋮ della voce: l'alone compare subito
  await righe.nth(0).locator('.riga-menu').click();
  await page.locator('#genMenu .pop-item', { hasText: 'Aggiungi a To Do' }).click();
  await expect(righe.nth(0)).toHaveClass(/in-todo/);
  await expect(righe.nth(1)).not.toHaveClass(/in-todo/);
  const ombra = await righe.nth(0).locator('input[type=checkbox]').evaluate(el => getComputedStyle(el).boxShadow);
  expect(ombra).not.toBe('none');

  // Resta dopo il riavvio
  await ricarica(page);
  await page.evaluate(() => apriNota(note[0].id));
  await expect(page.locator('#notaRighe .riga-nota').nth(0)).toHaveClass(/in-todo/);

  // Tolta dalla Week: l'alone sparisce
  await page.evaluate(() => { const v = week.todo[0]; eliminaVoce(v.id); });
  await page.evaluate(() => apriNota(note[0].id));
  await expect(page.locator('#notaRighe .in-todo')).toHaveCount(0);
});
