/* ==========================================================================
   export-epub.mjs  -  the same blocks, as a reflowable EPUB 3
   --------------------------------------------------------------------------
   The PDF is the book at a fixed B5 trim. This is the same book for a store
   that reflows: KDP, Google Play Books, Apple Books, Kobo.

   One block becomes one XHTML file, so every block starts on a fresh screen
   (and `page-break-before:always` says so again, for readers that paginate a
   single spine item). A block carries a heading, its diagram or photo at 80%
   of the reading width, its two or three short paragraphs, and the action box.

   Usage:
       node engine/tools/export-epub.mjs books/<slug>
       node engine/tools/export-epub.mjs books/<slug> --edition free
       node engine/tools/export-epub.mjs books/<slug> --all
       node engine/tools/export-epub.mjs books/<slug> --svg png --scale 2
       node engine/tools/export-epub.mjs books/<slug> --out somewhere.epub
       node engine/tools/export-epub.mjs books/<slug> --clean --no-listen --out kdp.epub

   Flags:
       --edition <name>   an edition listed in book.json ("full" = everything)
       --all              build "full" plus every edition in book.json
       --svg inline|png   diagrams as inline SVG (default: sharp, tiny, text)
                          or rasterised PNG (safest on old Kindle firmware)
       --scale <n>        raster scale for --svg png (default 2)
       --out <file>       write one edition somewhere else
       --clean            store-safe front matter: no brand line, no copyright
                          "lines" (the built-with URL), publisher = book.json
                          "imprint". For the KDP eBook.
       --no-listen        leave out the per-page "Listen to this page" links

   Reads:  books/<slug>/book.json, the interior, and books/<slug>/images/*
   Writes: books/<slug>/exports/epub/<slug>[-<edition>].epub

   Every image gets alt text or the export FAILS. That is deliberate: KDP,
   Apple and the EU Accessibility Act all want it, and a diagram book with no
   alt text is unreadable to a screen reader.

   Validate what comes out:
       node engine/tools/check-epub.mjs books/<slug>/exports/epub/<slug>.epub
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  die, esc, escAttr, stripTags, pad2, flagOf, hasFlag,
  loadBook, splitInterior, resolveOrder, readPage, slugify,
} from './lib/book-model.mjs';
import { Zip } from './lib/zip.mjs';
import { readBlocksMd } from './lib/blocks-md.mjs';

/* ---------------------------------------------------------------- arguments */
const argv = process.argv.slice(2);
const bookDir = argv.find((a) => !a.startsWith('--'));
if (!bookDir) {
  console.error('Usage: node engine/tools/export-epub.mjs books/<slug> [--edition <name>|--all] [--svg inline|png] [--out <file>]');
  process.exit(1);
}
const svgMode = (flagOf(argv, 'svg') || 'inline').toLowerCase();
if (!['inline', 'png'].includes(svgMode)) die(`--svg takes "inline" or "png", not "${svgMode}".`);
const scale = Number(flagOf(argv, 'scale') || 2);
/* Fewer colours, smaller file. KDP re-encodes the images during conversion and
   charges delivery on what comes out, so this is worth tuning per book. */
const colours = Number(flagOf(argv, 'colours') || 128);
const outFlag = flagOf(argv, 'out');
const buildAll = hasFlag(argv, 'all');
const editionFlag = flagOf(argv, 'edition');
const clean = hasFlag(argv, 'clean');
if (buildAll && outFlag) die('--all writes one file per edition, so it cannot take --out.');

const { dir, slug, book, interiorPath, html } = loadBook(bookDir);
const { pool } = splitInterior(html, interiorPath);
/* The print edition puts a QR code in the footer for a block that has an audio
   URL. A QR code on a screen is useless, so the EPUB gets the same link as
   something you can tap. Same field, same rule: no URL, nothing rendered. */
const backlog = readBlocksMd(dir);
/* Same switch as the print build: URLs can be written long before the pages
   they point at exist. */
/* --no-listen drops them from this EPUB only; print keeps its QR codes. */
const audioLive = book.audioLive !== false && !hasFlag(argv, 'no-listen');
const brand = clean ? null : book.brand;

/* No --edition means the whole book, which is NOT the same as asking for an
   edition named "full": a book may define one, listing pages it has not
   written yet, and a plain export must not be held to that list. */
const editions = buildAll
  ? [...new Set(['full', ...Object.keys(book.editions || {})])]
  : [editionFlag || null];

/* -------------------------------------------------------------- XML helpers */
/* XHTML is XML: only five named entities are legal, and every void element has
   to close itself. The interior is hand-written HTML, so both get fixed here
   rather than in the author's file. */
const NAMED = {
  nbsp: 160, ensp: 8194, emsp: 8195, thinsp: 8201, shy: 173,
  ndash: 8211, mdash: 8212, hellip: 8230, bull: 8226, middot: 183,
  lsquo: 8216, rsquo: 8217, sbquo: 8218, ldquo: 8220, rdquo: 8221, bdquo: 8222,
  laquo: 171, raquo: 187, times: 215, divide: 247, minus: 8722, deg: 176,
  copy: 169, reg: 174, trade: 8482, euro: 8364, pound: 163, yen: 165, cent: 162,
  larr: 8592, uarr: 8593, rarr: 8594, darr: 8595, harr: 8596, dagger: 8224,
  frac12: 189, frac14: 188, frac34: 190, sup2: 178, sup3: 179, plusmn: 177,
  le: 8804, ge: 8805, ne: 8800, asymp: 8776, infin: 8734, prime: 8242, Prime: 8243,
  eacute: 233, egrave: 232, agrave: 224, ccedil: 231, uuml: 252, ouml: 246, auml: 228,
};
const VOID = ['br', 'hr', 'img', 'input', 'meta', 'link', 'source', 'col', 'area', 'base', 'wbr'];
const unknownEntities = new Set();

function toXhtml(fragment) {
  let s = String(fragment ?? '');
  s = s.replace(/&([a-zA-Z][a-zA-Z0-9]*);/g, (m, name) => {
    if (['amp', 'lt', 'gt', 'quot', 'apos'].includes(name)) return m;
    if (NAMED[name] != null) return `&#${NAMED[name]};`;
    unknownEntities.add(name);
    return m;
  });
  for (const tag of VOID) {
    s = s.replace(new RegExp(`<${tag}\\b([^>]*?)\\s*/?>`, 'gi'), (m, attrs) =>
      `<${tag}${attrs.replace(/\s+$/, '')}/>`);
  }
  return s;
}

/* ------------------------------------------------------------ the stylesheet
   Reflowable: no fixed widths, no fixed page. Percentages only, because a
   Kindle, a phone and a 27-inch Books window are all "the page" here. */
const CSS = `@charset "utf-8";

/* ==========================================================================
   A paper-engine book, reflowed.
   One block per file. Sizes are relative, so the reader's font choice wins.
   ========================================================================== */

html { font-size: 100%; }
body {
  margin: 0 4%;
  padding: 0;
  font-family: serif;
  line-height: 1.5;
  text-align: left;
  widows: 2; orphans: 2;
}

/* Every block opens a page, in a reader that paginates and in one that does
   not. The separate spine file does most of the work; this backs it up. */
section.block {
  page-break-before: always;
  break-before: page;
}
section.block:first-of-type { page-break-before: avoid; break-before: avoid; }

.kicker {
  font-family: sans-serif;
  font-size: 0.72em;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #5B6472;
  margin: 0 0 0.4em;
  /* the label belongs to the title: never leave it alone at a page end */
  page-break-after: avoid;
  break-after: avoid;
}
h1.title {
  font-family: sans-serif;
  font-size: 1.7em;
  line-height: 1.15;
  font-weight: bold;
  margin: 0 0 0.15em;
  page-break-after: avoid;
  break-after: avoid;
}
p.sub {
  font-family: sans-serif;
  font-size: 1em;
  color: #5B6472;
  margin: 0 0 1em;
  page-break-after: avoid;
  break-after: avoid;
}
hr.rule { border: 0; border-top: 1px solid #E7E9EF; margin: 1em 0; height: 0; }

/* The band. 80% of the reading width, centred, per the KDP image guideline —
   big enough to read a label on a phone, small enough to leave the text room. */
figure.band {
  margin: 1.1em auto;
  padding: 0;
  width: 80%;
  max-width: 80%;
  text-align: center;
  page-break-inside: avoid;
  break-inside: avoid;
}
/* On a phone, 80% of a narrow column shrinks an 11px diagram label to nothing.
   The band takes the full measure there; the 80% is for a real page. */
@media (max-width: 30em) {
  figure.band { width: 100%; max-width: 100%; }
}
figure.band svg,
figure.band img {
  width: 100%;
  max-width: 100%;
  height: auto;
}
figcaption {
  font-family: sans-serif;
  font-size: 0.75em;
  color: #5B6472;
  margin-top: 0.5em;
  text-align: center;
}

.explain p { margin: 0 0 0.7em; text-indent: 0; }
.explain p.close { font-style: italic; }
.explain .bad { color: #B91C1C; }
.explain .good { color: #0F766E; }
.explain .hl { font-weight: bold; }

aside.ask {
  margin: 1.2em 0 0;
  padding: 0.8em 1em;
  border-left: 3px solid #6366F1;
  background: #F5F5FA;
}
aside.ask .lbl {
  font-family: sans-serif;
  font-size: 0.7em;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #4F46E5;
  margin: 0 0 0.35em;
  font-weight: bold;
  /* the box may now split across pages, but its label stays with its text */
  page-break-after: avoid;
  break-after: avoid;
}
aside.ask p { margin: 0; }

/* The audio link, for a block whose blocks.md entry carries an Audio URL. The
   printed book puts a QR code here instead; a reader on a screen can just tap. */
p.listen { margin: 1em 0 0; font-family: sans-serif; font-size: 0.85em; }
p.listen a { color: #4F46E5; text-decoration: underline; }

/* ---- front matter ---- */
.cover-image { margin: 0; padding: 0; text-align: center; }
.cover-image img { max-width: 100%; height: auto; }
.title-page { text-align: left; margin-top: 15%; }
.title-page h1 { font-family: sans-serif; font-size: 2.4em; line-height: 1.1; margin: 0 0 0.3em; }
.title-page .sub { font-size: 1.15em; color: #5B6472; margin: 0 0 2em; }
.title-page .author { font-family: sans-serif; font-size: 1.1em; font-weight: bold; margin: 0; }
.title-page .meta { font-size: 0.85em; color: #5B6472; margin: 0.4em 0 0; }
.colophon p { font-size: 0.85em; color: #5B6472; margin: 0 0 0.6em; }

/* ---- part divider ---- */
.part { margin-top: 20%; }
.part .eyebrow { font-family: sans-serif; font-size: 0.75em; letter-spacing: 0.14em;
  text-transform: uppercase; color: #4F46E5; margin: 0; }
.part h1 { font-family: sans-serif; font-size: 2em; line-height: 1.1; margin: 0.2em 0 0.4em; }
.part .why { color: #5B6472; margin: 0 0 1.2em; }
/* The numbers are in the text ("01. Manuscript hygiene"), so the list must not
   add its own. An <ol> made Kindle Previewer show "1. 01. Manuscript hygiene". */
.part ul { list-style: none; padding-left: 0; margin: 0; }
.part li { margin: 0.25em 0; }

/* ---- nav ---- */
nav[epub|type~='toc'] ol { list-style: none; padding-left: 0; }
nav ol ol { padding-left: 1.1em; }
nav li { margin: 0.3em 0; }
`;

/* ----------------------------------------------------------- one XHTML file */
const xhtml = (title, bodyInner, { lang, extraHead = '' }) =>
  `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${escAttr(lang)}" lang="${escAttr(lang)}">
<head>
  <meta charset="utf-8"/>
  <title>${esc(title)}</title>
  <link rel="stylesheet" type="text/css" href="../css/book.css"/>${extraHead}
</head>
<body>
${bodyInner}
</body>
</html>
`;

/* An SVG that is going into XHTML: it must be XML, it must carry its own
   accessible name, and it must not carry a pixel width that fights the 80%. */
function svgForEpub(svg, altText, idPrefix) {
  let s = toXhtml(svg);
  /* the figure's 80% decides the width — but only touch the root tag, never a
     child <rect width=...> */
  s = s.replace(/^<svg[^>]*>/, (tag) => tag.replace(/\s(width|height)="[^"]*"/g, ''));
  if (!/xmlns=/.test(s)) s = s.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  if (!/\brole="img"/.test(s)) s = s.replace('<svg ', '<svg role="img" ');
  /* ids are file-local, but two diagrams in one book sharing "ar" or "cs" is
     asking for trouble the day someone concatenates them. Namespace them. */
  const ids = [...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  for (const id of new Set(ids)) {
    const safe = `${idPrefix}-${id}`;
    s = s.split(`id="${id}"`).join(`id="${safe}"`);
    s = s.split(`url(#${id})`).join(`url(#${safe})`);
  }
  /* a <title> child is what an older reader announces; aria-label is what a
     modern one uses. Give it both. */
  if (!/<title[\s>]/.test(s)) {
    s = s.replace(/^(<svg[^>]*>)/, `$1<title>${esc(altText)}</title>`);
  }
  return s;
}

/* --------------------------------------------------------- build one edition */
function buildEdition(editionName) {
  const resolved = resolveOrder(book, pool, editionName, interiorPath, { quiet: true, soft: buildAll });
  if (resolved.error) return { skipped: resolved.error };
  const { parts, allTitles } = resolved;
  const lang = book.language || (html.match(/<html[^>]*\blang="([^"]+)"/) || [])[1] || 'en';
  const isFull = !editionName || editionName === 'full';
  const label = isFull ? 'full' : editionName;

  const files = new Map();   // zip path -> contents, in the order they are added
  const manifest = [];   // {id, href, type, props}
  const spine = [];      // ids, in reading order
  const navParts = [];   // for nav.xhtml + toc.ncx
  const images = new Map();  // zip path -> Buffer
  const warn = [];

  const addImage = (absPath, zipName) => {
    if (!fs.existsSync(absPath)) die(`A page points at an image that is not there:\n  ${absPath}`);
    images.set(`OEBPS/images/${zipName}`, fs.readFileSync(absPath));
    return `../images/${zipName}`;
  };
  const mediaType = (f) => ({
    '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
    '.gif': 'image/gif', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  })[path.extname(f).toLowerCase()] || 'application/octet-stream';

  /* ---- front matter ------------------------------------------------------ */
  const coverFile = ['cover.jpg', 'cover.jpeg', 'cover.png']
    .map((f) => path.join(dir, f)).find((f) => fs.existsSync(f));
  if (coverFile) {
    const zipName = 'cover' + path.extname(coverFile).toLowerCase();
    images.set(`OEBPS/images/${zipName}`, fs.readFileSync(coverFile));
    manifest.push({ id: 'cover-image', href: `images/${zipName}`, type: mediaType(zipName), props: 'cover-image' });
    /* epub:type carries the semantics here. There is no "doc-cover" or
       "doc-tit1" in DPUB-ARIA, and epubcheck rejects an invalid role. */
    const body = `<section epub:type="cover">
  <figure class="cover-image">
    <img src="../images/${zipName}" alt="${escAttr(`${book.title || slug} — cover`)}"/>
  </figure>
</section>`;
    files.set('OEBPS/text/cover.xhtml', xhtml('Cover', body, { lang }));
    manifest.push({ id: 'cover', href: 'text/cover.xhtml', type: 'application/xhtml+xml' });
    spine.push('cover');
  }

  const titleBody = `<section epub:type="titlepage">
  <div class="title-page">
    <h1>${esc(book.title || slug)}</h1>
    ${book.subtitle ? `<p class="sub">${esc(book.subtitle)}</p>` : ''}
    <p class="author">${esc(book.author || '')}</p>
    <p class="meta">${esc([book.editionLabel, isFull ? null : `${label} edition`, brand]
      .filter(Boolean).join(' · '))}</p>
  </div>
</section>`;
  files.set('OEBPS/text/title.xhtml', xhtml(book.title || slug, titleBody, { lang }));
  manifest.push({ id: 'titlepage', href: 'text/title.xhtml', type: 'application/xhtml+xml' });
  spine.push('titlepage');

  const cp = book.copyright || {};
  const copyBody = `<section epub:type="copyright-page" role="doc-colophon">
  <div class="colophon">
    <h1 class="title">${esc(book.title || slug)}</h1>
    ${(clean ? [] : cp.lines || []).map((l) => `<p>${esc(l)}</p>`).join('\n    ')}
    <p>${esc(cp.rights || `© ${cp.year || new Date().getFullYear()} ${book.author || ''}. All rights reserved.`)}</p>
    <p>${esc([book.editionLabel || 'Edition 1.0', brand].filter(Boolean).join(' · '))}</p>
  </div>
</section>`;
  files.set('OEBPS/text/copyright.xhtml', xhtml('Copyright', copyBody, { lang }));
  manifest.push({ id: 'copyright', href: 'text/copyright.xhtml', type: 'application/xhtml+xml' });
  spine.push('copyright');

  /* nav.xhtml sits in the spine too, so a reader that has no contents button
     still has a contents page. */
  manifest.push({ id: 'nav', href: 'nav.xhtml', type: 'application/xhtml+xml', props: 'nav' });
  spine.push('nav');

  /* ---- the blocks -------------------------------------------------------- */
  const rasterJobs = [];
  let nth = 0;

  parts.forEach((p, pi) => {
    const partId = `part${pad2(pi + 1)}`;
    const partHref = `text/${partId}.xhtml`;
    const items = p.titles.map((t, i) =>
      `<li>${book.numbered !== false ? `${pad2(i + 1)}. ` : ''}${esc(t)}</li>`).join('\n      ');
    const partBody = `<section epub:type="part" role="doc-part">
  <div class="part">
    ${p.eyebrow ? `<p class="eyebrow">${esc(p.eyebrow)}</p>` : ''}
    <h1>${esc(p.name)}</h1>
    ${p.why ? `<p class="why">${esc(p.why)}</p>` : ''}
    <ul>
      ${items}
    </ul>
  </div>
</section>`;
    files.set(`OEBPS/${partHref}`, xhtml(p.name, partBody, { lang }));
    manifest.push({ id: partId, href: partHref, type: 'application/xhtml+xml' });
    spine.push(partId);

    const children = [];
    p.titles.forEach((title) => {
      nth += 1;
      const page = readPage(pool.get(title), title);
      const id = `b${pad2(nth)}-${page.slug}`.slice(0, 60);
      const href = `text/${id}.xhtml`;

      /* --- the page, drawing by drawing and line by line ---------------
         In printed order, because a steps page means nothing shuffled: the
         caption under drawing two explains drawing two. A photo band is still
         its own thing, above the words. */
      let band = '';
      if (page.band === 'photo') {
        if (!page.photoAlt)
          die(`"${title}" has a photo with no alt="". Every image in the EPUB needs alt text.`);
        const abs = path.resolve(dir, page.photoSrc);
        const zipName = `${id}${path.extname(page.photoSrc).toLowerCase()}`;
        const src = addImage(abs, zipName);
        band = `<figure class="band">
    <img src="${src}" alt="${escAttr(page.photoAlt)}"/>
  </figure>`;
      } else if (page.band === 'none') {
        warn.push(`"${title}" has no diagram and no photo.`);
      }

      let nDiagram = 0;
      const paras = page.body.map((item) => {
        if (item.kind === 'text') {
          const cls = /class="close"/.test(item.attrs) ? ' class="close"' : '';
          return `    <p${cls}>${toXhtml(item.html)}</p>`;
        }
        nDiagram += 1;
        /* The page summary can stand in for the first drawing's alt text, the
           way it always has. A second or third drawing has to carry its own:
           there is one summary and it cannot describe three pictures. */
        const alt = item.alt || (nDiagram === 1 ? page.srSummary : null);
        if (!alt)
          die(`"${title}" has a diagram with no alt text (drawing ${nDiagram} on that page).\n` +
              `Add aria-label="Diagram: ..." to its <svg> (or an <h2 class="sr"> summary to the page).\n` +
              `Every image in the EPUB needs one — stores check, and readers need it.`);
        const suffix = nDiagram === 1 ? '' : `-${nDiagram}`;
        if (svgMode === 'png') {
          const pngName = `${id}${suffix}.png`;
          rasterJobs.push({ svg: item.svg, out: `OEBPS/images/${pngName}`, title });
          /* declared now, drawn later: the manifest is written before the
             browser runs, and an undeclared resource is an epubcheck error. */
          manifest.push({ id: `img-${id}${suffix}`, href: `images/${pngName}`, type: 'image/png' });
          return `    <figure class="band">
    <img src="../images/${pngName}" alt="${escAttr(alt)}"/>
  </figure>`;
        }
        return `    <figure class="band">
    ${svgForEpub(item.svg, alt, `${id}${suffix}`)}
  </figure>`;
      }).join('\n');

      const body = `<section class="block" epub:type="chapter" role="doc-chapter" id="${id}">
  ${page.pill ? `<p class="kicker">${esc(page.pill)}</p>` : ''}
  <h1 class="title">${esc(title)}</h1>
  ${page.sub ? `<p class="sub">${esc(page.sub)}</p>` : ''}
  ${band}
  <div class="explain">
${paras}
  </div>
  ${page.askHtml ? `<aside class="ask" epub:type="tip">
    <p class="lbl">${esc(page.askLabel || 'Do this')}</p>
    <p>${toXhtml(page.askHtml)}</p>
  </aside>` : ''}${(() => {
    const raw = audioLive ? backlog.entries.get(title)?.audioUrl : null;
    if (!raw) return '';
    const href = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
    return `
  <p class="listen"><a href="${escAttr(href)}">` +
      `<span aria-hidden="true">&#128266;</span> ${esc(book.audioLabel || 'Listen to this page')}</a></p>`;
  })()}
</section>`;

      files.set(`OEBPS/${href}`, xhtml(title, body, { lang }));
      /* A content document that holds inline SVG has to say so in the manifest,
         or epubcheck raises OPF-014 on every one of them. */
      manifest.push({
        id, href, type: 'application/xhtml+xml',
        props: /<svg[\s>]/.test(body) ? 'svg' : undefined,
      });
      spine.push(id);
      children.push({ id, href, title });
    });

    navParts.push({ id: partId, href: partHref, name: p.name, children });
  });

  /* ---- nav.xhtml + toc.ncx ---------------------------------------------- */
  const navList = navParts.map((p) => `      <li>
        <a href="${p.href}">${esc(p.name)}</a>
        <ol>
${p.children.map((c) => `          <li><a href="${c.href}">${esc(c.title)}</a></li>`).join('\n')}
        </ol>
      </li>`).join('\n');

  const navBody = `<nav epub:type="toc" role="doc-toc" id="toc">
    <h1>Contents</h1>
    <ol>
${navList}
    </ol>
  </nav>
  <nav epub:type="landmarks" hidden="hidden">
    <h2>Guide</h2>
    <ol>
      ${coverFile ? '<li><a epub:type="cover" href="text/cover.xhtml">Cover</a></li>' : ''}
      <li><a epub:type="titlepage" href="text/title.xhtml">Title page</a></li>
      <li><a epub:type="bodymatter" href="${navParts[0].href}">Start of content</a></li>
    </ol>
  </nav>`;
  /* nav.xhtml lives one level up from text/, so its stylesheet link differs. */
  files.set('OEBPS/nav.xhtml', xhtml('Contents', navBody, { lang })
    .replace('href="../css/book.css"', 'href="css/book.css"'));

  let playOrder = 0;
  const ncxPoints = navParts.map((p) => {
    playOrder += 1;
    const partOrder = playOrder;      // fixed BEFORE the children bump it
    const kids = p.children.map((c) => {
      playOrder += 1;
      return `      <navPoint id="nav-${c.id}" playOrder="${playOrder}">
        <navLabel><text>${esc(c.title)}</text></navLabel>
        <content src="${c.href}"/>
      </navPoint>`;
    }).join('\n');
    return `    <navPoint id="nav-${p.id}" playOrder="${partOrder}">
      <navLabel><text>${esc(p.name)}</text></navLabel>
      <content src="${p.href}"/>
${kids}
    </navPoint>`;
  }).join('\n');

  /* A stable id: the same book and the same edition give the same uuid every
     build, so a store sees an update, not a new title. */
  const seed = `paper-engine:${slug}:${label}`;
  const h = crypto.createHash('sha1').update(seed).digest();
  const bytes = Buffer.from(h.subarray(0, 16));
  bytes[6] = (bytes[6] & 0x0f) | 0x50;      // version 5
  bytes[8] = (bytes[8] & 0x3f) | 0x80;      // variant
  const hex = bytes.toString('hex');
  const uuid = book.identifier ||
    `urn:uuid:${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;

  files.set('OEBPS/toc.ncx', `<?xml version="1.0" encoding="utf-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1" xml:lang="${escAttr(lang)}">
  <head>
    <meta name="dtb:uid" content="${escAttr(uuid)}"/>
    <meta name="dtb:depth" content="2"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>${esc(book.title || slug)}</text></docTitle>
  <navMap>
${ncxPoints}
  </navMap>
</ncx>
`);
  manifest.push({ id: 'ncx', href: 'toc.ncx', type: 'application/x-dtbncx+xml' });

  /* ---- the OPF ----------------------------------------------------------- */
  const modified = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const titleForStore = isFull ? (book.title || slug) : `${book.title || slug} (${label} edition)`;

  const manifestXml = manifest.map((m) =>
    `    <item id="${escAttr(m.id)}" href="${escAttr(m.href)}" media-type="${escAttr(m.type)}"` +
    `${m.props ? ` properties="${escAttr(m.props)}"` : ''}/>`).join('\n');
  const spineXml = spine.map((id) => `    <itemref idref="${escAttr(id)}"/>`).join('\n');

  const opf = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id" xml:lang="${escAttr(lang)}">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="pub-id">${esc(uuid)}</dc:identifier>
    <dc:title id="t1">${esc(titleForStore)}</dc:title>
    <meta refines="#t1" property="title-type">main</meta>
    ${book.subtitle ? `<dc:description>${esc(book.subtitle)}</dc:description>` : ''}
    <dc:language>${esc(lang)}</dc:language>
    <dc:creator id="author">${esc(book.author || '')}</dc:creator>
    <meta refines="#author" property="role" scheme="marc:relators">aut</meta>
    <meta refines="#author" property="file-as">${esc(book.author || '')}</meta>
    ${(clean ? book.imprint : book.brand) ? `<dc:publisher>${esc(clean ? book.imprint : book.brand)}</dc:publisher>` : ''}
    <dc:date>${esc(String((book.copyright || {}).year || new Date().getFullYear()))}-01-01</dc:date>
    <dc:rights>${esc((book.copyright || {}).rights || '')}</dc:rights>
    <meta property="dcterms:modified">${modified}</meta>
    <meta property="schema:accessMode">textual</meta>
    <meta property="schema:accessMode">visual</meta>
    <meta property="schema:accessModeSufficient">textual</meta>
    <meta property="schema:accessibilityFeature">structuralNavigation</meta>
    <meta property="schema:accessibilityFeature">alternativeText</meta>
    <meta property="schema:accessibilityFeature">readingOrder</meta>
    <meta property="schema:accessibilityHazard">none</meta>
    <meta property="schema:accessibilitySummary">Every diagram and photograph carries a text alternative. Reading order is linear, one concept per section.</meta>
${coverFile ? '    <meta name="cover" content="cover-image"/>' : ''}
  </metadata>
  <manifest>
    <item id="css" href="css/book.css" media-type="text/css"/>
${manifestXml}
${[...images.keys()].map((k) => {
    const rel = k.replace(/^OEBPS\//, '');
    const id = 'img-' + slugify(path.basename(rel, path.extname(rel)));
    return manifest.some((m) => m.href === rel)
      ? null
      : `    <item id="${escAttr(id)}" href="${escAttr(rel)}" media-type="${escAttr(mediaType(rel))}"/>`;
  }).filter(Boolean).join('\n')}
  </manifest>
  <spine toc="ncx">
${spineXml}
  </spine>
</package>
`;

  return { files, opf, images, rasterJobs, allTitles, parts, label, isFull, warn, uuid };
}

/* --------------------------------------------------------------- write it out */
for (const editionName of editions) {
  const built = buildEdition(editionName);
  if (built.skipped) {
    console.log(`skipped ${editionName === null ? 'the whole book' : `the "${editionName}" edition`}: ${built.skipped}`);
    continue;
  }
  const { files, opf, images, rasterJobs, allTitles, parts, label, isFull, warn } = built;

  /* Rasterise the diagrams, if that is what was asked for. Done here, after the
     XHTML is written, so one browser covers the whole edition. */
  if (rasterJobs.length) {
    const { withRenderer } = await import('./lib/render-svg.mjs');
    const tmp = fs.mkdtempSync(path.join(dir, '.epub-raster-'));
    try {
      const sharp = (await import('sharp')).default;
      await withRenderer(async (shot) => {
        for (const job of rasterJobs) {
          const file = path.join(tmp, path.basename(job.out));
          /* Each drawing keeps its own shape: a plate is 592x700, a steps strip
             592x100. A fixed canvas letterboxed the tall ones and spent the
             pixels on white. */
          const [, , vbW, vbH] = (job.svg.match(/viewBox="([^"]+)"/)?.[1] || '0 0 592 700')
            .trim().split(/[\s,]+/).map(Number);
          await shot({
            svg: job.svg, out: file, background: '#FFFFFF', padding: 8,
            width: Math.round(vbW * scale), height: Math.round(vbH * scale),
          });
          /* Flat vector art in 24-bit PNG is what made the delivered file huge.
             A 128-colour palette is visually identical here and ~10x smaller.
             KDP charges delivery by the megabyte, so this is the whole point. */
          images.set(job.out, await sharp(file)
            .png({ palette: true, colours, dither: 0, compressionLevel: 9, effort: 10 })
            .toBuffer());
        }
      }, { quiet: true });
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }

  /* mimetype FIRST and STORED, then the container, then everything else. */
  const out = new Zip();
  out.add('mimetype', 'application/epub+zip', { store: true });
  out.add('META-INF/container.xml', `<?xml version="1.0" encoding="utf-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>
`);
  out.add('OEBPS/content.opf', opf);
  /* A rasterised diagram cannot be zoomed into the way an SVG can, so its
     labels have to be readable at the width they land. Kindle ignores the
     max-width media query above, which left the band at 80% on a phone. */
  out.add('OEBPS/css/book.css', svgMode === 'png'
    ? `${CSS}\nfigure.band { width: 100%; max-width: 100%; }\n`
    : CSS);
  for (const [name, buf] of images) out.add(name, buf);
  for (const [name, body] of files) out.add(name, body);

  const outPath = path.resolve(outFlag ||
    path.join(dir, 'exports', 'epub', `${slug}${isFull ? '' : '-' + label}.epub`));
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, out.toBuffer());

  const rel = path.relative(process.cwd(), outPath).replace(/\\/g, '/');
  const kb = (fs.statSync(outPath).size / 1024).toFixed(0);
  console.log(`wrote ${rel}  (${kb} KB)`);
  console.log(`  ${allTitles.length} block${allTitles.length === 1 ? '' : 's'} in ${parts.length} part${parts.length === 1 ? '' : 's'}` +
              `, diagrams ${svgMode === 'png' ? `as PNG @${scale}x` : 'as inline SVG'}` +
              `  [${label} edition]`);
  for (const w of warn) console.log(`  note: ${w}`);
}

if (unknownEntities.size)
  console.log(`\nnote: HTML entities I did not recognise, left as-is (check them):\n  ` +
              [...unknownEntities].map((e) => '&' + e + ';').join(', '));

console.log(`\nNext: node engine/tools/check-epub.mjs ${path.join(bookDir, 'exports/epub').replace(/\\/g, '/')}/*.epub`);
