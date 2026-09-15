/* ==========================================================================
   lib/book-model.mjs  -  read a book folder the way the engine reads it
   --------------------------------------------------------------------------
   One place that knows what a book IS: book.json, an interior file holding
   <section class="sheet bb"> pages, and parts/editions that pick which pages
   are in and in what order.

   build-book.mjs (HTML), export-epub.mjs (EPUB), export-social.mjs and
   export-diagrams.mjs all read the same thing, so they all read it from here.
   Change how a page is found once, and every tool follows.
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export const die = (msg) => { console.error('\n' + msg + '\n'); process.exit(1); };

export const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const escAttr = (s) => esc(s).replace(/"/g, '&quot;');
/* Plain text out of a slice of the interior. Entities are decoded, because
   every caller treats the result as text: it gets escaped again on the way
   into the EPUB, or written straight into a CSV. Leaving them encoded is how
   a pill reading "EPUB & Kindle" reached the EPUB as "EPUB &amp; Kindle". */
const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export const decodeEntities = (s) => String(s ?? '')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  /* &amp; last, so "&amp;lt;" survives as the text "&lt;" and not as "<" */
  .replace(/&(lt|gt|quot|apos|nbsp);/g, (_, n) => ENTITY[n])
  .replace(/&amp;/g, '&');
export const stripTags = (s) => decodeEntities(String(s ?? '').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
export const pad2 = (n) => String(n).padStart(2, '0');

/** A title turned into a filename-safe slug: "The bloom" -> "the-bloom".
 *
 *  A title written in a script with no ASCII in it — Bengali, Arabic, Chinese —
 *  strips down to nothing, and every block in the book would land on the same
 *  filename. Those fall back to a short hash of the title: still stable across
 *  builds, still unique per block, still safe in a zip and a CSV. */
export const slugify = (s) => {
  const title = String(s ?? '');
  const ascii = title
    .toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (ascii) return ascii;
  if (!title.trim()) return 'untitled';
  return 'b-' + createHash('sha1').update(title.normalize('NFC')).digest('hex').slice(0, 10);
};

/** Read a flag's value: --edition free -> 'free'. Returns null when absent. */
export const flagOf = (argv, name) => {
  const i = argv.indexOf('--' + name);
  return i === -1 ? null : argv[i + 1] ?? null;
};
export const hasFlag = (argv, name) => argv.includes('--' + name);

/* ------------------------------------------------------------- the folder */
export function loadBook(bookDir) {
  if (!bookDir) die('No book folder given. Expected something like books/<slug>.');
  const dir = path.resolve(bookDir);
  const slug = path.basename(dir);
  if (!fs.existsSync(dir)) die(`No such book folder: ${bookDir}`);

  const jsonPath = path.join(dir, 'book.json');
  if (!fs.existsSync(jsonPath)) die(`No book.json in ${bookDir}. Copy one from books/starter/.`);

  let book;
  try {
    book = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  } catch (e) {
    die(`book.json is not valid JSON:\n  ${e.message}`);
  }

  const interiorPath = path.join(dir, book.interior || `${slug}.html`);
  if (!fs.existsSync(interiorPath))
    die(`No interior file at ${path.relative(process.cwd(), interiorPath)}.\n` +
        `That is the file holding your <section class="sheet bb"> pages.\n` +
        `Name it ${slug}.html, or set "interior" in book.json.`);

  return { dir, slug, book, jsonPath, interiorPath, html: fs.readFileSync(interiorPath, 'utf8') };
}

/* ----------------------------------------------- the interior, split into pages
   head = doctype .. <main class="deck">, then one chunk per page, then the tail. */
export function splitInterior(html, interiorPath) {
  /* Comments are blanked (same length, so every offset stays valid) before we look
     for pages: the file's own header comment shows the page markup as an example,
     and that must not be mistaken for a page. */
  const scan = html.replace(/<!--[\s\S]*?-->/g, (m) => ' '.repeat(m.length));
  const OPEN = /<section class="sheet bb[^"]*">/g;
  const opens = [...scan.matchAll(OPEN)];
  if (!opens.length)
    die(`No pages found in ${path.basename(interiorPath)}.\n` +
        `A page is: <section class="sheet bb"> ... </section>`);

  const head = html.slice(0, opens[0].index);
  const closeIdx = scan.lastIndexOf('</section>') + '</section>'.length;
  const tail = html.slice(closeIdx);
  const pageChunks = [];
  for (let i = 0; i < opens.length; i++) {
    const start = opens[i].index;
    const end = i + 1 < opens.length ? opens[i + 1].index : closeIdx;
    pageChunks.push(html.slice(start, end).replace(/\s+$/, ''));
  }

  /* key every page by its title, so book.json can name them */
  const pool = new Map();
  for (const chunk of pageChunks) {
    const m = chunk.match(/<h1 class="title">([\s\S]*?)<\/h1>/);
    if (!m) die('A page has no <h1 class="title">. Every page needs one; it is how book.json finds it.');
    const key = stripTags(m[1]);
    if (pool.has(key)) die(`Two pages are both titled "${key}". Titles have to be unique.`);
    pool.set(key, chunk);
  }
  return { head, tail, pageChunks, pool };
}

/* --------------------------------------------------- the running order
   `editionName` null (or 'full') means the whole book. */
export function resolveOrder(book, pool, editionName, interiorPath, { quiet = false, soft = false } = {}) {
  /* soft: return { error } instead of exiting. For a caller looping over every
     edition, where one edition listing pages nobody has written yet must not
     take the others down with it. */
  const fail = (msg) => { if (soft) return { error: msg }; die(msg); };
  if (!Array.isArray(book.parts) || !book.parts.length)
    die('book.json needs a "parts" array, even if it is one part holding every page.');

  /* "full" means the whole book, unless a book actually defines an edition by
     that name — then it is an edition like any other, and listing it in
     book.json is wiring rather than decoration. */
  const wantsEdition = Boolean(editionName) &&
    (editionName !== 'full' || Boolean((book.editions || {}).full));
  const edition = wantsEdition ? (book.editions || {})[editionName] : null;
  if (wantsEdition && !edition)
    die(`book.json has no edition named "${editionName}".\n` +
        `Add one under "editions", listing the page titles it keeps.`);
  const keep = edition ? new Set(edition) : null;

  const missing = [];
  const parts = [];
  for (const p of book.parts) {
    const titles = (p.blocks || []).filter((t) => !keep || keep.has(t));
    for (const t of titles) if (!pool.has(t)) missing.push(t);
    if (titles.length) parts.push({ ...p, titles });
  }
  if (missing.length)
    return fail(`book.json lists pages that are not in ${path.basename(interiorPath)}:\n` +
        missing.map((t) => `  - ${t}`).join('\n') +
        `\n\nEither write them, or take them out of book.json.`);
  if (!parts.length) return fail('Nothing to build: every part came out empty.');

  if (keep) {
    const unknown = [...keep].filter((t) => !pool.has(t));
    if (unknown.length)
      return fail([
        `the "${editionName}" edition lists ${unknown.length} page(s) that are not written yet:`,
        ...unknown.slice(0, 5).map((t) => `  - ${t}`),
        ...(unknown.length > 5 ? [`  ... and ${unknown.length - 5} more`] : []),
      ].join('\n'));
  }

  const placed = new Set(parts.flatMap((p) => p.titles));
  const orphans = [...pool.keys()].filter((t) => !placed.has(t));
  if (orphans.length && !edition && !quiet)
    console.log(`note: ${orphans.length} page(s) in the interior are not in any part, so they are not in the book: ` +
                orphans.join(', '));

  return { parts, allTitles: parts.flatMap((p) => p.titles), edition: wantsEdition ? editionName : null };
}

/* ------------------------------------------------ what a page is made of
   Pull the printed parts back out of a page's HTML, so a tool that is not
   building a B5 sheet (EPUB, a caption list, an image export) does not have to
   re-parse the markup itself.

   `body` is the page read top to bottom: every drawing and every line of prose
   in the order they are printed. That matters because only the DEFAULT page
   shape keeps its words in one <div class="explain">. The other shapes spread
   them around the picture instead:

     roomy         .explain, three paragraphs and a closer
     roomy steps   .lede, then one .cap under each of three drawings
     roomy figure  .lede, one drawing, .closer
     roomy plate   one drawing, .takeaway

   Reading only .explain, which is what this did until now, meant a steps or
   figure page reached the EPUB as a picture and an action box with nothing
   between them, and only the first of a steps page's three drawings at that.
   `paras` and `svg` are still here, and still mean what they meant, so the
   caption and image exports did not have to change. */
export function readPage(chunk, title) {
  const grab = (re) => { const m = chunk.match(re); return m ? m[1] : null; };

  const imgM = chunk.match(/<figure class="photo">[\s\S]*?<img\s([^>]*)>/);
  const imgAttrs = imgM ? imgM[1] : null;
  const attr = (src, name) => {
    if (!src) return null;
    const m = src.match(new RegExp(name + '="([^"]*)"'));
    return m ? m[1] : null;
  };

  const explainHtml = grab(/<div class="explain">([\s\S]*?)<\/div>\s*<div class="ask">/)
    ?? grab(/<div class="explain">([\s\S]*?)<\/div>\s*<div class="foot">/);

  const textItem = (attrs, html) => ({
    kind: 'text', attrs: attrs || '', html: html.trim(), text: stripTags(html),
  });
  const svgItem = (svg) => ({
    kind: 'diagram', svg, alt: (svg.match(/aria-label="([^"]*)"/) || [])[1] || null,
  });

  /* Everything above the action box is the page's body. Stopping there keeps
     the ask's own <p> out of the prose, on every shape: the plate page puts
     its ask inside .base, but still after the words. */
  const above = chunk.split(/<div class="ask">/)[0];

  let body;
  if (explainHtml !== null) {
    /* The default shape: one drawing, then the explainer. */
    body = [
      ...[...above.matchAll(/<svg[\s\S]*?<\/svg>/g)].map((m) => svgItem(m[0])),
      ...[...explainHtml.matchAll(/<p([^>]*)>([\s\S]*?)<\/p>/g)].map((m) => textItem(m[1], m[2])),
    ];
  } else {
    /* Every other shape, in printed order. A .closer or a .takeaway is the
       page's last word, so it carries class="close" through, the same as the
       default shape's closing paragraph. */
    const token = /<svg[\s\S]*?<\/svg>|<p class="(lede|cap)"[^>]*>([\s\S]*?)<\/p>|<p class="closer"[^>]*>([\s\S]*?)<\/p>|<div class="takeaway">\s*<p[^>]*>([\s\S]*?)<\/p>/g;
    body = [...above.matchAll(token)].map((m) => {
      if (m[0].startsWith('<svg')) return svgItem(m[0]);
      if (m[2] !== undefined) return textItem('', m[2]);
      return textItem(' class="close"', m[3] !== undefined ? m[3] : m[4]);
    });
  }

  const paras = body.filter((b) => b.kind === 'text');
  const svgM = body.find((b) => b.kind === 'diagram');

  return {
    title,
    slug: slugify(title),
    sub: stripTags(grab(/<div class="sub">([\s\S]*?)<\/div>/)),
    pill: stripTags(grab(/<span class="pill">([\s\S]*?)<\/span>/)),
    /* the screen-reader summary the engine puts at the top of every page */
    srSummary: stripTags(grab(/<h2 class="sr">([\s\S]*?)<\/h2>/)),
    /* the classes after "sheet bb": [] for the default, ['roomy','steps'], ['plate'] */
    shape: ((chunk.match(/<section class="sheet bb([^"]*)">/) || [])[1] || '').trim().split(/\s+/).filter(Boolean),
    band: svgM ? 'diagram' : imgM ? 'photo' : 'none',
    svg: svgM ? svgM.svg : null,
    svgAlt: svgM ? svgM.alt : null,
    /* a steps page draws in three strips; an image export wants all of them */
    svgAll: body.filter((b) => b.kind === 'diagram').map((b) => b.svg),
    /* the whole page, drawings and prose, in printed order */
    body,
    photoSrc: attr(imgAttrs, 'src'),
    photoAlt: attr(imgAttrs, 'alt'),
    paras,
    askLabel: stripTags(grab(/<span class="lbl">([\s\S]*?)<\/span>/)),
    askHtml: grab(/<div class="ask">[\s\S]*?<p>([\s\S]*?)<\/p>/),
  };
}
