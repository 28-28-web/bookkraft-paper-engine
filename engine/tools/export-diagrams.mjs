/* ==========================================================================
   export-diagrams.mjs  -  every block's band, at every size you post at
   --------------------------------------------------------------------------
   One drawing, three canvases:

       book        1039 x 1476   B5 page shape at 150 dpi
       square      1080 x 1080   Instagram, LinkedIn
       landscape   1200 x  630   Open Graph, X, a link preview

   The artwork is scaled to FIT each canvas and centred. Never cropped, never
   stretched: a diagram that has been squeezed to fill a square is a diagram
   that now says something slightly wrong, and a label cropped off the edge is
   worse than white space.

   Diagrams are rendered from the interior's inline SVG through the same
   chromium and the same self-hosted fonts the book uses, so a raster matches
   the page. Photo blocks are re-laid onto the same canvases from their JPEG.

   Usage:
       node engine/tools/export-diagrams.mjs books/<slug>
       node engine/tools/export-diagrams.mjs books/<slug> --edition free
       node engine/tools/export-diagrams.mjs books/<slug> --only "The fork"
       node engine/tools/export-diagrams.mjs books/<slug> --sizes square,landscape
       node engine/tools/export-diagrams.mjs books/<slug> --svg
       node engine/tools/export-diagrams.mjs books/<slug> --bg "#F7F7FB" --pad 96

   Flags:
       --edition <name>   only that edition's blocks ("full" = all)
       --only "<title>"   one block, by title (repeatable)
       --sizes a,b,c      any of book,square,landscape (default: all three)
       --layout flat|nested
                          flat (default):   exports/images/<slug>-square.png
                          nested:           exports/images/square/<slug>.png
                          book.json's "imageLayout" sets the default per book
       --label            print the block's title and the book's brand on the
                          social canvases (square, landscape), not on book
       --svg              also copy the raw .svg next to the PNGs
       --bg <colour>      canvas colour (default #FFFFFF)
       --pad <px>         breathing room inside the canvas (per-size default)
       --out-dir <dir>    default books/<slug>/exports/images

   Writes: <slug-of-title>-book.png, -square.png, -landscape.png
   The names match the image columns in export-social.mjs's captions.csv, so
   the two outputs line up row by row.
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import {
  die, flagOf, hasFlag, loadBook, splitInterior, resolveOrder, readPage,
} from './lib/book-model.mjs';
import { withRenderer, PRESETS } from './lib/render-svg.mjs';

/* ---------------------------------------------------------------- arguments */
const argv = process.argv.slice(2);
const bookDir = argv.find((a) => !a.startsWith('--'));
if (!bookDir) {
  console.error('Usage: node engine/tools/export-diagrams.mjs books/<slug> [--edition <name>] [--sizes book,square,landscape] [--only "<title>"]');
  process.exit(1);
}
const editionName = flagOf(argv, 'edition');
const wantSvg = hasFlag(argv, 'svg');
const wantLabel = hasFlag(argv, 'label');
const layoutFlag = flagOf(argv, 'layout');
const bg = flagOf(argv, 'bg');
const padFlag = flagOf(argv, 'pad');
const onlyTitles = argv.reduce((acc, a, i) => (a === '--only' && argv[i + 1] ? [...acc, argv[i + 1]] : acc), []);

const sizes = (flagOf(argv, 'sizes') || 'book,square,landscape').split(',').map((s) => s.trim()).filter(Boolean);
for (const s of sizes) if (!PRESETS[s]) die(`No size called "${s}". Pick from: ${Object.keys(PRESETS).join(', ')}.`);

const { dir, slug, book, interiorPath, html } = loadBook(bookDir);
const { pool } = splitInterior(html, interiorPath);
const { parts } = resolveOrder(book, pool, editionName, interiorPath, { quiet: true });
const outDir = path.resolve(flagOf(argv, 'out-dir') || path.join(dir, 'exports', 'images'));

/* Where a size's file lands. Flat keeps one folder per book, which is easier to
   drag into a scheduler; nested keeps one folder per size, which is easier to
   hand to someone who only wants the squares. The book picks its own default so
   nobody has to remember a flag. */
const layout = layoutFlag || book.imageLayout || 'flat';
if (!['flat', 'nested'].includes(layout))
  die(`--layout takes "flat" or "nested", not "${layout}".`);
const fileFor = (slug, size) => layout === 'nested'
  ? path.join(outDir, size, `${slug}.png`)
  : path.join(outDir, `${slug}-${size}.png`);

/* A steps page prints its drawing as three separate strips, one over each
   caption. Exporting only the first sent a third of the diagram to social, so
   the strips are stacked back into one SVG, in printed order, with a gap. Each
   strip keeps its own viewBox as a nested <svg>, so nothing inside it moves. */
const STEP_GAP = 32;
function stackSvgs(svgs) {
  if (svgs.length === 1) return svgs[0];
  let y = 0, width = 0;
  const strips = svgs.map((svg) => {
    const vb = (svg.match(/viewBox="([^"]+)"/) || [])[1];
    if (!vb) die('a steps drawing has no viewBox, so it cannot be stacked');
    const [, , w, h] = vb.trim().split(/[\s,]+/).map(Number);
    const inner = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
    const strip = `<svg x="0" y="${y}" width="${w}" height="${h}" viewBox="${vb}">${inner}</svg>`;
    width = Math.max(width, w);
    y += h + STEP_GAP;
    return strip;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${y - STEP_GAP}">${strips.join('')}</svg>`;
}

/* A plate is drawn tall (592 by 700). In a 1200 by 630 link preview it shrinks
   to a strip down the middle with type too small to read, so plates get the
   square and the book size only. */
const sizesFor = (page) => page.shape.includes('plate') ? sizes.filter((s) => s !== 'landscape') : sizes;

/* ------------------------------------------------------------- what to draw */
const jobs = [];
const skipped = [];
for (const p of parts) {
  for (const title of p.titles) {
    if (onlyTitles.length && !onlyTitles.includes(title)) continue;
    const page = readPage(pool.get(title), title);
    if (page.band === 'none') { skipped.push(`${title} (no diagram and no photo)`); continue; }
    if (page.band === 'photo' && !fs.existsSync(path.resolve(dir, page.photoSrc))) {
      skipped.push(`${title} (its photo is missing: ${page.photoSrc})`);
      continue;
    }
    jobs.push(page);
  }
}
if (onlyTitles.length) {
  const found = new Set(jobs.map((j) => j.title));
  for (const t of onlyTitles) if (!found.has(t)) die(`--only "${t}" matches no block in this edition.`);
}
if (!jobs.length) die('Nothing to export: no block in this edition has a diagram or a photo.');

/* ------------------------------------------------------------------ render */
fs.mkdirSync(outDir, { recursive: true });
const written = [];
const removed = [];

await withRenderer(async (shot) => {
  for (const page of jobs) {
    const drawing = page.band === 'diagram' ? stackSvgs(page.svgAll) : null;
    /* a size this page no longer gets: clear the old file, so a folder never
       mixes this run's drawings with a stale one */
    for (const size of sizes.filter((s) => !sizesFor(page).includes(s))) {
      const stale = fileFor(page.slug, size);
      if (fs.existsSync(stale)) { fs.unlinkSync(stale); removed.push(stale); }
    }
    for (const size of sizesFor(page)) {
      const preset = PRESETS[size];
      const out = fileFor(page.slug, size);
      await shot({
        svg: drawing,
        imagePath: page.band === 'photo' ? path.resolve(dir, page.photoSrc) : null,
        width: preset.width,
        height: preset.height,
        padding: padFlag != null ? Number(padFlag) : preset.padding,
        background: bg || preset.background,
        /* the book canvas stays bare: it is the drawing, nothing else */
        label: wantLabel && size !== 'book'
          ? { title: page.title, brand: [book.brand, book.title].filter(Boolean).join(' · ') }
          : null,
        out,
      });
      written.push(out);
    }
    if (wantSvg && page.band === 'diagram') {
      const out = path.join(outDir, `${page.slug}.svg`);
      fs.writeFileSync(out, `<?xml version="1.0" encoding="utf-8"?>\n${drawing}\n`);
      written.push(out);
    }
  }
}, { quiet: true });

/* ------------------------------------------------------------------ report */
const rel = (p) => path.relative(process.cwd(), p).replace(/\\/g, '/');
const diagrams = jobs.filter((j) => j.band === 'diagram').length;
const photos = jobs.filter((j) => j.band === 'photo').length;
const bytes = written.reduce((n, f) => n + fs.statSync(f).size, 0);

console.log(`wrote ${written.length} files to ${rel(outDir)}/  (${(bytes / 1048576).toFixed(1)} MB, ${layout} layout)`);
console.log(`  ${jobs.length} block${jobs.length === 1 ? '' : 's'} (${diagrams} diagram, ${photos} photo)` +
            ` x ${sizes.length} size${sizes.length === 1 ? '' : 's'}: ${sizes.map((s) => `${s} ${PRESETS[s].width}x${PRESETS[s].height}`).join(', ')}` +
            (editionName ? `  [${editionName} edition]` : ''));
const plates = jobs.filter((j) => j.shape.includes('plate')).length;
const stacked = jobs.filter((j) => j.band === 'diagram' && j.svgAll.length > 1).length;
if (stacked) console.log(`  ${stacked} steps page(s): all drawings stacked into one image`);
if (plates && sizes.includes('landscape')) console.log(`  ${plates} plate page(s): no landscape (too tall for 1200x630)` +
  (removed.length ? `, ${removed.length} old landscape file(s) removed` : ''));
for (const s of skipped) console.log(`  skipped: ${s}`);
console.log(`\nThe captions that go with these: node engine/tools/export-social.mjs ${bookDir.replace(/\\/g, '/')}`);
