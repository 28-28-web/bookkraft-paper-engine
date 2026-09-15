/* ==========================================================================
   export-social.mjs  -  one row per block, for whatever schedules your posts
   --------------------------------------------------------------------------
   A diagram book is a year of posts you already drew. This pairs each block's
   image with its one-line hook and writes a list a scheduler can swallow:
   JSON for anything with an API, CSV for Buffer, Publer, Metricool, a sheet.

   The hook is the `- **Social:**` line in books/<slug>/blocks.md. It is
   optional, it is NOT in the book, and it is written for someone scrolling:

       #### Resting meat
       Cooking · photo
       - **What:** heat drives the juices to the middle ...
       - **Band:** photo (steak resting on a board)
       - **Social:** Cutting straight off the pan spills the juice you paid for.
       - **Keyword:** why rest meat before cutting
       - **Audio:** https://example.com/listen/resting-meat

   Usage:
       node engine/tools/export-social.mjs books/<slug>
       node engine/tools/export-social.mjs books/<slug> --edition free
       node engine/tools/export-social.mjs books/<slug> --check
       node engine/tools/export-social.mjs books/<slug> --fallback close
       node engine/tools/export-social.mjs books/<slug> --out-dir some/where

   Flags:
       --edition <name>   only the blocks in that edition ("full" = all)
       --check            exit 1 if any block has no Social line, write nothing
       --fallback close   blocks with no Social line borrow the page's closing
                          sentence (default: leave it empty and say so)
       --bom              write the CSV with a UTF-8 BOM, for Excel
       --layout flat|nested
                          how export-diagrams.mjs was run, so the image columns
                          point at real files. Defaults to book.json's
                          "imageLayout", then flat.
       --out-dir <dir>    default books/<slug>/exports/social

   The optional `- **Keyword:**` line rides along as the `target_keyword`
   column, so the phrase a page was written to answer reaches the post and the
   store metadata without opening a second file.

   Writes: captions.json and captions.csv

   The image columns point at what export-diagrams.mjs makes. Run that too and
   every row is a post: an image, a hook, a link.
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import {
  die, flagOf, hasFlag, loadBook, splitInterior, resolveOrder, readPage, slugify, pad2,
} from './lib/book-model.mjs';
import { readBlocksMd } from './lib/blocks-md.mjs';

/* ---------------------------------------------------------------- arguments */
const argv = process.argv.slice(2);
const bookDir = argv.find((a) => !a.startsWith('--'));
if (!bookDir) {
  console.error('Usage: node engine/tools/export-social.mjs books/<slug> [--edition <name>] [--check] [--fallback close]');
  process.exit(1);
}
const editionName = flagOf(argv, 'edition');
const checkOnly = hasFlag(argv, 'check');
const fallback = flagOf(argv, 'fallback');
const wantBom = hasFlag(argv, 'bom');
const layoutFlag = flagOf(argv, 'layout');
if (fallback && fallback !== 'close')
  die(`--fallback takes "close" (the page's closing line), not "${fallback}".`);

const { dir, slug, book, interiorPath, html } = loadBook(bookDir);
const { pool } = splitInterior(html, interiorPath);
const { parts, allTitles } = resolveOrder(book, pool, editionName, interiorPath, { quiet: true });
const backlog = readBlocksMd(dir);

if (!backlog.path)
  console.log(`note: no blocks.md in ${bookDir}, so there are no Social lines to read.`);

const label = !editionName || editionName === 'full' ? 'full' : editionName;
const outDir = path.resolve(flagOf(argv, 'out-dir') || path.join(dir, 'exports', 'social'));
const imgDir = 'exports/images';       // where export-diagrams.mjs writes, relative to the book
/* Must match how export-diagrams.mjs was told to lay the files out, or every
   image column in the CSV points at a file that is not there. */
const layout = layoutFlag || book.imageLayout || 'flat';
if (!['flat', 'nested'].includes(layout))
  die(`--layout takes "flat" or "nested", not "${layout}".`);
const imagePath = (slug, size) => layout === 'nested'
  ? `${imgDir}/${size}/${slug}.png`
  : `${imgDir}/${slug}-${size}.png`;

/* ------------------------------------------------------------------- rows */
const rows = [];
const missing = [];
const strays = [];
let nth = 0;

for (const p of parts) {
  for (const title of p.titles) {
    nth += 1;
    const page = readPage(pool.get(title), title);
    const entry = backlog.entries.get(title) || null;
    if (backlog.path && !entry) strays.push(title);

    const closing = page.paras.find((par) => /class="close"/.test(par.attrs));
    /* A scaffolded backlog ships the line as "- **Social:** <one-line hook>".
       That placeholder is not a caption: treat anything still wrapped in angle
       brackets as unwritten, so --check keeps telling the truth. */
    const raw = entry?.social || null;
    let caption = raw && /^<.*>$/.test(raw.trim()) ? null : raw;
    let captionFrom = caption ? 'blocks.md' : null;
    if (!caption && fallback === 'close' && closing) {
      caption = closing.text;
      captionFrom = 'page closing line';
    }
    if (!caption) missing.push(title);

    /* Image names are the slug alone, never the running number: a block is the
       6th in the full book and the 2nd in the sampler, but it is one drawing
       and one file. export-diagrams.mjs names them the same way. */
    const base = page.slug;
    rows.push({
      n: nth,
      title,
      slug: page.slug,
      part: p.name,
      category: page.pill || entry?.category || '',
      band: page.band,                                   // diagram | photo | none
      social_caption: caption || '',
      caption_source: captionFrom || '',
      target_keyword: entry?.keyword || '',
      audio_url: entry?.audioUrl || '',
      alt_text: page.band === 'diagram' ? (page.svgAlt || page.srSummary || '')
        : page.band === 'photo' ? (page.photoAlt || '') : '',
      subtitle: page.sub || '',
      closing_line: closing ? closing.text : '',
      action: entry?.action || (page.askHtml || '').replace(/<[^>]*>/g, '').trim(),
      image_square: imagePath(base, 'square'),
      /* export-diagrams.mjs makes no landscape for a plate: too tall for 1200x630 */
      image_landscape: page.shape.includes('plate') ? '' : imagePath(base, 'landscape'),
      image_book: imagePath(base, 'book'),
      book_title: book.title || slug,
      brand: book.brand || '',
      edition: label,
    });
  }
}

/* ------------------------------------------------------------------ report */
console.log(`${rows.length} block${rows.length === 1 ? '' : 's'} [${label} edition]` +
            `, ${rows.length - missing.length} with a caption`);
for (const t of strays)
  console.log(`  note: "${t}" is in the book but has no entry in blocks.md`);
if (missing.length) {
  console.log(`  ${missing.length} block(s) have no "- **Social:**" line in blocks.md:`);
  for (const t of missing) console.log(`    - ${t}`);
  console.log('  Add one to each, or pass --fallback close to borrow the page\'s closing sentence.');
}

if (checkOnly) {
  if (missing.length) {
    console.log('\nNOT READY. Every block needs a Social line.');
    process.exit(1);
  }
  console.log('\nEvery block has a caption ✓');
  process.exit(0);
}

/* ------------------------------------------------------------------ write */
const COLUMNS = [
  'n', 'title', 'slug', 'part', 'category', 'band',
  'social_caption', 'caption_source', 'target_keyword', 'audio_url', 'alt_text',
  'subtitle', 'closing_line', 'action',
  'image_square', 'image_landscape', 'image_book', 'book_title', 'brand', 'edition',
];

/* RFC 4180: quote everything, double the quotes inside, CRLF between rows. A
   caption with a comma in it is the normal case, not the edge case. */
const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const csv = [COLUMNS.join(','), ...rows.map((r) => COLUMNS.map((c) => csvCell(r[c])).join(','))]
  .join('\r\n') + '\r\n';

fs.mkdirSync(outDir, { recursive: true });
const jsonPath = path.join(outDir, `captions${label === 'full' ? '' : '-' + label}.json`);
const csvPath = path.join(outDir, `captions${label === 'full' ? '' : '-' + label}.csv`);

fs.writeFileSync(jsonPath, JSON.stringify({
  book: {
    title: book.title || slug,
    subtitle: book.subtitle || '',
    author: book.author || '',
    brand: book.brand || '',
    edition: label,
    blocks: rows.length,
  },
  generated: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
  images: `paths are relative to ${path.relative(process.cwd(), dir).replace(/\\/g, '/')}/ and are written by export-diagrams.mjs`,
  posts: rows,
}, null, 2) + '\n');
fs.writeFileSync(csvPath, (wantBom ? '﻿' : '') + csv, 'utf8');

const rel = (p) => path.relative(process.cwd(), p).replace(/\\/g, '/');
console.log(`\nwrote ${rel(jsonPath)}`);
console.log(`wrote ${rel(csvPath)}`);
console.log(`\nNext: node engine/tools/export-diagrams.mjs ${bookDir.replace(/\\/g, '/')}`);
