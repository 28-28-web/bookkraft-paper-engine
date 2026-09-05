/* ==========================================================================
   check-epub.mjs  -  the gate for the EPUB, the way check.mjs is for the page
   --------------------------------------------------------------------------
   Opens the .epub, unpacks it in memory and checks what a store rejects for:

     · the OCF shell        mimetype first, stored, exact bytes; container.xml
     · every XML document   parsed by a real XML parser (chromium's), because
                            XHTML is XML and one unclosed <br> kills a chapter
     · the package          identifier / title / language / dcterms:modified,
                            manifest vs the files actually in the zip, spine
                            idrefs, exactly one nav document
     · manifest properties  a document holding inline SVG declares svg, the
                            way epubcheck's OPF-014 insists
     · the ncx              playOrder starts at 1, is unique and has no gaps
     · across the book      no two manifest items share an id, no spine item is
                            listed twice, and the contents matches the reading
                            order
     · roles                every role= is a real ARIA / DPUB-ARIA role
     · every link           img src, css href, nav href resolve inside the zip
     · accessibility        every <img> has non-empty alt, every <svg> has an
                            accessible name. KDP and Apple both look.

   Usage:
       node engine/tools/check-epub.mjs <file.epub> [more.epub ...]
       node engine/tools/check-epub.mjs <file.epub> --epubcheck [path/to/epubcheck.jar]
       node engine/tools/check-epub.mjs <file.epub> --epubcheck --java "C:/.../java.exe"

   Exit code is 1 if anything failed, so it works in CI.

   THE OFFICIAL VALIDATOR: this is not epubcheck. It catches the mistakes a
   generator makes; epubcheck is the spec. Run it before you upload:

       1. a JRE 17+ — on PATH, in JAVA_HOME, or named with --java. If you have
          Android Studio or any JetBrains IDE you already have one, in its
          jbr/bin folder.
       2. download epubcheck from https://github.com/w3c/epubcheck/releases
       3. node engine/tools/check-epub.mjs book.epub --epubcheck ~/epubcheck/epubcheck.jar
          (or set EPUBCHECK_JAR once, and just pass --epubcheck)
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { unzip } from './lib/zip.mjs';

const argv = process.argv.slice(2);
const wantEpubcheck = argv.includes('--epubcheck');
const jarFlagIdx = argv.indexOf('--epubcheck');
const jarPath = (jarFlagIdx !== -1 && argv[jarFlagIdx + 1] && !argv[jarFlagIdx + 1].startsWith('--')
  ? argv[jarFlagIdx + 1]
  : process.env.EPUBCHECK_JAR) || null;
const javaFlagIdx = argv.indexOf('--java');
const javaFlag = javaFlagIdx !== -1 ? argv[javaFlagIdx + 1] : null;
const consumed = new Set([
  jarFlagIdx !== -1 ? argv[jarFlagIdx + 1] : null,
  javaFlag,
].filter(Boolean));
const targets = argv.filter((a) => !a.startsWith('--') && !consumed.has(a));

if (!targets.length) {
  console.error('Usage: node engine/tools/check-epub.mjs <file.epub> [--epubcheck [jar]]');
  process.exit(1);
}

/* One chromium for every file we check: it is the XML parser. */
const { chromium } = await import('playwright');
const browser = await chromium.launch();
const parserPage = await (await browser.newContext()).newPage();

const parseXml = (text, mime) => parserPage.evaluate(([t, m]) => {
  const doc = new DOMParser().parseFromString(t, m);
  const err = doc.querySelector('parsererror');
  return err ? err.textContent.replace(/\s+/g, ' ').trim().slice(0, 300) : null;
}, [text, mime]);

/* The roles an EPUB content document may carry: DPUB-ARIA plus the ARIA roles
   epubcheck accepts. "doc-cover" and "doc-tit1" look plausible and are not on
   it — which is exactly the kind of thing that only bites at upload time. */
const VALID_ROLES = new Set(['alert', 'alertdialog', 'application', 'banner', 'complementary',
  'contentinfo', 'dialog', 'doc-abstract', 'doc-acknowledgments', 'doc-afterword',
  'doc-appendix', 'doc-bibliography', 'doc-chapter', 'doc-colophon', 'doc-conclusion',
  'doc-credit', 'doc-credits', 'doc-dedication', 'doc-endnotes', 'doc-epigraph',
  'doc-epilogue', 'doc-errata', 'doc-example', 'doc-foreword', 'doc-glossary',
  'doc-index', 'doc-introduction', 'doc-notice', 'doc-pagelist', 'doc-part',
  'doc-preface', 'doc-prologue', 'doc-pullquote', 'doc-qna', 'doc-toc', 'document',
  'feed', 'group', 'log', 'main', 'marquee', 'navigation', 'none', 'note',
  'presentation', 'region', 'search', 'status', 'tabpanel', 'img', 'figure',
  'list', 'listitem', 'heading', 'link', 'separator', 'table', 'row', 'cell',
  'columnheader', 'rowheader', 'rowgroup', 'term', 'definition', 'article',
  'directory', 'math', 'toolbar', 'tooltip', 'button', 'checkbox', 'radio',
  'textbox', 'combobox', 'listbox', 'option', 'menu', 'menubar', 'menuitem',
  'progressbar', 'scrollbar', 'slider', 'spinbutton', 'switch', 'tab', 'tablist',
  'tree', 'treeitem', 'treegrid', 'grid', 'gridcell', 'form', 'timer']);

let failedAny = false;

for (const target of targets) {
  const abs = path.resolve(target);
  const errors = [];
  const warnings = [];
  const E = (m) => errors.push(m);
  const W = (m) => warnings.push(m);

  console.log(`\n=== ${path.relative(process.cwd(), abs).replace(/\\/g, '/')} ===`);
  if (!fs.existsSync(abs)) { console.log('  ERROR  no such file'); failedAny = true; continue; }

  const buf = fs.readFileSync(abs);
  let files;
  try {
    files = unzip(buf);
  } catch (e) {
    console.log(`  ERROR  cannot read the zip: ${e.message}`);
    failedAny = true;
    continue;
  }

  const text = (name) => files.has(name) ? files.get(name).data.toString('utf8') : null;

  /* ---- 1. the OCF shell -------------------------------------------------- */
  const mime = files.get('mimetype');
  if (!mime) E('no "mimetype" entry');
  else {
    const first = [...files.values()].sort((a, b) => a.localOffset - b.localOffset)[0];
    if (first.name !== 'mimetype') E(`"mimetype" must be the first entry in the zip, found "${first.name}"`);
    if (mime.method !== 0) E('"mimetype" must be stored (method 0), not deflated');
    if (mime.data.toString('utf8') !== 'application/epub+zip')
      E(`"mimetype" must contain exactly "application/epub+zip", found "${mime.data.toString('utf8').slice(0, 40)}"`);
  }
  for (const f of files.values()) if (!f.crcOk) E(`CRC mismatch on ${f.name}`);

  const containerXml = text('META-INF/container.xml');
  if (!containerXml) E('no META-INF/container.xml');

  let opfPath = null;
  if (containerXml) {
    const err = await parseXml(containerXml, 'text/xml');
    if (err) E(`META-INF/container.xml is not well-formed XML: ${err}`);
    opfPath = (containerXml.match(/full-path="([^"]+)"/) || [])[1] || null;
    if (!opfPath) E('container.xml names no rootfile full-path');
    else if (!files.has(opfPath)) E(`container.xml points at ${opfPath}, which is not in the zip`);
  }

  /* ---- 2. the package document ------------------------------------------ */
  const opf = opfPath ? text(opfPath) : null;
  const opfDir = opfPath ? path.posix.dirname(opfPath) : '';
  const resolveHref = (href, fromDir) => {
    const clean = href.split('#')[0];
    if (!clean) return null;
    return path.posix.normalize(path.posix.join(fromDir, decodeURIComponent(clean)));
  };

  const manifestItems = [];
  const spineRefs = [];
  if (opf) {
    const err = await parseXml(opf, 'text/xml');
    if (err) E(`${opfPath} is not well-formed XML: ${err}`);

    if (!/<dc:identifier[^>]*>/.test(opf)) E('the package has no <dc:identifier>');
    if (!/<dc:title[^>]*>/.test(opf)) E('the package has no <dc:title>');
    if (!/<dc:language[^>]*>/.test(opf)) E('the package has no <dc:language>');
    const modified = (opf.match(/property="dcterms:modified"[^>]*>([^<]+)</) || [])[1];
    if (!modified) E('the package has no <meta property="dcterms:modified"> (EPUB 3 requires it)');
    else if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(modified))
      E(`dcterms:modified must look like 2026-01-31T12:00:00Z, found "${modified}"`);
    const uid = (opf.match(/unique-identifier="([^"]+)"/) || [])[1];
    if (uid && !new RegExp(`<dc:identifier[^>]*id="${uid}"`).test(opf))
      E(`unique-identifier="${uid}" does not match any <dc:identifier id="...">`);

    for (const m of opf.matchAll(/<item\s([^>]*?)\/>/g)) {
      const a = (n) => (m[1].match(new RegExp(n + '="([^"]*)"')) || [])[1] || null;
      manifestItems.push({ id: a('id'), href: a('href'), type: a('media-type'), props: a('properties') });
    }
    for (const m of opf.matchAll(/<itemref\s([^>]*?)\/>/g))
      spineRefs.push((m[1].match(/idref="([^"]*)"/) || [])[1]);

    const byId = new Map(manifestItems.map((i) => [i.id, i]));
    for (const item of manifestItems) {
      const full = resolveHref(item.href, opfDir);
      if (!files.has(full)) E(`manifest item "${item.id}" points at ${item.href}, which is not in the zip`);
    }
    for (const ref of spineRefs) if (!byId.has(ref)) E(`spine itemref "${ref}" is not in the manifest`);
    if (!spineRefs.length) E('the spine is empty');

    const navs = manifestItems.filter((i) => (i.props || '').split(/\s+/).includes('nav'));
    if (navs.length !== 1) E(`an EPUB 3 needs exactly one nav document, found ${navs.length}`);

    /* Cross-block faults, the kind that only appear once a book has many
       chapters: two items sharing an id, or a contents that lists them in a
       different order from the reading order. */
    const seenIds = new Set(), dupIds = new Set();
    for (const item of manifestItems) {
      if (seenIds.has(item.id)) dupIds.add(item.id);
      seenIds.add(item.id);
    }
    if (dupIds.size) E(`two manifest items share an id: ${[...dupIds].join(', ')}`);
    const dupSpine = spineRefs.filter((r, i) => spineRefs.indexOf(r) !== i);
    if (dupSpine.length) E(`the spine lists the same item twice: ${[...new Set(dupSpine)].join(', ')}`);

    const navItem = navs[0];
    if (navItem) {
      const navFull = resolveHref(navItem.href, opfDir);
      const navDoc = text(navFull);
      if (navDoc) {
        const navDir = path.posix.dirname(navFull);
        const tocBlock = (navDoc.match(/<nav[^>]*epub:type="[^"]*toc[^"]*"[\s\S]*?<\/nav>/) || [])[0] || '';
        const navTargets = [...tocBlock.matchAll(/<a[^>]+href="([^"]+)"/g)]
          .map((m) => resolveHref(m[1], navDir));
        const spineFiles = spineRefs
          .map((r) => manifestItems.find((i) => i.id === r))
          .filter(Boolean)
          .map((i) => resolveHref(i.href, opfDir));
        const strays = navTargets.filter((t) => !spineFiles.includes(t));
        if (strays.length) E(`the contents links to ${strays.length} document(s) that are not in the spine: ${strays.slice(0, 3).join(', ')}`);
        const inSpineOrder = navTargets.filter((t) => spineFiles.includes(t))
          .map((t) => spineFiles.indexOf(t));
        const sorted = [...inSpineOrder].sort((a, b) => a - b);
        if (JSON.stringify(inSpineOrder) !== JSON.stringify(sorted))
          W('the contents lists documents in a different order from the reading order');
      }
    }

    const spineToc = (opf.match(/<spine[^>]*toc="([^"]+)"/) || [])[1];
    if (spineToc && !byId.has(spineToc)) E(`<spine toc="${spineToc}"> names no manifest item`);

    /* files in the zip that nothing declares */
    const declared = new Set(manifestItems.map((i) => resolveHref(i.href, opfDir)));
    declared.add(opfPath); declared.add('mimetype'); declared.add('META-INF/container.xml');
    for (const name of files.keys())
      if (!declared.has(name) && !name.startsWith('META-INF/'))
        W(`${name} is in the zip but not in the manifest`);
  }

  /* ---- 3. every content document ---------------------------------------- */
  let imgCount = 0, svgCount = 0;
  for (const item of manifestItems) {
    if (item.type !== 'application/xhtml+xml') continue;
    const full = resolveHref(item.href, opfDir);
    const doc = text(full);
    if (doc == null) continue;
    const fromDir = path.posix.dirname(full);

    const err = await parseXml(doc, 'application/xhtml+xml');
    if (err) E(`${full} is not well-formed XHTML: ${err}`);

    /* alt text: the whole point of a diagram book being readable */
    for (const m of doc.matchAll(/<img\s([^>]*)\/?>/g)) {
      imgCount += 1;
      const alt = (m[1].match(/\balt="([^"]*)"/) || [])[1];
      if (alt == null) E(`${full}: an <img> has no alt attribute`);
      else if (!alt.trim()) W(`${full}: an <img> has empty alt="" (fine only if it is decorative)`);
      const src = (m[1].match(/\bsrc="([^"]*)"/) || [])[1];
      if (src && /^https?:/i.test(src)) W(`${full}: <img> points at the network (${src})`);
      else if (src) {
        const t = resolveHref(src, fromDir);
        if (!files.has(t)) E(`${full}: <img src="${src}"> is not in the zip`);
      }
    }
    /* OPF-014: inline SVG has to be declared on the manifest item */
    const hasInlineSvg = /<svg[\s>]/.test(doc);
    const props = (item.props || '').split(/\s+/).filter(Boolean);
    if (hasInlineSvg && !props.includes('svg'))
      E(`${full} contains inline SVG, so its manifest item needs properties="svg"`);
    if (!hasInlineSvg && props.includes('svg'))
      W(`${full} declares properties="svg" but has no inline SVG`);

    for (const m of doc.matchAll(/\srole="([^"]*)"/g)) {
      for (const role of m[1].split(/\s+/).filter(Boolean))
        if (!VALID_ROLES.has(role))
          E(`${full}: role="${role}" is not a real ARIA or DPUB-ARIA role`);
    }

    for (const m of doc.matchAll(/<svg\s([^>]*)>/g)) {
      svgCount += 1;
      const hasLabel = /aria-label="[^"]+"/.test(m[1]) || /aria-labelledby="/.test(m[1]);
      const idx = m.index;
      const nextTitle = doc.slice(idx, idx + 600).match(/<title[^>]*>([^<]+)<\/title>/);
      if (!hasLabel && !nextTitle)
        E(`${full}: an <svg> has no accessible name (add aria-label, or a <title> child)`);
    }
    for (const m of doc.matchAll(/<link\s([^>]*?)\/?>/g)) {
      const href = (m[1].match(/\bhref="([^"]*)"/) || [])[1];
      if (href && !/^https?:/i.test(href)) {
        const t = resolveHref(href, fromDir);
        if (!files.has(t)) E(`${full}: <link href="${href}"> is not in the zip`);
      }
    }
    for (const m of doc.matchAll(/<a\s[^>]*href="([^"]+)"/g)) {
      const href = m[1];
      if (/^(https?:|mailto:|#)/i.test(href)) continue;
      const t = resolveHref(href, fromDir);
      if (!files.has(t)) E(`${full}: <a href="${href}"> goes nowhere inside the book`);
    }
  }

  /* ---- 4. the ncx, if there is one -------------------------------------- */
  const ncx = manifestItems.find((i) => i.type === 'application/x-dtbncx+xml');
  if (ncx) {
    const full = resolveHref(ncx.href, opfDir);
    const doc = text(full);
    if (doc) {
      const err = await parseXml(doc, 'text/xml');
      if (err) E(`${full} is not well-formed XML: ${err}`);
      for (const m of doc.matchAll(/<content\s+src="([^"]+)"/g)) {
        const t = resolveHref(m[1], path.posix.dirname(full));
        if (!files.has(t)) E(`${full}: navPoint points at ${m[1]}, which is not in the zip`);
      }
      /* playOrder has to start at 1, be unique, and have no gaps. Getting the
         parent's number from a counter its own children already advanced is an
         easy mistake and epubcheck fails the whole book for it. */
      const orders = [...doc.matchAll(/playOrder="(\d+)"/g)].map((m) => Number(m[1]));
      if (orders.length) {
        const seen = new Set();
        const dupes = orders.filter((o) => (seen.has(o) ? true : (seen.add(o), false)));
        if (orders[0] !== 1) E(`${full}: the first playOrder is ${orders[0]}, it must be 1`);
        if (dupes.length) E(`${full}: playOrder repeats: ${[...new Set(dupes)].join(', ')}`);
        const sorted = [...seen].sort((a, b) => a - b);
        for (let i = 0; i < sorted.length; i++)
          if (sorted[i] !== i + 1) { E(`${full}: playOrder has a gap at ${i + 1}`); break; }
      }
    }
  }

  /* ---- report ------------------------------------------------------------ */
  const kb = (buf.length / 1024).toFixed(0);
  console.log(`  ${files.size} files, ${kb} KB, ${spineRefs.length} spine items, ${imgCount} <img>, ${svgCount} <svg>`);
  for (const w of warnings) console.log(`  warn   ${w}`);
  for (const e of errors) console.log(`  ERROR  ${e}`);
  console.log(errors.length ? `  ${errors.length} error(s) ✗`
    : '  structure, manifest properties, ncx, roles, links and alt text: clean ✓');
  if (errors.length) failedAny = true;

  /* ---- 5. the official validator, when it is available ------------------- */
  if (wantEpubcheck) {
    /* --java wins, then JAVA_HOME, then whatever is on PATH. */
    const candidates = [
      javaFlag,
      process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin', 'java') : null,
      'java',
    ].filter(Boolean);
    let java = null;
    for (const c of candidates) {
      try { execFileSync(c, ['-version'], { stdio: 'pipe' }); java = c; break; } catch { /* next */ }
    }
    if (!java) {
      console.log('  epubcheck: skipped - no java found. Pass --java <path/to/java>, set JAVA_HOME,');
      console.log('             or install a JRE 17+. A JetBrains IDE ships one in jbr/bin.');
    } else if (!jarPath || !fs.existsSync(jarPath)) {
      console.log(`  epubcheck: skipped — no jar at ${jarPath || '(none given)'}.\n` +
                  '             Download it from https://github.com/w3c/epubcheck/releases,\n' +
                  '             then pass --epubcheck <path/to/epubcheck.jar> or set EPUBCHECK_JAR.');
    } else {
      console.log(`  epubcheck: ${jarPath}`);
      try {
        const out = execFileSync(java, ['-jar', jarPath, abs], { encoding: 'utf8', stdio: 'pipe' });
        console.log(out.split('\n').map((l) => '    ' + l).join('\n'));
      } catch (e) {
        console.log((e.stdout || '').split('\n').map((l) => '    ' + l).join('\n'));
        console.log((e.stderr || '').split('\n').map((l) => '    ' + l).join('\n'));
        console.log('  epubcheck reported problems ✗');
        failedAny = true;
      }
    }
  }
}

await browser.close();

if (!wantEpubcheck)
  console.log('\nThis is the engine\'s own check. Before you upload, run the spec:  --epubcheck <jar>');

process.exitCode = failedAny ? 1 : 0;
