/* ==========================================================================
   lib/render-svg.mjs  -  a diagram (or a photo) onto a fixed canvas
   --------------------------------------------------------------------------
   Every raster the engine makes goes through here, so a diagram in the EPUB,
   the square for Instagram and the landscape for a link preview are the same
   drawing, with the same fonts, at three different sizes.

   The rule: the canvas size is fixed, the artwork is scaled to FIT inside it
   and centred. Never cropped, never stretched. Empty space is paper, not a
   mistake.

   Uses the Playwright chromium the engine already needs for check/shot, and
   loads the engine's own self-hosted fonts, so text in a raster matches text
   in the book.
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const escapeHtml = (t) => String(t ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FONTS_CSS = pathToFileURL(path.resolve(HERE, '../../fonts/fonts.css')).href;

/**
 * Open one browser, hand back a `shot()` you can call as many times as you
 * like, then close it. Always use the callback form so the browser closes
 * even when a render throws.
 *
 *   await withRenderer(async (shot) => {
 *     await shot({ svg, width: 1080, height: 1080, out: 'x.png' });
 *   });
 */
export async function withRenderer(fn, { quiet = false } = {}) {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ deviceScaleFactor: 1 });
    const page = await context.newPage();
    /* setContent alone leaves the document on about:blank, and chromium will
       not let an opaque origin pull file:// subresources — the photo and the
       book's own fonts both come back empty. Land on a real file:// document
       first; setContent then replaces the body without changing the origin. */
    await page.goto(FONTS_CSS);

    const shot = async ({
      svg = null,
      imagePath = null,
      width,
      height,
      background = '#FFFFFF',
      padding = 0,
      label = null,        // {title, brand, accent} — drawn around the artwork
      out,
    }) => {
      if (!svg && !imagePath) throw new Error('render: give me either svg or imagePath');
      if (!width || !height) throw new Error('render: width and height are required');

      /* Strip width/height from the ROOT <svg> only — the canvas decides the
         size and the viewBox decides the shape. Doing it globally would also
         empty every <rect width=...> inside the drawing. */
      const art = svg
        ? svg.replace(/^<svg[^>]*>/, (tag) => tag.replace(/\s(width|height)="[^"]*"/g, ''))
        : `<img src="${pathToFileURL(path.resolve(imagePath)).href}" alt="">`;

      /* A wide diagram on a square canvas leaves a lot of paper. --label puts
         the block's own title and the book's brand in it, so the post says
         what it is without a crop. */
      const titleSize = Math.round(Math.min(width, height) * 0.042);
      const brandSize = Math.round(Math.min(width, height) * 0.026);
      const header = label?.title
        ? `<div class="hd">${escapeHtml(label.title)}</div>` : '';
      const footer = label?.brand
        ? `<div class="ft">${escapeHtml(label.brand)}</div>` : '';

      const html = `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="${FONTS_CSS}">
<style>
  html,body{margin:0;padding:0;background:${background};}
  .canvas{
    width:${width}px; height:${height}px; background:${background};
    display:flex; flex-direction:column; align-items:stretch; justify-content:center;
    padding:${padding}px; box-sizing:border-box; overflow:hidden;
  }
  .art{ flex:1; min-height:0; display:flex; align-items:center; justify-content:center; }
  .hd{
    flex:none; font-family:"Space Grotesk",system-ui,sans-serif; font-weight:700;
    font-size:${titleSize}px; line-height:1.15; letter-spacing:-.02em; color:#1A1A2E;
    padding-bottom:${Math.round(titleSize * 0.7)}px;
  }
  .ft{
    flex:none; font-family:"Inter",system-ui,sans-serif; font-size:${brandSize}px;
    color:#5B6472; padding-top:${Math.round(brandSize * 0.9)}px;
    border-top:1px solid #E7E9EF; margin-top:${Math.round(brandSize * 0.9)}px;
  }
  /* An <svg> with a viewBox and preserveAspectRatio="xMidYMid meet" (the
     default) fits itself to whatever box we give it, scaling up as well as
     down. That is what makes one drawing fill a square and a 1200x630. */
  .art > svg{ display:block; width:100%; height:100%; }
  .art > img{ display:block; width:100%; height:100%; object-fit:contain; }
</style></head><body><div class="canvas">${header}<div class="art">${art}</div>${footer}</div></body></html>`;

      await page.setViewportSize({ width, height });
      await page.setContent(html, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      if (imagePath) {
        await page.waitForFunction(() => [...document.images].every((i) => i.complete), null,
          { timeout: 15000 });
        const broken = await page.evaluate(() =>
          [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src));
        if (broken.length)
          throw new Error(`render: the browser could not load ${broken.join(', ')}`);
      }
      fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
      await page.locator('.canvas').screenshot({ path: path.resolve(out), type: 'png' });
      if (!quiet) console.log(`  ${path.relative(process.cwd(), out).replace(/\\/g, '/')}  ${width}x${height}`);
      return out;
    };

    return await fn(shot);
  } finally {
    await browser.close();
  }
}

/** The three canvases the engine ships with. Add your own in book.json. */
export const PRESETS = {
  /* B5 page shape (176 x 250 mm) at 150 dpi — the diagram as it sits on paper. */
  book: { width: 1039, height: 1476, padding: 72, background: '#FFFFFF' },
  /* Instagram / LinkedIn square. */
  square: { width: 1080, height: 1080, padding: 72, background: '#FFFFFF' },
  /* Open Graph / Twitter card / link preview. */
  landscape: { width: 1200, height: 630, padding: 56, background: '#FFFFFF' },
};
