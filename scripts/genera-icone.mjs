// Genera i PNG dell'icona da icone/icona.svg con un browser headless (Playwright). Uso: npm run icone
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const PROJ = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(PROJ + 'package.json');
const { chromium } = require('@playwright/test');

const svg = await readFile(PROJ + 'icone/icona.svg', 'utf-8');
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');
const uscite = await page.evaluate(async svg => {
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  // pieno = sfondo blu fino ai bordi (per Android "maskable" e per iOS, che arrotonda da solo)
  const crea = (lato, pieno) => {
    const c = document.createElement('canvas');
    c.width = c.height = lato;
    const x = c.getContext('2d');
    if (pieno) { x.fillStyle = '#007bff'; x.fillRect(0, 0, lato, lato); }
    x.drawImage(img, 0, 0, lato, lato);
    return c.toDataURL('image/png').split(',')[1];
  };
  return {
    'icona-192.png': crea(192, false),
    'icona-512.png': crea(512, false),
    'icona-maskable-512.png': crea(512, true),
    'apple-touch-icon.png': crea(180, true)
  };
}, svg);
for (const [nome, b64] of Object.entries(uscite)) {
  const buf = Buffer.from(b64, 'base64');
  await writeFile(PROJ + 'icone/' + nome, buf);
  console.log('scritto', nome, buf.length, 'byte');
}
await browser.close();
