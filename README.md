# Homeschool Print Studio

A static, zero-backend, ad-free web application for creating crisp, ink-friendly printable homeschool worksheets directly in your browser using vanilla HTML, CSS, JavaScript, and Vite.

All worksheets render directly in the DOM and rely on strict `@media print` CSS (`@page { size: letter; margin: 0.5in; }`) so `window.print()` produces vector-sharp printouts and PDFs without heavy PDF-generation libraries.

## Generators Included

1. **Math Drill Generator**
   - Operations: Addition (`+`), Subtraction (`−`), Multiplication (`×`), Division (`÷`), or Mixed.
   - Configurable min/max ranges, problem count (`6–60`), vertical vs. horizontal layout, non-negative subtraction, problem numbering, seeded regeneration, and an automatic Page 2 Answer Key.
2. **Copywork & Handwriting Sheets**
   - Paste any poem, quote, or passage (with quick presets).
   - Toggle between primary dashed-midline guides (scalable `16pt–48pt`) and standard ruled lines, with *Model + Blank*, *Trace*, or *Top Passage* modes and automatic multi-page pagination.
3. **Logic & Puzzle Printables**
   - **Seeded Word Search**: custom word list, `8×8` to `20×20` grid, Easy/Medium/Hard directions, word bank, and SVG Answer Key overlay.
   - **Printable Maze**: recursive-backtracker spanning-tree maze in pure vector SVG (`Easy` to `Expert` or custom `5–42` dimensions) plus Page 2 BFS Solution Key.
4. **Reading & Study Trackers**
   - **Weekly Reading Log**: customizable headers, 7-day / 5-day / 12-entry layouts, star ratings, parent initials, and reflection lines.
   - **Daily Study Checklist**: 5-day weekly checkbox grid or single-day detailed checklist with customizable subjects and notes box.

## Local Development

```bash
npm install
npm run dev
```

Run tests and production build:

```bash
npm test
npm run build
npm run preview
```

## GitHub Pages Deployment

This repository includes `.github/workflows/deploy.yml` configured for GitHub Pages.

1. Push the repository to GitHub with `main` as the default branch.
2. Open **Settings → Pages** in your GitHub repository.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.
4. Every push to `main` runs tests, builds `dist/`, and deploys automatically to GitHub Pages.
