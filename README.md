# Personal Note

App personale per tenere sotto controllo i piccoli numeri e le liste di tutti i giorni: contatori, note in cartelle, obiettivi, workout, settimana e lista della spesa, in un'unica pagina. È una Progressive Web App: funziona offline, si installa sulla schermata Home del telefono e salva tutto sul dispositivo. Niente server, niente account, nessuna dipendenza per l'app (Node serve solo per i test).

## Sezioni

All'avvio l'app si apre sulla **Week** (si può cambiare in Impostazioni). Il menu ☰ in alto a sinistra porta a tutte le sezioni. Da qualsiasi pagina si apre anche con uno **swipe verso destra** e si chiude con uno **swipe verso sinistra** (meglio partire un po' lontano dal bordo, che su Android è riservato al gesto "indietro").

### I miei contatori
- **+** in alto a destra apre il popup *Nuovo contatore* (titolo, nota, valore iniziale).
- Pulsanti **−** e **+**, oppure scrivi il valore direttamente nel campo.
- La nota grigia sotto il titolo è modificabile con un tocco.
- **⋮** apre le azioni: *Modifica*, *Sposta*, *Elimina*.
- **Formule** (popup → *Avanzate* → *Inserisci formula*): calcoli in stile Excel sul valore, il cui risultato compare sotto il numero della carta. Si possono usare `Valore`, numeri, `+ - * / ^` e parentesi, es. `=Valore*3`, `=Valore^2`, `=Valore^(1/2)`.

### Note
- Note libere organizzate in **cartelle e sottocartelle** (livelli illimitati), con un colore per cartella.
- Nel menu, la voce **Note** apre la pagina principale; la freccetta mostra l'albero delle cartelle (ogni livello si apre e chiude) e **Gestisci cartelle**.
- Nella pagina: riquadri delle cartelle con il numero di note, poi le note raggruppate per data (Oggi, Ieri, mese). Il titolo grande diventa una barra compatta scorrendo.
- **✎** in basso a destra crea una nota nella cartella aperta; una nota lasciata vuota viene scartata.
- **Editor**: titolo e un unico campo di testo in cui si possono **selezionare più righe** insieme (per copiarle, cancellarle, formattarle). Invio crea una riga nuova, Backspace a inizio riga la unisce a quella sopra, incollando un elenco ogni riga diventa una riga della nota.
- **Modalità disegno**: il primo pulsante a sinistra della barra passa dalla scrittura al disegno (e la tastiera ⌨ riporta alla scrittura). In disegno un dito disegna e due dita scorrono la pagina. Strumenti:
  - **penna** ed **evidenziatore**: toccandoli una seconda volta si scelgono colore e spessore;
  - **gomma**: cancella i tratti che tocca;
  - **lazo** (cerchio tratteggiato): si gira intorno ai tratti per selezionarli; poi si trascinano per spostarli, la maniglia in basso a destra li ingrandisce o rimpicciolisce, quella in alto li ruota. Sopra compaiono *Taglia*, *Copia*, *Incolla*, *Elimina*, *Cambia stile*. Dopo Taglia o Copia, un tocco col lazo su un punto vuoto mostra *Incolla*.
  - Annulla e Ripeti valgono anche per il disegno. Il foglio si allunga da solo se si disegna in fondo.
- **+ in alto a destra** (dentro una nota): *Immagine* (dalla galleria, dai file o da altre app), *Camera* (scatta una foto), *Tabella* (3×3). Le foto vengono rimpicciolite per occupare meno spazio. Ogni immagine e tabella ha i suoi **⋮**: per le immagini *Piccola / Media / Grande* ed *Elimina*; per le tabelle *Aggiungi riga / colonna*, *Togli ultima riga / colonna*, *Elimina tabella*. Nelle celle Invio passa alla cella successiva. Tenendo premuti i ⋮ si sposta il blocco.
- **Barra degli strumenti** sempre visibile: in fondo allo schermo, oppure attaccata sopra la tastiera quando si scrive (quando si apre la tastiera e a ogni lettera scritta il testo scorre da solo fino al punto in cui si scrive; tra una lettera e l'altra si può scorrere liberamente la nota). Pulsanti:
  - **☑ Checklist**: trasforma in voci spuntabili tutte le righe selezionate (o la riga col cursore), o di nuovo in testo;
  - **Aa**: stile della riga, *Titolo 2*, *Titolo 3*, *Corpo 1*, *Corpo 2* (normale);
  - **dimensione** (il numero): grandezza del testo selezionato, da 10 a 40;
  - **T rossa**: colore del testo; **T gialla**: sfondo del testo (evidenziatore); il primo cerchio toglie il colore, l'ultimo permette di sceglierne uno qualsiasi. Sul testo evidenziato le lettere diventano scure o chiare per restare leggibili;
  - **↶ ↷**: annulla e ripeti le modifiche.
- **Menu ⋮ della nota**: *Stile della nota* (sfondo della pagina: vuota, a righe, a righe strette o larghe, griglia, quadretti), *Sposta in cartella*, *Colore nota*, *Imposta Tag*, *Copia testo* e in fondo le icone **stella** (preferita), **lucchetto** (blocca la nota: non si può modificare finché non la sblocchi), **condividi** (manda il testo a un'altra app; se il telefono non lo permette lo copia negli appunti) e **cestino** (elimina).
- **Imposta Tag** (menu ⋮ della nota): sceglie un tag della nota (scritto nuovo o tra quelli già usati nell'app, che vengono proposti). Ogni **nuovo** checkbox della nota lo riceve da solo; quelli già presenti solo se si spunta *Aggiungilo anche ai checkbox già presenti*. Da *Modifica* di ogni checkbox lo si può togliere (e non torna) o aggiungerne altri. Il tag della nota compare sotto il titolo (# Lavoro).
- Ogni voce di checklist di una nota ha i suoi **⋮**: *Modifica* (testo, orario, tag, data di creazione, come nella Week), *Aggiungi a To Do*, che la mette nella lista To Do della Week (se è già nella Week, in To Do o in un giorno, al suo posto c'è *Rimuovi da To Do*: la toglie dalla Week ma la lascia nella nota, e poi si può riaggiungere), ed *Elimina* (se la voce è anche nella Week chiede se toglierla anche da lì). **Tenendo premuti i ⋮** si trascina la voce per cambiarne l'ordine.
- **Più voci di checklist selezionate insieme**: le righe si colorano, i loro ⋮ spariscono e compare un unico **⋮ N voci** con *Modifica*, *Aggiungi a To Do* ed *Elimina* per tutte. *Modifica* aggiunge o toglie tag a tutte le voci insieme (i tag presenti solo in alcune mostrano quante, es. 2/3, e si possono mettere *a tutte*); gli altri tag di ogni voce restano com'erano; tenendolo premuto si spostano tutte insieme.
- **Colore della nota**: 22 colori già pronti (chiari e scuri) più *Scegli…* per un colore qualsiasi; sui colori scuri il testo diventa chiaro.
- **Freccia indietro** in alto a sinistra: torna alla cartella in cui eri prima, anche se sei arrivato a quella attuale dal menu laterale; quando non c'è più niente da ripercorrere torna alla pagina Note.
- Le voci di checklist che sono già nella Week (in To Do o spostate in un giorno) hanno un **alone colorato intorno alla casella**, così si vede subito quali sono state aggiunte.
- La voce della nota e quella della Week restano **collegate**, anche se nella Week viene spostata in un giorno: testo, orario, tag e spunta cambiati da una parte cambiano anche dall'altra. Nel box di Modifica compare "In: To Do, Progetto" (o il giorno e il nome della nota). Eliminandola dalla Week l'app chiede se toglierla solo da lì o anche dalla nota.
- **Pressione prolungata** su una cartella: crea sottocartella, rinomina, elimina, cambia colore. Su una nota: selezione multipla (sposta, colore, preferita, elimina).
- **⋮ della pagina**: Seleziona, Vedi (griglia grande/piccola, elenco, elenco semplice), Ordina (data di modifica, di creazione, titolo), Crea cartella, Gestisci cartelle, Blocca preferiti in alto.
- **Cerca** (lente): cerca in titoli e testo di tutte le note ignorando maiuscole e accenti, e mostra in che cartella si trova ogni risultato.
- **Gestisci cartelle**: albero completo, riordino trascinando la maniglia ⌃⌄, *Seleziona* per spostare, colorare o eliminare più cartelle insieme. Una cartella non può essere spostata dentro sé stessa.
- **Sposta** (toccando una cartella in Gestisci cartelle, o tenendola premuta nella pagina Note): si apre un riquadro come "Esplora risorse". Parte dalla cartella in cui si trova, si entra nelle cartelle toccandole, si torna indietro con ‹ o toccando un nome nel percorso in alto (Cartelle › Lavoro › …), e **Sposta qui** la sposta con sottocartelle e note.

### Mappa
- Una mappa visiva di cartelle e note, per avere una visione d'insieme.
- Nella sezione Note ogni cartella e ogni nota ha un **pallino** accanto al nome: pieno = inclusa nella mappa, vuoto = esclusa. Il pallino su una cartella include (o toglie) anche tutte le sottocartelle e le note che contiene; poi si possono togliere singole voci. Le note e cartelle nuove create dentro una cartella in mappa entrano da sole nella mappa.
- Il pulsante in alto a destra cambia la **vista**: *Mappa mentale (orizzontale)*, *Radiale* (a raggiera intorno al centro) o *Albero verticale*. La scelta resta salvata.
- Si sposta trascinando con un dito e si ingrandisce con due dita (o con i pulsanti ＋ － e ⤢ per ricentrare). Toccando una nota la si apre, toccando una cartella si apre la cartella.
- **Mappa di una sola cartella**: dentro una cartella inclusa nella mappa, il menu ⋮ in alto ha la voce *Mappa*, che mostra solo l'albero da quella cartella in giù (la cartella al centro, titolo "Mappa · Nome"). La freccia o il tasto indietro riportano nella cartella; dal menu laterale *Mappa* mostra di nuovo la mappa intera.

### Obiettivi
- Carte con un indicatore circolare della percentuale di completamento.
- Il pulsante in alto (accanto al ＋) passa dalla vista a **lista** (una riga per obiettivo) a quella a **riquadri** in griglia, due per riga, e viceversa. La scelta resta salvata. Anche nei riquadri si cambia l'ordine tenendo premuto e trascinando.
- Toccando una carta si apre il dettaglio: titolo modificabile, descrizione, uno slider per la percentuale e uno spazio libero per le note.

### Workout
- I 7 giorni della settimana, ognuno con uno spazio per scrivere gli esercizi; il giorno di oggi è evidenziato.
- Il pulsante in alto a destra passa dalla vista **taccuino** (giorni uno sotto l'altro) alla vista **griglia** (riquadri piccoli tipo calendario) e viceversa.
- In fondo, uno spazio **Note** libero.

### Week
- I 7 giorni come checklist e in fondo la lista **To Do**. Si scrive direttamente sul giorno (riga "Scrivi..."), Invio crea la voce successiva, Backspace su una voce vuota la elimina; toccando lo spazio libero di un giorno si aggiunge una riga in fondo.
- Come nel Workout, il pulsante in alto a destra passa dalla vista **taccuino** alla vista **griglia**. Nel taccuino il testo lungo **va a capo** (la casella resta solo all'inizio della voce); nella griglia resta su una riga e va a capo solo mentre si scrive in quel giorno.
- Ogni giorno (e To Do) è un unico campo di testo: si possono **selezionare più righe** insieme. Backspace o Canc le cancellano (il testo rimasto si unisce in una voce sola). Con più voci selezionate i loro ⋮ spariscono e compare un unico **⋮ N voci** con *Sposta in To Do*, *Sposta nella settimana* → giorno, *Elimina*; tenendolo premuto si trascinano tutte insieme in un altro giorno o posizione. Con il filtro per tag attivo, le voci nascoste non vengono toccate.
- Con la tastiera chiusa (tasto Indietro) toccare una casella o i ⋮ non la riapre.
- **Pulizia dopo mezzanotte**: quando apri l'app (o la riporti in primo piano) e dall'ultima volta è passata la mezzanotte, le attività spuntate dei giorni e di To Do sono considerate fatte e vanno nel **Cestino**, senza messaggi. Si può spegnere in *Impostazioni → Impostazioni avanzate → Togli le attività fatte dopo mezzanotte* (acceso all'inizio; riaccendendolo, le voci spuntate si tolgono dalla mezzanotte successiva). L'app non si attiva da sola: una voce spuntata oggi resta finché non riapri l'app un altro giorno. Se l'attività veniva da una nota, nella nota la riga resta spuntata (senza più l'alone della Week). Dal Cestino *Ripristina* la rimette dov'era, da fare, e di nuovo collegata alla nota.
- **⋮ a destra di ogni voce**: un tocco apre il menu (*Modifica*, *Apri nella nota* se la voce viene da una nota — apre la nota e illumina la riga; la freccia o il tasto indietro riportano alla Week — oppure *Aggiungi a una nota*, che fa scegliere la nota — in alto l'interruttore *Nomi* (elenco con ricerca) / *Cartelle* (si entra nelle cartelle come in Esplora risorse, con ‹ e il percorso; la scelta resta per la volta dopo) — e mette la voce in fondo come checkbox collegato, come *Aggiungi a To Do* dalla nota; poi *Sposta in To Do* oppure *Sposta nella settimana* → giorno, *Elimina*); tenendo premuto si trascina la voce per riordinarla.
- **Modifica**: testo, **orario** (compare tra la casella e il testo), **tag** per il tipo di attività (quelli già usati vengono proposti) e la data e il giorno di creazione della voce.
- In cima a **To Do** ci sono i filtri per tag (*Tutti* + un'etichetta per ogni tag usato in To Do); toccando di nuovo il filtro attivo si torna a *Tutti*. Le voci scritte con un filtro attivo prendono quel tag.
- Le voci dei giorni si trascinano anche da un giorno all'altro (anche tra giorni affiancati nella griglia); quelle di To Do si riordinano dentro To Do. Vicino ai bordi dello schermo la pagina scorre da sola.

### Lista della Spesa
- Blocco note con una casella a inizio riga: **spuntata** = da comprare (testo in evidenza), **non spuntata** = non serve o è già nel carrello (testo opaco).
- Una voce lunga **va a capo** restando una sola voce, con una sola casella.
- Invio crea una nuova riga, Backspace a inizio riga la unisce alla precedente, incollando un elenco ogni riga diventa una voce.
- **⋮ a destra di ogni voce**: tenendolo premuto si trascina la voce per cambiarne l'ordine.
- **Tab** in basso per avere più liste indipendenti (+ per aggiungerne una, tocco sul titolo della tab aperta per rinominarla). Tenendo premuta una tab la si trascina di lato per riordinarle. Una tab con almeno una voce spuntata ha il **contorno del colore principale** dell'app.
- In alto a destra due icone:
  - **Condividi**: copia negli appunti solo le voci spuntate (della tab corrente o di tutte), pronte da mandare in chat.
  - **Importa**: si incolla la lista ricevuta in chat da un'altra persona (quella copiata con Condividi). Le voci che sono già in una qualsiasi tab vengono spuntate; le altre vengono aggiunte, spuntate, nella tab **Importati** (creata se non c'è). Il confronto ignora maiuscole e accenti e non crea doppioni.

### Esporta/Importa backup
Voce del menu subito sopra Impostazioni.
- **Esporta backup** salva sul telefono un file `personal-note-backup_AAAA-MM-GG_hh-mm.json` con tutti i dati (contatori, note e cartelle, obiettivi, workout, week, lista della spesa, mappa, cestino, tema e impostazioni). La pagina mostra cosa contiene e quando è stato fatto l'ultimo backup.
- **Importa backup** legge un file esportato in precedenza, mostra data e contenuto e, dopo conferma, **sostituisce** i dati attuali. I dati di prima dell'importazione restano comunque salvati nell'archivio (chiave `__primaDellImport`). Un file che non è un backup di Personal Note viene rifiutato senza toccare niente.

### Impostazioni
- Tema chiaro, scuro o automatico (segue il sistema) e colore principale dell'app.
- **Impostazioni delle sezioni**: per ogni sezione del menu laterale un **occhio** (mostra o nasconde la sezione nel menu), una **bandierina** (la sezione che si apre all'avvio, Week se non si sceglie altro) e i **⋮** da tenere premuti per trascinarla e cambiare l'ordine. La sezione all'avvio non si può nascondere; Impostazioni resta sempre in fondo.
- **Impostazioni avanzate** (in fondo), con interruttori:
  - *Mostra collegamenti nelle note*: indirizzi web (anche senza www, es. caltopo.com), email e numeri di telefono diventano collegamenti blu sottolineati; toccandoli si aprono (sito, app della posta, telefono).
  - *Trasforma [ ] e [v] in checkbox*: le righe delle note che iniziano con `[ ]` (o `[]`) diventano caselle da spuntare, quelle con `[v]` (o `[x]`) caselle già spuntate. Va bene qualsiasi spazio dentro le parentesi (anche quelli "speciali" delle note copiate da altre app, o più spazi). Vale mentre si scrive, incollando testo da altre app e per le note già presenti. Spegnendolo, le caselle già create restano.
- **Zoom** dell'app: Piccolo, Normale, Grande, Molto grande (ingrandisce testi, pulsanti e spazi in proporzione).
- **Blocca lo zoom con due dita** (spento all'inizio): la pagina non si ingrandisce allargando due dita. La Mappa e il disegno nelle note usano le due dita come sempre. Se nelle impostazioni di accessibilità del telefono è attivo "Forza attivazione zoom", quella ha la precedenza.
- La barra di sistema in alto di Android prende il colore dello sfondo dell'app; la barra di navigazione in basso e la schermata di avvio sono scure (sono fissate nel file `manifest.json`, non seguono il tema scelto).

### Tasto indietro del telefono
Su Android il tasto (o il gesto) **indietro** fa come la freccia in alto a sinistra: chiude prima menu, popup e menu laterale, poi esce dalla nota, torna alle cartelle in cui eri prima (anche se le hai aperte dal menu laterale) e poi alle Note. Da qualsiasi altra sezione torna alla **sezione iniziale** (quella con la bandierina nelle Impostazioni); solo da lì un altro "indietro" chiude l'app.

### Riordinare
Tieni premuto su una carta per circa mezzo secondo e trascinala, oppure usa *⋮ → Sposta* e le frecce ▲ ▼.

## Struttura

```
personal-note/
├── index.html      # Interfaccia, stile e logica dell'app (tutto in un file)
├── manifest.json   # Manifest PWA (nome, colori, icona)
├── sw.js           # Service worker: cache dei file per l'uso offline
├── icone/          # Icona dell'app: icona.svg (sorgente) e PNG per Android/iOS
├── tests/          # Test automatici (Playwright) e server statico per eseguirli
├── scripts/        # Strumenti (es. generazione delle icone)
└── package.json    # Solo per test e strumenti: l'app non ha dipendenze
```

Per cambiare l'icona modifica `icone/icona.svg` e lancia `npm run icone`: rigenera i PNG (192, 512, 512 maskable a sfondo pieno per Android, 180 per iOS).

## Avvio in locale

Il service worker richiede che la pagina sia servita via `http://localhost` o `https://` (aprendo il file con doppio clic, `file://`, non funziona). Dalla cartella del progetto:

```bash
python -m http.server 8000
```

Poi apri <http://localhost:8000>.

## Test automatici

Servono [Node.js](https://nodejs.org). La prima volta:

```bash
npm install
npx playwright install chromium
```

Poi, a ogni modifica:

```bash
npm test
```

I test aprono l'app in un telefono emulato e provano contatori, formule, obiettivi, note e cartelle, workout, week (compreso il trascinamento tra i giorni), lista della spesa, mappa, cestino, tema e la migrazione dei dati.

## Installazione sul telefono

1. Pubblica la cartella su un hosting statico con HTTPS (es. GitHub Pages, Netlify, Vercel).
2. Apri l'indirizzo dal browser del telefono.
3. **Android (Chrome):** menu ⋮ → *Installa app* / *Aggiungi a schermata Home*.
   **iOS (Safari):** pulsante Condividi → *Aggiungi alla schermata Home*.

## Dati

I dati sono salvati sul dispositivo in **IndexedDB** (database `personal-note`, archivio `dati`), quindi:

- restano **solo su quel dispositivo e quel browser** (nessuna sincronizzazione, per ora);
- cancellare i dati del sito **cancella anche il contenuto dell'app**;
- se IndexedDB non è disponibile l'app usa `localStorage`; se manca anche quello funziona solo finché resta aperta.

| Chiave | Contenuto |
| --- | --- |
| `contatori` | Contatori |
| `obiettivi` | Obiettivi |
| `note` | Note (per ogni riga: testo, formattazione, stile, checklist, oppure immagine/tabella; per la nota: colore, sfondo della pagina, bloccata, disegno) |
| `cartelle` | Cartelle (l'ordine nell'elenco è l'ordine di visualizzazione) |
| `preferenzeApp` | Ordine del menu laterale, sezioni nascoste, sezione all'avvio e impostazioni avanzate |
| `preferenzeNote` | Vista, ordinamento, preferiti in alto, cartelle aperte nel menu |
| `workout` | Esercizi per giorno, vista scelta e note |
| `week` | Checklist dei giorni e To Do (con orario, tag, data di creazione), vista scelta |
| `spesa` | Tab e righe della lista della spesa |
| `cestino` | Elementi nel cestino |
| `mappa` | Cartelle e note incluse nella Mappa e vista scelta |
| `__meta` | Versione dei dati e data della migrazione |
| `__ultimoBackup` | Data dell'ultimo backup esportato |
| `__primaDellImport` | Copia dei dati di prima dell'ultima importazione di un backup |

Tema, colore e zoom restano in `localStorage` (chiave `app_contatori_tema`) perché va letto subito all'apertura, prima di disegnare la pagina.

**Migrazione dalla versione precedente**: al primo avvio l'app copia i vecchi dati da `localStorage` (chiavi `app_contatori_*`) in IndexedDB, controlla che la copia sia identica e solo allora la segna come fatta. I vecchi dati in `localStorage` non vengono cancellati e restano come riserva.

## Pubblicare un aggiornamento

Dopo ogni modifica **aumenta la versione** in `sw.js`:

```js
const CACHE_NAME = 'personal-note-v2.35'; // incrementa a ogni rilascio
```

Come arrivano le novità sul telefono:
- la pagina dell'app viene sempre scaricata dal sito quando c'è internet (la copia salvata si usa solo offline), quindi riaprendo l'app si vede la versione pubblicata;
- l'app controlla se c'è una versione nuova all'avvio e ogni volta che torna in primo piano; se la trova si ricarica da sola dopo aver salvato i dati, ma non mentre si sta scrivendo (aspetta che l'app vada in secondo piano).

## Limitazioni note

- Nessuna sincronizzazione automatica tra dispositivi: per spostare i dati si esporta il backup su un telefono e lo si importa sull'altro.
- Le note condivise e l'importazione di PDF non sono disponibili.
