# Blocks

The backlog. One entry per page you intend to write, in any order. The `/block` skill
reads this to know what a page is about before it drafts anything, so the more honest
these lines are, the less you have to fix later.

Nothing here is printed. The page gets written from it.

Keep the four lines. They map onto the page:

- **What** becomes the explainer.
- **Use when** decides whether the page is even worth writing.
- **Action** becomes the box at the bottom of the page.
- **Band** tells the skill whether to draw a diagram or generate a photo.

Two more lines are optional and NEITHER is printed. **Social** is the one-line hook for a
post about this page, written for someone scrolling rather than someone reading.
**Keyword** is the search phrase the page answers — keep it beside the page you are
writing, not in a research file you have to remember to open. **Audio** is a link to a
recording of the page; give it a real URL and the build prints a QR code and a Listen
line into that page's footer, with no edit to the page itself. Pair them with the page's
diagram and you have the post:

    node engine/tools/export-social.mjs books/<slug>     # captions.json + captions.csv
    node engine/tools/export-diagrams.mjs books/<slug>   # the images to go with them

---

## Part 1 · Your first part

#### SSRF
Security · diagram
- **What:** an attacker gives your app a link that points back at your own machine, so
  your app fetches something private and hands it over.
- **Use when:** your app fetches any URL a user gave it. **Skip when:** it never does.
- **Action:** "I fetch user-supplied URLs. Add an SSRF guard that blocks private IPs and
  unsafe schemes, re-checked when the address resolves."
- **Band:** diagram (attack: there and back across a trust boundary, red leak arrow)
- **Social:** Your app can reach things an attacker cannot. That is exactly what they borrow it for.
- **Keyword:** ssrf guard user supplied url
- **Audio:** <url of the recording>

---

<!-- Copy the shape above for your own pages.

#### <Title>
<Category> · <diagram|photo>
- **What:**
- **Use when:**  ... **Skip when:**
- **Action:**
- **Band:**
- **Social:**   <- optional, never printed, one line for a post
- **Keyword:**  <- optional, never printed, the search phrase this page answers
- **Audio:**    <- optional, a URL: prints a QR + Listen in the footer when set
-->
