/* ==========================================================================
   export-print-cover.mjs  -  the KDP paperback full-wrap cover
   --------------------------------------------------------------------------
   One flat sheet: back, spine, front, with 0.125 in of bleed all round.

   The trim and the page count are read from the interior PDF itself, so the
   cover cannot be built for a book the interior is not. The spine is
   pages x 0.002252 in (white paper, black and white interior) and is left
   blank: under 0.375 in there is no room for spine text and its safe zone.

   The art is vector. The front is books/<slug>/cover-front.svg, the back is
   books/<slug>/cover-back.html. The background runs unbroken under all three
   panels, drawn from the front SVG's data-bg-top / data-bg-bottom.

   Usage:
       node engine/tools/export-print-cover.mjs books/<slug>
       node engine/tools/export-print-cover.mjs books/<slug> --interior other.pdf
       node engine/tools/export-print-cover.mjs books/<slug> --pages 120

   Writes: books/<slug>/exports/print/cover-<w>x<h>.pdf
           books/<slug>/exports/print/cover-<w>x<h>-preview.png  (300 dpi, with guides)

   Exits 1 if any word sits outside a panel's safe area, on the spine, or in
   the barcode box, or if the PDF is not the size the maths says.
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { die, flagOf, loadBook } from './lib/book-model.mjs';

/* ---------------------------------------------------------------- arguments */
const argv = process.argv.slice(2);
const bookDir = argv.find((a) => !a.startsWith('--'));
if (!bookDir) {
  console.error('Usage: node engine/tools/export-print-cover.mjs books/<slug> [--interior <pdf>] [--pages <n>] [--src <dir>]');
  process.exit(1);
}
const { dir } = loadBook(bookDir);
/* --src: read cover-front.svg and cover-back.html from somewhere else (a draft) */
const src = path.resolve(flagOf(argv, 'src') || dir);
const printDir = path.join(dir, 'exports', 'print');
const outDir = path.resolve(flagOf(argv, 'out') || printDir);
const ENGINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FONTS = pathToFileURL(path.join(ENGINE, 'fonts')).href;

/* ------------------------------------------------- the interior decides */
const interiorPath = path.resolve(flagOf(argv, 'interior') ||
  fs.readdirSync(printDir).filter((f) => /^interior-.*\.pdf$/.test(f))
    .map((f) => path.join(printDir, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0] || '');
if (!fs.existsSync(interiorPath)) die('No interior PDF. Build it first: node engine/tools/export-print-pdf.mjs ' + bookDir);
const ipdf = fs.readFileSync(interiorPath).toString('latin1');
const box = ipdf.match(/\/MediaBox\s*\[([^\]]+)\]/)[1].trim().split(/\s+/).map(Number);
const TRIM = { w: (box[2] - box[0]) / 72, h: (box[3] - box[1]) / 72 };
const pages = Number(flagOf(argv, 'pages')) || (ipdf.match(/\/Type\s*\/Page(?![a-zA-Z])/g) || []).length;

/* ------------------------------------------------------------- geometry
   Inches throughout. KDP: white paper, B&W interior, 0.002252 in a page. */
const PAPER = 0.002252;
const BLEED = 0.125;
const SAFE = 0.125;                                      // words stay this far inside every trim line
const BARCODE = { w: 2, h: 1.2, inset: 0.25 };           // KDP puts it here, bottom right of the back
const spine = pages * PAPER;
const W = BLEED + TRIM.w + spine + TRIM.w + BLEED;
const H = BLEED + TRIM.h + BLEED;
const back = { x: BLEED, y: BLEED, w: TRIM.w, h: TRIM.h };
const spineBox = { x: BLEED + TRIM.w, y: 0, w: spine, h: H };
const front = { x: BLEED + TRIM.w + spine, y: BLEED, w: TRIM.w, h: TRIM.h };
const safe = (p) => ({ x: p.x + SAFE, y: p.y + SAFE, w: p.w - 2 * SAFE, h: p.h - 2 * SAFE });
const barcode = { x: back.x + back.w - BARCODE.inset - BARCODE.w, y: back.y + back.h - BARCODE.inset - BARCODE.h, w: BARCODE.w, h: BARCODE.h };
const r = (n) => +n.toFixed(4);
const tag = `${r(TRIM.w)}x${r(TRIM.h)}`;

/* ------------------------------------------------------------------ the art */
const frontSrc = path.join(src, 'cover-front.svg');
const backSrc = path.join(src, 'cover-back.html');
for (const f of [frontSrc, backSrc]) if (!fs.existsSync(f)) die(`Missing ${path.relative(process.cwd(), f)}.`);
const frontSvg = fs.readFileSync(frontSrc, 'utf8');
const vb = frontSvg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
/* The front SVG is drawn for one panel size: trim width + outer bleed, by full height. */
const want = [(TRIM.w + BLEED) * 72, H * 72];
if (Math.abs(vb[2] - want[0]) > 0.5 || Math.abs(vb[3] - want[1]) > 0.5)
  die(`cover-front.svg is drawn ${vb[2]}x${vb[3]} pt, but this trim needs ${want[0]}x${want[1]} pt.`);
const bgTop = frontSvg.match(/data-bg-top="([^"]+)"/)?.[1] || '#111111';
const bgBottom = frontSvg.match(/data-bg-bottom="([^"]+)"/)?.[1] || bgTop;
/* nested at its place on the sheet; overflow visible so a glow can reach round the spine */
const frontNested = frontSvg.replace(/^<svg\b[^>]*>/, () =>
  `<svg x="${front.x * 72}" y="0" width="${want[0]}" height="${want[1]}" viewBox="0 0 ${want[0]} ${want[1]}" overflow="visible">`);

const inch = (n) => `${r(n)}in`;
const rect = (b, cls) => `<rect class="${cls}" x="${b.x * 72}" y="${b.y * 72}" width="${b.w * 72}" height="${b.h * 72}"/>`;
const guides = `<svg class="guides" viewBox="0 0 ${W * 72} ${H * 72}">
  ${rect(back, 'trim')}${rect(front, 'trim')}
  ${rect(safe(back), 'safe')}${rect(safe(front), 'safe')}
  <line class="fold" x1="${spineBox.x * 72}" y1="0" x2="${spineBox.x * 72}" y2="${H * 72}"/>
  <line class="fold" x1="${(spineBox.x + spine) * 72}" y1="0" x2="${(spineBox.x + spine) * 72}" y2="${H * 72}"/>
  ${rect(barcode, 'barcode')}
  <text x="${(barcode.x + barcode.w / 2) * 72}" y="${(barcode.y + barcode.h / 2) * 72 + 3}">barcode 2 x 1.2 in</text>
  <text x="${(spineBox.x + spine / 2) * 72}" y="${H * 36}" transform="rotate(90 ${(spineBox.x + spine / 2) * 72} ${H * 36})">spine ${r(spine)} in, blank</text>
</svg>`;

const doc = `<!doctype html><html><head><meta charset="utf-8">
<title>cover ${tag}</title>
<style>
@font-face { font-family: "Inter Cover"; font-weight: 100 900; src: url("${FONTS}/inter-700-latin.woff2") format("woff2"); }
@font-face { font-family: "JetBrains Mono"; font-weight: 400; src: url("${FONTS}/jetbrains-mono-400-latin.woff2") format("woff2"); }
@page { size: ${inch(W)} ${inch(H)}; margin: 0; }
html, body { margin: 0; padding: 0; }
body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.cover { position: relative; width: ${inch(W)}; height: ${inch(H)}; overflow: hidden; }
.cover > svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.back { position: absolute; left: ${inch(safe(back).x)}; top: ${inch(safe(back).y)};
  width: ${inch(safe(back).w)}; height: ${inch(safe(back).h)}; }
.guides { display: none; }
.show-guides .guides { display: block; }
.guides rect, .guides line { fill: none; stroke-width: 1; vector-effect: non-scaling-stroke; }
.guides .trim { stroke: #FF2D55; }
.guides .safe { stroke: #34D399; stroke-dasharray: 6 4; }
.guides .fold { stroke: #38BDF8; }
.guides .barcode { stroke: #FFFFFF; stroke-dasharray: 3 3; }
.guides text { fill: #FFFFFF; font: 7px sans-serif; text-anchor: middle; }
</style></head><body>
<div class="cover">
  <svg viewBox="0 0 ${W * 72} ${H * 72}">
    <defs><linearGradient id="cover-bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${bgTop}"/><stop offset="1" stop-color="${bgBottom}"/></linearGradient></defs>
    <rect width="${W * 72}" height="${H * 72}" fill="url(#cover-bg)"/>
    ${frontNested}
  </svg>
  <div class="back">${fs.readFileSync(backSrc, 'utf8')}</div>
  ${guides}
</div>
</body></html>`;

fs.mkdirSync(outDir, { recursive: true });
const htmlPath = path.join(outDir, `cover-${tag}.html`);
const pdfPath = path.join(outDir, `cover-${tag}.pdf`);
const pngPath = path.join(outDir, `cover-${tag}-preview.png`);
fs.writeFileSync(htmlPath, doc);

/* ------------------------------------------------------ render and measure */
let problems;
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: Math.ceil(W * 96), height: Math.ceil(H * 96) } });
  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);

  /* Every word on the sheet, as boxes in inches. SVG text by element, HTML text by
     line, so a paragraph that wraps is checked line by line. */
  problems = await page.evaluate(({ zones, barcode }) => {
    const inch = (b) => ({ x: b.left / 96, y: b.top / 96, w: b.width / 96, h: b.height / 96 });
    const inside = (a, z) => a.x >= z.x - 1e-3 && a.y >= z.y - 1e-3 &&
      a.x + a.w <= z.x + z.w + 1e-3 && a.y + a.h <= z.y + z.h + 1e-3;
    const hits = (a, z) => a.x < z.x + z.w && a.x + a.w > z.x && a.y < z.y + z.h && a.y + a.h > z.y;
    const boxes = [];
    for (const t of document.querySelectorAll('.cover > svg:not(.guides) text'))
      if (t.textContent.trim()) boxes.push({ text: t.textContent.trim(), ...inch(t.getBoundingClientRect()) });
    const walk = document.createTreeWalker(document.querySelector('.back'), NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) {
      if (!n.textContent.trim() || n.parentElement.closest('style')) continue;
      const range = document.createRange(); range.selectNodeContents(n);
      for (const b of range.getClientRects()) if (b.width) boxes.push({ text: n.textContent.trim().slice(0, 40), ...inch(b) });
    }
    return boxes.flatMap((b) => {
      const out = [];
      if (!zones.some((z) => inside(b, z))) out.push({ ...b, why: 'outside the safe area' });
      if (hits(b, barcode)) out.push({ ...b, why: 'in the barcode box' });
      return out;
    });
  }, { zones: [safe(back), safe(front)], barcode });

  await page.pdf({ path: pdfPath, preferCSSPageSize: true, printBackground: true });

  /* 300 dpi preview, with the guides on */
  const shot = await browser.newPage({ deviceScaleFactor: 300 / 96,
    viewport: { width: Math.ceil(W * 96), height: Math.ceil(H * 96) } });
  await shot.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
  await shot.evaluate(() => document.body.classList.add('show-guides'));
  await shot.evaluate(() => document.fonts.ready);
  await shot.locator('.cover').screenshot({ path: pngPath });
} finally {
  await browser.close();
}

/* --------------------------------------------------------------- the report */
const pdf = fs.readFileSync(pdfPath).toString('latin1');
const mb = [...pdf.matchAll(/\/MediaBox\s*\[([^\]]+)\]/g)].map((m) => m[1].trim().split(/\s+/).map(Number));
const sizeOk = mb.length === 1 && Math.abs(mb[0][2] - mb[0][0] - W * 72) < 0.5 && Math.abs(mb[0][3] - mb[0][1] - H * 72) < 0.5;
const rasters = (pdf.match(/\/Subtype\s*\/Image/g) || []).length;
const needFile = (pdf.match(/\/Subtype\s*\/(CIDFontType[02]|TrueType|Type1)\b/g) || []).length;
const fontFiles = (pdf.match(/\/FontFile[23]?\b/g) || []).length;
const rel = (f) => path.relative(process.cwd(), f).replace(/\\/g, '/');

console.log(`wrote ${rel(pdfPath)}  (${(fs.statSync(pdfPath).size / 1024).toFixed(0)} KB)`);
console.log(`      ${rel(pngPath)}`);
console.log(`  interior: ${rel(interiorPath)}, ${pages} pages, trim ${r(TRIM.w)} x ${r(TRIM.h)} in`);
console.log(`  spine ${pages} x ${PAPER} = ${r(spine)} in, blank`);
console.log(`  sheet ${r(W)} x ${r(H)} in = ${r(W * 72)} x ${r(H * 72)} pt` +
            `  (${Math.round(W * 300)} x ${Math.round(H * 300)} px at 300 dpi)`);
console.log(`  PDF: ${mb.length} page, ${sizeOk ? 'size correct' : 'SIZE WRONG'}, ${rasters} raster image(s), ` +
            `${fontFiles}/${needFile} fonts embedded`);
if (problems.length) {
  console.log(`\n  ${problems.length} word box(es) out of place:`);
  for (const p of problems) console.log(`    "${p.text}" ${p.why}  (x ${r(p.x)} y ${r(p.y)} in)`);
} else {
  console.log('  every word inside a safe area, none on the spine or in the barcode box');
}
process.exit(problems.length || !sizeOk || fontFiles < needFile ? 1 : 0);
