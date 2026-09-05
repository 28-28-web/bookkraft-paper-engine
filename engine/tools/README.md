# engine/tools

Nine commands. Every one takes paths relative to the repo root, and every one carries a
full usage block at the top of its own file.

One-time setup:

```bash
npm install
npx playwright install chromium
```

## The loop

| Tool | What it does | Run it |
|---|---|---|
| `build-book.mjs` | Wraps your pages in a cover, a copyright page, a contents with real page numbers, a divider per part and an alphabetical index, then writes `book.html`. Driven entirely by `book.json`. | `node engine/tools/build-book.mjs books/<slug>` |
| `check.mjs` | **The gate.** Opens the book in a real browser, waits for the fonts, and measures how far each page runs past the bottom edge. Must read `0 mm`. Also catches broken images and a stylesheet that never loaded. Exits 1 on failure. | `node engine/tools/check.mjs books/<slug>/book.html` |
| `shot.mjs` | One PNG per page, at 2x, so 11px labels are readable. | `node engine/tools/shot.mjs books/<slug>/book.html [out-dir]` |
| `export.mjs` | Deterministic PDF via headless Chrome. Obeys `@page { size:B5; margin:0 }` and prints backgrounds, so the PDF is a 1:1 capture of the screen. | `node engine/tools/export.mjs books/<slug>/book.html [out.pdf]` |

The canonical order: **build, check until every page is 0 mm, shot and READ them,
export.**

`check.mjs` proves a page fits. It cannot see overlap, a clipped label, a squashed row, a
photo cropped through its subject, or a diagram that says the wrong thing. Only the PNGs
show those. Always look.

## Images

| Tool | What it does | Run it |
|---|---|---|
| `gen-image.mjs` | A text prompt into a photograph, for pages whose subject is physical. Two providers: `agy` (default, the Antigravity CLI on your Google account, no key and no per-image charge) and `gemini` (the metered API, needs `GEMINI_API_KEY`). | `node engine/tools/gen-image.mjs "<prompt>" out.jpg --aspect 16:9` |

```bash
node engine/tools/gen-image.mjs --check    # is agy installed, signed in, driver model current?
```

**Diagrams are never generated as images.** They are written as inline SVG, so they stay
text: editable one word at a time, sharp at any size, free, and never spelled wrong.
`export-diagrams.mjs` rasterises them *on the way out*, for the places that only take a
PNG. The SVG in the interior stays the source.

The prompt rules, and the shared style sentence that makes one book's photos look like
one book, are in `.claude/skills/block/references/photo-blocks.md`.

## The same blocks, somewhere other than paper

The PDF is one output of the interior. These are the others, and every one of them reads
the same `book.json` parts and `editions`, so a sampler is a JSON edit, never a re-write.

| Tool | What it does | Run it |
|---|---|---|
| `export-epub.mjs` | A reflowable **EPUB 3** for KDP, Google Play Books, Apple Books, Kobo. One block per XHTML file, so every block opens a fresh screen; diagram or photo at 80% of the reading width (full width on a phone); alt text on every image or the export fails. `--all` writes the full book plus every edition in `book.json`. | `node engine/tools/export-epub.mjs books/<slug> --all` |
| `check-epub.mjs` | **The gate for the EPUB.** OCF shell, every XHTML parsed as real XML, manifest against the files actually in the zip, spine, nav, every internal link, and alt text on every image. Exits 1 on failure. Pass `--epubcheck <jar>` to also run the official validator. | `node engine/tools/check-epub.mjs books/<slug>/exports/epub/<slug>.epub` |
| `export-social.mjs` | One row per block for a post scheduler: the block's image, its `- **Social:**` hook from `blocks.md`, its alt text and its action. Writes `captions.json` and `captions.csv`. `--check` fails when a block has no hook yet. | `node engine/tools/export-social.mjs books/<slug>` |
| `export-diagrams.mjs` | Every block's band on three canvases: `book` 1039x1476 (B5 at 150 dpi), `square` 1080x1080, `landscape` 1200x630. Scaled to fit and centred — never cropped, never stretched. `--label` prints the title and your brand in the space that leaves. | `node engine/tools/export-diagrams.mjs books/<slug> --label` |

Everything lands in `books/<slug>/exports/` (epub, social, images), which is gitignored:
all of it rebuilds from the interior.

The image files `export-diagrams.mjs` writes are named after the block's title, and the
`image_square` / `image_landscape` / `image_book` columns in `captions.csv` point at those
exact names. Run both and every row is a post: a picture, a hook, an alt text.

## Flags worth knowing

```
build-book.mjs  --edition <name>     build a subset listed under "editions" in book.json
                                     ("full" means the whole book)
                --out <file>         write somewhere other than book.html

export-epub.mjs --edition <name>     one edition
                --all                the full book plus every edition
                --svg inline|png     inline SVG (default) or rasterised diagrams,
                                     which is the safe choice for old Kindles

export-social.mjs  --check           exit 1 if any block has no Social line
                   --fallback close  borrow the page's closing sentence instead
                   --bom             CSV with a UTF-8 BOM, for Excel

export-diagrams.mjs --sizes book,square,landscape
                    --only "<title>"  one block
                    --label           title and brand on the social canvases
                    --svg             also copy the raw .svg

gen-image.mjs   --check              verify the CLI before you rely on it
                --provider gemini    the metered fallback
                --aspect 16:9        16:9 suits the page's photo band
                --prompt-file p.txt  keep the prompt in a file, next to the image
                --ref style.jpg      up to 3 reference images, to hold a style
```

Environment, all optional, in a repo-root `.env`: `AGY_BIN`, `AGY_DRIVER_MODEL`,
`GEMINI_API_KEY`. The engine builds books with none of them.
