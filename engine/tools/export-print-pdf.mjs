/* ==========================================================================
   export-print-pdf.mjs  -  the same blocks, as a KDP paperback interior
   --------------------------------------------------------------------------
   book.html is the book at a fixed B5 trim, in colour. This is the same book
   for a printed paperback: 7 x 10 in, no bleed, black ink on white paper.

   It reads the blocks exactly the way export-epub.mjs does (readPage, in the
   book.json running order), so the paperback, the EPUB and the PDF cannot
   drift apart. One block is one page. A block that does not fit its page is
   REPORTED, never split across two: one concept per page holds in print too.

   Every page number is known before anything renders (a block is exactly one
   page, a part opener goes on the next right-hand page), so the contents page
   prints real numbers without a second pass.

   Usage:
       node engine/tools/export-print-pdf.mjs books/<slug>
       node engine/tools/export-print-pdf.mjs books/<slug> --edition sampler
       node engine/tools/export-print-pdf.mjs books/<slug> --out somewhere.pdf

   Reads:  books/<slug>/book.json, the interior, books/<slug>/blocks.md
   Writes: books/<slug>/exports/print/interior-<w>x<h>.pdf  (interior-7x10.pdf)
           books/<slug>/exports/print/interior-<w>x<h>.html (what was printed)

   Exits 1 if a page overflows, a font is not embedded, or the PDF does not
   have the page count the layout planned.
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import {
  esc, flagOf, loadBook, splitInterior, resolveOrder, readPage, pad2,
} from './lib/book-model.mjs';
import { readBlocksMd } from './lib/blocks-md.mjs';

/* ---------------------------------------------------------------- arguments */
const argv = process.argv.slice(2);
const bookDir = argv.find((a) => !a.startsWith('--'));
if (!bookDir) {
  console.error('Usage: node engine/tools/export-print-pdf.mjs books/<slug> [--edition <name>] [--out <file>]');
  process.exit(1);
}
const { dir, book, interiorPath, html } = loadBook(bookDir);
const { pool } = splitInterior(html, interiorPath);
const { parts, allTitles } = resolveOrder(book, pool, flagOf(argv, 'edition'), interiorPath, { quiet: true });
const backlog = readBlocksMd(dir);
const audioLive = book.audioLive !== false;

const FONTS_CSS = pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../fonts/fonts.css')).href;

/* ------------------------------------------------------- trim and margins
   KDP paperback, 7 x 10 in, no bleed. Inside is the gutter: on a right-hand
   (odd) page it is the LEFT margin, on a left-hand page the right. */
const TRIM = { w: 7, h: 10 };          // 504 x 720 pt
const M = { inside: 0.625, outside: 0.5, top: 0.5, bottom: 0.5 };
const LIVE_W_MM = (TRIM.w - M.inside - M.outside) * 25.4;

const outPath = path.resolve(flagOf(argv, 'out') ||
  path.join(dir, 'exports', 'print', `interior-${TRIM.w}x${TRIM.h}.pdf`));
const htmlPath = outPath.replace(/\.pdf$/i, '.html');

/* ------------------------------------------------------------- grayscale
   The ink is black, so every colour in a diagram becomes the grey of its own
   luminance. Done on the SVG source, not with a CSS filter: Chromium rasterises
   a filtered element into the PDF, and a diagram must stay vector.

   Luminance alone is not enough. The red "wrong" tint and the teal "right"
   tint land on almost the same grey (221 vs 231), so on paper the two panels
   of a wrong-vs-right drawing would look identical. A red-tinted FILL is
   therefore drawn as a light diagonal hatch: the print convention for
   "the bad one", and it needs no new words on the drawing. */
const rgbOf = (hex) => {
  const h = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};
const luma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const grey = (hex) => '#' + Math.round(luma(rgbOf(hex))).toString(16).padStart(2, '0').repeat(3);
const isRedTint = (hex) => {
  const [r, g, b] = rgbOf(hex);
  /* red hue only: green and blue level. Cream and amber tints (blue lower than
     green) are "worth protecting", not "wrong", and must not be hatched. */
  return r > g + 4 && Math.abs(g - b) <= 3 && luma([r, g, b]) > 190;
};
const HEX = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g;
let hatched = 0;

function svgForPrint(svg, idPrefix) {
  let s = svg.replace(/^<svg[^>]*>/, (tag) => tag.replace(/\s(width|height)="[^"]*"/g, ''));
  /* Many drawings on one HTML page share one id space; a marker called "ar" in
     two diagrams would resolve to the first. Namespace them, as the EPUB does. */
  for (const id of new Set([...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))) {
    s = s.split(`id="${id}"`).join(`id="${idPrefix}-${id}"`);
    s = s.split(`url(#${id})`).join(`url(#${idPrefix}-${id})`);
  }
  /* Chromium prints a filtered element as a bitmap. A shadow adds nothing in black ink. */
  s = s.replace(/\sfilter="url\(#[^)]+\)"/g, '');
  /* The hatch is real lines clipped to the panel, not an SVG <pattern>: Chromium
     prints a pattern as a 72 dpi bitmap. Every red panel so far is a plain <rect/>. */
  let n = 0;
  s = s.replace(/<rect\b([^>]*?)\/>/g, (m, attrs) => {
    const f = attrs.match(/(?:fill="|fill:\s*)(#[0-9a-fA-F]{3,6})\b/);
    if (!f || !isRedTint(f[1])) return m;
    const num = (k) => Number(attrs.match(new RegExp(`\\s${k}="([\\d.]+)"`))?.[1] || 0);
    const [x, y, w, h] = ['x', 'y', 'width', 'height'].map(num);
    const id = `${idPrefix}-hatch${++n}`;
    let d = '';
    for (let i = -h; i < w; i += 7) d += `M${x + i} ${y + h}l${h} ${-h}`;
    const shape = attrs.replace(/\s(fill|stroke|stroke-width|style|class|opacity)="[^"]*"/g, '');
    return `${m}<clipPath id="${id}"><rect${shape}/></clipPath>` +
      `<path clip-path="url(#${id})" fill="none" stroke="#BDBDBD" stroke-width="1.1" d="${d}"/>`;
  });
  if (n) hatched += 1;
  s = s.replace(HEX, grey);
  return s;
}

/* -------------------------------------------------------------- page plan
   Physical page n is right-hand when n is odd. Front matter is padded to an
   even count, so book parity and physical parity always agree. */
const pages = [];
const toRecto = () => { if (pages.length % 2 === 1) pages.push({ kind: 'blank' }); };

/* The contents run at a fixed number of lines per page. A part heading costs
   two lines. If this guess is ever wrong, the overflow check below says so. */
const TOC_FIRST = 34, TOC_REST = 40;
const tocRows = parts.flatMap((p) => [{ part: p }, ...p.titles.map((t) => ({ title: t }))]);
const tocLines = parts.length * 2 + allTitles.length;
const tocPageCount = tocLines <= TOC_FIRST ? 1 : 1 + Math.ceil((tocLines - TOC_FIRST) / TOC_REST);

pages.push({ kind: 'title' });
pages.push({ kind: 'copyright' });
for (let i = 0; i < tocPageCount; i++) pages.push({ kind: 'toc', nth: i });
toRecto();
const bodyStart = pages.length;

const folioOf = new Map();   // title or part name -> printed page number
parts.forEach((p) => {
  toRecto();
  folioOf.set(`part:${p.name}`, pages.length - bodyStart + 1);
  pages.push({ kind: 'part', part: p });
  p.titles.forEach((t, i) => {
    folioOf.set(t, pages.length - bodyStart + 1);
    pages.push({ kind: 'block', title: t, nth: i + 1 });
  });
});

/* ------------------------------------------------------------------ QR codes
   The B5 print edition puts a QR code in the footer of a block with an audio
   URL. The paperback does the same. Same field, same rule: no URL, no code. */
const QRCode = (await import('qrcode')).default;
const qrOf = new Map();
if (audioLive) {
  for (const t of allTitles) {
    const url = backlog.entries.get(t)?.audioUrl;
    if (!url) continue;
    const href = /^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}`;
    qrOf.set(t, { url, svg: await QRCode.toString(href, { type: 'svg', margin: 0, color: { dark: '#000000', light: '#FFFFFF' } }) });
  }
}

/* ---------------------------------------------------------------- the pages */
const numbered = book.numbered !== false;
const leader = (label, n, cls = '') =>
  `<div class="row${cls}"><span class="lbl">${label}</span><span class="dots"></span><span class="n">${n}</span></div>`;

function renderPage(pg, idx) {
  const recto = idx % 2 === 0;
  const side = recto ? 'recto' : 'verso';
  const folio = idx >= bodyStart && pg.kind !== 'blank' ? idx - bodyStart + 1 : null;

  if (pg.kind === 'blank') return `<section class="pg ${side} blank"></section>`;

  let inner = '';
  let foot = '';
  if (pg.kind === 'title') {
    inner = `<div class="titlepage">
      <h1>${esc(book.title)}</h1>
      ${book.subtitle ? `<p class="sub">${esc(book.subtitle)}</p>` : ''}
      <div class="grow"></div>
      <p class="author">${esc(book.author || '')}</p>
      ${book.brand ? `<p class="meta">${esc(book.brand)}</p>` : ''}
    </div>`;
  } else if (pg.kind === 'copyright') {
    const cp = book.copyright || {};
    inner = `<div class="colophon">
      <div class="grow"></div>
      <p><b>${esc(book.title)}</b>${book.subtitle ? `<br>${esc(book.subtitle)}` : ''}</p>
      <p>${esc(cp.rights || `© ${cp.year || new Date().getFullYear()} ${book.author || ''}. All rights reserved.`)}</p>
      <p>ISBN: ${esc(book.isbnPrint || '[KDP ISBN — paste the paperback ISBN here]')}</p>
      ${book.imprint ? `<p>${esc(book.imprint)}</p>` : ''}
      ${(cp.lines || []).map((l) => `<p>${esc(l)}</p>`).join('\n      ')}
      <p>${esc([book.editionLabel || 'Edition 1.0', book.brand].filter(Boolean).join(' · '))}</p>
    </div>`;
  } else if (pg.kind === 'toc') {
    /* walk the rows, spending lines, to find this page's slice */
    let line = 0, page = 0, cap = TOC_FIRST;
    const mine = [];
    for (const r of tocRows) {
      const cost = r.part ? 2 : 1;
      if (line + cost > cap) { page += 1; line = 0; cap = TOC_REST; }
      line += cost;
      if (page === pg.nth) mine.push(r);
    }
    inner = `<div class="toc">
      ${pg.nth === 0 ? '<h1>Contents</h1>' : ''}
      ${mine.map((r) => r.part
        ? leader(esc(r.part.name), folioOf.get(`part:${r.part.name}`), ' part')
        : leader(esc(r.title), folioOf.get(r.title))).join('\n      ')}
    </div>`;
  } else if (pg.kind === 'part') {
    const p = pg.part;
    inner = `<div class="partpage">
      ${p.eyebrow ? `<p class="eyebrow">${esc(p.eyebrow)}</p>` : ''}
      <h1>${esc(p.name)}</h1>
      ${p.why ? `<p class="why">${esc(p.why)}</p>` : ''}
      <div class="list${p.titles.length > 20 ? ' cols' : ''}">
      ${p.titles.map((t, i) => leader(`${numbered ? `${pad2(i + 1)}. ` : ''}${esc(t)}`, folioOf.get(t))).join('\n      ')}
      </div>
    </div>`;
  } else {
    const page = readPage(pool.get(pg.title), pg.title);
    let nDiagram = 0;
    const body = page.body.map((item) => {
      if (item.kind === 'text') {
        const cls = /class="close"/.test(item.attrs) ? ' class="close"' : '';
        return `<p${cls}>${item.html}</p>`;
      }
      nDiagram += 1;
      const [, , vbW, vbH] = (item.svg.match(/viewBox="([^"]+)"/)?.[1] || '0 0 592 700')
        .trim().split(/[\s,]+/).map(Number);
      const natural = (LIVE_W_MM * vbH / vbW).toFixed(1);
      const id = `p${idx}${nDiagram > 1 ? `-${nDiagram}` : ''}`;
      return `<figure class="fig" data-natural="${natural}" style="flex-basis:${natural}mm">${svgForPrint(item.svg, id)}</figure>`;
    }).join('\n      ');
    inner = `${page.pill ? `<p class="kicker">${esc(page.pill)}</p>` : ''}
      <h1 class="title">${esc(pg.title)}</h1>
      ${page.sub ? `<p class="sub">${esc(page.sub)}</p>` : ''}
      <div class="explain">
      ${body}
      </div>
      ${page.askHtml ? `<aside class="ask"><p class="lbl">${esc(page.askLabel || 'Do this')}</p><p>${page.askHtml}</p></aside>` : ''}`;
    const qr = qrOf.get(pg.title);
    if (qr) foot = `<span class="qr">${qr.svg}<span>${esc(book.audioLabel || 'Listen to this page')}<br>${esc(qr.url)}</span></span>`;
  }

  return `<section class="pg ${side} ${pg.kind}" data-label="${esc(pg.title || pg.part?.name || pg.kind)}">
    <div class="live">
      ${inner}
    </div>
    ${folio !== null ? `<div class="folio">${foot || '<span></span>'}<span class="num">${folio}</span></div>` : ''}
  </section>`;
}

/* -------------------------------------------------------------- the styles
   Black and greys only. Sizes in pt and mm, because this is paper. No @media
   print: the screen layout IS the print layout, the same rule as the engine. */
const CSS = `
@page { size: ${TRIM.w}in ${TRIM.h}in; margin: 0; }
html, body { margin: 0; padding: 0; background: #FFFFFF; }
body { font-family: "Inter", sans-serif; color: #1A1A1A; font-size: 9.5pt; line-height: 1.42;
  -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.pg { width: ${TRIM.w}in; height: ${TRIM.h}in; box-sizing: border-box; overflow: hidden;
  display: flex; flex-direction: column; break-after: page;
  padding: ${M.top}in ${M.outside}in ${M.bottom}in ${M.inside}in; }
.pg.verso { padding-left: ${M.outside}in; padding-right: ${M.inside}in; }
.pg:last-child { break-after: auto; }
.live { flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
.grow { flex: 1; }

.folio { flex: none; height: 9mm; display: flex; align-items: flex-end; justify-content: space-between;
  font-size: 8.5pt; color: #333333; }
.verso .folio { flex-direction: row-reverse; }
.folio .qr { display: flex; align-items: flex-end; gap: 2mm; font-size: 6.5pt; line-height: 1.25; color: #555555; }
.verso .folio .qr { flex-direction: row-reverse; text-align: right; }
.folio .qr svg { width: 9mm; height: 9mm; display: block; }

/* ---- a block ---- */
.kicker { margin: 0 0 1mm; font-size: 7pt; font-weight: 600; letter-spacing: .12em; text-transform: uppercase; color: #555555; }
h1.title { margin: 0; font-family: "Space Grotesk", sans-serif; font-weight: 600; font-size: 17pt; line-height: 1.1; }
.block .sub { margin: 1mm 0 0; font-size: 9.5pt; color: #555555; }
.explain { flex: 0 1 auto; min-height: 0; display: flex; flex-direction: column; margin-top: 3mm; }
.explain p { flex: none; margin: 0 0 1.6mm; }
.explain p.close { font-weight: 600; }
.hl { font-weight: 700; }
/* red and teal words lose their colour; the wrong one keeps a mark */
/* dotted, not wavy: Chromium prints a wavy underline as a 72 dpi bitmap */
.bad { text-decoration: underline dotted #555555; text-decoration-thickness: .5pt; text-underline-offset: 1.5pt; }
.good { font-weight: 600; }
figure.fig { flex: 0 1 auto; min-height: 0; margin: 1.5mm 0 2.5mm; display: flex; justify-content: center; }
figure.fig svg { display: block; width: 100%; height: 100%; }
.ask { flex: none; margin-top: 2mm; padding: 2.5mm 3.5mm; background: #EFEFEF; border-left: 2pt solid #333333; }
.ask .lbl { margin: 0 0 .8mm; font-size: 7pt; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
.ask p { margin: 0; font-size: 9pt; line-height: 1.4; }

/* ---- front matter ---- */
.titlepage { flex: 1; display: flex; flex-direction: column; padding-top: 30mm; }
.titlepage h1 { margin: 0; font-family: "Space Grotesk", sans-serif; font-weight: 700; font-size: 26pt; line-height: 1.08; }
.titlepage .sub { margin: 4mm 0 0; font-size: 13pt; color: #444444; }
.titlepage .author { margin: 0; font-family: "Space Grotesk", sans-serif; font-weight: 600; font-size: 13pt; }
.titlepage .meta { margin: 1mm 0 0; font-size: 9pt; color: #555555; }
.colophon { flex: 1; display: flex; flex-direction: column; font-size: 8pt; line-height: 1.5; color: #333333; }
.colophon p { margin: 0 0 2mm; }

.toc h1, .partpage h1 { margin: 0 0 6mm; font-family: "Space Grotesk", sans-serif; font-weight: 600; font-size: 20pt; line-height: 1.1; }
.row { display: flex; align-items: baseline; gap: 1.5mm; font-size: 8.8pt; line-height: 4.65mm; }
.row .dots { flex: 1; border-bottom: .6pt dotted #888888; transform: translateY(-1mm); }
.row .n { font-variant-numeric: tabular-nums; }
.row.part { margin-top: 4.65mm; font-weight: 700; }
.row.part:first-child { margin-top: 0; }

.partpage { padding-top: 40mm; }
.partpage .eyebrow { margin: 0 0 2mm; font-size: 7.5pt; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: #555555; }
.partpage .why { margin: 0 0 8mm; color: #444444; }
/* a long part (Phase 6 has 35) lists in two columns, or it runs off the page */
.partpage .list.cols { columns: 2; column-gap: 6mm; }
`;

const doc = `<!doctype html>
<html lang="${esc(book.language || 'en')}"><head><meta charset="utf-8">
<title>${esc(book.title)} — paperback interior</title>
<link rel="stylesheet" href="${FONTS_CSS}">
<style>${CSS}</style>
</head><body>
${pages.map(renderPage).join('\n')}
</body></html>`;

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(htmlPath, doc);

/* ------------------------------------------------------- render and measure */
const pxToMm = (px) => px * 25.4 / 96;
let measured;
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  measured = await page.evaluate(() => [...document.querySelectorAll('.pg')].map((pg) => {
    /* .explain is measured too: words that spill out of it slide under the
       action box without ever pushing past the bottom of the page. */
    const boxes = [...pg.querySelectorAll('.live, .explain')];
    const figs = [...pg.querySelectorAll('figure.fig')];
    return {
      label: pg.dataset.label || '',
      over: Math.max(0, ...boxes.map((b) => b.scrollHeight - b.clientHeight)),
      /* the drawing as a share of its full-width height */
      squeeze: figs.length ? Math.min(...figs.map((f) => f.getBoundingClientRect().height / (Number(f.dataset.natural) * 96 / 25.4))) : 1,
    };
  }));
  await page.pdf({ path: outPath, preferCSSPageSize: true, printBackground: true });
} finally {
  await browser.close();
}

/* --------------------------------------------------------------- the report */
const folio = (i) => (i >= bodyStart ? `p.${i - bodyStart + 1}` : `front ${i + 1}`);
const overflow = measured.map((m, i) => ({ ...m, i })).filter((m) => m.over > 0.5);
const tight = measured.map((m, i) => ({ ...m, i })).filter((m) => m.squeeze < 0.6);

/* Chromium writes plain (uncompressed) object dictionaries, so the font and
   page objects can be counted straight out of the bytes. */
const pdf = fs.readFileSync(outPath).toString('latin1');
const pdfPages = (pdf.match(/\/Type\s*\/Page(?![a-zA-Z])/g) || []).length;
/* Type3 fonts carry their glyphs as drawing procedures, not a font file; that is how
   Chromium writes a variable font, and all the engine's woff2 are variable. Only the
   other kinds need a FontFile. */
const descriptors = (pdf.match(/\/Subtype\s*\/(CIDFontType[02]|TrueType|Type1)\b/g) || []).length;
const fontFiles = (pdf.match(/\/FontFile[23]?\b/g) || []).length;
const rasters = (pdf.match(/\/Subtype\s*\/Image/g) || []).length;
const badBoxes = [...pdf.matchAll(/\/MediaBox\s*\[([^\]]+)\]/g)]
  .map((m) => m[1].trim().split(/\s+/).map(Number))
  .filter(([x0, y0, x1, y1]) => Math.abs(x1 - x0 - TRIM.w * 72) > 0.5 || Math.abs(y1 - y0 - TRIM.h * 72) > 0.5).length;

const rel = (f) => path.relative(process.cwd(), f).replace(/\\/g, '/');
const blanks = pages.filter((p) => p.kind === 'blank').length;
console.log(`wrote ${rel(outPath)}  (${(fs.statSync(outPath).size / 1024 / 1024).toFixed(1)} MB)`);
console.log(`  ${pages.length} pages: ${bodyStart} front matter, ${pages.length - bodyStart} numbered from p.1, ${blanks} blank`);
console.log(`  ${allTitles.length} blocks in ${parts.length} parts, ${hatched} diagram(s) with a red tint drawn as hatch`);
console.log(`  PDF: ${pdfPages} page objects, ${fontFiles}/${descriptors} fonts embedded, ${rasters} raster image(s), ` +
            `${badBoxes ? `${badBoxes} page(s) NOT ${TRIM.w}x${TRIM.h} in` : `every page ${TRIM.w}x${TRIM.h} in`}`);
if (!book.isbnPrint) console.log('  note: the copyright page carries an ISBN placeholder. Set "isbnPrint" in book.json.');

if (tight.length) {
  console.log(`\n  ${tight.length} page(s) where a diagram had to shrink below 60% of the page width:`);
  for (const t of tight) console.log(`    ${folio(t.i).padEnd(9)} ${t.label}  (${Math.round(t.squeeze * 100)}%)`);
}
if (overflow.length) {
  console.log(`\n  OVERFLOW on ${overflow.length} page(s):`);
  for (const o of overflow) console.log(`    ${folio(o.i).padEnd(9)} ${o.label}  +${pxToMm(o.over).toFixed(1)} mm`);
} else {
  console.log('\n  overflow: 0 mm on every page');
}

const failed = overflow.length || pdfPages !== pages.length || fontFiles < descriptors || badBoxes;
if (pdfPages !== pages.length) console.log(`\n  FAIL: planned ${pages.length} pages, the PDF has ${pdfPages}.`);
if (fontFiles < descriptors) console.log(`\n  FAIL: ${descriptors - fontFiles} font(s) are referenced but not embedded.`);
process.exit(failed ? 1 : 0);
