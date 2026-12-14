# Homeschool Print Studio

A static, zero-backend, ad-free web application for creating crisp, ink-friendly printable homeschool worksheets and practicing core skills interactively in the browser—bundled with Vite for GitHub Pages.

All printable sheets render directly in the DOM and rely on strict `@media print` CSS (`@page { size: letter; margin: 0.5in; }`) so `window.print()` produces vector-sharp printouts and PDFs without heavy PDF libraries.

## Print Studio Generators

1. **Math Drill** — Addition (`+`), Subtraction (`−`), Multiplication (`×`), Division (`÷`), or Mixed with configurable min/max ranges, 6–60 problems, vertical/horizontal layouts, seeded regeneration, and Page 2 Answer Key.
2. **Copywork & Handwriting** — Paste any poem, quote, or passage; switch between Primary Dashed-Midline guides (`16–48 pt`) and Standard Ruled lines in *Model + Blank*, *Trace*, or *Top Passage* modes.
3. **Story & Paper** — *Draw & Write* story paper, 4/6-panel *Comic Strip* storyboards, and vector *Utility Paper* (1/4", 1/2", 1 cm graph, dot grids, and music staves).
4. **Logic & Puzzles** — Seeded Word Search (`8×8` to `20×20` + SVG Answer Key) and vector SVG Printable Mazes (Easy–Expert or custom dimensions + BFS Solution Key).
5. **Trackers** — Weekly Reading Log and 5-Day / Single-Day Study Checklists with customizable headers.
6. **Printable Flashcards** — Cut-out 6-up or 9-up decks for Phonics A–Z, Birds, Trees & Plants, Dolch Sight Words, or Custom Study Cards with optional duplex-mirrored back pages.

## Interactive Learning Studios

Every interactive studio works 100% client-side and includes a companion **Print Sheet** / **Preview Printable Sheet** option:

1. **Phonics & Read-Along** — Vetted A–Z Letter Sounds & Pictures, Sound Match Quiz, CVC Word Blender, and Read-Along Flip Flashcards with speech rate control.
2. **Nature Explorer** — 16 North American Birds (photos + trimmed MP3 bird calls + *"Name That Song"* & *"Sight ID"* quizzes) and 14 Trees & Common Plants (with field clues and safety notes), plus printable Nature Walk Checklists.
3. **Clock & Time** — Interactive draggable vector analog clock, *Set the Clock* & *Read the Clock* quizzes, and printable 12-clock Telling Time drills.
4. **Spelling Helper** — Built-in & per-child weekly spelling lists with speech dictation, 2-second Peek, letter-by-letter feedback, and printable *Look–Cover–Write–Check* sheets.
5. **Math Lab** — Clickable Ten-Frames, Fraction Wall, and 1–100 Hundred Chart with printable mats.
6. **Map Explorer** — Interactive vector U.S. States (all 50 + capitals + regional quizzes) and World Continents (7 continents) with printable blank outline maps.

## Per-Child Saved Profiles

Switch, create, rename, or delete child profiles right in the header (`localStorage`)—saving each child's custom flashcards, weekly spelling list, mastered words, spotted birds/plants, and worksheet settings, with JSON export/import backup.

## Local Development & Curated Media Pipeline

```bash
npm install
npm run dev
```

Verify curated media, run unit tests, and build:

```bash
npm run verify-media
npm test
npm run build
npm run preview
```

Curated bird photos/audio, plant photos, phonics images, and CC0/CC-BY-SA SVG maps in `public/media/` are sourced from Wikimedia Commons and verified by `scripts/verify-media.mjs` (attributions stored in `src/data/birds.json`, `src/data/plants.json`, and `src/data/phonics.json`).
