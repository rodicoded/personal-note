import { test, expect } from '@playwright/test';
import { apriApp, ricarica } from './helpers.mjs';

// Week con voci spuntate e non, una arrivata da una nota; l'ultima pulizia è "ieri"
async function prepara(page, ultimaPulizia) {
  await page.evaluate(async ultima => {
    const ora = Date.now();
    Archivio.scrivi('note', [{ id: 1, titolo: 'Bici', righe: [
      { id: 2, testo: 'Corona', check: true, inToDo: 10 },
      { id: 3, testo: 'Catena', check: false, inToDo: 11 }], creataIl: ora, modificataIl: ora }]);
    const giorni = Object.fromEntries(GIORNI.map(g => [g.id, []]));
    giorni.lun = [{ id: 20, testo: 'Palestra', check: true }, { id: 21, testo: 'Dentista', check: false }];
    giorni.ven = [{ id: 10, testo: 'Corona', check: true, daNota: 1, daRiga: 2 }];
    const w = { vista: 'taccuino', giorni, todo: [{ id: 11, testo: 'Catena', check: false, daNota: 1, daRiga: 3 }, { id: 30, testo: 'Bollette', check: true }] };
    if (ultima) w.ultimaPulizia = ultima;
    Archivio.scrivi('week', w);
    Archivio.scrivi('cestino', []);
    await Archivio.svuota();
  }, ultimaPulizia);
  await ricarica(page);
}
const testiWeek = page => page.evaluate(() => ({
  lun: week.giorni.lun.map(v => v.testo), ven: week.giorni.ven.map(v => v.testo), todo: week.todo.map(v => v.testo) }));

test('dopo mezzanotte le attività spuntate vanno nel Cestino; quelle da una nota restano nella nota, spuntate', async ({ page }) => {
  await apriApp(page);
  await prepara(page, '2020-01-01');
  expect(await testiWeek(page)).toEqual({ lun: ['Dentista'], ven: [], todo: ['Catena'] });
  expect(await page.evaluate(() => week.ultimaPulizia)).toBe(await page.evaluate(() => chiaveGiorno()));
  // Nel Cestino, con il posto da cui arrivano
  expect(await page.evaluate(() => cestino.map(c => [c.tipo, c.testo, c.inWeek]).sort())).toEqual(
    [['voceWeek', 'Bollette', 'todo'], ['voceWeek', 'Corona', 'ven'], ['voceWeek', 'Palestra', 'lun']]);
  // La nota tiene la riga spuntata, non più collegata (niente alone); l'altra resta collegata
  const righe = await page.evaluate(() => note[0].righe.map(r => [r.testo, r.check, r.inToDo]));
  expect(righe).toEqual([['Corona', true, null], ['Catena', false, 11]]);
  await page.evaluate(() => apriNota(1));
  await expect(page.locator('#notaRighe .riga-nota').nth(0)).not.toHaveClass(/in-todo/);
  await expect(page.locator('#notaRighe .riga-nota').nth(1)).toHaveClass(/in-todo/);
  // In silenzio: nessun messaggio
  await expect(page.locator('#toast')).toHaveText('');

  // Lo stesso giorno non si ripulisce: una voce spuntata oggi resta fino a mezzanotte
  await page.evaluate(() => { week.giorni.lun[0].check = true; salvaWeek(); pulisciWeekFatte(); });
  expect((await testiWeek(page)).lun).toEqual(['Dentista']);
});

test('Cestino: l\'attività ripristinata torna nel suo giorno da fare, e di nuovo collegata alla nota', async ({ page }) => {
  await apriApp(page);
  await prepara(page, '2020-01-01');
  await page.evaluate(() => mostraPagina('cestino'));
  const corona = page.locator('.trash-item', { hasText: 'Corona' });
  await expect(corona).toContainText('Attività fatta · Week, Venerdì · dalla nota «Bici»');
  await corona.getByRole('button', { name: 'Ripristina' }).click();
  expect((await testiWeek(page)).ven).toEqual(['Corona']);
  expect(await page.evaluate(() => [week.giorni.ven[0].check, note[0].righe[0].check, note[0].righe[0].inToDo])).toEqual([false, false, 10]);
  await page.locator('.trash-item', { hasText: 'Palestra' }).getByRole('button', { name: 'Ripristina' }).click();
  expect((await testiWeek(page)).lun).toEqual(['Palestra', 'Dentista']);
});

test('prima volta con questa versione: niente viene tolto subito, solo alla mezzanotte successiva', async ({ page }) => {
  await apriApp(page);
  await prepara(page, null);
  expect(await testiWeek(page)).toEqual({ lun: ['Palestra', 'Dentista'], ven: ['Corona'], todo: ['Catena', 'Bollette'] });
  // Il giorno dopo l'app torna in primo piano
  await page.evaluate(() => { week.ultimaPulizia = '2020-01-01'; });
  await page.evaluate(() => mostraPagina('week'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  expect(await testiWeek(page)).toEqual({ lun: ['Dentista'], ven: [], todo: ['Catena'] });
  await expect(page.locator('.wk-item', { hasText: 'Palestra' })).toHaveCount(0);
});

test('Impostazioni avanzate: l\'interruttore è acceso all\'inizio; spento non si toglie niente, riacceso riparte da oggi', async ({ page }) => {
  await apriApp(page);
  await page.evaluate(() => mostraPagina('impostazioni'));
  const sw = page.getByRole('switch', { name: /Togli le attività fatte dopo mezzanotte/ });
  await expect(sw).toBeChecked();
  await sw.uncheck();
  await prepara(page, '2020-01-01');
  // Spento: dopo il riavvio resta tutto
  expect(await testiWeek(page)).toEqual({ lun: ['Palestra', 'Dentista'], ven: ['Corona'], todo: ['Catena', 'Bollette'] });
  await page.evaluate(() => mostraPagina('impostazioni'));
  await expect(page.getByRole('switch', { name: /Togli le attività fatte/ })).not.toBeChecked();

  // Riacceso: niente sparisce subito, solo dal giorno dopo
  await page.getByRole('switch', { name: /Togli le attività fatte/ }).check();
  await expect(page.locator('#toast')).toContainText('dopo mezzanotte');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  expect((await testiWeek(page)).lun).toEqual(['Palestra', 'Dentista']);
  await page.evaluate(() => { week.ultimaPulizia = '2020-01-01'; document.dispatchEvent(new Event('visibilitychange')); });
  expect((await testiWeek(page)).lun).toEqual(['Dentista']);
});
