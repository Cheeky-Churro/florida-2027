---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: ["src/components/DayView.tsx","src/styles.css"]
---

# Surface: Florida in auto — app (Giorno per giorno + Riepilogo)

Mode: Operate. Audience: two Italian adults on a Florida self-drive trip, using phones at breakfast, stops and evenings, sometimes in sun. Job: know what comes next today and launch navigation in one tap. Constraints: all functions and data preserved; large type, high contrast; offline-readable; Italian copy; Google Maps hand-off.

## Direction contract

THESIS: Each day is an Ocean Drive facade: one committed pastel field, navy ink, and the next step set at poster scale. Refuses the category default of a grey timeline of identical white cards with a blue accent.

OWN-WORLD: Navy ink #13233a on white; one Miami Beach pastel per day (flamingo, mint, butter, lilac, peach, key lime, aqua, coral, Milan blue) filling the day header and its chip; a single signal pink for "prossimo" and struck-through done items. Deco eyebrows: a thick and a thin navy band across the facade. Limelight only for the day title; Archivo for everything else. Hard navy offset shadow on the one "Prossimo" card. Square-shouldered, arched day chips.

STORY: Open the app, see which day it is and what is next, tap Naviga; scan the rest of the day as a compact list; open a row for address, access and what to verify; tick things off; switch to the map to see where things are.

FIRST VIEWPORT: compact navy top bar with app name and Giorno/Riepilogo; arched pastel day chips; the day facade (date, Limelight place title, km stimati/calcolati); the Prossimo card overlapping the facade's bottom edge with time, leg or visit, km and a full-width navy "Naviga con Google Maps" button; below, Programma/Mappa segmented control (mobile) and the first rows of the day.

FORM: Ocean Drive Deco, candidate 6 of the grounded list, seed:e6cea6815f00b27d. Raises: three-value economy (from centre-rail reference setting); done items struck by hand as persistent state (from doujin catalog); "Prossimo" at poster scale, type does the hierarchy (from Metro tiles).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

REVISION (user, 2026-12-08): more minimal. Inter everywhere (no Limelight display face), square day chips that fit the bar without scrolling, no double rules or deco bands, single 2px navy frame plus soft shadow on the Prossimo card. Kept: one pastel per day, navy ink, signal pink, pink strike-through on done items.
REVISION (user, 2026-12-08): one warm sand colour (#f7d384, yellower and more saturated) for every day instead of a pastel per day; date chips are a single translucent white on navy, selected day solid white.
