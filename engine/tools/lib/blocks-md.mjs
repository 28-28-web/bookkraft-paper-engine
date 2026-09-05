/* ==========================================================================
   lib/blocks-md.mjs  -  read books/<slug>/blocks.md, the backlog
   --------------------------------------------------------------------------
   blocks.md is planning, not print. One entry per page:

       #### Resting meat
       Cooking · photo
       - **What:** heat drives the juices to the middle ...
       - **Use when:** any roasted meat. **Skip when:** thin cuts.
       - **Action:** five minutes for a steak, fifteen for a roast.
       - **Band:** photo (steak resting on a board)
       - **Social:** Cutting straight off the pan spills the juice you paid for.
       - **Keyword:** why rest meat before cutting
       - **Audio:** https://example.com/listen/resting-meat

   The last three lines are optional. **Social** is a one-line hook for a post,
   written for someone scrolling rather than someone reading the page.
   **Keyword** is the search phrase the page answers. Neither is printed;
   export-social.mjs reads them.

   **Audio** is where a recording of this page lives. It IS printed, as a small
   QR code and a "Listen" line in the page footer, generated at build time by
   build-book.mjs. Leave the line out and the footer stays exactly as it was:
   no empty box, no broken QR.

   Entries are keyed by title, exactly as the <h1 class="title"> in the
   interior and the "blocks" arrays in book.json spell it.
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';

/** Every field the parser understands. `social` is the optional one. */
const FIELDS = {
  'what': 'what',
  'use when': 'useWhen',
  'action': 'action',
  'band': 'band',
  'social': 'social',
  'social caption': 'social',
  'social_caption': 'social',
  'keyword': 'keyword',
  'target keyword': 'keyword',
  'target_keyword': 'keyword',
  'audio': 'audioUrl',
  'audio url': 'audioUrl',
  'audio_url': 'audioUrl',
};

const clean = (s) => String(s ?? '')
  .replace(/\*\*/g, '')
  .replace(/\s+/g, ' ')
  .trim();

/**
 * @param {string} bookDir  the book folder (books/<slug>)
 * @returns {{path:string|null, entries:Map<string,object>, order:string[]}}
 */
export function readBlocksMd(bookDir) {
  const file = path.join(path.resolve(bookDir), 'blocks.md');
  if (!fs.existsSync(file)) return { path: null, entries: new Map(), order: [] };

  /* The template at the bottom of a starter blocks.md lives inside an HTML
     comment. Drop comments first, or "#### <Title>" becomes a block. */
  const src = fs.readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const lines = src.split(/\r?\n/);

  const entries = new Map();
  const order = [];
  let part = null;
  let cur = null;
  let field = null;      // the field a wrapped line continues

  const flush = () => {
    if (!cur) return;
    for (const k of ['what', 'useWhen', 'action', 'band', 'social', 'keyword', 'audioUrl'])
      cur[k] = clean(cur[k]);
    /* optional fields read as absent, not as an empty string: a book written
       before these lines existed must parse exactly as it did. */
    if (cur.social === '') cur.social = null;
    if (cur.keyword === '') cur.keyword = null;
    /* a placeholder like "<url>" is not a URL: treat it as unwritten, the way
       export-social.mjs treats a placeholder caption */
    if (cur.audioUrl === '' || /^<.*>$/.test(cur.audioUrl)) cur.audioUrl = null;
    entries.set(cur.title, cur);
    order.push(cur.title);
    cur = null;
  };

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');

    const partM = line.match(/^##\s+(?:Part\s*\d+\s*[·.\-:]\s*)?(.+)$/);
    if (partM && !/^###/.test(line)) { flush(); part = clean(partM[1]); field = null; continue; }

    const titleM = line.match(/^####\s+(.+)$/);
    if (titleM) {
      flush();
      cur = {
        title: clean(titleM[1]), part, category: null, bandKind: null,
        what: '', useWhen: '', action: '', band: '', social: '', keyword: '', audioUrl: '',
      };
      field = null;
      continue;
    }
    if (!cur) continue;

    /* the "Cooking · photo" line, directly under the title */
    if (!cur.category && !cur.what && /·/.test(line) && !/^\s*[-*]/.test(line) && line.trim()) {
      const [cat, kind] = line.split('·').map((s) => clean(s));
      cur.category = cat || null;
      cur.bandKind = (kind || '').toLowerCase().includes('photo') ? 'photo'
        : (kind || '').toLowerCase().includes('diagram') ? 'diagram' : (kind || null);
      continue;
    }

    const fieldM = line.match(/^\s*[-*]\s*\*\*([^:*]+):?\*\*:?\s*(.*)$/);
    if (fieldM) {
      const key = clean(fieldM[1]).toLowerCase().replace(/:$/, '');
      field = FIELDS[key] || null;
      if (field) cur[field] = fieldM[2];
      continue;
    }
    /* a wrapped continuation line belongs to the field above it */
    if (field && /^\s+\S/.test(raw) && !/^\s*[-*]/.test(line)) {
      cur[field] += ' ' + line.trim();
      continue;
    }
    if (!line.trim()) field = null;
  }
  flush();

  return { path: file, entries, order };
}
