/* ==========================================================================
   build-book.mjs  -  turn your pages into a book
   --------------------------------------------------------------------------
   You write pages. This wraps them in everything else a book needs: a cover, a
   copyright page, a contents with real page numbers, a divider in front of
   every part, an alphabetical index, and one page counter running through all
   of it.

   Usage:
       node engine/tools/build-book.mjs books/<slug>
       node engine/tools/build-book.mjs books/<slug> --edition free
       node engine/tools/build-book.mjs books/<slug> --out books/<slug>/other.html

   Reads:   books/<slug>/book.json     the running order and everything printed
            books/<slug>/<slug>.html   your pages (the interior)
   Writes:  books/<slug>/book.html     GENERATED. Never hand-edit it.

   The interior is a POOL of pages. book.json's parts decide which ones are in
   the book and in what order, matched by each page's title. So reordering a
   book, or cutting a free edition out of it, is a JSON edit and never HTML
   surgery.
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import {
  die, esc, escAttr, pad2, flagOf, loadBook, splitInterior, resolveOrder,
} from './lib/book-model.mjs';
import { readBlocksMd } from './lib/blocks-md.mjs';

/* ---------------------------------------------------------------- arguments */
const argv = process.argv.slice(2);
const bookDir = argv.find((a) => !a.startsWith('--'));
if (!bookDir) {
  console.error('Usage: node engine/tools/build-book.mjs books/<slug> [--edition <name>] [--out <file>]');
  process.exit(1);
}
const flag = (name) => flagOf(argv, name);
const editionName = flag('edition');

const { dir, slug, book, interiorPath, html } = loadBook(bookDir);

const outPath = path.resolve(flag('out') ||
  path.join(dir, editionName ? `book-${editionName}.html` : 'book.html'));

/* -------------------------------------------- 1. split the interior into pages
   head = doctype .. <main class="deck">, then one chunk per page, then the tail.
   Both the split and the running order below live in lib/book-model.mjs, so the
   EPUB, caption and image exporters see exactly the same pages this does. */
const { head, tail, pool } = splitInterior(html, interiorPath);

/* --------------------------------------------------- 2. resolve the running order */
const { parts, allTitles } = resolveOrder(book, pool, editionName, interiorPath);
const edition = editionName ? (book.editions || {})[editionName] : null;

/* --------------------------------------------- 2b. the audio QR codes, if any
   A block with an `- **Audio:**` line in blocks.md gets a QR code and a Listen
   line stamped into its footer here, at assembly. Nothing is written into the
   interior, so recording the audio later is a one-line edit to blocks.md and
   a rebuild: no page is ever touched again. A block without the line gets
   nothing at all, which is why an empty or broken QR cannot appear. */
const backlog = readBlocksMd(dir);
const audioQr = new Map();       // title -> inline <svg> string
/* "audioLive": false in book.json means the URLs are decided but the landing
   pages are not up yet: keep them in blocks.md, print nothing. Flipping one
   JSON flag later turns every code on at once, with no page edits and no
   hundred-line find-and-replace. */
const audioLive = book.audioLive !== false;
const withAudio = audioLive ? allTitles.filter((t) => backlog.entries.get(t)?.audioUrl) : [];
const audioHeld = !audioLive && allTitles.filter((t) => backlog.entries.get(t)?.audioUrl).length;
/* The printed size of the code. 30px is what the footer holds without growing;
   a book can raise it in book.json, but a taller code makes a taller footer,
   so re-run check.mjs after. */
const QR_PX = Number(book.audioQrPx || 30);
const PX_MM = 25.4 / 96;              // the engine's page model is 96dpi
const MIN_MODULE_MM = 0.4;            // the usual floor for a code that scans off paper
const qrWarnings = [];
if (withAudio.length) {
  const QRCode = (await import('qrcode')).default;
  for (const title of withAudio) {
    const url = backlog.entries.get(title).audioUrl;
    /* margin 0: the footer supplies the quiet zone. Level M survives the ink
       spread of a small printed code without doubling the module count. */
    const opts = { errorCorrectionLevel: 'M' };
    const modules = QRCode.create(url, opts).modules.size;
    const mmPerModule = (QR_PX * PX_MM) / modules;
    if (mmPerModule < MIN_MODULE_MM) {
      const needPx = Math.ceil((MIN_MODULE_MM * modules) / PX_MM);
      qrWarnings.push(
        `"${title}": ${modules} modules at ${QR_PX}px is ${mmPerModule.toFixed(2)}mm per module, ` +
        `under the ${MIN_MODULE_MM}mm a printed code usually needs.
` +
        `    Shorten the URL, or set "audioQrPx": ${needPx} in book.json and re-run check.mjs.`);
    }
    const svg = await QRCode.toString(url, {
      ...opts, type: 'svg', margin: 0,
      color: { dark: '#1A1A2E', light: '#FFFFFF' },
    });
    audioQr.set(title, svg.replace(/^<\?xml[^>]*\?>\s*/, '').replace('<svg ', '<svg role="img" aria-label="QR code linking to the audio version of this page" '));
  }
}

/* ------------------------------------------------------- 3. printed book data */
const B = {
  title: book.title || slug,
  subtitle: book.subtitle || '',
  author: book.author || '',
  series: book.series || book.title || slug,
  brand: book.brand || '',
  edition: book.editionLabel || 'Edition 1.0',
  numbered: book.numbered !== false,
  accent: book.accent || '#6366F1',
  accentStrong: book.accentStrong || '#4F46E5',
  wantContents: book.contents !== false,
  wantIndex: book.index !== false,
  unit: book.unit || 'blocks',            // what you call a page, in printed copy
  unitOne: book.unitSingular || (book.unit || 'blocks').replace(/s$/, ''),
};
const countWord = (n) => `${n} ${n === 1 ? B.unitOne : B.unit}`;
const coverCfg = book.cover || {};
const copyCfg = book.copyright || {};

/* ------------------------------------------------------ 4. page-number layout
   Count first, so the contents can print real numbers. Every sheet advances the
   counter; only the block pages print it. */
const TOC_MAX_ROWS = 25;              // rows that fit one contents sheet
const INDEX_MAX_PER_PAGE = 91;        // names that fit one index sheet (3 columns)

/* A bin is one contents sheet: a list of {part, titles, continued}. Packing whole
   parts was enough until a part grew past a sheet on its own, and then that sheet
   just overflowed. Parts split across sheets now, and the header is repeated on
   the continuation so a reader landing there knows where they are. */
const tocBins = [];
if (B.wantContents) {
  let cur = [], rows = 0;
  const newSheet = () => { if (cur.length) tocBins.push(cur); cur = []; rows = 0; };
  for (const p of parts) {
    let rest = p.titles;
    let continued = false;
    while (rest.length) {
      if (rows + 2 > TOC_MAX_ROWS) newSheet();      // a header alone at the foot helps nobody
      const room = TOC_MAX_ROWS - rows - 1;         // minus the header row
      const take = rest.slice(0, room);
      cur.push({ part: p, titles: take, continued });
      rows += take.length + 1;
      rest = rest.slice(room);
      continued = true;
      if (rest.length) newSheet();
    }
  }
  newSheet();
}
const contentsPages = tocBins.length;
const indexPages = B.wantIndex ? Math.max(1, Math.ceil(allTitles.length / INDEX_MAX_PER_PAGE)) : 0;

let pg = 2 + contentsPages;           // cover + copyright + contents
const pageOf = {}, partPageOf = new Map();
parts.forEach((p, i) => {
  pg += 1; partPageOf.set(i, pg);                       // the part divider
  for (const t of p.titles) { pg += 1; pageOf[t] = pg; }
});
const totalPages = pg + indexPages;

/* --------------------------------------------------------- 5. generated pages */
const genFoot = (right) =>
  `<div class="gp-foot"><span>${esc(B.brand || B.series)}</span><span>${esc(right)}</span></div>`;

const coverSection = `    <section class="sheet gp cover">
      <div class="in">
        <div class="gp-tab"></div>
        ${coverCfg.kicker ? `<div class="cv-kicker">${esc(coverCfg.kicker)}</div>` : ''}
        <div class="cv-mid">
          <h1 class="cv-title">${esc(B.title)}</h1>
          ${B.subtitle ? `<p class="cv-sub">${esc(B.subtitle)}</p>` : ''}
        </div>
        <div class="cv-bottom">
          <hr class="gp-rule">
          <div class="cv-meta">
            <span class="cv-author">${esc(B.author)}</span>
            <span class="cv-count">${esc(countWord(allTitles.length))}</span>
          </div>
          ${coverCfg.note ? `<p class="cv-note">${esc(coverCfg.note)}</p>` : ''}
        </div>
      </div>
    </section>`;

const copyrightLines = (copyCfg.lines || []).map((l) => `<p>${esc(l)}</p>`).join('\n          ');
const copyrightSection = `    <section class="sheet gp colophon">
      <div class="in">
        <div class="gp-tab"></div>
        <div class="cl-mid">
          <h2 class="cl-title">${esc(B.title)}</h2>
          ${B.subtitle ? `<p class="cl-sub">${esc(B.subtitle)}</p>` : ''}
          <hr class="gp-rule">
          <div class="cl-body">
            ${copyrightLines || ''}
            <p>${esc(copyCfg.rights || `© ${copyCfg.year || new Date().getFullYear()} ${B.author}. All rights reserved.`)}</p>
            <p>${esc(B.edition)}${B.brand ? ' · ' + esc(B.brand) : ''}</p>
          </div>
        </div>
        ${genFoot(B.edition)}
      </div>
    </section>`;

const dividerSection = (p, i) => {
  const items = p.titles.map((t, n) =>
    `<li>${B.numbered ? `<span class="n">${pad2(n + 1)}</span>` : ''}<span class="nm">${esc(t)}</span></li>`).join('\n            ');
  return `    <section class="sheet gp divider">
      <div class="in">
        <div class="gp-top">
          <div class="gp-tab"></div>
          <span class="gp-pill">Part ${i + 1} of ${parts.length}</span>
        </div>
        <div class="dv-mid">
          ${p.eyebrow ? `<div class="dv-eyebrow">${esc(p.eyebrow)}</div>` : ''}
          <div class="dv-num">${i + 1}</div>
          <h2 class="dv-name">${esc(p.name)}</h2>
          ${p.why ? `<p class="dv-why">${esc(p.why)}</p>` : ''}
          <hr class="gp-rule">
          <div class="dv-list-label">${esc(p.listLabel || 'In this part')}</div>
          <ol class="dv-list">
            ${items}
          </ol>
        </div>
        ${genFoot(B.edition)}
      </div>
    </section>`;
};

const tocPart = ({ part: p, titles, continued }) => {
  const i = parts.indexOf(p);
  const rows = titles.map((t) =>
    `<div class="toc-row"><span class="nm">${esc(t)}</span><span class="pg">${pageOf[t]}</span></div>`).join('\n            ');
  const name = `Part ${i + 1} · ${esc(p.name)}` + (continued ? ' <span class="cont">continued</span>' : '');
  return `<div class="toc-part">
            <div class="toc-ph"><span class="pn">${name}</span>${continued ? '' : `<span class="pg">${partPageOf.get(i)}</span>`}</div>
            ${rows}
          </div>`;
};
const listPage = (cls, label, inner, withTitle) => `    <section class="sheet gp ${cls}">
      <div class="in">
        <div class="gp-top">
          <div class="gp-tab"></div>
          <span class="gp-pill">${esc(label)}</span>
        </div>
        ${withTitle
          ? `<h1 class="lp-title">${esc(label)}</h1>\n        <hr class="gp-rule">`
          : '<hr class="gp-rule" style="margin-top:15px">'}
        ${inner}
        ${genFoot(B.title)}
      </div>
    </section>`;

const contentsSections = tocBins.map((bin, i) =>
  listPage('toc', 'Contents',
    `<div class="toc-list">\n          ${bin.map(tocPart).join('\n          ')}\n        </div>`,
    i === 0));

const alpha = allTitles.slice().sort((a, b) =>
  a.toLowerCase() < b.toLowerCase() ? -1 : a.toLowerCase() > b.toLowerCase() ? 1 : 0);
const perIndexPage = indexPages ? Math.ceil(alpha.length / indexPages) : 0;
const indexSections = [];
for (let i = 0; i < indexPages; i++) {
  const rows = alpha.slice(i * perIndexPage, (i + 1) * perIndexPage)
    .map((t) => `<div class="idx-row"><span class="nm">${esc(t)}</span><span class="pg">${pageOf[t]}</span></div>`)
    .join('\n            ');
  indexSections.push(listPage('index', 'Index',
    `<div class="idx">\n            ${rows}\n          </div>`, i === 0));
}

/* ------------------------------------------------- 6. chrome on the book pages
   The interior stays neutral, so a page can move between parts (or books)
   without being rewritten. The eyebrow number and the running foot are stamped
   here, at assembly, from book.json. */
const stampPage = (section, partName, nth, title) => {
  let s = section;
  const eyebrow = B.numbered
    ? `<b>${esc(B.series)}</b> · No. ${pad2(nth)}`
    : `<b>${esc(B.series)}</b>`;
  s = s.replace(/(<div class="eyebrow">)[\s\S]*?(<\/div>)/, `$1${eyebrow}$2`);
  s = s.replace(/(<span class="brand">)[^<]*(<\/span>)/, `$1${esc(B.brand)}$2`);

  /* The listen block rides inside the footer's right-hand span, so the page
     number stays dead-centre and no page needs new markup. */
  const qr = audioQr.get(title);
  const listen = qr
    ? `<span class="audio"><span class="qr"${QR_PX === 30 ? '' : ` style="width:${QR_PX}px;height:${QR_PX}px;flex:0 0 ${QR_PX}px"`}>${qr}</span><span class="lbl">` +
      `<span class="ico" aria-hidden="true">&#128266;</span> ${esc(book.audioLabel || 'Listen')}</span></span>`
    : '';
  s = s.replace(/(<span class="series">)[^<]*(<\/span>)/, `$1${listen}${esc(partName)}$2`);
  return s;
};

/* ------------------------------------------------------------ 7. the stylesheet
   Injected inline so it wins over the linked theme (later in the cascade), and
   so a built book is one portable file. */
const genCss = `    /* ====================================================================
       GENERATED PAGES — cover, copyright, contents, part dividers, index.
       Written by engine/tools/build-book.mjs. Scoped .sheet.gp so it can never
       touch a book page (.sheet.bb).
       ==================================================================== */
    .sheet.gp{
      --ink:#1A1A2E; --muted:#5B6472; --line:#E7E9EF;
      --accent:${B.accent}; --accent-strong:${B.accentStrong};
      padding:0; background:#FAFAFC; color:var(--ink);
      font-family:"Inter",system-ui,sans-serif;
    }
    .gp .in{ position:absolute; inset:0; display:flex; flex-direction:column; padding:13mm 15mm; }
    .gp .in > *{ flex-shrink:0; }
    /* flex:none, not a basis: .in is a column and .gp-top is a row, and a basis
       would be read as height in one and width in the other. */
    .gp-tab{ width:56px; height:7px; flex:none; border-radius:99px; background:var(--accent); }
    .gp-top{ display:flex; justify-content:space-between; align-items:center; gap:14px; }
    .gp-pill{
      font-size:12px; font-weight:500; color:#4B5563; background:#F1F2F6;
      border:1px solid var(--line); padding:5px 13px; border-radius:99px; white-space:nowrap;
    }
    .gp-rule{ height:1px; flex:0 0 1px; background:var(--line); border:0; margin:15px 0; }
    .gp-foot{
      display:flex; justify-content:space-between; align-items:center;
      font-size:12.5px; color:var(--muted); margin-top:auto; padding-top:13px;
      border-top:1px solid var(--line);
    }

    /* ---- cover ---- */
    .gp.cover .cv-kicker{
      font-size:13px; font-weight:600; letter-spacing:.18em; text-transform:uppercase;
      color:var(--accent-strong); margin-top:20px;
    }
    .gp.cover .cv-mid{ flex:1; display:flex; flex-direction:column; justify-content:center; }
    .gp.cover .cv-title{
      font-family:"Space Grotesk",sans-serif; font-size:64px; font-weight:700;
      line-height:1.02; letter-spacing:-.03em; margin:0; color:var(--ink);
    }
    .gp.cover .cv-sub{ font-size:22px; line-height:1.4; color:var(--muted); margin:18px 0 0; max-width:22em; }
    .gp.cover .cv-meta{ display:flex; justify-content:space-between; align-items:baseline; }
    .gp.cover .cv-author{ font-family:"Space Grotesk",sans-serif; font-size:19px; font-weight:600; color:var(--ink); }
    .gp.cover .cv-count{ font-size:14px; color:var(--muted); font-variant-numeric:tabular-nums; }
    .gp.cover .cv-note{ font-size:13.5px; color:var(--muted); margin:12px 0 0; }

    /* ---- copyright ---- */
    .gp.colophon .cl-mid{ flex:1; display:flex; flex-direction:column; justify-content:flex-end; }
    .gp.colophon .cl-title{ font-family:"Space Grotesk",sans-serif; font-size:27px; font-weight:600; letter-spacing:-.02em; margin:0; }
    .gp.colophon .cl-sub{ font-size:16px; color:var(--muted); margin:5px 0 0; }
    .gp.colophon .cl-body p{ font-size:13.5px; line-height:1.6; color:var(--muted); margin:0 0 8px; }

    /* ---- part divider ---- */
    .gp.divider .dv-mid{ flex:1; display:flex; flex-direction:column; justify-content:center; }
    .gp.divider .dv-eyebrow{
      font-size:12.5px; font-weight:600; letter-spacing:.18em; text-transform:uppercase;
      color:var(--accent-strong); margin:0;
    }
    .gp.divider .dv-num{
      font-family:"Space Grotesk",sans-serif; font-weight:700; font-size:78px;
      line-height:.92; letter-spacing:-.03em; color:var(--ink); margin:4px 0 0;
    }
    .gp.divider .dv-name{
      font-family:"Space Grotesk",sans-serif; font-weight:700; font-size:40px;
      line-height:1.05; letter-spacing:-.02em; color:var(--ink); margin:12px 0 0;
    }
    .gp.divider .dv-why{ font-size:17px; line-height:1.5; color:var(--muted); margin:12px 0 0; max-width:30em; }
    .gp.divider .dv-list-label{
      font-size:11.5px; font-weight:600; letter-spacing:.16em; text-transform:uppercase;
      color:var(--muted); margin:0 0 12px;
    }
    .gp.divider .dv-list{
      list-style:none; margin:0; padding:0;
      display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:9px 30px;
    }
    .gp.divider .dv-list li{ display:flex; align-items:baseline; gap:10px; }
    .gp.divider .dv-list .n{
      font-family:"Space Grotesk",sans-serif; font-weight:600; font-size:13px;
      color:var(--accent); font-variant-numeric:tabular-nums; min-width:1.6em;
    }
    .gp.divider .dv-list .nm{ font-size:15px; color:var(--ink); }

    /* ---- contents + index ---- */
    .gp .lp-title{ font-family:"Space Grotesk",sans-serif; font-size:30px; font-weight:600; letter-spacing:-.02em; margin:11px 0 0; }
    .gp.toc .toc-part{ margin-top:14px; }
    .gp.toc .toc-part:first-child{ margin-top:2px; }
    .gp.toc .toc-ph{ display:flex; align-items:baseline; gap:10px; line-height:1.4; }
    .gp.toc .toc-ph .pn{ flex:1; font-family:"Space Grotesk",sans-serif; font-size:14.5px; font-weight:600; color:var(--ink); }
    .gp.toc .toc-ph .cont{ font-family:"Inter",sans-serif; font-size:11.5px; font-weight:400; color:var(--muted); }
    .gp.toc .toc-row{ display:flex; align-items:baseline; gap:12px; margin-top:6px; padding-left:3px; line-height:1.4; }
    .gp.toc .toc-row .nm{ flex:1; font-size:13.5px; color:var(--ink); }
    .gp .pg{ font-variant-numeric:tabular-nums; font-size:13px; color:var(--muted); }
    .gp.index .idx{ margin-top:4px; column-count:3; column-gap:22px; }
    .gp.index .idx-row{
      display:flex; align-items:baseline; gap:10px; break-inside:avoid;
      padding:2px 1px; border-bottom:1px solid #EFF1F5;
    }
    .gp.index .idx-row .nm{ flex:1; font-size:12px; color:var(--ink); }
    .gp.index .idx-row .pg{ font-size:12px; }

    /* ====================================================================
       ONE PAGE COUNTER for the whole book. Every sheet advances it; only the
       book pages print it, so a printed number is the real page in the PDF.
       Overrides the theme's page-only counter (inline wins over linked).
       ==================================================================== */
    .deck{ counter-reset:pageno; }
    .sheet.gp, .sheet.bb{ counter-increment:pageno; }
    .bb .foot .pg::before{ content:counter(pageno); }`;

/* ------------------------------------------------------------- 8. assemble */
const out = [coverSection, copyrightSection, ...contentsSections];
let nth = 0;   // the printed No. runs through the whole book, not per part
parts.forEach((p, i) => {
  out.push(dividerSection(p, i));
  p.titles.forEach((t) => out.push(stampPage(pool.get(t), p.name, ++nth, t)));
});
out.push(...indexSections);

if (out.length !== totalPages)
  die(`Internal error: assembled ${out.length} pages but computed ${totalPages}.\n` +
      `Page numbers in the contents would be wrong, so nothing was written.`);

const injectedHead = head.replace('</head>', `  <style>\n${genCss}\n  </style>\n</head>`);
const bookTitle = editionName ? `${B.title} — ${editionName} edition` : B.title;
const merged = (injectedHead + out.join('\n\n') + '\n' + tail)
  .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(bookTitle)}</title>`)
  .split('{{COUNT}}').join(String(allTitles.length));

fs.writeFileSync(outPath, merged);

const rel = path.relative(process.cwd(), outPath).replace(/\\/g, '/');
console.log(`wrote ${out.length} pages to ${rel}`);
if (withAudio.length)
  console.log(`  ${withAudio.length} page(s) carry an audio QR code at ${QR_PX}px ` +
              `(${(QR_PX * PX_MM).toFixed(1)}mm printed)`);
for (const w of qrWarnings) console.log(`  warn: ${w}`);
if (audioHeld)
  console.log(`  ${audioHeld} page(s) have an audio URL, held back by "audioLive": false in book.json`);
console.log(`  ${countWord(allTitles.length)} in ${parts.length} part${parts.length > 1 ? 's' : ''}` +
            `, cover + copyright` +
            (contentsPages ? ` + contents×${contentsPages}` : '') +
            (indexPages ? ` + index×${indexPages}` : '') +
            (editionName ? `  [${editionName} edition]` : ''));
console.log(`\nNext: node engine/tools/check.mjs ${rel}`);
