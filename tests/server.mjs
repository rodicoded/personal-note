// Server statico minimo per i test (nessuna dipendenza): serve la cartella del progetto.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const PORT = Number(process.env.PORT || 4173);
const TIPI = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.css': 'text/css; charset=utf-8',
};

createServer(async (req, res) => {
  const percorso = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = normalize(join(ROOT, percorso === '/' ? 'index.html' : percorso));
  if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  try {
    const dati = await readFile(file);
    res.writeHead(200, { 'Content-Type': TIPI[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(dati);
  } catch {
    res.writeHead(404).end('Non trovato');
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Server su http://127.0.0.1:${PORT}`));
