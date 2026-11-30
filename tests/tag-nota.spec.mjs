import { test, expect } from '@playwright/test';
import { apriApp, ricarica } from './helpers.mjs';

async function nuovaNota(page, titolo, righe) {
  await page.evaluate(() => apriCartella(null));
  await page.locator('#fabNota').click();
  await page.locator('#notaTitolo').fill(titolo);
  await page.keyboard.press('Enter');
  for (let i = 0; i < righe.length; i++) {
    if (i > 0) await page.keyboard.press('Enter');
    await page.keyboard.type(righe[i]);
  }
}
const tagRighe = page => page.evaluate(() => trovaNota(notaAperta).righe.map(r => [r.testo, r.check, r.tag || []]));
async function seleziona(page, i, da, j, a) {
  await page.evaluate(([i, da, j, a]) => {
    const n = trovaNota(notaAperta);
    impostaSelezione({ inizio: { id: String(n.righe[i].id), off: da }, fine: { id: String(n.righe[j].id), off: a } });
  }, [i, da, j, a]);
}
const voceMenu = (page, testo) => page.locator('#genMenu .pop-item', { hasText: testo });
const salva = page => page.locator('#modalActions .btn', { hasText: 'Salva' }).click();

test('Imposta Tag: i nuovi checkbox della nota ricevono il tag, quelli vecchi no; si può togliere da Modifica', async ({ page }) => {
  await apriApp(page);
  // Un tag già usato altrove nell'app viene proposto
  await page.evaluate(() => { week.todo.push({ id: 99, testo: 'Altro', fatto: false, tag: ['Casa'] }); salvaWeek(); });
  await nuovaNota(page, 'Lavori', ['Vecchia voce']);
  await page.getByRole('button', { name: 'Checklist' }).click();

  await page.locator('#btnNotaMenu').click();
  await voceMenu(page, 'Imposta Tag').click();
  await expect(page.locator('#modalTitolo')).toHaveText('Imposta Tag');
  await expect(page.locator('#mvSugg')).toContainText('+ Casa');
  await page.locator('#mvSugg .mv-tag', { hasText: 'Casa' }).click();
  await expect(page.locator('#mvTags')).toContainText('Casa');
  await expect(page.locator('#tnPresenti')).toBeVisible();
  await salva(page);
  await expect(page.locator('#notaMeta')).toContainText('# Casa');

  // Il checkbox già presente resta senza tag; quelli nuovi lo ricevono
  await page.locator('#notaRighe .riga-nota').nth(0).click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Nuova voce');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter'); // voce vuota → torna testo
  await page.keyboard.type('testo normale');
  await expect.poll(() => tagRighe(page)).toEqual([
    ['Vecchia voce', false, []], ['Nuova voce', false, ['Casa']], ['testo normale', null, []]]);
  await expect(page.locator('#notaRighe .riga-nota').nth(1)).toHaveAttribute('data-tag', /Casa/);

  // Una riga di testo trasformata in checkbox riceve il tag
  await page.getByRole('button', { name: 'Checklist' }).click();
  await expect.poll(async () => (await tagRighe(page))[2]).toEqual(['testo normale', false, ['Casa']]);

  // Tolto da "Modifica" della voce, non torna più
  await page.evaluate(() => apriModificaRigaNota(1));
  await page.locator('#mvTags .mv-tag', { hasText: 'Casa' }).click();
  await salva(page);
  await expect.poll(async () => (await tagRighe(page))[1][2]).toEqual([]);
  await ricarica(page);
  await page.evaluate(() => apriNota(note[0].id));
  expect((await tagRighe(page)).map(r => r[2])).toEqual([[], [], ['Casa']]);
  expect(await page.evaluate(() => note[0].tagNota)).toBe('Casa');
});

test('Imposta Tag: si può scrivere un tag nuovo, metterlo anche ai checkbox presenti, e toglierlo', async ({ page }) => {
  await apriApp(page);
  await nuovaNota(page, 'Spesa', ['Pane', 'Latte']);
  await seleziona(page, 0, 0, 1, 2);
  await page.getByRole('button', { name: 'Checklist' }).click();
  await page.evaluate(() => apriImpostaTagNota());
  await page.locator('#mvNuovoTag').fill('Supermercato');
  await page.locator('#tnPresenti').check();
  await salva(page);
  await expect.poll(() => tagRighe(page)).toEqual([['Pane', false, ['Supermercato']], ['Latte', false, ['Supermercato']]]);

  // Togliendo il tag della nota, i nuovi checkbox non lo ricevono più
  await page.locator('#btnNotaMenu').click();
  await voceMenu(page, 'Imposta Tag (Supermercato)').click();
  await page.locator('#mvTags .mv-tag').click();
  await expect(page.locator('#mvTags')).toContainText('Nessun tag');
  await salva(page);
  expect(await page.evaluate(() => trovaNota(notaAperta).tagNota)).toBeUndefined();
  await page.locator('#notaRighe .riga-nota').nth(1).click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Uova');
  await expect.poll(async () => (await tagRighe(page))[2]).toEqual(['Uova', false, []]);
});

test('Modifica di più voci selezionate: aggiunge e toglie tag a tutte, tenendo gli altri', async ({ page }) => {
  await apriApp(page);
  await nuovaNota(page, 'Bici', ['Corona', 'Catena', 'Pedali']);
  await seleziona(page, 0, 0, 2, 3);
  await page.getByRole('button', { name: 'Checklist' }).click();
  // Tag di partenza diversi per ogni voce
  await page.evaluate(() => {
    const n = trovaNota(notaAperta);
    n.righe[0].tag = ['Urgente', 'Officina'];
    n.righe[1].tag = ['Officina'];
    n.righe[2].tag = [];
    renderRigheNota();
  });
  // La seconda e la terza voce sono anche nella To Do: i tag si aggiornano anche lì
  await page.evaluate(() => { aggiungiRigaNotaAToDo(1, true); aggiungiRigaNotaAToDo(2, true); });

  await seleziona(page, 0, 1, 2, 2);
  await page.locator('#menuGruppo').click();
  await voceMenu(page, 'Modifica (3)').click();
  await expect(page.locator('#modalTitolo')).toHaveText('Modifica');
  // Officina è in 2 voci su 3, Urgente in 1
  await expect(page.locator('#mvTags')).toContainText('Officina 2/3');
  await expect(page.locator('#mvTags')).toContainText('Urgente 1/3');
  // Officina a tutte, Urgente tolto da tutte, Ricambi nuovo per tutte
  await page.locator('#mvSugg .mv-tag', { hasText: 'Officina a tutte' }).click();
  await page.locator('#mvTags .mv-tag', { hasText: 'Urgente' }).click();
  await page.locator('#mvNuovoTag').fill('Ricambi');
  await page.keyboard.press('Enter');
  await salva(page);
  await expect(page.locator('#toast')).toContainText('Tag aggiornati su 3 voci');
  await expect.poll(() => tagRighe(page)).toEqual([
    ['Corona', false, ['Officina', 'Ricambi']],
    ['Catena', false, ['Officina', 'Ricambi']],
    ['Pedali', false, ['Officina', 'Ricambi']]]);
  expect(await page.evaluate(() => week.todo.map(v => v.tag))).toEqual([['Officina', 'Ricambi'], ['Officina', 'Ricambi']]);

  // Un tag presente solo in alcune voci e lasciato com'è resta solo dov'era
  await page.evaluate(() => { trovaNota(notaAperta).righe[0].tag.push('Solo'); renderRigheNota(); });
  await seleziona(page, 0, 1, 2, 2);
  await page.locator('#menuGruppo').click();
  await voceMenu(page, 'Modifica (3)').click();
  await page.locator('#mvTags .mv-tag', { hasText: 'Ricambi' }).click();
  await salva(page);
  await expect.poll(() => tagRighe(page)).toEqual([
    ['Corona', false, ['Officina', 'Solo']], ['Catena', false, ['Officina']], ['Pedali', false, ['Officina']]]);
});
