/* ==========================================================================
   review-shots.mjs  -  the review folder, filed by batch
   --------------------------------------------------------------------------
   shot.mjs writes page1.png, page2.png, ... in page order, which includes the
   cover, the copyright page and the contents. That is the wrong shape for
   reviewing written blocks: the pages shift every time a front-matter page is
   added, and five blocks written together end up scattered.

   This writes one PNG per BLOCK instead, named and filed by the block's own
   number, in batches of five:

       review/batch-01/01-manuscript-hygiene-DEFAULT.png
       review/batch-02/06-drop-caps-DEFAULT.png
       ...
       review/batch-12/60-google-docs-STEPS.png

   The number comes from the page's own "No. N" eyebrow, so it does not move
   when front matter does. The suffix is the page shape (DEFAULT, STEPS or
   FIGURE), which is the first thing to check in a review.

   Usage:  node engine/tools/review-shots.mjs <book.html> [options]

           --blocks <a-b>   only re-shoot blocks a to b (default: all)
           --out <dir>      review folder (default: review/)
           --clean          empty the whole review folder first

   Without --blocks it refreshes everything. With it, only the batch folders
   that hold those blocks are rewritten, so a five-block batch costs one
   command and leaves the rest alone.
   ========================================================================== */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const argv = process.argv.slice(2);
const input = argv[0];
if (!input || input.startsWith('--')) {
  console.error('Usage: node engine/tools/review-shots.mjs <book.html> [--blocks a-b] [--out dir] [--clean]');
  process.exit(1);
}
const flag = (name, fallback) => {
  const i = argv.indexOf('--' + name);
  return i === -1 ? fallback : argv[i + 1];
};
const outRoot = path.resolve(flag('out', 'review'));
const clean = argv.includes('--clean');

let range = null;
const blocks = flag('blocks', null);
if (blocks) {
  const m = /^(\d+)(?:-(\d+))?$/.exec(blocks);
  if (!m) {
    console.error(`--blocks wants a number or a range like 56-60, not "${blocks}"`);
    process.exit(1);
  }
  range = [Number(m[1]), Number(m[2] || m[1])];
}

const slug = (t) =>
  t.normalize('NFKD').replace(/[̀-ͯ]/g, '')
   .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'untitled';

const abs = path.resolve(input);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 2 });
  await page.goto(pathToFileURL(abs).href, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);

  const box = await page.evaluate(() => {
    const s = document.querySelector('.sheet');
    if (!s) return null;
    const r = s.getBoundingClientRect();
    return { width: Math.ceil(r.width) + 40, height: Math.ceil(r.height) + 40 };
  });
  if (!box) {
    console.error('No .sheet found in ' + input);
    process.exit(1);
  }
  await page.setViewportSize(box);

  // What each sheet is: its block number, its title and its shape. A sheet
  // with no "No. N" is front matter and is not a block.
  const meta = await page.evaluate(() =>
    [...document.querySelectorAll('.sheet')].map((s) => {
      const eyebrow = s.querySelector('.eyebrow')?.textContent || '';
      const n = /No\.\s*(\d+)/.exec(eyebrow);
      return {
        no: n ? Number(n[1]) : null,
        title: s.querySelector('h1.title')?.textContent?.trim() || '',
        shape: s.classList.contains('steps') ? 'STEPS'
             : s.classList.contains('figure') ? 'FIGURE'
             : s.classList.contains('plate') ? 'PLATE' : 'DEFAULT',
      };
    })
  );

  if (clean && fs.existsSync(outRoot)) fs.rmSync(outRoot, { recursive: true });

  const wanted = meta
    .map((m, i) => ({ ...m, index: i }))
    .filter((m) => m.no && m.title && (!range || (m.no >= range[0] && m.no <= range[1])));

  if (!wanted.length) {
    console.error(range ? `No blocks in the range ${range[0]}-${range[1]}.` : 'No blocks found.');
    process.exit(1);
  }

  // Clear out the blocks being re-shot, so a renamed block cannot leave its old
  // PNG behind beside the new one. Only those: a --blocks run must not delete
  // the neighbours that happen to share a batch folder with it.
  const shooting = new Set(wanted.map((m) => m.no));
  for (const batch of new Set(wanted.map((m) => Math.floor((m.no - 1) / 5) + 1))) {
    const dir = path.join(outRoot, `batch-${String(batch).padStart(2, '0')}`);
    fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(dir)) {
      if (shooting.has(Number(f.slice(0, 2)))) fs.rmSync(path.join(dir, f));
    }
  }

  const sheets = await page.$$('.sheet');
  for (const m of wanted) {
    const batch = String(Math.floor((m.no - 1) / 5) + 1).padStart(2, '0');
    const file = `${String(m.no).padStart(2, '0')}-${slug(m.title)}-${m.shape}.png`;
    await sheets[m.index].screenshot({ path: path.join(outRoot, `batch-${batch}`, file) });
  }

  const batches = new Set(wanted.map((m) => Math.floor((m.no - 1) / 5) + 1));
  console.log(`wrote ${wanted.length} block screenshot(s) into ${batches.size} batch folder(s) under ${outRoot}`);
  console.log('Now READ them. The check cannot see overlap, clipping, or a diagram that says the wrong thing.');
} finally {
  await browser.close();
}
