# Personal Note — note per lo sviluppo

Guida per chi lavora sul codice (anche Claude in una nuova sessione). Per le funzioni viste dall'utente vedi il [README](README.md).

## Lingua e stile
- Tutto in **italiano**: interfaccia, nomi di funzioni e variabili, commenti, messaggi di commit, test.
- L'utente non è uno sviluppatore: spiegazioni semplici, niente gergo.
- **Ogni funzione e ogni oggetto principale ha sopra un commento** in italiano semplice che dice cosa fa (l'utente legge il codice per capirlo): aggiungerlo sempre per le funzioni nuove e aggiornarlo se cambia il comportamento. All'inizio dello script c'è l'INDICE DEL CODICE con i blocchi: tenerlo allineato.

## Architettura
- **Un solo file**: `index.html` contiene HTML, CSS e JS (nessuna libreria, nessun build). Lo script è diviso in blocchi con intestazioni `// ===================== NOME =====================`:
  TEMA · NAVIGAZIONE · DATI (Archivio) · CONTATORI · FORMULE · OBIETTIVI · ELIMINAZIONE · MENU AZIONI (⋮) · MODALE · SPOSTAMENTO · RENDER CONTATORI · LISTA DELLA SPESA · RIORDINO TENENDO PREMUTO (generico) · NOTE E CARTELLE · WORKOUT E WEEK · PREFERENZE DELL'APP · COLLEGAMENTO NOTE ↔ WEEK · BACKUP · MAPPA DELLE NOTE · CESTINO · AVVIO.
- I nuovi moduli si inseriscono di solito **prima** di `// ===================== CESTINO =====================`.
- `sw.js`: service worker con cache offline. **A ogni modifica dei file dell'app incrementare `CACHE_NAME`** (`personal-note-vX.Y`) e aggiornare la riga d'esempio nel README. La pagina è servita *prima dalla rete* (cache solo offline), il sw fa `skipWaiting` + `clients.claim`; in `index.html` (blocco AGGIORNAMENTI DELL'APP) `reg.update()` al ritorno in primo piano e ricarica su `controllerchange` (dopo `Archivio.svuota()`, mai mentre un campo ha il focus).
- `manifest.json`: nome "Personal Note", colori **scuri** (#121418 = sfondo del tema scuro): Chrome su Android li usa per la barra di navigazione in basso e per la schermata di avvio (non seguono il tema scelto nell'app; l'utente usa il tema scuro). La barra di stato in alto invece segue il tema tramite `<meta name="theme-color">`. Le modifiche al manifest arrivano al telefono quando Chrome aggiorna l'app installata (fino a qualche giorno) o reinstallandola.
- `icone/icona.svg` è la sorgente dell'icona; `npm run icone` rigenera i PNG.

## Dati (modulo `Archivio`)
- IndexedDB `personal-note`, store `dati` (chiave → valore), con copia in memoria. `leggi(chiave, predefinito)` / `scrivi(chiave, valore)`; `Archivio.svuota()` attende le scritture; `Archivio.esporta()` / `Archivio.sostituisci(dati)` per il backup.
- Ripiego su localStorage (chiavi in `CHIAVI_LS`: ogni nuova chiave va aggiunta lì) o solo memoria.
- Migrazione unica dai vecchi `app_contatori_*` di localStorage (flag in `__meta`); il vecchio localStorage resta come riserva.
- Chiavi: `contatori`, `obiettivi`, `note`, `cartelle`, `preferenzeNote`, `spesa`, `workout`, `week`, `cestino`, `preferenzeApp`, `mappa`, più tecniche `__meta`, `__ultimoBackup`, `__primaDellImport`. Il **tema** (con zoom) resta in localStorage `app_contatori_tema`, letto nello script in `<head>`.
- Avvio asincrono: `avvio()` carica l'archivio, poi disegna; imposta `body[data-pronto="true"]`.

## Componenti riutilizzabili
- `apriModale(titolo, html, azioni, { divisi, verticale })` — se `onClick` restituisce `false` il popup resta aperto. `conferma(...)`, `chiudiModale()`.
- `apriMenuGenerico(ancora, voci)` — menu a tendina (`{ testo, onClick, danger, attivo }` o `{ separatore: true }`).
- `mostraToast(testo)`, `copiaNegliAppunti(testo)`, `escapeHtml`, `normalizza` (minuscole senza accenti), `adattaAltezza(textarea)`, `nuovoId()`.
- `abilitaRiordino({ maniglia, elemento, asse, fratelli, escludi, suFine, suTocco })` — riordino tenendo premuto (righe e tab della spesa). Altri trascinamenti specifici: carte contatori/obiettivi/cartelle (`avviaTrascinamento`), voci Week tra giorni (`trascinaVoce`), sezioni del menu (`trascinaSez`).
- Popup "Modifica" con orario/tag/creazione: `apriModificaMeta(voce, dove[], onSalva)`.
- `esploraCartelle(titolo, escludi, partenza, onScegli)` — scelta della cartella di destinazione navigando come in Esplora risorse (percorso, ‹, "Sposta qui"); usata da `spostaCartelle`. Per le note resta l'elenco `scegliCartella`.

## Comportamenti da non rompere
- **Menu su telefono**: aprire i menu sul `click`, non al rilascio del dito, altrimenti il tocco successivo cade sullo sfondo `#popOverlay` e li richiude. Lo sfondo ignora i tocchi per 350 ms dopo l'apertura (`menuApertoIl`).
- **Swipe del menu laterale**: a destra apre, a sinistra chiude, da qualsiasi punto; esclusi `ZONE_SENZA_SWIPE` (slider, tab bar, maniglie). Il blocco del clic dopo lo swipe vale solo col mouse.
- **Blocca zoom con due dita**: `tema.bloccaZoom` (in localStorage col tema, letto nello script in `<head>`): viewport con `maximum-scale=1, user-scalable=no` (Android), `html[data-blocca-zoom] { touch-action: pan-x pan-y }` e `gesturestart` annullato (iPhone); `applicaBloccoZoom()`. Mappa e disegno hanno `touch-action: none` e gestiscono le due dita da soli.
- **Zoom**: `zoom` CSS su `<html>` + variabile `--zoom`; le altezze a tutto schermo usano `calc(100dvh / var(--zoom, 1) - …)`, la larghezza massima `--larghezza`.
- **Barre di sistema**: `<meta name="theme-color">` = sfondo del tema; `viewport-fit=cover` con padding `env(safe-area-inset-*)`.
- **Collegamento nota ↔ Week**: voce Week `daNota`/`daRiga`, riga nota `inToDo`; le righe con una voce collegata (`voceCollegata(r)`) hanno la classe `.in-todo` (alone sulla casella); testo, orario, tag e spunta sincronizzati nei due sensi (`sincronizzaVersoNota` / `sincronizzaVersoWeek`); eliminando dalla Week si chiede se togliere anche dalla nota.
- Sezioni del menu: ordine, visibilità (occhio) e sezione all'avvio in `preferenzeApp`; la sezione all'avvio non si può nascondere; Impostazioni e Backup restano fissi in fondo.
- **Mappa**: chiave `mappa` = `{ cartelle: [id], note: [id], vista }`. Pallini `htmlPallinoMappa()` nella sezione Note (riquadri cartelle, note in griglia/elenco, albero di Gestisci); `toggleMappa` a cascata sulle cartelle; `ereditaMappa` fa entrare nella mappa le note/cartelle nuove create dentro una cartella inclusa. `alberoMappa()` aggancia ogni nodo al primo antenato incluso; `disponiMappa()` calcola le posizioni per le viste `orizzontale`/`radiale`/`verticale`. `#mappaSvg` è in `ZONE_SENZA_SWIPE` (trascinamento e zoom con due dita). Mappa di una cartella: `radiceMappa` (id) impostata da `apriMappaCartella` (voce *Mappa* del menu ⋮ delle Note, solo dentro una cartella in mappa), `alberoMappa(radiceId)` tiene solo i discendenti; `tornaDallaMappa()` per freccia e tasto indietro (rispecchiato in `passiIndietro`); `mostraPagina` la azzera uscendo dalla mappa e il menu laterale la azzera prima di aprire la mappa intera.
- Cronologia cartelle: `cronologiaCartelle` (pila) riempita da `apriCartella(id)` quando si è già nella sezione Note; `tornaCartellaPrecedente()` la ripercorre, poi sale di livello. `apriCartella(id, { indietro: true })` non registra.
- **Vista Obiettivi**: `prefApp.vistaObiettivi` ('lista'|'griglia'), `toggleVistaObiettivi()` dal pulsante `#btnVistaWorkout` (condiviso con Week e Workout, in Obiettivi spostato a sinistra del + con `body[data-pagina]`). In griglia `#listaObiettivi.griglia`; `avviaTrascinamento(card, y, x)` con `x` trascina anche in orizzontale (scambio con la card sotto il dito).
- Colori nota: `COLORI_NOTA` (id) oppure `n.colore = '#rrggbb'` ("Scegli…"); usare sempre `coloreNota(n)` e `testoSuColore(hex)`.
- **Editor della nota** (blocco `EDITOR DELLA NOTA`): un solo `#notaRighe` contenteditable con un `div.riga-nota[data-id]` per riga. Riga = `{ id, testo, html (span con color/background-color/font-size/--testo-sfondo, null se semplice), stile ('t2'|'t3'|'c1'|null), check, ora, tag, inToDo }`. Nota: `sfondo` (righe, griglia…), `bloccata`.
  - Scrivendo: `leggiRigheDalCampo()` legge il campo (ripulisce con `contenutoDa`, ripara blocchi duplicati/sciolti); le operazioni strutturali (Invio, Backspace a inizio riga, incolla, checklist, stili, trascinamento, annulla) cambiano i dati e chiamano `renderRigheNota(sel)`.
  - Posizioni del cursore indipendenti dal disegno: `{ inizio: { id, off }, fine: { id, off } }` con `leggiSelezione()` / `impostaSelezione()`; `cursore(id, off)`.
  - Casella e ⋮ sono `span.riga-ctrl[contenteditable=false]` assoluti all'inizio del blocco; ora e tag sono `data-ora` / `data-tag` mostrati con ::before/::after.
  - Formattazione con `document.execCommand` (+ segnaposto `#010203` per "nessun colore", `<font size=7>` → px). Annulla/Ripeti: `storiaNota`, `memorizzaPerAnnulla('scrittura'|'struttura')` prima di ogni modifica.
  - Barra `#barraNota` fissa in basso, sopra la tastiera con `--tastiera` (da `visualViewport`); `assicuraCursoreVisibile()` solo quando la tastiera si alza (`aggiornaTastiera`) e quando si scrive (input, Invio, incolla), **mai** sullo scroll di `visualViewport`: l'utente vuole scorrere liberamente con la tastiera aperta; pannelli `#pannelloBarra`; i pulsanti fanno `preventDefault` sul pointerdown per non perdere la selezione.
  - Più checkbox selezionate: `#menuGruppo` ("⋮ N voci": Modifica → `apriModificaGruppo(ids)` con `tagParziali` per i tag presenti solo in alcune voci); trascinamento righe: `iniziaTrascinaRighe(ids, e)` (pressione 400 ms).
  - **Tag della nota**: `n.tagNota` ("Imposta Tag", `apriImpostaTagNota`); `applicaTagNota(n)` in `renderRigheNota` lo aggiunge a ogni checkbox senza `r.tagNotaOk` e segna la voce (se poi lo si toglie non torna); un checkbox tornato testo perde il tag automatico e il segno. Salvando il tag i checkbox già presenti vengono segnati (o ricevono il tag se richiesto).
  - Menu generico: voce `{ icone: [...] }` per la riga di icone (stella, lucchetto, condividi, elimina).
- **Impostazioni avanzate**: `prefApp.avanzate = { collegamenti, checkboxDaTesto, pulisciWeek }` (`pulisciWeek` acceso se non è `false`; riaccendendolo `ultimaPulizia` = oggi) (interruttori `.switch` in Impostazioni). Collegamenti: `linkifica(html)` solo nel disegno delle righe (`<a class="link-nota">`, mai salvati: `contenutoDa` li toglie); tocco → `window.open`. Checkbox da testo: `convertiRigaCheckbox(r, inScrittura)` con `RE_CHECKBOX_TESTO` (`[ ]`, `[]`, `[v]`, `[x]`; qualsiasi spazio dentro, anche ` ` delle note copiate), applicata mentre si scrive (`convertiCheckboxAlCursore`), incollando e a tutte le note (`convertiCheckboxTutteLeNote`) all'avvio e quando si accende; non torna indietro.
- **Tasto indietro di Android** (blocco `TASTO INDIETRO DEL TELEFONO`): nella cronologia ci sono tante guardie `history.state.pnIndietro = 1..n` quanti sono i passi indietro (`passiIndietro()`, che deve rispecchiare `indietroTelefono()`); ogni `popstate` ne consuma una. **Chrome salta le voci aggiunte senza un tocco recente**: `aggiornaGuardiaIndietro()` aggiunge guardie solo se `navigator.userActivation.isActive` (dopo click/pointerup/touchend/keydown), mai nel `popstate`; quelle in più si tolgono con `history.go(-k)`. Nei test `history.back()` non applica la regola di Chrome: `tests/indietro.spec.mjs` controlla che nessun `pushState` avvenga senza tocco. `history.scrollRestoration = 'manual'`, altrimenti la pagina salta. Non usare più `history.pushState` altrove. Nei test: `history.back()` simula il tasto.
- **Week**: ogni `.wk-list` (giorno o To Do) è contenteditable con un `.wk-item[data-id]` per voce: `.wk-ctrl-chk` (casella), `.wk-ora`, `.wk-testo` (unico testo modificabile), `.wk-tags`, `.wk-ctrl-handle` (⋮) — tutto tranne il testo è `contenteditable=false`. `leggiListaWeek(el)` legge testo/voci nuove/cancellate (le voci nascoste dal filtro vengono rimesse); Invio = `invioWeek`, selezione su più voci = `cancellaSelezioneWeek`; posizioni `{ inizio: { id, off }, fine }` con `leggiSelezioneWeek` / `impostaSelezioneWeek`. Più voci selezionate: `#menuGruppoWeek` (sposta, elimina, trascinamento in blocco con `#indicatoreWeek`). Lista vuota = campo `.wk-ghost`.
- **Week → nota**: menu ⋮ della voce con *Apri nella nota* (`apriVoceNellaNota`, riga `.riga-lampo`; `ritornoDaNota = 'week'` fa tornare alla Week con la freccia e con il tasto indietro, rispecchiato in `passiIndietro`) o *Aggiungi a una nota* (`scegliNotaPerVoce` con interruttore `.scelta-due` Nomi/Cartelle in `prefApp.sceltaNota`; Cartelle = `renderCartelleNotaVoce`/`vaiCartellaNotaVoce` come Esplora → `aggiungiVoceANota`: riga checkbox in fondo con `inToDo`, voce con `daNota`/`daRiga`). Tastiera chiusa: un `pointerdown` su `.wk-ctrl`/`.riga-ctrl` toglie il focus al campo (contenteditable o input `.wk-ghost` "Scrivi..." dei giorni vuoti) (altrimenti Android riapre la tastiera), ma non se `body.tastiera-su`.
- **Pulizia della Week** (blocco `PULIZIA DELLA WEEK A MEZZANOTTE`): `pulisciWeekFatte()` all'avvio e su `visibilitychange` (nessun timer: l'utente non vuole che l'app si attivi da sola). Se `week.ultimaPulizia` ("AAAA-MM-GG") non è oggi, le voci con `check` vanno nel cestino come `{ tipo: 'voceWeek', inWeek, posizione }` e la riga della nota perde `inToDo`; la prima volta imposta solo la data. `ripristinaVoceWeek` la rimette non spuntata e la ricollega.
- **Disegno, immagini, tabelle** (blocco `DISEGNO, IMMAGINI E TABELLE NELLA NOTA`):
  - `n.disegno = { tratti: [{ id, tipo: 'penna'|'evidenziatore', colore ('auto'|'#hex'), spessore, punti: [[x,y]] }] }`, coordinate in px dal testo. Strato `<svg id="disegnoNota">` sopra `#notaRighe` (posizionato con gli offset del campo: gli elementi SVG non hanno offsetTop). `modoDisegno`, `strumento` (penna/evidenziatore/gomma/lazo), `selezioneDisegno`, `appuntiDisegno`.
  - Tocchi: un dito → azione (`iniziaAzioneDisegno`/`continua…`/`fine…`), due dita → `window.scrollBy`. Lazo: `dentroPoligono` ≥60% dei punti; sposta/scala/ruota con `transform` SVG in anteprima e poi applicati ai punti.
  - Annulla/Ripeti: lo stato salvato contiene righe + disegno (`chiave`); con molte foto la storia si accorcia (`limitaStoria`).
  - Righe speciali: `{ tipo: 'immagine', src (dataURL rimpicciolito con `riduciImmagine`), larghezza 33|66|100 }`, `{ tipo: 'tabella', celle: [[...]] , testo }`; blocchi `contenteditable=false` con `.blocco-menu`; nelle celle (`td contenteditable`) Invio → `vaiCellaSuccessiva`. Menu + = `apriMenuPiu` (input file `#inputImmagine`, `#inputCamera` con capture).
- Dentro una cartella `#btnMenu` è la freccia **indietro**, non apre il menu (nei test tornare alla radice prima di `vai()`).

## Test
- `npm test` (Playwright, telefono Pixel 7 emulato, service worker bloccato). Prima volta: `npm install` e `npx playwright install chromium`.
- I test aprono l'app con `/?pagina=contatori` (l'avvio normale va sulla Week). `ricarica()` aspetta le scritture prima di ricaricare.
- Per il tocco vero: `locator.tap()` o eventi CDP `Input.dispatchTouchEvent` (vedi lo swipe in `tests/filtri.spec.mjs`).
- Eseguire la suite almeno due volte dopo modifiche importanti (alcuni errori compaiono solo sotto carico).
- Controllo grafico: script Playwright che fa screenshot in tema chiaro e scuro (non nel repo).

## Git
- Lavoro sul ramo `sezione-note` (contiene anche `nuove-funzioni-app`); `main` su GitHub è ancora al primo commit.
- Commit con messaggio in italiano e riga `Co-Authored-By`; **push solo quando l'utente lo chiede**.
- `.claude/`, `node_modules/`, `test-results/` sono ignorati.

## Da verificare / aperto
- Barra di navigazione Android: dal 2026-11-30 bianca col manifest chiaro (verificato dall'utente); ora manifest scuro, da verificare dopo l'aggiornamento dell'app installata.
- GitHub Pages (https://rodicoded.github.io/personal-note/) pubblica il ramo su cui si fa push (`sezione-note`): al 2026-11-27 serviva già la v2.12 subito dopo il push. Controllo rapido: `curl -s https://rodicoded.github.io/personal-note/sw.js | head -1`.
- Fuori ambito per ora: note condivise, importazione PDF, sincronizzazione automatica tra dispositivi (si usa il backup).
