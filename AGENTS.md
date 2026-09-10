# AGENTS.md

The short version of `CLAUDE.md`, for any coding agent working in this repo.

**What this is:** a book engine. One concept per page, strict B5 (176 x 250 mm), the same
CSS driving screen and print.

**The loop, after every change:**

```bash
node engine/tools/build-book.mjs books/<slug>
node engine/tools/check.mjs      books/<slug>/book.html   # must read 0 mm everywhere
node engine/tools/shot.mjs       books/<slug>/book.html   # then LOOK at the PNGs
```

**Rules you must not break:**

1. `book.html` is generated. Edit `books/<slug>/<slug>.html` and `book.json` instead.
2. Books live exactly two folders deep (`books/<slug>/`); pages link `../../engine/…`.
3. Never add an `@media print` rule that changes a size, a font, or an image.
4. A page must never overflow. If it does, cut words. Never shrink a diagram's `viewBox`
   to make it fit, because that clips the drawing instead of fixing it.
5. Diagrams are inline SVG, never generated images. Photos are for physical subjects.
6. Colour is a role: indigo is the mechanism, teal the good outcome, red the threat or
   mistake, amber the thing protected, neutral the reader.
7. Never invent a fact, a number, or a story for a page.
8. Give every SVG `<text>` an explicit `fill`, or it can inherit its way to invisible.

**A new page** is one `<section class="sheet bb">` in the interior file, plus its title
added to a part in `book.json`. Copy
`.claude/skills/block/references/example-page.html`.

**Full authoring guidance** (voice, diagram vocabulary, design rules, photo prompts) is
in `.claude/skills/block/`. Read `SKILL.md` there before writing a page.

**The other outputs.** The same interior also ships as an EPUB, as a caption list and as
social images. All three read `book.json`'s parts and `editions`, so they never need HTML
surgery:

```bash
node engine/tools/export-epub.mjs     books/<slug> --all    # full + every edition
node engine/tools/check-epub.mjs      books/<slug>/exports/epub/<slug>.epub
node engine/tools/export-social.mjs   books/<slug>          # captions.json + .csv
node engine/tools/export-diagrams.mjs books/<slug> --label  # book/square/landscape PNGs
```

Two more rules for those:

9. Every image needs alt text. A diagram carries `aria-label` on its `<svg>`, a photo
   carries `alt` on its `<img>`. `export-epub.mjs` refuses to build without it.
10. `blocks.md` may carry two optional lines, neither of them printed: `- **Social:**`,
    the one-line hook for a post, and `- **Keyword:**`, the search phrase the page
    answers. Only `export-social.mjs` reads them, into `captions.csv`.
11. A page has one of three shapes, chosen from the concept BEFORE writing:
    `sheet bb roomy steps` for a sequence, `sheet bb roomy figure` for a single
    before-and-after, `sheet bb roomy` for a mechanism that needs prose. The rule,
    with what each looks like, is in the book's `VOICE.md`.
12. Pages are reviewed in batches of five, and the PNGs for a batch go in
    `review/batch-NN/`, one folder per five blocks:

    ```bash
    node engine/tools/review-shots.mjs books/<slug>/book.html --blocks 56-60
    ```

    That files each block as `review/batch-12/56-a-heavy-epub-file-DEFAULT.png`,
    numbered by the page's own `No. N` eyebrow rather than by page order, so front
    matter added later does not renumber anything. It rewrites only the batch folders
    it touches; `--clean` rebuilds the lot. `review/` stays out of git: the PNGs are
    a build product and one full set is about 12 MB.

