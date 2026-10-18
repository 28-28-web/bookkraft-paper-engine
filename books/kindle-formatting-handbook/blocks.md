# Blocks — Why Does My Kindle Book Look Wrong?

The backlog: 100 pages in six phases, all of them now written. A page is written FROM an
entry, and only then does its title go into `book.json` under its part. Four entries were
dropped as duplicates along the way and their slots hold four later blocks instead, which
is why a few `Audio` numbers sit beside a different topic than the sheet first planned.

Source: `kdp-100-blocks-MICRONICHE-SESSION-FINAL.xlsx`. The diagram ideas are the sheet's,
translated. The titles are English rewrites of the sheet's Bengali ones — the concept and
the target keyword are kept, the wording is not literal. `RESEARCH.md` carries the
original Bengali title beside each one, with its keyword, tier and Trends phrase.

`What`, `Use when` and `Action` stayed empty through the writing: the pages were written
from `Band` and the research note, and the finished page is now the record of what it
says. `Band` holds the diagram idea from the sheet, and `Social` the post hook.

The five lines map onto the page:

- **What** becomes the explainer.
- **Use when** decides whether the page is even worth writing.
- **Action** becomes the box at the bottom of the page.
- **Band** tells the `/block` skill what to draw.
- **Social** is the one-line post hook, for `export-social.mjs`. Optional, never printed.
- **Keyword** is the target search phrase this page answers. Optional, never printed;
  `export-social.mjs` carries it into `captions.csv` as `target_keyword`. The tier, the
  Trends phrase and the Keyword Planner reading stay in `RESEARCH.md` — those are for
  deciding what to write, this is for writing it.

---

## Part 1 · Manuscript & typography

#### Manuscript hygiene
Manuscript & typography · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (non-printing characters made visible: paragraph marks, tabs, spaces)
- **Social:** Word hides what you actually typed. One shortcut shows every tab, double space and empty line.
- **Keyword:** manuscript formatting checklist for kindle
- **Audio:** BOOKKRAFTAI.COM/B1

#### Choosing a book font
Manuscript & typography · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (serif against sans-serif, the same paragraph, readability compared)
- **Social:** One face for the body, one for headings. On a Kindle the reader can overrule you anyway.
- **Keyword:** best fonts for kindle epub
- **Audio:** BOOKKRAFTAI.COM/B2

#### Margins and bleed
Manuscript & typography · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (bleed against no-bleed margin guides, line art)
- **Social:** The gutter is where the glue lives. A margin is not white space you're wasting.
- **Keyword:** kdp print margin and bleed specs
- **Audio:** BOOKKRAFTAI.COM/B3

#### Page breaks, not Enter
Manuscript & typography · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (how an automatic page break flows, against a stack of empty returns)
- **Social:** Tapping Enter to reach a new page is why blank screens turn up in the middle of a chapter.
- **Keyword:** page break formatting errors epub
- **Audio:** BOOKKRAFTAI.COM/B4

#### Spacing and indents
Manuscript & typography · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (indentation against spacing, the eye's path down each)
- **Social:** An indent and a blank line say the same thing. Doing both is how a page looks homemade.
- **Keyword:** book line spacing and indentation rules
- **Audio:** BOOKKRAFTAI.COM/B5

#### Headers and footers
Manuscript & typography · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (per-section page numbering flow)
- **Social:** Running heads and page numbers are a paper idea. A reflowing screen has no pages to number.
- **Keyword:** how to add page numbers in word for kdp
- **Audio:** BOOKKRAFTAI.COM/B6

#### Print resolution
Manuscript & typography · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (72 DPI against 300 DPI, the same image printed)
- **Social:** Your photo was sharp. Then the document compressed it and the export did it again.
- **Keyword:** kdp print book image resolution 300 dpi
- **Audio:** BOOKKRAFTAI.COM/B7

#### Drop caps
Manuscript & typography · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (a drop cap beside the CSS that makes it)
- **Social:** A drop cap is a CSS float, not a picture. Ship it as an image and it stops being text.
- **Keyword:** css drop caps epub standard
- **Audio:** BOOKKRAFTAI.COM/B8

#### Heading levels
Manuscript & typography · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (logical heading hierarchy map)
- **Social:** Big and bold is not a heading. The contents, the navigation and screen readers all read the style.
- **Keyword:** html headings epub standards
- **Audio:** BOOKKRAFTAI.COM/B9

#### Links that work
Manuscript & typography · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (a clickable link's path out of the book and back)
- **Social:** A link inside a book has to point at a bookmark. Point it at a page number and the font size breaks it.
- **Keyword:** add hyperlinks to kindle book format
- **Audio:** BOOKKRAFTAI.COM/B10

#### Smart table design
Manuscript & typography · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (fixed-width against responsive table grid)
- **Social:** Five columns fit a page and fall off a phone. A table nobody can see is a table nobody reads.
- **Keyword:** responsive table css for epub
- **Audio:** BOOKKRAFTAI.COM/B11

#### Bullets and lists
Manuscript & typography · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (bullet spacing and the padding box model)
- **Social:** A line that starts with a typed dash is a paragraph wearing a bullet's coat.
- **Keyword:** custom bullet points css kindle
- **Audio:** BOOKKRAFTAI.COM/B12

#### Editing the AI out
Manuscript & typography · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (AI text refinement funnel: draft to humanised)
- **Social:** Same facts, same words, different rhythm. That is the whole edit.
- **Keyword:** edit ai manuscript bypass ai detectors
- **Audio:** BOOKKRAFTAI.COM/B13

#### Title and copyright
Manuscript & typography · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (the front matter every book needs, as a checklist layout)
- **Social:** Opening straight into chapter one is what makes a book read like a draft.
- **Keyword:** kindle title page copyright page template
- **Audio:** BOOKKRAFTAI.COM/B14

#### The print test read
Manuscript & typography · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (the author's loop: print the draft, mark it, edit, print again)
- **Social:** Three passes on paper, and the first one is not reading.
- **Keyword:** draft manuscript check for printing
- **Audio:** BOOKKRAFTAI.COM/B15

---

## Part 2 · EPUB & Kindle

#### Inside an EPUB
EPUB & Kindle · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (EPUB directory map (OEBPS, META-INF, mimetype))
- **Social:** An EPUB is a zip with rules about its first file. The manifest decides what exists.
- **Keyword:** epub file structure explained
- **Audio:** BOOKKRAFTAI.COM/B16

#### The NCX file
EPUB & Kindle · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (NCX file hierarchy beside the reader's navigation menu)
- **Social:** A contents page you typed is not the contents menu. The Kindle builds that from a file you never see.
- **Keyword:** kindle table of contents ncx file
- **Audio:** BOOKKRAFTAI.COM/B17

#### Justified or ragged
EPUB & Kindle · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (the same sentence in a narrow column, set justified without hyphens, ragged right, and justified with hyphens)
- **Social:** Kindle justifies reflowable text by default. In a narrow column with no hyphenation, that is where the rivers come from.
- **Keyword:** kindle ebook justified or left aligned text
- **Audio:** BOOKKRAFTAI.COM/B18

#### Media queries
EPUB & Kindle · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (one layout across phone, tablet and Kindle E Ink)
- **Social:** A media query sees the screen width. It never sees the size the reader picked.
- **Keyword:** css media queries kindle epub devices
- **Audio:** BOOKKRAFTAI.COM/B19

#### Diagrams as SVG
EPUB & Kindle · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (code to image: the same diagram rendered at three scales)
- **Social:** A diagram is lines and labels, not photography. Ship it as lines and it stays sharp.
- **Keyword:** ai svg diagram code generator
- **Audio:** BOOKKRAFTAI.COM/B20

#### EPUBCheck
EPUB & Kindle · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (reading a validation error and following it to the fix)
- **Social:** Your reader app forgives a broken EPUB. The store does not, and it will not tell you which line.
- **Keyword:** epubcheck online validator tutorial
- **Audio:** BOOKKRAFTAI.COM/B21

#### The OPF metadata
EPUB & Kindle · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (book id and spine hierarchy inside the OPF)
- **Social:** The shop's form fills your listing. This file fills the reader's library.
- **Keyword:** modify opf metadata file epub
- **Audio:** BOOKKRAFTAI.COM/B22

#### Reflowable or fixed
EPUB & Kindle · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (text reflowing around a fixed image position)
- **Social:** Reflowable text bends to the reader. Fixed layout keeps your page and takes their font size away.
- **Keyword:** kindle reflowable vs fixed layout
- **Audio:** BOOKKRAFTAI.COM/B23

#### Colour on E Ink
EPUB & Kindle · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (colour against greyscale, the same page on E Ink)
- **Social:** If colour is the only difference, an E Ink screen loses the difference.
- **Keyword:** color contrast rules for e-ink kindle
- **Audio:** BOOKKRAFTAI.COM/B24

#### Collapsing margins
EPUB & Kindle · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (margin collapsing, two margins becoming one)
- **Social:** 24px below and 16px above does not make 40. It makes 24. Margins merge.
- **Keyword:** css margin collapsing epub fix
- **Audio:** BOOKKRAFTAI.COM/B25

#### Font licences
EPUB & Kindle · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (OTF/TTF to @font-face declaration flow)
- **Social:** Paying for a font does not always buy the right to ship it inside a book you sell.
- **Keyword:** how to embed fonts in epub legally
- **Audio:** BOOKKRAFTAI.COM/B26

#### Missing images
EPUB & Kindle · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (a local image path resolving, and a remote one failing)
- **Social:** A grey box where a picture should be is nearly always one capital letter, or a file still on your website.
- **Keyword:** images not showing in epub solution
- **Audio:** BOOKKRAFTAI.COM/B27

#### The stylesheet
EPUB & Kindle · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (clean against minified CSS, as the reader renders it)
- **Social:** A book stylesheet is mostly restraint: name the structure, set one gap, stop.
- **Keyword:** bookkraftai css stylesheet kdp
- **Audio:** BOOKKRAFTAI.COM/B28

#### The cover image
EPUB & Kindle · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (where the cover meta item sits in the OPF)
- **Social:** A cover sitting in the folder is not a cover. The manifest has to point at it.
- **Keyword:** kdp cover image xml entry epub
- **Audio:** BOOKKRAFTAI.COM/B29

#### Kindle Previewer
EPUB & Kindle · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (the preview loop across screen sizes and orientations)
- **Social:** The app you opened the EPUB in is not a Kindle. Amazon's previewer is, and it is free.
- **Keyword:** kindle previewer desktop tool guide
- **Audio:** BOOKKRAFTAI.COM/B30

#### Writing alt text
EPUB & Kindle · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (one chart with three attempts at its alt text, a decorative flourish with an empty alt, and the openings to drop)
- **Social:** Decorative images take an empty alt. Everything else takes one sentence saying what it tells you.
- **Keyword:** how to write alt text for ebook images
- **Audio:** BOOKKRAFTAI.COM/B31

#### Special characters
EPUB & Kindle · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (a wrong-encoding error screen, and the UTF-8 conversion that fixes it)
- **Social:** Symbols where an accent should be is an encoding bug. An empty box is a font bug. Different fixes.
- **Keyword:** utf-8 encoding epub kindle errors
- **Audio:** BOOKKRAFTAI.COM/B32

#### Reader settings
EPUB & Kindle · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (what a reader's font-size change does to a reflowable page)
- **Social:** They set the size, the face and the theme. You set everything that matters.
- **Keyword:** kindle e-reader font settings user view
- **Audio:** BOOKKRAFTAI.COM/B33

#### A perfect B5 page
EPUB & Kindle · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (the B5 grid: margins, footer, diagram band)
- **Social:** Margins decide the text block. The block decides how many characters land on a line.
- **Keyword:** b5 book formatting css print
- **Audio:** BOOKKRAFTAI.COM/B34

#### The cleanup pass
EPUB & Kindle · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (regex search and replace, tags falling out of the markup)
- **Social:** Four spans for one sentence is what an export looks like. None of them mean anything.
- **Keyword:** remove span and class tags epub python
- **Audio:** BOOKKRAFTAI.COM/B35

---

## Part 3 · Cover design

#### The thumbnail test
Cover design · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (the full cover against its thumbnail, legibility tested)
- **Social:** A shop is a grid of thumbnails. If the title can't be read there, nothing else gets a turn.
- **Keyword:** kdp book cover thumbnail check
- **Audio:** BOOKKRAFTAI.COM/B36

#### Cover geometry
Cover design · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (cover dimensions: front, back, spine, safe zone)
- **Social:** A paperback cover is not a front. It is back, spine and front in one flat image sized to your page count.
- **Keyword:** kdp cover size calculator templates
- **Audio:** BOOKKRAFTAI.COM/B37

#### Spine thickness maths
Cover design · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (cream against white paper, spine thickness compared)
- **Social:** Add twenty pages and the cover is the wrong size. The spine is page count times paper.
- **Keyword:** kdp spine width math calculation
- **Audio:** BOOKKRAFTAI.COM/B38

#### The barcode safe zone
Cover design · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (the barcode's safe zone on the back cover)
- **Social:** Amazon prints a barcode on your back cover whether you left room for it or not.
- **Keyword:** amazon barcode placement safety zone
- **Audio:** BOOKKRAFTAI.COM/B39

#### The print cover PDF
Cover design · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (RGB against CMYK, the same cover rendered)
- **Social:** A press is fussier than a screen: no bleed, no embedded fonts, no flattening, no book.
- **Keyword:** export pdf for kdp print cover cmyk
- **Audio:** BOOKKRAFTAI.COM/B40

#### Mockups
Cover design · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (Placeit library search into a finished PNG)
- **Social:** A mockup sells the book. The flat file is the book. Never let the two swap places.
- **Keyword:** placeit mockups and graphics for kdp
- **Audio:** BOOKKRAFTAI.COM/B41

#### Prompting an AI cover
Cover design · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (prompt refinement loop: generic AI look to custom illustration)
- **Social:** An image model paints well and spells badly. Ask for the art, set the title yourself.
- **Keyword:** generate book cover using chatgpt prompt
- **Audio:** BOOKKRAFTAI.COM/B42

#### A cover series
Cover design · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (a branded cover set: one font, one template, one palette)
- **Social:** A series is one design with a variable. Change that one thing, keep the rest.
- **Keyword:** design book series cover consistency
- **Audio:** BOOKKRAFTAI.COM/B43

#### Letter art
Cover design · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (letter PNG composition, layered on the canvas)
- **Social:** An ornamented letter has to be the whole picture, not decoration sprinkled round the type.
- **Keyword:** floral letter designs for book cover
- **Audio:** BOOKKRAFTAI.COM/B44

#### Canva covers
Cover design · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (Canva layers with margin guides and snap-to-grid)
- **Social:** A template with the words changed is still the template everyone else picked.
- **Keyword:** canva book cover designer tutorial
- **Audio:** BOOKKRAFTAI.COM/B45

---

## Part 4 · Rejections & fixes

#### Metadata mismatch
Rejections & fixes · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (metadata box against the title on the cover, verified)
- **Social:** A human compares your cover to your KDP form. A dropped subtitle is a rejection.
- **Keyword:** kdp metadata mismatch rejection solution
- **Audio:** BOOKKRAFTAI.COM/B46

#### Out of margin
Rejections & fixes · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (the safe area border, and the text that fell outside it)
- **Social:** The printable page is smaller than the paper, and the inside margin grows with the page count.
- **Keyword:** fix out of margin errors kdp print
- **Audio:** BOOKKRAFTAI.COM/B47

#### Spine text
Rejections & fixes · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (spine limits on a book under 100 pages)
- **Social:** A thin book's spine is a few millimetres wide. Print a name on it and the press puts it on your cover.
- **Keyword:** kdp spine text minimum pages
- **Audio:** BOOKKRAFTAI.COM/B48

#### Low-resolution images
Rejections & fixes · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (a pixelated image and the upscaling that rescues it)
- **Social:** Upscaling adds pixels, not detail. The warning clears and the print is still soft.
- **Keyword:** upscale low resolution images kdp template
- **Audio:** BOOKKRAFTAI.COM/B49

#### Unembedded fonts
Rejections & fixes · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (the embed-all-fonts option in a PDF export dialog)
- **Social:** Name a font in your PDF and the press shrugs. Send the font and it obeys.
- **Keyword:** embedded fonts missing kdp pdf
- **Audio:** BOOKKRAFTAI.COM/B50

#### The copyright flag
Rejections & fixes · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (proof-of-rights submission flowchart)
- **Social:** Amazon holding your book and asking you to prove the rights is a question, not a refusal. Silence is what kills it.
- **Keyword:** kdp copyright verification email notice
- **Audio:** BOOKKRAFTAI.COM/B51

#### Wrong bleed settings
Rejections & fixes · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (the bleed toggle in KDP against the size of your PDF)
- **Social:** A cut that lands a hair outside the trim leaves a white line down your page. Bleed is what stops it.
- **Keyword:** fix bleed setting errors kdp upload
- **Audio:** BOOKKRAFTAI.COM/B52

#### The ISBN already used
Rejections & fixes · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (ISBN rules: one ISBN, one format, one platform)
- **Social:** One ISBN is one format of one book. Move it to the hardcover and the upload stops dead.
- **Keyword:** isbn already registered error kdp
- **Audio:** BOOKKRAFTAI.COM/B53

#### Blank pages
Rejections & fixes · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (blank pages found and removed, as an audit trail)
- **Social:** A page can look empty and still hold something the printer counts. That is what gets flagged.
- **Keyword:** kdp rejection empty pages in manuscript
- **Audio:** BOOKKRAFTAI.COM/B54

#### Cover size mismatch
Rejections & fixes · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (re-declaring a custom page size in Acrobat or Canva)
- **Social:** Your cover's width is decided by three things, and none of them is the artwork.
- **Keyword:** fix cover size pdf mismatch on kdp
- **Audio:** BOOKKRAFTAI.COM/B55

---

## Part 5 · Publishing settings

#### The KDP dashboard
Publishing settings · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (the dashboard mapped: bookshelf, reports, community, marketing)
- **Social:** Four tabs, and only one of them publishes anything. The rest report on it.
- **Keyword:** amazon kdp dashboard overview beginners
- **Audio:** BOOKKRAFTAI.COM/B56

#### The launch previewer
Publishing settings · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (margin warnings and the quality-check sidebar in the previewer)
- **Social:** The previewer measures geometry and judges nothing. Clear it, then order the proof.
- **Keyword:** kdp book previewer before submit
- **Audio:** BOOKKRAFTAI.COM/B57

#### Tax and bank setup
Publishing settings · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (the W-8BEN form, step by step, for an author outside the US)
- **Social:** The tax interview comes before the first sale. Skipped, it costs you the highest rate.
- **Keyword:** kdp tax interview setup bangladesh
- **Audio:** BOOKKRAFTAI.COM/B58

#### Territories and rights
Publishing settings · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (global distribution map: US, UK, EU, Japan)
- **Social:** Ticking worldwide is right until someone else holds the rights somewhere. Then it is a contract problem.
- **Keyword:** kdp worldwide rights vs individual territories
- **Audio:** BOOKKRAFTAI.COM/B59

#### Expanded distribution
Publishing settings · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (Amazon traffic against other retailers (Ingram, Barnes & Noble))
- **Social:** Expanded distribution pays 40% instead of 60%. The wider shelf is real, and you buy it with royalty.
- **Keyword:** kdp expanded distribution pros and cons
- **Audio:** BOOKKRAFTAI.COM/B60

#### Pricing: 8.99 or 9.99
Publishing settings · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (royalty split: 50% at $8.99 against 60% at $9.99)
- **Social:** 8.99 and 9.99 pay the same royalty rate. One step past 9.99 and it halves.
- **Keyword:** kdp book pricing strategy 2026
- **Audio:** BOOKKRAFTAI.COM/B61

#### The 99-cent ending
Publishing settings · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (conversion study: $7.95 against $7.99)
- **Social:** The last two digits of your price are a signal, not a strategy. The royalty difference is pennies.
- **Keyword:** psychological pricing end in 99 cents
- **Audio:** BOOKKRAFTAI.COM/B62

#### A pre-order
Publishing settings · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (launch timeline: manuscript deadline against release date)
- **Social:** The date that binds you is the file deadline, not the release you announced.
- **Keyword:** how to set up kindle ebook preorder
- **Audio:** BOOKKRAFTAI.COM/B63

#### Linking the editions
Publishing settings · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (ebook and paperback tabs, linked on one product page)
- **Social:** Two listings split your reviews. Amazon merges them only when the title and author match exactly.
- **Keyword:** link kindle ebook and paperback kdp
- **Audio:** BOOKKRAFTAI.COM/B64

#### What printing costs
Publishing settings · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (money flow: customer pays, print cost comes out, the rest is yours)
- **Social:** Royalty is a share of what is left after printing. Page count is the lever you control.
- **Keyword:** kdp print cost calculator per book
- **Audio:** BOOKKRAFTAI.COM/B65

---

## Part 6 · Advanced formatting

#### Screen readers
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (a screen reader's path: alt text, ARIA role, reading order)
- **Social:** A screen reader follows your file's structure, not your design. Bold text is silent to it.
- **Keyword:** epub accessibility screen reader kindle
- **Audio:** BOOKKRAFTAI.COM/B66

#### The Accessibility Act
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (EU Accessibility Act checklist: alt text, semantic markup, navigation)
- **Social:** Selling into the EU since June 2025 means the accessibility basics are law, not a nicety.
- **Keyword:** eu accessibility act ebook compliance
- **Audio:** BOOKKRAFTAI.COM/B67

#### Right-to-left books
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (right-to-left against left-to-right text flow)
- **Social:** Right-aligned text is not a right-to-left book. Direction is declared twice, in the file.
- **Keyword:** rtl epub formatting arabic hebrew
- **Audio:** BOOKKRAFTAI.COM/B68

#### Bengali on Kindle
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (a broken conjunct beside a correctly rendered Bengali ligature)
- **Social:** A Bengali line is not letters in a row. The shaping lives in the font, so ship the font.
- **Keyword:** bangla font kindle epub rendering
- **Audio:** BOOKKRAFTAI.COM/B69

#### Scrivener exports
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (Scrivener compile settings into a clean EPUB)
- **Social:** What you see while writing is not what Scrivener exports. Compile decides the book.
- **Keyword:** scrivener to epub kindle export
- **Audio:** BOOKKRAFTAI.COM/B70

#### Vellum or by hand
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (cost and time compared: Vellum, manual, BookKraft AI)
- **Social:** An app buys you an evening. Doing it yourself buys control that carries to the next book.
- **Keyword:** vellum ebook formatting review
- **Audio:** BOOKKRAFTAI.COM/B71

#### Footnotes or endnotes
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (how a footnote link jumps on a reflowable screen)
- **Social:** A reflowing screen has no bottom of the page, so a footnote becomes a journey. Give it a way back.
- **Keyword:** footnotes to endnotes epub conversion
- **Audio:** BOOKKRAFTAI.COM/B72

#### Multi-level contents
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (a three-level nested contents tree)
- **Social:** Four levels of contents is a wall of indents nobody scrolls. Two is the useful depth.
- **Keyword:** multi level toc epub kindle
- **Audio:** BOOKKRAFTAI.COM/B73

#### Device testing
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (the same page rendered on three devices)
- **Social:** Your laptop is the one screen nobody will read the book on.
- **Keyword:** kindle previewer device testing checklist
- **Audio:** BOOKKRAFTAI.COM/B74

#### Error codes
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (error code to cause to fix, as a mapping table)
- **Social:** Forty EPUBCheck lines are usually four faults. Fix the first one and half the list disappears.
- **Keyword:** epubcheck error codes explained
- **Audio:** BOOKKRAFTAI.COM/B75

#### MOBI is dead
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (MOBI deprecation timeline and the conversion path out)
- **Social:** Amazon stopped taking MOBI. If that is still your master file, it has nowhere left to go.
- **Keyword:** convert mobi to epub3 kindle 2025
- **Audio:** BOOKKRAFTAI.COM/B76

#### Back matter
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (the page after the last line: the next book, then one ask, then the housekeeping)
- **Social:** Front matter is spent out of the free sample. The back of the book is the only free space you have.
- **Keyword:** book back matter order self published
- **Audio:** BOOKKRAFTAI.COM/B77

#### Embedding a font
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (font licence check into an @font-face embed)
- **Social:** Embedding puts your font in the file. The reader's device still gets a vote.
- **Keyword:** embed custom font epub legally
- **Audio:** BOOKKRAFTAI.COM/B78

#### Poetry line breaks
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (stanza breaks preserved by CSS, and lost without it)
- **Social:** Where a line ends is the poem. A wrap that looks like a line break is a rewrite you did not make.
- **Keyword:** poetry formatting epub line breaks
- **Audio:** BOOKKRAFTAI.COM/B79

#### Code blocks
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (monospace with syntax highlighting, rendered on an e-reader)
- **Social:** A phone gives your code about forty characters. Past that the indentation starts lying.
- **Keyword:** code block formatting epub kindle
- **Audio:** BOOKKRAFTAI.COM/B80

#### Maths with MathML
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (MathML source into a rendered equation)
- **Social:** Text where you can, MathML where you must, a picture only as a last resort with the equation in its alt text.
- **Keyword:** math equations epub kindle mathml
- **Audio:** BOOKKRAFTAI.COM/B81

#### Picture books
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (reflowable against fixed layout, picture and text positions)
- **Social:** Fixed layout keeps your spread and takes the reader's font size. It is a trade, not an upgrade.
- **Keyword:** fixed layout epub childrens book
- **Audio:** BOOKKRAFTAI.COM/B82

#### Ingredient tables
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (a recipe card grid: ingredients column beside the steps)
- **Social:** A four-column recipe loses its method column on a phone, and strands 200 on a line away from the flour.
- **Keyword:** cookbook epub formatting ingredients table
- **Audio:** BOOKKRAFTAI.COM/B83

#### Workbooks
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (a fill-in field, and what the reader's typing does)
- **Social:** An ebook has nowhere to write. Put the exercise on paper, or on a sheet they can print.
- **Keyword:** interactive epub workbook fields
- **Audio:** BOOKKRAFTAI.COM/B84

#### DRM: on or off
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (DRM on against off: reader experience and piracy risk)
- **Social:** DRM is a lock on the file, not on the internet, and you only get to pick once.
- **Keyword:** kdp drm vs no drm ebook
- **Audio:** BOOKKRAFTAI.COM/B85

#### Updating a book
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (an update uploaded, and what existing customers get)
- **Social:** You can replace the file. You cannot replace the copy already on somebody's shelf.
- **Keyword:** update published kindle book file
- **Audio:** BOOKKRAFTAI.COM/B86

#### A heavy EPUB file
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (chapter splitting against a single file, load time)
- **Social:** Pictures make an ebook heavy. One giant file makes it slow. Two different fixes.
- **Keyword:** epub file size optimization large book
- **Audio:** BOOKKRAFTAI.COM/B87

#### ONIX metadata
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (ONIX field mapping: title, author, BISAC)
- **Social:** You rarely write ONIX by hand. You do decide what goes in it, in the form you already filled.
- **Keyword:** onix metadata ebook explained
- **Audio:** BOOKKRAFTAI.COM/B88

#### Large print
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (one manuscript into two paperbacks, the type set at 16 point and up, and the page count that follows)
- **Social:** Large print is a second paperback with its own ISBN, not a bigger font in the same file.
- **Keyword:** kdp large print book font size
- **Audio:** BOOKKRAFTAI.COM/B89

#### Choosing a trim size
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (common trim sizes compared: 5x8, 6x9, 8.5x11)
- **Social:** Trim size isn't taste. It sets the page count, the spine and your lowest price.
- **Keyword:** kdp trim size formatting guide
- **Audio:** BOOKKRAFTAI.COM/B90

#### Pages and locations
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (static page numbers against dynamic locations)
- **Social:** A location is a position in your file. Only a paper edition has a page 112.
- **Keyword:** print page numbers vs ebook location
- **Audio:** BOOKKRAFTAI.COM/B91

#### Front matter
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (front matter by genre: fiction, non-fiction, academic)
- **Social:** Six pages of front matter means the free sample ends before your book begins.
- **Keyword:** front matter template ebook genre
- **Audio:** BOOKKRAFTAI.COM/B92

#### Names and spelling
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (name and spelling drift, caught by a scan)
- **Social:** Consistency is a list, not a memory. Keep it while you write, and search both spellings.
- **Keyword:** manuscript consistency checker names
- **Audio:** BOOKKRAFTAI.COM/B93

#### Series formatting
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (one series template applied across every book in the set)
- **Social:** Book two is book one with the words swapped. Everything else belongs in a template.
- **Keyword:** format book series consistent style
- **Audio:** BOOKKRAFTAI.COM/B94

#### Read-aloud
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (text and audio synced, the line highlighting itself)
- **Social:** A device reads any book for free. An overlay is your voice, and it has to be made.
- **Keyword:** epub3 media overlay read aloud
- **Audio:** BOOKKRAFTAI.COM/B95

#### Glossary and index
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (an index term jumping to its place in the text)
- **Social:** An index entry that still says page 112 is a dead end. Point it at the text instead.
- **Keyword:** glossary index formatting epub
- **Audio:** BOOKKRAFTAI.COM/B96

#### Comics and manga
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (panel grid positioning in a fixed layout)
- **Social:** A comic page on a phone is six thumbnails. The panel has to become the page.
- **Keyword:** comic manga fixed layout epub kdp
- **Audio:** BOOKKRAFTAI.COM/B97

#### Dark mode
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (light against dark mode, contrast compared)
- **Social:** A white box on a dark page is a lamp. Set only the colours you actually mean.
- **Keyword:** dark mode epub css kindle
- **Audio:** BOOKKRAFTAI.COM/B98

#### Google Docs
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (a Google Docs export, and the hidden markup cleaned out of it)
- **Social:** Docs makes a chapter title look like a chapter. A converter needs it to be one.
- **Keyword:** google docs to epub kindle clean
- **Audio:** BOOKKRAFTAI.COM/B99

#### Before you upload
Advanced formatting · diagram
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:** diagram (a 15-point pre-submission QA checklist)
- **Social:** None of it is new. It is the book you already made, checked in the order that finds things.
- **Keyword:** ebook formatting qa checklist before kdp
- **Audio:** BOOKKRAFTAI.COM/B100

---

