# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two adults travelling together on a self-drive trip in Florida, 20–28 February 2027 (arrival at MIA on the 20th, departure from MIA on the 27th, arrival in Milan on the 28th). Both use the app, mainly at breakfast, during stops and in the evening at the hotel; while driving, navigation happens in Google Maps, launched from the app. Italian speakers: the whole interface is in Italian.

## Product Purpose

A personal, phone-first companion for one specific trip: what we do today, in what order, where we drive and where we sleep. Success means that at any moment either traveller can open the app and understand at a glance what comes next, then launch navigation for the right leg with one tap.

## Positioning

Not a generic trip planner: it carries one hand-checked itinerary (verified addresses, the correct car destinations such as the KSC Visitor Complex, the Magic Kingdom parking lot and the MIA Rental Car Center, forced waypoints like Florida City and US‑1 through the Keys) and is honest about what is still unverified.

## Operating Context

- Used on smartphones, sometimes outdoors in bright light, sometimes with poor coverage (Everglades, Keys); the app must stay readable offline after first open.
- Times shown in Florida local time (EST, UTC−5); arrival in Milan in Italian time.
- Edits (ticks, notes, replaced hotels, flight time) are stored per device in localStorage; there is no account or backend.
- Published on GitHub Pages (public repository Cheeky-Churro/florida-2027); data lives in `src/data/itinerary.ts`.

## Capabilities and Constraints

- Day-by-day view with date picker; morning/afternoon/evening programme; drives kept distinct from walks; per-leg km, day total and trip total (~1,445 km); flexible proposed times clearly labelled as proposed.
- Visits can be ticked done; notes, hotels and return-flight time are editable and saved locally.
- Interactive Leaflet/OpenStreetMap map with "day" and "whole trip" views, distinguishable markers for visits, hotels, parking, airport, rental, waypoints; marker popups open the related card; selecting a stop centres the map.
- Road geometry from OSRM, cached; never straight lines; when routing is down, stops and navigation stay. Routed km are shown distinct from initial estimates.
- "Naviga con Google Maps" on every leg with origin, destination and waypoints. Replacing a hotel updates links and re-routes, or flags the stale estimate.
- Return day: departure from Big Pine Key = take-off − 8 h; without a time, the 20:00 → 12:00 example.
- Stack: Vite 4, React 18, TypeScript, Leaflet 1.9; Node 16 locally. No accounts, backend or paid keys.
- Prices, opening hours and bookings are never invented; unverified details are flagged.

## Evidence on Hand

The itinerary data in `src/data/itinerary.ts` (addresses and coordinates checked against OpenStreetMap/Nominatim and official sites in December 2026). No photos or brand assets exist; none should be fabricated as if real.

## Product Principles

1. "What now" first: the next leg or visit is visible at a glance before any detail.
2. One tap to drive: navigation buttons are the most prominent action on any leg.
3. Less to read: details (address, access, things to verify) are available but secondary.
4. Honest data: estimates, routed values and unverified facts are always distinguishable.
5. Works when the network doesn't: the programme is always readable.

## Accessibility & Inclusion

Large type and high contrast are a requirement, including legibility in direct sunlight. Touch targets sized for one-handed use on a phone.
