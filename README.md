# Florida in auto · 20–28 febbraio 2027

Web app in italiano per il viaggio in auto in Florida (Miami → Kennedy Space Center → Magic Kingdom → Everglades → Keys → Key West → Miami), pensata soprattutto per lo smartphone.

## Avvio

Serve Node.js 16 o superiore.

```bash
npm install
```

```bash
npm run dev
```

L’app si apre su `http://localhost:5173`. Il server è avviato con `--host`, quindi dallo smartphone sulla stessa rete Wi‑Fi si può aprire `http://<IP-del-computer>:5173`.

Altri comandi:

```bash
npm run build      # controllo TypeScript + build di produzione in dist/
```

```bash
npm run preview    # serve la build di dist/ su http://localhost:4173
```

```bash
npm test           # test automatici (calcoli, link di navigazione, dati)
```

### Usarla durante il viaggio

La cartella `dist/` prodotta da `npm run build` è un sito statico: si può pubblicare su qualunque hosting statico (GitHub Pages, Netlify, Cloudflare Pages…) e aprire dal telefono. I percorsi sono relativi (`base: './'`), quindi funziona anche in una sottocartella. Dopo la prima apertura l’app resta consultabile offline grazie a un piccolo service worker (la mappa di base e il routing richiedono la connessione).

### Accesso riservato (Cloudflare Pages + Cloudflare Access)

L'app è pubblicata su Cloudflare Pages, collegato a questo repository (privato): ogni push su `main` la ripubblica. Impostazioni di build: comando `npm run build`, cartella `dist`, Node 20 (file `.node-version`).

L'accesso è protetto da Cloudflare Access: chi apre il link inserisce la propria email e riceve un codice. Entrano solo le email nella lista della policy (Cloudflare → Zero Trust → Access → Applications). La protezione copre sia l'indirizzo principale `florida-2027.pages.dev` sia le anteprime `*.florida-2027.pages.dev`. Per aggiungere o togliere una persona basta modificare la lista delle email.

Le modifiche (spunte, note, hotel sostituiti, orari dei voli) sono salvate **solo sul dispositivo** (localStorage): ogni telefono ha le sue.

## Aggiornare l’itinerario

Tutti i dati del viaggio sono in un unico file:

**`src/data/itinerary.ts`**

- `places`: tappe, hotel, parcheggi e aeroporti con indirizzo, coordinate, descrizione, tempo suggerito, accesso, link ufficiali e voci «da verificare».
- `days`: il programma di ogni giorno (mattina/pomeriggio/sera), le tratte in auto (`legs`, con i km di stima iniziale e le eventuali tappe intermedie obbligate in `via`) e l’hotel del pernottamento.
- `TRIP`: impostazioni generali, tra cui il margine di 8 ore per il volo del 27.

Dopo una modifica: `npm run build` (o semplicemente ricaricare con `npm run dev`). I test controllano che ogni tratta punti a luoghi esistenti e che i totali tornino.

## Funzioni

- **Giorno per giorno**: selettore delle date, programma per fasce con orari *proposti*, tratte in auto separate dalle passeggiate a piedi, km per tratta, totale giornaliero, pernottamento, note modificabili, spunta delle visite fatte.
- **Mappa** (Leaflet + OpenStreetMap): viste «Giorno selezionato» e «Viaggio completo», marker diversi per visite, hotel, parcheggi, aeroporto, noleggio e punti di passaggio. Il popup mostra nome e indirizzo con il pulsante «Apri scheda»; toccando una tappa nell’elenco la mappa si centra sul marker.
- **Percorsi stradali** calcolati con OSRM (servizio pubblico gratuito su dati OpenStreetMap), salvati in cache sul dispositivo. I km del routing sono mostrati accanto alle stime iniziali e distinti da esse. Se il routing non è disponibile non viene disegnata nessuna linea (niente linee rette): restano le tappe e i pulsanti di navigazione.
- **Naviga con Google Maps** su ogni tratta, con le tappe intermedie (Florida City dopo il Royal Palm, Seven Mile Bridge), il Visitor Complex del KSC, il parcheggio del Magic Kingdom e il Rental Car Center di MIA il 27.
- **Sostituzione degli hotel**: nome, indirizzo, link, stato e coordinate facoltative (se mancano vengono cercate con Nominatim/OpenStreetMap). I link di navigazione e i percorsi delle tratte collegate si aggiornano; se il ricalcolo non è possibile, l’app segnala che la stima precedente va aggiornata.
- **Volo del 27**: inserendo l’orario di decollo, l’app calcola la partenza consigliata da Big Pine Key (decollo − 8 ore) e sposta la tratta nella fascia giusta. Senza orario mostra l’esempio: volo alle 20:00 → partenza entro le 12:00. Campo anche per l’orario di arrivo a Milano (ora italiana).
- **Riepilogo**: km per giorno e totale (circa 1.445 km), stato delle prenotazioni degli hotel, gestione del routing e cancellazione delle modifiche.

## Da verificare prima della partenza

Nell’app ogni scheda ha un riquadro giallo «Da verificare». In sintesi:

- tariffe e orari di KSC, Magic Kingdom (e relativo parcheggio), Everglades, parchi statali, casa di Hemingway, parcheggi a Miami Beach, Little Havana e Key West;
- parcheggio gratuito di ogni hotel (tutti «Da prenotare»);
- **Travelodge di Florida City**: a dicembre 2026 la pagina Wyndham reindirizza a un elenco generico e in OpenStreetMap lo stesso indirizzo risulta «Staywell Hotel», quindi l’hotel potrebbe aver cambiato insegna;
- **Super 8 Kissimmee**: esiste un altro Super 8 a Kissimmee con un nome simile, quindi controllate il nome esatto quando prenotate;
- orari del banco del noleggio al Rental Car Center per l’arrivo serale del 20, e gestione dei pedaggi con il noleggio;
- orario del volo di ritorno (da inserire nell’app) e ora esatta del tramonto a Key West il 26.

## Tecnologia

Vite 4, React 18, TypeScript e Leaflet 1.9. Nessun backend, account o chiave. Servizi esterni gratuiti: tile OpenStreetMap, routing OSRM (`router.project-osrm.org`, modificabile nel Riepilogo) e geocodifica Nominatim (solo quando si sostituisce un hotel senza coordinate).
