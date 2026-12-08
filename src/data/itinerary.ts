/**
 * ITINERARIO DEL VIAGGIO — file da modificare per aggiornare il programma.
 *
 * - `places`: tutti i luoghi (tappe, hotel, parcheggi, aeroporti) con indirizzo e coordinate.
 * - `days`: il programma giorno per giorno; le tratte in auto (`legs`) puntano ai luoghi per id.
 * - I km delle tratte sono STIME INIZIALI indicative; l'app le affianca ai km calcolati dal routing.
 * - Gli orari nel programma sono PROPOSTI e flessibili (ora locale Florida, EST = UTC−5,
 *   l'ora legale USA 2027 inizia il 14 marzo, dopo il viaggio).
 * - `unverified`: dettagli da controllare sulle fonti ufficiali prima della partenza.
 *   Tariffe, orari di apertura e prezzi NON sono inseriti di proposito.
 *
 * Coordinate controllate con OpenStreetMap/Nominatim (dicembre 2026); distanze controllate con OSRM.
 */

export type PlaceKind = 'airport' | 'rental' | 'hotel' | 'parking' | 'visit' | 'waypoint';

export interface LinkRef {
  label: string;
  url: string;
}

export interface Place {
  id: string;
  name: string;
  /** Nome breve per elenchi e tratte. */
  short?: string;
  kind: PlaceKind;
  address: string;
  lat?: number;
  lng?: number;
  /** Testo usato per Google Maps se diverso da «nome, indirizzo» (es. coordinate per un ponte). */
  navQuery?: string;
  description?: string;
  suggestedTime?: string;
  /** Come si accede / dove si parcheggia. */
  access?: string;
  links?: LinkRef[];
  /** Dettagli da verificare su fonti ufficiali. */
  unverified?: string[];
  /** Solo hotel. */
  booking?: 'da-prenotare' | 'prenotato';
}

export interface Leg {
  id: string;
  from: string;
  to: string;
  /** Tappe intermedie obbligate: usate sia dal routing sia dal link Google Maps. */
  via?: string[];
  /** Stima iniziale indicativa in km (su strada). */
  km: number;
  note?: string;
}

export type ProgramItem =
  | { type: 'drive'; time?: string; legId: string }
  | { type: 'visit'; time?: string; placeId: string; text?: string }
  | { type: 'walk'; time?: string; title: string; text?: string; distance?: string }
  | { type: 'info'; time?: string; title: string; text?: string };

export interface Day {
  id: string;
  date: string; // YYYY-MM-DD
  short: string; // etichetta del selettore
  title: string;
  summary: string;
  /** Fuso degli orari mostrati nella scheda. */
  timezone: 'florida' | 'italia';
  legs: Leg[];
  program: { mattina: ProgramItem[]; pomeriggio: ProgramItem[]; sera: ProgramItem[] };
  /** Hotel del pernottamento (id di un place di tipo hotel) oppure null. */
  hotelId: string | null;
  overnightNote?: string;
  tips?: string[];
}

export const TRIP = {
  title: 'Florida in auto',
  subtitle: '20–28 febbraio 2027 · 2 adulti · 7 notti',
  floridaTz: 'America/New_York',
  floridaTzLabel: 'ora locale Florida (EST, UTC−5)',
  italyTzLabel: 'ora italiana (CET, UTC+1)',
  /** Margine di pianificazione per il 27: partenza da Big Pine Key N ore prima del decollo. */
  returnMarginHours: 8,
  returnDriveHours: 3,
  exampleFlightTime: '20:00',
  approxTotalKm: 1445,
};

const HOTEL_NOTE =
  'Opzione economica con parcheggio gratuito da verificare in fase di prenotazione.';

export const places: Record<string, Place> = {
  // ——— Aeroporto e noleggio ———
  'mia-terminal': {
    id: 'mia-terminal',
    short: 'Aeroporto MIA',
    name: 'Miami International Airport (MIA) — terminal',
    kind: 'airport',
    address: '2100 NW 42nd Ave, Miami, FL 33142',
    lat: 25.79498,
    lng: -80.28672,
    navQuery: 'Miami International Airport, 2100 NW 42nd Ave, Miami, FL 33142',
    description: 'Arrivo il 20 e partenza il 27. Il terminal è collegato al Rental Car Center dal MIA Mover.',
    links: [{ label: 'Sito ufficiale MIA', url: 'https://www.miami-airport.com/' }],
  },
  'mia-rcc': {
    id: 'mia-rcc',
    short: 'Rental Car Center',
    name: 'MIA Rental Car Center',
    kind: 'rental',
    address: '3900 NW 25th St, Miami, FL 33142',
    lat: 25.79699,
    lng: -80.25918,
    navQuery: 'MIA Rental Car Center, 3900 NW 25th St, Miami, FL 33142',
    description:
      'Sede di ritiro e riconsegna auto. Dal terminal si raggiunge con il MIA Mover (stazione al 3° livello, tra i garage Dolphin e Flamingo, tramite gli Skyride).',
    access:
      'Il Rental Car Center è aperto 24 ore, ma alcuni noleggiatori chiudono tra le 23 e le 5 (fonte MIA). Verificare che il proprio noleggiatore sia dentro il Rental Car Center.',
    links: [{ label: 'MIA — Car rentals (ufficiale)', url: 'https://www.miami-airport.com/car-rentals.asp' }],
    unverified: ['Orari del banco del vostro noleggiatore per l’arrivo serale del 20'],
  },

  // ——— Hotel (tutti «Da prenotare», sostituibili dall'app) ———
  'hotel-miami': {
    id: 'hotel-miami',
    short: 'La Quinta Airport North',
    name: 'La Quinta Inn by Wyndham Miami Airport North',
    kind: 'hotel',
    address: '7401 NW 36th St, Miami, FL 33166',
    lat: 25.81001,
    lng: -80.31683,
    booking: 'da-prenotare',
    description: HOTEL_NOTE,
    links: [{ label: 'Wyndham Hotels (cerca l’hotel)', url: 'https://www.wyndhamhotels.com/' }],
    unverified: ['Parcheggio gratuito', 'Link diretto alla pagina dell’hotel non verificato'],
  },
  'hotel-lantana': {
    id: 'hotel-lantana',
    short: 'Super 8 Lantana',
    name: 'Super 8 by Wyndham Lantana West Palm Beach',
    kind: 'hotel',
    address: '1255 Hypoluxo Rd, Lantana, FL 33462',
    lat: 26.57223,
    lng: -80.06443,
    booking: 'da-prenotare',
    description: HOTEL_NOTE,
    links: [
      {
        label: 'Pagina hotel (Wyndham)',
        url: 'https://www.wyndhamhotels.com/super-8/lantana-florida/super-8-lantana-west-palm-beach/overview',
      },
    ],
    unverified: ['Parcheggio gratuito'],
  },
  'hotel-kissimmee': {
    id: 'hotel-kissimmee',
    short: 'Super 8 Kissimmee',
    name: 'Super 8 by Wyndham Kissimmee/Maingate/Orlando Area',
    kind: 'hotel',
    address: '5875 W Irlo Bronson Memorial Hwy, Kissimmee, FL 34746',
    lat: 28.33413,
    lng: -81.51869,
    booking: 'da-prenotare',
    description: HOTEL_NOTE + ' Due notti (22 e 23 febbraio).',
    links: [
      {
        label: 'Pagina hotel (Wyndham)',
        url: 'https://www.wyndhamhotels.com/super-8/kissimmee-florida/super-8-kissimmee-maingate-orlando-area/overview',
      },
    ],
    unverified: [
      'Parcheggio gratuito',
      'Attenzione: esiste anche un «Super 8 Kissimmee/Orlando» a un altro indirizzo (7475 W Irlo Bronson). Controllare il nome esatto in prenotazione.',
    ],
  },
  'hotel-florida-city': {
    id: 'hotel-florida-city',
    short: 'Travelodge Florida City',
    name: 'Travelodge by Wyndham Florida City/Homestead/Everglades',
    kind: 'hotel',
    address: '409 SE 1st Ave, Florida City, FL 33034',
    lat: 25.44259,
    lng: -80.47348,
    booking: 'da-prenotare',
    description: HOTEL_NOTE,
    links: [{ label: 'Wyndham — hotel a Florida City', url: 'https://www.wyndhamhotels.com/hotels/florida-city-florida?brand_id=TL' }],
    unverified: [
      'Parcheggio gratuito',
      'A dicembre 2026 la pagina Wyndham di questo Travelodge reindirizza a un elenco generico e in OpenStreetMap lo stesso indirizzo risulta «Staywell Hotel»: l’hotel potrebbe aver cambiato insegna. Verificare prima di prenotare o sostituirlo.',
    ],
  },
  'hotel-marathon': {
    id: 'hotel-marathon',
    short: 'Kingsail Resort',
    name: 'Kingsail Resort',
    kind: 'hotel',
    address: '7050 Overseas Hwy, Marathon, FL 33050',
    lat: 24.71954,
    lng: -81.06401,
    booking: 'da-prenotare',
    description: HOTEL_NOTE,
    links: [{ label: 'Sito Kingsail Resort', url: 'https://www.kingsail.com/' }],
    unverified: ['Parcheggio gratuito'],
  },
  'hotel-big-pine': {
    id: 'hotel-big-pine',
    short: 'Big Pine Key Motel',
    name: 'Big Pine Key Motel',
    kind: 'hotel',
    address: '30725 Overseas Hwy, Big Pine Key, FL 33043',
    lat: 24.67006,
    lng: -81.35195,
    booking: 'da-prenotare',
    description: HOTEL_NOTE,
    links: [{ label: 'Sito del motel', url: 'https://bigpinemotel.com/' }],
    unverified: ['Parcheggio gratuito'],
  },

  // ——— Domenica 21: Miami ———
  'south-pointe': {
    id: 'south-pointe',
    short: 'South Pointe Park',
    name: 'South Pointe Park (South Beach)',
    kind: 'parking',
    address: '1 Washington Ave, Miami Beach, FL 33139',
    lat: 25.76592,
    lng: -80.13345,
    navQuery: 'South Pointe Park, 1 Washington Ave, Miami Beach, FL 33139',
    description:
      'Parco sulla punta sud di Miami Beach, con vista sul canale delle navi da crociera e il molo. Punto di partenza della passeggiata verso Ocean Drive.',
    suggestedTime: '45 min nel parco',
    access: 'Destinazione in auto: parcheggio del parco o garage pubblici vicini (a pagamento).',
    links: [
      {
        label: 'City of Miami Beach — South Pointe Park',
        url: 'https://www.miamibeachfl.gov/city-hall/parks-and-recreation/parks-facilities-directory/south-pointe-park/',
      },
    ],
    unverified: ['Tariffe e disponibilità del parcheggio'],
  },
  'art-deco': {
    id: 'art-deco',
    short: 'Ocean Drive e Art Déco',
    name: 'Ocean Drive e quartiere Art Déco',
    kind: 'visit',
    address: 'Art Deco Welcome Center, 1001 Ocean Dr, Miami Beach, FL 33139',
    lat: 25.78029,
    lng: -80.13034,
    navQuery: 'Art Deco Welcome Center, 1001 Ocean Dr, Miami Beach, FL 33139',
    description:
      'Lungomare con gli hotel Art Déco anni ’30 e ’40. Il Welcome Center della Miami Design Preservation League propone visite guidate.',
    suggestedTime: '1 h 30 – 2 h',
    access: 'A piedi da South Pointe Park (circa 1,7 km solo andata).',
    links: [{ label: 'Miami Design Preservation League (ufficiale)', url: 'https://www.mdpl.org/' }],
    unverified: ['Orari e prezzi delle visite guidate'],
  },
  'little-havana': {
    id: 'little-havana',
    short: 'Little Havana',
    name: 'Little Havana — Calle Ocho e Domino Park',
    kind: 'visit',
    address: 'Máximo Gómez Park (Domino Park), 801 SW 15th Ave, Miami, FL 33135',
    lat: 25.76549,
    lng: -80.21937,
    navQuery: 'Domino Park, 801 SW 15th Ave, Miami, FL 33135',
    description:
      'Quartiere cubano lungo la SW 8th Street (Calle Ocho): pranzo cubano, caffè cubano, Walk of Fame e il Domino Park dove si gioca a domino.',
    suggestedTime: '2 h 30 – 3 h con il pranzo',
    access: 'Parcheggio su strada o in parcheggi pubblici nei dintorni di Calle Ocho (a pagamento).',
    unverified: ['Parcheggi disponibili e tariffe', 'Nessun sito ufficiale unico verificato per il quartiere'],
  },

  // ——— Lunedì 22: Kennedy Space Center ———
  ksc: {
    id: 'ksc',
    short: 'Kennedy Space Center',
    name: 'Kennedy Space Center Visitor Complex',
    kind: 'visit',
    address: 'Space Commerce Way, Merritt Island, FL 32953',
    lat: 28.52428,
    lng: -80.68186,
    navQuery: 'Kennedy Space Center Visitor Complex, Space Commerce Way, Merritt Island, FL 32953',
    description:
      'Giornata intera. Da non perdere: KSC Bus Tour «Behind the Gates» fino all’Apollo/Saturn V Center (con il Saturn V, il razzo più grande mai volato), e lo Space Shuttle Atlantis esposto come in volo.',
    suggestedTime: 'Giornata intera (6–7 h)',
    access: 'Destinazione in auto: Visitor Complex (parcheggio del Visitor Complex, a pagamento). Il bus tour parte dal Visitor Complex.',
    links: [
      { label: 'Sito ufficiale', url: 'https://www.kennedyspacecenter.com/' },
      { label: 'Orari', url: 'https://www.kennedyspacecenter.com/info/plan-your-visit/hours-of-operation/' },
      { label: 'Biglietti', url: 'https://www.kennedyspacecenter.com/info/tickets/' },
      { label: 'Bus tour (Behind the Gates)', url: 'https://www.kennedyspacecenter.com/explore-attractions/behind-the-gates/' },
      {
        label: 'Apollo/Saturn V Center',
        url: 'https://www.kennedyspacecenter.com/explore-attractions/behind-the-gates/apollo-saturn-v-center/',
      },
      { label: 'Space Shuttle Atlantis', url: 'https://www.kennedyspacecenter.com/explore-attractions/space-shuttle-atlantis/' },
    ],
    unverified: [
      'Orari del 22/02/2027 (a dicembre 2026 il sito indica 9–17)',
      'Prezzo biglietti e parcheggio',
      'Il sito indica l’Apollo/Saturn V Center raggiungibile con il bus e incluso nell’ingresso (dicembre 2026): riconfermare',
    ],
  },

  // ——— Martedì 23: Magic Kingdom ———
  'mk-parking': {
    id: 'mk-parking',
    short: 'Parcheggio Magic Kingdom',
    name: 'Parcheggio Magic Kingdom — Transportation and Ticket Center',
    kind: 'parking',
    address: '3111 World Dr, Lake Buena Vista, FL 32830',
    lat: 28.4045,
    lng: -81.5835,
    navQuery: 'Magic Kingdom Parking, 3111 World Dr, Lake Buena Vista, FL 32830',
    description:
      'Il parcheggio del Magic Kingdom NON è davanti al parco: si lascia l’auto nel parcheggio del Transportation and Ticket Center (TTC), sull’altro lato della Seven Seas Lagoon.',
    suggestedTime: '30–45 min dal parcheggio all’ingresso (tram + monorail o traghetto)',
    access:
      'Dal posto auto si va a piedi o con il tram al TTC; dal TTC si prende la monorail (Express) o il traghetto per l’ingresso del Magic Kingdom. Al ritorno, stesso percorso al contrario.',
    links: [
      { label: 'Parcheggio Disney (ufficiale)', url: 'https://disneyworld.disney.go.com/guest-services/parking-fees/' },
    ],
    unverified: ['Tariffa del parcheggio', 'Orario di apertura del parcheggio e dei trasporti il 23/02/2027'],
  },
  'mk-entrance': {
    id: 'mk-entrance',
    short: 'Magic Kingdom',
    name: 'Magic Kingdom — ingresso del parco',
    kind: 'visit',
    address: '1180 Seven Seas Dr, Lake Buena Vista, FL 32830',
    lat: 28.41908,
    lng: -81.58172,
    navQuery: 'Magic Kingdom Park, 1180 Seven Seas Dr, Lake Buena Vista, FL 32830',
    description:
      'Giornata intera al parco. L’ingresso si raggiunge dal TTC con monorail o traghetto (non in auto).',
    suggestedTime: 'Giornata intera',
    access: 'Non è una destinazione per l’auto: usare il parcheggio del TTC.',
    links: [{ label: 'Magic Kingdom (ufficiale)', url: 'https://disneyworld.disney.go.com/destinations/magic-kingdom/' }],
    unverified: [
      'Orari del parco e degli spettacoli serali del 23/02/2027',
      'Biglietti e eventuali prenotazioni richieste',
    ],
  },

  // ——— Giovedì 25: Everglades e Keys ———
  'royal-palm': {
    id: 'royal-palm',
    short: 'Anhinga Trail',
    name: 'Royal Palm Visitor Center — Anhinga Trail (Everglades)',
    kind: 'visit',
    address: 'Everglades National Park, ingresso Ernest F. Coe, 40001 State Road 9336, Homestead, FL 33034',
    lat: 25.38251,
    lng: -80.6096,
    navQuery: 'Royal Palm Visitor Center, Everglades National Park, Homestead, FL',
    description:
      'Anhinga Trail: passerella sull’acqua di 1,2 km andata e ritorno (0,8 miglia) per vedere alligatori, aironi e anhinga. Il mattino presto è il momento migliore.',
    suggestedTime: '1 h – 1 h 30',
    access:
      'Entrata principale del parco (Ernest F. Coe Visitor Center), poi circa 6 km (4 miglia) fino al Royal Palm Visitor Center. Ingresso al parco a pagamento.',
    links: [
      { label: 'NPS — Royal Palm', url: 'https://www.nps.gov/ever/planyourvisit/royal-palm.htm' },
      { label: 'NPS — Anhinga Trail', url: 'https://www.nps.gov/ever/planyourvisit/anhinga-trail.htm' },
      { label: 'NPS — Tariffe', url: 'https://www.nps.gov/ever/planyourvisit/fees.htm' },
    ],
    unverified: ['Tariffa d’ingresso ed eventuali supplementi per visitatori non residenti negli USA'],
  },
  'florida-city': {
    id: 'florida-city',
    short: 'Florida City',
    name: 'Florida City (passaggio obbligato)',
    kind: 'waypoint',
    address: 'Florida City, FL 33034',
    lat: 25.4479,
    lng: -80.479,
    navQuery: 'Florida City, FL',
    description: 'Dal Royal Palm si torna verso Florida City per prendere la US‑1 verso le Keys.',
  },
  'key-largo': {
    id: 'key-largo',
    short: 'Key Largo',
    name: 'Key Largo — sosta (John Pennekamp Coral Reef State Park, facoltativo)',
    kind: 'visit',
    address: '102601 Overseas Hwy, Key Largo, FL 33037',
    lat: 25.12917,
    lng: -80.38655,
    navQuery: 'John Pennekamp Coral Reef State Park, 102601 Overseas Hwy, Key Largo, FL 33037',
    description:
      'Prima isola delle Keys. Sosta breve: il parco statale John Pennekamp (barriera corallina, giri in barca col fondo di vetro) è facoltativo.',
    suggestedTime: '45 min – 1 h 15',
    access: 'Sulla US‑1 al miglio 102,5. Ingresso al parco statale a pagamento.',
    links: [
      {
        label: 'Florida State Parks — John Pennekamp',
        url: 'https://www.floridastateparks.org/parks-and-trails/john-pennekamp-coral-reef-state-park',
      },
    ],
    unverified: ['Tariffa d’ingresso e orari delle escursioni in barca'],
  },
  islamorada: {
    id: 'islamorada',
    short: 'Islamorada',
    name: 'Islamorada — Founders Park (lato baia)',
    kind: 'visit',
    address: '87000 Overseas Hwy, Islamorada, FL 33036',
    lat: 24.96505,
    lng: -80.56888,
    navQuery: 'Islamorada Founders Park, 87000 Overseas Hwy, Islamorada, FL 33036',
    description: 'Passeggiata e sosta sul lato baia (Florida Bay), con pranzo a Islamorada.',
    suggestedTime: '1 h 30 – 2 h con il pranzo',
    access: 'Sulla US‑1 al miglio 87, lato baia.',
    links: [{ label: 'Village of Islamorada', url: 'https://www.islamorada.fl.us/' }],
    unverified: ['Accesso al parco ed eventuale tariffa per i non residenti'],
  },

  // ——— Venerdì 26: Keys e Key West ———
  'seven-mile': {
    id: 'seven-mile',
    short: 'Seven Mile Bridge',
    name: 'Seven Mile Bridge (US‑1)',
    kind: 'waypoint',
    address: 'Overseas Hwy (US‑1), tra Marathon e Little Duck Key, FL',
    lat: 24.6948,
    lng: -81.18412,
    navQuery: '24.69480,-81.18412',
    description: 'Il ponte di circa 11 km sulla US‑1: si attraversa in auto tra Marathon e Bahia Honda.',
  },
  'bahia-honda': {
    id: 'bahia-honda',
    short: 'Bahia Honda',
    name: 'Bahia Honda State Park',
    kind: 'visit',
    address: '36850 Overseas Hwy, Big Pine Key, FL 33043',
    lat: 24.66473,
    lng: -81.26152,
    navQuery: 'Bahia Honda State Park, 36850 Overseas Hwy, Big Pine Key, FL 33043',
    description: 'Spiagge e vista sul vecchio ponte ferroviario di Flagler.',
    suggestedTime: '1 h 30 – 2 h',
    access: 'Ingresso dalla US‑1 al miglio 37. Ingresso al parco statale a pagamento.',
    links: [
      {
        label: 'Florida State Parks — Bahia Honda',
        url: 'https://www.floridastateparks.org/parks-and-trails/bahia-honda-state-park',
      },
    ],
    unverified: ['Tariffa d’ingresso e orari'],
  },
  'kw-parking': {
    id: 'kw-parking',
    short: 'Garage di Key West',
    name: 'Key West — Old Town Park ’N Ride Garage',
    kind: 'parking',
    address: '300 Grinnell St, Key West, FL 33040',
    lat: 24.56097,
    lng: -81.79823,
    navQuery: 'Old Town Park N Ride Garage, 300 Grinnell St, Key West, FL 33040',
    description: 'Garage pubblico in Old Town: si lascia l’auto e si gira a piedi.',
    access: 'Destinazione in auto per Key West. Da qui si va a piedi a Duval Street, casa di Hemingway e Mallory Square.',
    links: [{ label: 'City of Key West', url: 'https://www.cityofkeywest-fl.gov/' }],
    unverified: ['Tariffe e orari del garage'],
  },
  hemingway: {
    id: 'hemingway',
    short: 'Casa di Hemingway',
    name: 'Ernest Hemingway Home and Museum',
    kind: 'visit',
    address: '907 Whitehead St, Key West, FL 33040',
    lat: 24.5512,
    lng: -81.80061,
    navQuery: 'Ernest Hemingway Home and Museum, 907 Whitehead St, Key West, FL 33040',
    description: 'La casa dove Hemingway visse negli anni ’30, famosa per i gatti a sei dita.',
    suggestedTime: '1 h – 1 h 30',
    access: 'A piedi dal garage (circa 1,5 km).',
    links: [{ label: 'Sito ufficiale', url: 'https://www.hemingwayhome.com/' }],
    unverified: ['Orari e biglietti'],
  },
  'duval-old-town': {
    id: 'duval-old-town',
    short: 'Old Town e Duval Street',
    name: 'Old Town e Duval Street',
    kind: 'visit',
    address: 'Duval Street, Key West, FL 33040',
    lat: 24.5549,
    lng: -81.80174,
    navQuery: 'Duval Street, Key West, FL 33040',
    description: 'Passeggiata nel centro storico: Duval Street, le case in legno di Old Town, il Southernmost Point.',
    suggestedTime: '1 h 30 – 2 h',
    links: [{ label: 'Florida Keys & Key West (ente turistico)', url: 'https://fla-keys.com/key-west/' }],
  },
  mallory: {
    id: 'mallory',
    short: 'Mallory Square',
    name: 'Mallory Square — tramonto',
    kind: 'visit',
    address: '400 Wall St, Key West, FL 33040',
    lat: 24.55919,
    lng: -81.80675,
    navQuery: 'Mallory Square, 400 Wall St, Key West, FL 33040',
    description: 'La celebrazione del tramonto con artisti di strada sul molo. Poi cena in Old Town.',
    suggestedTime: '1 h prima del tramonto',
    links: [{ label: 'Mallory Square (ufficiale)', url: 'https://www.mallorysquare.com/' }],
    unverified: ['Ora esatta del tramonto il 26/02/2027 (indicativamente verso le 18:30)'],
  },
};

const D = (n: number) => `2027-02-${String(n).padStart(2, '0')}`;

export const days: Day[] = [
  {
    id: 'd20',
    date: D(20),
    short: 'Sab 20',
    title: 'Arrivo a Miami',
    summary: 'Arrivo serale a MIA, ritiro dell’auto e trasferimento in hotel. Solo check-in.',
    timezone: 'florida',
    legs: [{ id: 'l20-1', from: 'mia-rcc', to: 'hotel-miami', km: 10, note: 'Partenza dal Rental Car Center, dopo il ritiro dell’auto.' }],
    program: {
      mattina: [],
      pomeriggio: [],
      sera: [
        { type: 'visit', time: 'sera', placeId: 'mia-terminal', text: 'Atterraggio a MIA. Orario di arrivo secondo il vostro volo.' },
        {
          type: 'info',
          time: '+30–60 min',
          title: 'MIA Mover fino al Rental Car Center',
          text: 'Dal terminal, 3° livello, Skyride fino alla stazione del MIA Mover, poi treno fino al Rental Car Center.',
        },
        { type: 'visit', placeId: 'mia-rcc', text: 'Ritiro dell’auto (verificare gli orari del banco).' },
        { type: 'drive', legId: 'l20-1' },
        { type: 'info', title: 'Check-in e riposo' },
      ],
    },
    hotelId: 'hotel-miami',
    tips: ['Molte strade a pedaggio in Florida sono senza casello (cashless): verificate con il noleggio come vengono addebitati i pedaggi.'],
  },
  {
    id: 'd21',
    date: D(21),
    short: 'Dom 21',
    title: 'South Beach e Little Havana',
    summary: 'Mattina a piedi a South Beach, pranzo a Little Havana, poi trasferimento a Lantana.',
    timezone: 'florida',
    legs: [
      { id: 'l21-1', from: 'hotel-miami', to: 'south-pointe', km: 25 },
      { id: 'l21-2', from: 'south-pointe', to: 'little-havana', km: 15 },
      { id: 'l21-3', from: 'little-havana', to: 'hotel-lantana', km: 105 },
    ],
    program: {
      mattina: [
        { type: 'drive', time: '08:30', legId: 'l21-1' },
        { type: 'visit', time: '09:15', placeId: 'south-pointe' },
        {
          type: 'walk',
          time: '10:00',
          title: 'Passeggiata South Pointe Park → Ocean Drive',
          distance: 'circa 1,7 km solo andata, 3,5 km andata e ritorno',
          text: 'Lungo la spiaggia o Ocean Drive fino al quartiere Art Déco; ritorno a piedi al parcheggio.',
        },
        { type: 'visit', time: '10:30', placeId: 'art-deco' },
      ],
      pomeriggio: [
        { type: 'drive', time: '12:15', legId: 'l21-2' },
        { type: 'visit', time: '12:45', placeId: 'little-havana', text: 'Pranzo, poi passeggiata su Calle Ocho fino al Domino Park.' },
        { type: 'drive', time: '15:30', legId: 'l21-3' },
      ],
      sera: [{ type: 'info', time: '17:00', title: 'Check-in a Lantana e cena' }],
    },
    hotelId: 'hotel-lantana',
  },
  {
    id: 'd22',
    date: D(22),
    short: 'Lun 22',
    title: 'Kennedy Space Center',
    summary: 'Giornata al centro spaziale, poi verso Kissimmee.',
    timezone: 'florida',
    legs: [
      { id: 'l22-1', from: 'hotel-lantana', to: 'ksc', km: 250, note: 'Destinazione: Visitor Complex (non altre aree del KSC).' },
      { id: 'l22-2', from: 'ksc', to: 'hotel-kissimmee', km: 100 },
    ],
    program: {
      mattina: [
        { type: 'drive', time: '07:00', legId: 'l22-1' },
        {
          type: 'visit',
          time: '10:00',
          placeId: 'ksc',
          text: 'Consiglio: prendere presto il bus tour «Behind the Gates» per l’Apollo/Saturn V Center.',
        },
      ],
      pomeriggio: [
        { type: 'info', time: '13:30', title: 'Space Shuttle Atlantis e Rocket Garden', text: 'Pomeriggio al Visitor Complex.' },
      ],
      sera: [
        { type: 'drive', time: '17:00', legId: 'l22-2' },
        { type: 'info', time: '18:30', title: 'Check-in a Kissimmee (2 notti) e cena' },
      ],
    },
    hotelId: 'hotel-kissimmee',
  },
  {
    id: 'd23',
    date: D(23),
    short: 'Mar 23',
    title: 'Magic Kingdom',
    summary: 'Giornata intera al Magic Kingdom. Stesso hotel.',
    timezone: 'florida',
    legs: [
      { id: 'l23-1', from: 'hotel-kissimmee', to: 'mk-parking', km: 10, note: 'Destinazione: parcheggio del Magic Kingdom (TTC), non l’ingresso del parco.' },
      { id: 'l23-2', from: 'mk-parking', to: 'hotel-kissimmee', km: 10 },
    ],
    program: {
      mattina: [
        { type: 'drive', time: '07:30', legId: 'l23-1' },
        { type: 'visit', time: '07:50', placeId: 'mk-parking' },
        {
          type: 'walk',
          time: '08:00',
          title: 'Dal parcheggio all’ingresso del parco',
          distance: 'tram o a piedi fino al TTC, poi monorail o traghetto',
          text: 'Calcolare 30–45 minuti. All’apertura le code possono essere lunghe.',
        },
        { type: 'visit', time: '08:45', placeId: 'mk-entrance' },
      ],
      pomeriggio: [{ type: 'info', title: 'Giornata al parco', text: 'Pausa pranzo nel parco.' }],
      sera: [
        { type: 'info', title: 'Spettacolo serale (se in programma)', text: 'Verificare il calendario ufficiale.' },
        { type: 'walk', title: 'Ritorno al parcheggio', distance: 'monorail o traghetto fino al TTC, poi tram o a piedi', text: 'Dopo la chiusura le code per la monorail possono essere lunghe.' },
        { type: 'drive', legId: 'l23-2' },
      ],
    },
    hotelId: 'hotel-kissimmee',
  },
  {
    id: 'd24',
    date: D(24),
    short: 'Mer 24',
    title: 'Trasferimento verso le Everglades',
    summary: 'Giornata di trasferimento fino a Florida City, con pausa pranzo lungo il tragitto.',
    timezone: 'florida',
    legs: [
      {
        id: 'l24-1',
        from: 'hotel-kissimmee',
        to: 'hotel-florida-city',
        km: 410,
        note: 'Circa 4 h 45 di guida senza soste. Probabile percorso sulla Florida’s Turnpike (a pedaggio).',
      },
    ],
    program: {
      mattina: [{ type: 'drive', time: '09:30', legId: 'l24-1' }],
      pomeriggio: [
        {
          type: 'info',
          time: '12:30',
          title: 'Pausa pranzo lungo il tragitto',
          text: 'Ad esempio in un’area di servizio della Florida’s Turnpike o in una città lungo il percorso (scegliere in base all’orario).',
        },
        { type: 'info', time: '16:00', title: 'Arrivo a Florida City e check-in' },
      ],
      sera: [{ type: 'info', title: 'Cena e riposo', text: 'Domani sveglia presto per le Everglades.' }],
    },
    hotelId: 'hotel-florida-city',
  },
  {
    id: 'd25',
    date: D(25),
    short: 'Gio 25',
    title: 'Everglades e Upper Keys',
    summary: 'Anhinga Trail al mattino, poi Key Largo e Islamorada lungo la US‑1 fino a Marathon.',
    timezone: 'florida',
    legs: [
      { id: 'l25-1', from: 'hotel-florida-city', to: 'royal-palm', km: 20 },
      {
        id: 'l25-2',
        from: 'royal-palm',
        to: 'key-largo',
        via: ['florida-city'],
        km: 65,
        note: 'Si torna a Florida City, poi si prende la US‑1 verso sud.',
      },
      { id: 'l25-3', from: 'key-largo', to: 'islamorada', km: 27, note: 'US‑1 (Overseas Highway).' },
      { id: 'l25-4', from: 'islamorada', to: 'hotel-marathon', km: 52, note: 'US‑1 (Overseas Highway).' },
    ],
    program: {
      mattina: [
        { type: 'drive', time: '07:30', legId: 'l25-1' },
        { type: 'visit', time: '08:00', placeId: 'royal-palm' },
        { type: 'walk', time: '08:15', title: 'Anhinga Trail', distance: '1,2 km andata e ritorno' },
        { type: 'drive', time: '09:45', legId: 'l25-2' },
        { type: 'visit', time: '11:00', placeId: 'key-largo' },
      ],
      pomeriggio: [
        { type: 'drive', time: '12:15', legId: 'l25-3' },
        { type: 'visit', time: '12:45', placeId: 'islamorada', text: 'Pranzo e passeggiata sul lato baia.' },
        { type: 'drive', time: '14:45', legId: 'l25-4' },
      ],
      sera: [{ type: 'info', time: '16:00', title: 'Check-in a Marathon', text: 'Tramonto sul lato baia.' }],
    },
    hotelId: 'hotel-marathon',
  },
  {
    id: 'd26',
    date: D(26),
    short: 'Ven 26',
    title: 'Seven Mile Bridge e Key West',
    summary: 'Seven Mile Bridge, Bahia Honda, pomeriggio a Key West, tramonto a Mallory Square.',
    timezone: 'florida',
    legs: [
      {
        id: 'l26-1',
        from: 'hotel-marathon',
        to: 'bahia-honda',
        via: ['seven-mile'],
        km: 25,
        note: 'Attraverso il Seven Mile Bridge sulla US‑1.',
      },
      { id: 'l26-2', from: 'bahia-honda', to: 'kw-parking', km: 61, note: 'US‑1 fino a Key West, destinazione garage in Old Town.' },
      { id: 'l26-3', from: 'kw-parking', to: 'hotel-big-pine', km: 49, note: 'US‑1 verso nord, guida serale.' },
    ],
    program: {
      mattina: [
        { type: 'drive', time: '08:30', legId: 'l26-1' },
        { type: 'visit', time: '09:00', placeId: 'bahia-honda' },
        { type: 'drive', time: '11:00', legId: 'l26-2' },
      ],
      pomeriggio: [
        { type: 'info', time: '12:15', title: 'Pranzo a Key West' },
        { type: 'walk', time: '13:30', title: 'A piedi dal garage', distance: 'circa 1,5 km fino alla casa di Hemingway' },
        { type: 'visit', time: '14:00', placeId: 'hemingway' },
        { type: 'visit', time: '15:30', placeId: 'duval-old-town' },
      ],
      sera: [
        { type: 'visit', time: '17:30', placeId: 'mallory', text: 'Arrivare con anticipo sul tramonto.' },
        { type: 'info', time: '19:00', title: 'Cena in Old Town' },
        { type: 'walk', time: '20:30', title: 'Ritorno a piedi al garage' },
        { type: 'drive', time: '20:45', legId: 'l26-3' },
      ],
    },
    hotelId: 'hotel-big-pine',
  },
  {
    id: 'd27',
    date: D(27),
    short: 'Sab 27',
    title: 'Ritorno a Miami e volo',
    summary: 'Guida fino al Rental Car Center di MIA, riconsegna dell’auto e volo serale.',
    timezone: 'florida',
    legs: [
      {
        id: 'l27-1',
        from: 'hotel-big-pine',
        to: 'mia-rcc',
        km: 210,
        note: 'Circa 3 ore di guida senza soste. Destinazione: Rental Car Center (riconsegna auto), non il terminal.',
      },
    ],
    program: {
      mattina: [],
      pomeriggio: [{ type: 'drive', legId: 'l27-1' }],
      sera: [
        { type: 'visit', placeId: 'mia-rcc', text: 'Rifornimento secondo le condizioni del noleggio, poi riconsegna.' },
        { type: 'info', title: 'MIA Mover fino al terminal', text: 'Dal Rental Car Center al terminal con il MIA Mover (se il noleggio è nel Rental Car Center).' },
        { type: 'visit', placeId: 'mia-terminal', text: 'Check-in, sicurezza, volo serale. Notte in volo.' },
      ],
    },
    hotelId: null,
    overnightNote: 'Notte in volo. Nessun pernottamento in Florida.',
  },
  {
    id: 'd28',
    date: D(28),
    short: 'Dom 28',
    title: 'Arrivo a Milano',
    summary: 'Arrivo a Milano. Nessun percorso in auto in Florida.',
    timezone: 'italia',
    legs: [],
    program: {
      mattina: [],
      pomeriggio: [{ type: 'info', title: 'Arrivo a Milano', text: 'Orario secondo il vostro volo (ora italiana).' }],
      sera: [],
    },
    hotelId: null,
    overnightNote: 'Rientro a casa.',
  },
];
