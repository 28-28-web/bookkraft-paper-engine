import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import https from 'https';

const API_KEY = process.env.ELEVENLABS_API_KEY;
const VOICE_ID = 'rq8tC7E5kK5WOOEAQpT5';
const MODEL_ID = 'eleven_flash_v2_5';
const OUTPUT_DIR = './audio';

if (!API_KEY) {
  console.error('Error: ELEVENLABS_API_KEY not set in .env');
  process.exit(1);
}

const scripts = [
  { id: 1, title: "Manuscript hygiene", text: "Let's say the manuscript is done and it looks fine on screen. Press Ctrl+Shift+8, read one chapter with the marks on, and delete every tab, double space and empty paragraph you find. You can't clean what you can't see. One Page, One Fix, fix number one." },
  { id: 2, title: "Choosing a book font", text: "One face for the body, one for headings, then stop. The font that always survives is the printed one. Choose one body face and one heading face, set them in your styles, and don't add a third anywhere in the book. One Page, One Fix, fix number two." },
  { id: 3, title: "Margins and bleed", text: "Let's say you set one inch all round, the way a school essay had. Turn on mirrored margins so the gutter falls on the inside of every page, then keep every picture inside the margin unless the book was built for bleed. A margin isn't white space you're wasting. One Page, One Fix, fix number three." },
  { id: 4, title: "Page breaks, not Enter", text: "Let's say chapter four ends halfway down the page, so you tap Enter until the cursor drops onto a fresh one. Delete the runs of empty paragraphs, then set \"page break before\" on your Heading 1 style once. Enter moves the text. A break moves the page. One Page, One Fix, fix number four." },
  { id: 5, title: "Spacing and indents", text: "Let's say you indent every paragraph and add a blank line. Open your body paragraph style and pick one: a first-line indent, or space after. Then delete the tabs and blank lines doing the same job by hand. Two signals for one thing is one too many. One Page, One Fix, fix number five." },
  { id: 6, title: "Headers and footers", text: "Paper counts pages. A screen counts progress. Number the body from its own page one, and let the ebook drop the rest. Put a section break after the front matter, unlink its header and footer from the section before, and start the numbering at the first chapter. One Page, One Fix, fix number six." },
  { id: 7, title: "Print resolution", text: "Let's say the photo was sharp when you dropped it in, and the proof came back soft. Start from the original file if one exists. The web copy is already as good as it gets. Find that setting and turn it off before the first save, not after. Every save is a chance to lose it quietly. One Page, One Fix, fix number seven." },
  { id: 8, title: "Drop caps", text: "Let's say you want every chapter to open with a big first letter. Style the drop cap on the first letter in CSS, never as an image, then look at the chapter with the float switched off. Decoration that has to work isn't decoration. One Page, One Fix, fix number eight." },
  { id: 9, title: "Heading levels", text: "Let's say you make a chapter title big and bold and move on. Apply Heading 1 to every chapter title and Heading 2 to the sections inside. Change how they look by editing the style, not the text. Big and bold is a look. A heading is a fact. One Page, One Fix, fix number nine." },
  { id: 10, title: "Links that work", text: "Point at a bookmark, never at a page. The only link that can cost you the book is one to a rival shop. Tap every link in Kindle Previewer. Internal ones should jump, external ones should open, and none should point at another bookshop. One Page, One Fix, fix number ten." },
  { id: 11, title: "Smart table design", text: "Let's say you paste in a table that looked right in Word. Open every table on the smallest screen in Kindle Previewer. Anything past three columns, cut it down or split it in two. A table too wide to see is one nobody reads. One Page, One Fix, fix number eleven." },
  { id: 12, title: "Bullets and lists", text: "Let's say the list looks like a list, because you typed a dash in front of every line. To the file it's a paragraph starting with a hyphen. The second line wraps back under the dash, and the shape falls apart when a reader turns the type size up. Nested items are worse, because nothing is nested. One Page, One Fix, fix number twelve." },
  { id: 13, title: "Editing the AI out", text: "Let's say a chapter came back from the model reading smoothly, and slightly dead. Read a page aloud and mark every sentence that runs the same length as the one before it. Break two of them, join two more, and cut any sentence that only restates the one above. Rewrite the rhythm, not just the words. One Page, One Fix, fix number thirteen." },
  { id: 14, title: "Title and copyright", text: "The shortest two pages in the book still have to be there. Neither of them is numbered. Put a title page and a copyright page in front of chapter one, keep each to a handful of lines, and leave the numbering off both. One Page, One Fix, fix number fourteen." },
  { id: 15, title: "The print test read", text: "Let's say the file passed every check, and you've never seen a page of it printed. Squint at it. Anything that jumps out is a layout fault, not a typo. Hold the spine flat. If you have to fight the book to read the inside column, the gutter is too small. Paper shows you what the screen was hiding. One Page, One Fix, fix number fifteen." },
  { id: 16, title: "Inside an EPUB", text: "An EPUB is a zip with rules about its first file. The manifest decides what exists and in what order, so a chapter that isn't listed there simply isn't in the book. Rename a copy of your EPUB to .zip, unzip it, and read content.opf. One Page, One Fix, fix number sixteen." },
  { id: 17, title: "The NCX file", text: "One you can read. The other you can jump with. Only the second one is built from your Heading styles. Open the file in Kindle Previewer, tap Go To, and confirm Table of Contents is there and every chapter jumps. One Page, One Fix, fix number seventeen." },
  { id: 18, title: "Justified or ragged", text: "Justified text with no hyphenation pays for the straight edge in white space. Look at a phone column before you decide. Open a chapter on the narrowest device you sell to, turn the type up to a large size, and read a full page before you settle the body alignment. One Page, One Fix, fix number eighteen." },
  { id: 19, title: "Media queries", text: "A query sees the screen, never the reader's type size. Build a layout that holds at any width. Replace fixed pixel widths with em or per cent, then add a query only where a figure must stack. One Page, One Fix, fix number nineteen." },
  { id: 20, title: "Diagrams as SVG", text: "A diagram is lines and labels, not photography. Ship it as lines and it stays sharp on a screen you will never own. Put your next diagram in as inline SVG, then enlarge it on a phone and read the smallest label. One Page, One Fix, fix number twenty." },
  { id: 21, title: "EPUBCheck", text: "Let's say the file opens fine on your laptop, so you upload it. A rejection rarely says which line. This does. A code, a file and a line number. That is the whole message. Clear every error first. Then go and look at the pages. Better a red line in your terminal than an email from Amazon. One Page, One Fix, fix number twenty-one." },
  { id: 22, title: "The OPF metadata", text: "Your listing comes from the shop's form. What a device puts on the shelf comes from this file, so it is worth opening once. Unzip a copy and check the title, the language and the identifier line by line. One Page, One Fix, fix number twenty-two." },
  { id: 23, title: "Reflowable or fixed", text: "Let's say your book has a layout you spent a week on. Ask whether the page has to look like that, or only has to read well. Only the first answer justifies a fixed layout. Choose for the content, not for the design you liked. One Page, One Fix, fix number twenty-three." },
  { id: 24, title: "Colour on E Ink", text: "If colour is the only difference, the page loses the difference. Give it a label, a weight or a shape as well. Turn one colour page greyscale. Anything you can no longer tell apart needs a second signal. One Page, One Fix, fix number twenty-four." },
  { id: 25, title: "Collapsing margins", text: "Vertical margins don't add up, they merge into the larger of the two. Space on one side, padding when it has to hold. Give paragraphs a bottom margin and no top margin, then use padding wherever a gap must not merge. One Page, One Fix, fix number twenty-five." },
  { id: 26, title: "Font licences", text: "Let's say you found the perfect font for the whole book. Open the font's licence file and look for embedding rights. If it doesn't grant them, pick a family under the SIL Open Font License instead. A font you can use isn't always a font you can send. One Page, One Fix, fix number twenty-six." },
  { id: 27, title: "Missing images", text: "If it isn't in the file, it isn't in the book. Keep every picture inside, spelled exactly as the page asks for it. Run EPUBCheck and fix every missing-resource error, then confirm no image points at a web address. One Page, One Fix, fix number twenty-seven." },
  { id: 28, title: "The stylesheet", text: "A book stylesheet is mostly restraint. Name the structure, set one gap, and leave the rest alone. Open your CSS and remove every pixel font size and every fixed width, then read a chapter again. One Page, One Fix, fix number twenty-eight." },
  { id: 29, title: "The cover image", text: "A cover in the folder is not a cover. The manifest has to point at it, and twice if you care about older devices. Open the finished book in a library view. A grey placeholder means the cover is declared wrong, not missing. One Page, One Fix, fix number twenty-nine." },
  { id: 30, title: "Kindle Previewer", text: "Look at it on the thing people read on. The app you built the file in is not one of them. Walk one chapter through Kindle Previewer on e-ink, tablet and phone, with the font size turned up, before you upload anything. One Page, One Fix, fix number thirty." },
  { id: 31, title: "Writing alt text", text: "Decorative pictures take an empty alt. The rest take one sentence saying what they tell you, not what they look like. List every image in the book, mark the decorative ones with an empty alt, and give each of the rest one sentence that carries what it shows. One Page, One Fix, fix number thirty-one." },
  { id: 32, title: "Special characters", text: "Symbols mean encoding. Boxes mean font. Two faults that look alike and are fixed in different places. Re-save the manuscript as UTF-8, rebuild, then check every accented name, curly quote and symbol you use. One Page, One Fix, fix number thirty-two." },
  { id: 33, title: "Reader settings", text: "You set the structure. They set the surface. Design for the half you actually control, and let the rest move. Set the type two sizes larger than you would ever use, read a chapter, and see what falls apart. One Page, One Fix, fix number thirty-three." },
  { id: 34, title: "A perfect B5 page", text: "Margins decide the block, the block decides the line. Set the type size until a full line lands in the sixties, then stop. Print a page, count the characters in three full lines, and change the type size until they land in the sixties. One Page, One Fix, fix number thirty-four." },
  { id: 35, title: "The cleanup pass", text: "Markup should say what the text is, never how it looked in the app you left. If a tag survives that test, keep it. Open the exported XHTML, search for class=, and delete every span that only carries a font. One Page, One Fix, fix number thirty-five." },
  { id: 36, title: "The thumbnail test", text: "A shop is a grid of thumbnails. If the title doesn't read at that size, nothing else on the cover gets a turn. Scale the cover to about 60 pixels wide and look at it from arm's length. Redo whatever you can't read. One Page, One Fix, fix number thirty-six." },
  { id: 37, title: "Cover geometry", text: "The cover is one piece of paper, not three. Its size comes from the interior, so the interior is finished first. Finish the interior first so the page count is final, then build the artwork on KDP's template for that exact trim, count and paper. One Page, One Fix, fix number thirty-seven." },
  { id: 38, title: "Spine thickness maths", text: "The spine is the last thing to know, not the first. Lock the interior, then let the arithmetic happen. Lock the interior, take the final page count from the proof, then generate the cover template with that count and your paper choice. One Page, One Fix, fix number thirty-eight." },
  { id: 39, title: "The barcode safe zone", text: "Let's say the back cover art runs right to the edges. Open the cover template, find the marked barcode area on the back, and keep text and busy artwork out of it. Decide what is under it before Amazon decides for you. One Page, One Fix, fix number thirty-nine." },
  { id: 40, title: "The print cover PDF", text: "Let's say you export the cover the way you'd export anything. Set it at export. It cannot be added to a finished PDF. Every font in the file, embedded. Including the ones in the barcode panel. Flatten, export at full size, then order the proof. A screen glows. Paper does not. One Page, One Fix, fix number forty." },
  { id: 41, title: "Mockups", text: "A mockup sells the book. The flat file is the book. Keep them in two folders and never let them meet. Finish the cover, upload the flat file, and only then generate mockups from it. One Page, One Fix, fix number forty-one." },
  { id: 42, title: "Prompting an AI cover", text: "Let's say you ask a model for a cover with your title on it. Ask for the scene with no text in it, at cover proportions, then add title and author over it in Canva or your design tool. Let it paint. Do the lettering yourself. One Page, One Fix, fix number forty-two." },
  { id: 43, title: "A cover series", text: "A series is one design with a variable. Change that one thing, keep everything else exactly where it was. Lay book one out on a grid, then make book two by changing only the artwork and the words. One Page, One Fix, fix number forty-three." },
  { id: 44, title: "Letter art", text: "An ornamented letter has to be the whole picture, not decoration sprinkled round the type. Let the letter fill the cover, set the title plainly beneath it, and file the licence beside the artwork. One Page, One Fix, fix number forty-four." },
  { id: 45, title: "Canva covers", text: "Let's say you start from a template and change the words. Swap the typeface, change the colour, move the title off centre. Then export as a print PDF at the template's size. A template is a starting point, not a cover. One Page, One Fix, fix number forty-five." },
  { id: 46, title: "Metadata mismatch", text: "Let's say the subtitle is on the cover but not in the form. Put the cover on screen next to the KDP form and compare the title, the subtitle and the author, word for word. Two places to say it, one thing to say. One Page, One Fix, fix number forty-six." },
  { id: 47, title: "Out of margin", text: "Let's say the text looked fine in Word, and KDP says it's outside the margins. Look up the inside margin for your final page count, set it in the document, and re-run the KDP previewer until nothing is flagged. The printable page is smaller than the paper. Always. One Page, One Fix, fix number forty-seven." },
  { id: 48, title: "Spine text", text: "Let's say the book is short, and the spine comes back empty. The spine's width is the page count times the paper, and a slim book leaves a strip a few millimetres across. Printing on that is a gamble: a press shifts by a hair and your name wraps onto the front cover. One Page, One Fix, fix number forty-eight." },
  { id: 49, title: "Low-resolution images", text: "Let's say KDP warns that four of your images are below print quality. Resolution is not a property of the file alone. It depends on how big you print it. Software can invent pixels. It cannot invent what was never photographed. Pixels can be added. Detail cannot. One Page, One Fix, fix number forty-nine." },
  { id: 50, title: "Unembedded fonts", text: "Let's say the proof came back set in a font you never chose. Open the PDF's document properties, find the fonts tab, and confirm every entry says embedded. Re-export if any does not. Name a font and the press shrugs. Send it and it obeys. One Page, One Fix, fix number fifty." },
  { id: 51, title: "The copyright flag", text: "Let's say the book goes quiet in review, and then an email arrives. The listing is held, not refused. Nothing else happens until somebody answers. A machine spotted a resemblance. It is a question about paperwork, not an accusation. A flag is a question. Answer it the same week. One Page, One Fix, fix number fifty-one." },
  { id: 52, title: "Wrong bleed settings", text: "Let's say a photo fills the page, and the proof comes back with a white hairline down one side. Decide bleed or no bleed once, build the PDF that way, and pick the same option in KDP. Then check the previewer's edges. Ink past the edge, or a white line down the page. One Page, One Fix, fix number fifty-two." },
  { id: 53, title: "The ISBN already used", text: "Let's say the paperback is live, so you put its ISBN on the hardcover too. Assign a separate ISBN to every print format, and let the Kindle edition run on its ASIN. Never move a number between formats. A different book to the machine, even when it's the same words. One Page, One Fix, fix number fifty-three." },
  { id: 54, title: "Blank pages", text: "Let's say the interior is refused for blank pages, and you cannot see any. A page can be empty on screen and still hold something the printer counts. Two of these are invisible until you turn formatting marks on. Check the very last page too. A trailing break makes a page nobody wrote. An empty page still gets printed, and still gets counted. One Page, One Fix, fix number fifty-four." },
  { id: 55, title: "Cover size mismatch", text: "Let's say the cover is finished, and KDP says the dimensions are wrong. Nothing is wrong with the artwork. The canvas is the wrong width. Change any one of the three and the required cover changes width. Never stretch the old file to fit. Rebuild on the template you were given. The cover is sized by the interior. Finish that first. One Page, One Fix, fix number fifty-five." },
  { id: 56, title: "The KDP dashboard", text: "Let's say you've signed in, and the screen is four tabs and a button. Open the Bookshelf and create the title there first. Everything else on the dashboard reports on what that row is doing. Four tabs. Only one of them publishes anything. One Page, One Fix, fix number fifty-six." },
  { id: 57, title: "The launch previewer", text: "It measures geometry and judges nothing. Clear every flag, then order the proof for everything it cannot see. Page through the previewer to the end, clear every warning, and only then order a proof copy. One Page, One Fix, fix number fifty-seven." },
  { id: 58, title: "Tax and bank setup", text: "The interview comes before the first sale, not after it. Skipped, it costs you the highest rate and a reclaim. Answer the tax interview and add the payment account in the same sitting, before the first book goes live. One Page, One Fix, fix number fifty-eight." },
  { id: 59, title: "Territories and rights", text: "Let's say you tick worldwide, because the book is yours. Tick worldwide only when nobody else holds it anywhere. Otherwise list the territories you do hold. You can widen it later without unpublishing. Sell where you own it. Nowhere else. One Page, One Fix, fix number fifty-nine." },
  { id: 60, title: "Expanded distribution", text: "Let's say you tick expanded distribution because more shops sounds better. Work out 40% of your list price minus the print cost. If that number is worth having, tick it. If it is pennies, don't. The wider shelf is real. You buy it with royalty. One Page, One Fix, fix number sixty." },
  { id: 61, title: "Pricing: 8.99 or 9.99", text: "Let's say you're choosing between 8.99 and 9.99. The royalty rate is the same either way. Amazon pays 70% anywhere from 2.99 to 9.99, minus a delivery fee that grows with your file size, so between those two prices you are choosing positioning, not a rate. One Page, One Fix, fix number sixty-one." },
  { id: 62, title: "The 99-cent ending", text: "Let's say you price the ebook at a round 8.00, because it's tidier. Search your category, note how the top twenty end their prices, and pick the same convention unless you have a reason not to. The ending is a signal. It is not a strategy. One Page, One Fix, fix number sixty-two." },
  { id: 63, title: "A pre-order", text: "The date that binds you is the file deadline, not the release. Work backwards from that one and announce the other. Mark the file deadline first, then the release. Treat the earlier one as the day the book is due. One Page, One Fix, fix number sixty-three." },
  { id: 64, title: "Linking the editions", text: "Let's say the paperback and the Kindle edition are both live, on two different pages. Two pages split your reviews and your ranking. A reader finds one and never sees the other. It is a text match, not a judgement. One extra word and they stay apart. One page, both formats, all the reviews in one place. One Page, One Fix, fix number sixty-four." },
  { id: 65, title: "What printing costs", text: "Royalty is a share of what's left after printing. Page count is the lever you actually control, and you set it at the trim. Put your page count and trim in at two list prices, and read what's left after the print cost before you choose. One Page, One Fix, fix number sixty-five." },
  { id: 66, title: "Screen readers", text: "Let's say a reader listens to your book instead of looking at it. Nothing here is extra work if the structure is already right. Style the headings, write the alt text, declare the language. A well-made book reads itself out loud. One Page, One Fix, fix number sixty-six." },
  { id: 67, title: "The Accessibility Act", text: "Let's say you sell worldwide, which includes the European Union. Ticking worldwide includes it. Very small publishers can be exempt, so check your own case. Nothing new. It is the list this book has been asking for all along. The law asks for a well-made book. So does everyone else. One Page, One Fix, fix number sixty-seven." },
  { id: 68, title: "Right-to-left books", text: "Direction is a property of the book and of the text, declared twice. It is not a paragraph you aligned to the right. Set page-progression-direction on the spine and dir on every chapter's html, then open the book and see which edge it starts at. One Page, One Fix, fix number sixty-eight." },
  { id: 69, title: "Bengali on Kindle", text: "A Bengali line is not letters in a row. The shaping lives in the font, so the font has to travel with the book. Open a Bengali chapter on the device itself, switch the publisher font off, and look at the conjuncts. One Page, One Fix, fix number sixty-nine." },
  { id: 70, title: "Scrivener exports", text: "Let's say you compile to EPUB and the chapters come out looking nothing like the draft. Give every document a section type, style your headings instead of formatting them, then compile to EPUB 3 and run EPUBCheck. Write in the editor. Decide the book in compile. One Page, One Fix, fix number seventy." },
  { id: 71, title: "Vellum or by hand", text: "Let's say you're deciding whether to buy the app everyone recommends. If this is your only book and you own a Mac, buy the app. If there will be a shelf of them, spend the first evening learning the file instead. Buy the hours, or buy the control. Not both. One Page, One Fix, fix number seventy-one." },
  { id: 72, title: "Footnotes or endnotes", text: "Let's say your manuscript has footnotes at the bottom of each page. A reflowing screen has no bottom of the page: the page changes size with the reader's font. So the export turns each note into a link, and a note without a return link strands the reader at the back of the chapter. One Page, One Fix, fix number seventy-two." },
  { id: 73, title: "Multi-level contents", text: "Let's say the book has parts, chapters, sections and subsections. All four can go in the contents, and on your screen it looks thorough. On a phone it becomes a column of indents nobody scrolls to the end of, and some readers flatten the deeper levels back out regardless. One Page, One Fix, fix number seventy-three." },
  { id: 74, title: "Device testing", text: "Let's say it looks right on your laptop, so you call it done. If the red and the green go the same grey, the picture has stopped explaining. Push the font size up two steps while you are there. That is how a real reader has it. Your laptop is the one screen nobody reads it on. One Page, One Fix, fix number seventy-four." },
  { id: 75, title: "Error codes", text: "Let's say EPUBCheck prints forty lines and every one starts with letters. Take the first ERROR, open the file it names at the line it names, fix that, and re-run. Ignore the count until the second run. Fix the first one. Half the list goes with it. One Page, One Fix, fix number seventy-five." },
  { id: 76, title: "MOBI is dead", text: "Keep the source, not the export. One EPUB master, converted once, and Amazon makes its own format from it. Convert the MOBI to EPUB 3, run EPUBCheck on what comes out, then archive the MOBI and edit only the EPUB. One Page, One Fix, fix number seventy-six." },
  { id: 77, title: "Back matter", text: "Let's say the reader has just finished the last sentence of the book. They're as close to you as they'll ever be. Put the next book first, with a working link. Four requests get none of them. Ask for the one you actually want. The back of the book is the only free space it has. One Page, One Fix, fix number seventy-seven." },
  { id: 78, title: "Embedding a font", text: "Let's say you've picked the font, and the licence says you're allowed to ship it. Subset it first, so it carries the characters your book prints, not every alphabet. @font-face only introduces the file. A style still has to use it. Embedding offers your font. The reader can still decline. One Page, One Fix, fix number seventy-eight." },
  { id: 79, title: "Poetry line breaks", text: "Let's say the poem reads correctly in Word, and comes out as prose on a phone. Give the verse style a small left indent and a negative first-line indent, so any line too long for the screen steps in instead of starting flush. Where the line ends is not a formatting detail. One Page, One Fix, fix number seventy-nine." },
  { id: 80, title: "Code blocks", text: "Let's say your book has code in it, and it looked fine at desktop width. Write the examples short enough to fit, and let the block keep its spaces. Break long expressions into named steps. Then it reads the same everywhere, in grey. One Page, One Fix, fix number eighty." },
  { id: 81, title: "Maths with MathML", text: "Let's say the equations came through as squares, or as nothing at all. Write simple maths as Unicode characters. Reach for MathML when the notation needs it, and if you fall back to an image, put the equation in its alt text. Text where you can. A picture only when you must. One Page, One Fix, fix number eighty-one." },
  { id: 82, title: "Picture books", text: "Let's say the words sit in a particular corner of every illustration. This is the one case where the layout is the content. Nothing reflows, which is the point. Design each page at one size and stay there. Keep the words as real text over the picture. Baked-in words cannot be read aloud. Fixed layout is a trade, not an upgrade. One Page, One Fix, fix number eighty-two." },
  { id: 83, title: "Ingredient tables", text: "Let's say each recipe is a four-column table, the way it sits on a page. Turn each recipe into a plain ingredient list with the quantity in the same line, then numbered steps. Keep tables for things that really are grids. Cooks read standing up, on the smallest screen they own. One Page, One Fix, fix number eighty-three." },
  { id: 84, title: "Workbooks", text: "An ebook has nowhere to write. Put the exercise on paper, or write it so a highlight and a note are enough. Decide where the reader writes before designing the exercise: the print edition, or a sheet they can print. One Page, One Fix, fix number eighty-four." },
  { id: 85, title: "DRM: on or off", text: "Let's say the upload form asks about DRM, and you tick it because it sounds safer. Settle the DRM question on the first upload, since it can't be undone for that book. Choose by what you want a paying reader to be able to do with a copy they bought. DRM is a lock on the file, not on the internet. One Page, One Fix, fix number eighty-five." },
  { id: 86, title: "Updating a book", text: "You can replace the file. You cannot replace the copy already on someone's shelf. Collect fixes in one working file, note what changed, run the previewer, then upload once. One Page, One Fix, fix number eighty-six." },
  { id: 87, title: "A heavy EPUB file", text: "Let's say the book opens straight away on your laptop and takes a breath on a Kindle. Export one file per chapter, and resize each image to the width it's shown at before saving it as a JPEG.Same book, a fraction of the megabytes. One Page, One Fix, fix number eighty-seven." },
  { id: 88, title: "ONIX metadata", text: "You rarely write ONIX by hand. You do decide what goes into it, in the form you already filled. Write the title, subtitle, contributors, series and categories once in a text file, and paste from it into every form. One Page, One Fix, fix number eighty-eight." },
  { id: 89, title: "Large print", text: "Let's say a reader asks whether the book comes in large print. The shop treats them as two books, because they are. Separate interior, separate ISBN, separate listing. Sixteen point is the usual floor, and eighteen is common. The space around the words counts too. The ebook already does this for free. The paperback has to be built. One Page, One Fix, fix number eighty-nine." },
  { id: 90, title: "Choosing a trim size", text: "Let's say you're picking between 5 by 8 and 6 by 9, and it feels like a matter of taste. Pick the trim your genre already uses, run the finished manuscript through it once, and read the page count before anybody starts the cover. Pick the trim first. Everything after it is measured from that. One Page, One Fix, fix number ninety." },
  { id: 91, title: "Pages and locations", text: "A location is a position in your file. A page number is a fact about the paper edition. Replace every \"see page 112\" in the ebook with a link, and add a print page map only if the paper edition is final. One Page, One Fix, fix number ninety-one." },
  { id: 92, title: "Front matter", text: "Let's say the book opens with six pages before anyone reads a sentence of it. Keep the title page, the copyright page and the contents at the front, and move the rest behind the last chapter. Then the sample opens on your first real page. One Page, One Fix, fix number ninety-two." },
  { id: 93, title: "Names and spelling", text: "Consistency is a list, not a memory. Keep it while you write, and search both spellings before you export. Open a file called style sheet, write every name and choice you have already made, and search both spellings of each. One Page, One Fix, fix number ninety-three." },
  { id: 94, title: "Series formatting", text: "Book two is book one with the words swapped. Everything that is not the words belongs in a template. Strip a finished book to its styles and page order, save that as the series template, and start the next one from it. One Page, One Fix, fix number ninety-four." },
  { id: 95, title: "Read-aloud", text: "A device reads any book for free. An overlay is your voice, and it has to be made, chapter by chapter. Build one chapter with its audio and timing file, then open it on every device you sell to before recording the rest. One Page, One Fix, fix number ninety-five." },
  { id: 96, title: "Glossary and index", text: "An index entry that still says 112is a dead end. Point every entry at the text itself. Take the print index, drop the numbers, link each entry to the place it refers to, and test ten of them on a device. One Page, One Fix, fix number ninety-six." },
  { id: 97, title: "Comics and manga", text: "Let's say a page that reads fine on paper turns into a grey grid on a phone. Build it fixed layout, mark each panel as its own region in reading order, and set the reading direction before you export. Then read a chapter of it on a phone. Nobody pinches and drags through a whole book. One Page, One Fix, fix number ninety-seven." },
  { id: 98, title: "Dark mode", text: "Set only the colours you mean, and let the rest come from the reader. A white box on a dark page is a lamp. Switch a chapter to the dark theme and look for anything that turned into a glowing rectangle or vanished. One Page, One Fix, fix number ninety-eight." },
  { id: 99, title: "Google Docs", text: "Let's say the book was written in Docs, and the converted EPUB reads like a web page. They look the same in Docs. Only one of them is a chapter. The web version carries housekeeping you'd then have to strip out by hand. If a chapter is missing there, it was never a heading in Docs. Docs writes for a browser. The book has to leave as a book. One Page, One Fix, fix number ninety-nine." },
  { id: 100, title: "Before you upload", text: "None of this is new. It is the book you already made, checked once more, in the order that finds things. Work the list in order on the finished file. If anything fails, fix it and start the list again from the top. One Page, One Fix, fix number one hundred." },
];

/* No outro: every clip ends on the fix itself. The old "One Page, One Fix, fix number N."
   numbered fixes by B-number, not by their place in the book, and the clips already
   recorded were cut to match (splice-outro.mjs). The id is only the clip's address,
   BOOKKRAFTAI.COM/B<id>, printed in a QR code. */
const OUTRO = / One Page, One Fix, fix number [a-z -]+\.$/;
for (const s of scripts) {
  if (!OUTRO.test(s.text)) { console.error(`Error: B${s.id} has no "fix number" outro`); process.exit(1); }
  s.text = s.text.replace(OUTRO, '');
}
/* --dry-run: print every outro and stop, before anything is sent to ElevenLabs */
if (process.argv.includes('--dry-run')) {
  for (const s of scripts) console.log(`B${s.id}  ${s.title}: ...${s.text.slice(-40)}`);
  process.exit(0);
}

async function generateAudio(file, text) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      text,
      model_id: MODEL_ID,
      voice_settings: { stability: 0.5, similarity_boost: 0.75 },
    });

    const options = {
      hostname: 'api.elevenlabs.io',
      path: `/v1/text-to-speech/${VOICE_ID}`,
      method: 'POST',
      headers: {
        'xi-api-key': API_KEY,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
      },
    };

    const req = https.request(options, (res) => {
      if (res.statusCode !== 200) {
        let err = '';
        res.on('data', d => err += d);
        res.on('end', () => reject(new Error(`${file}: HTTP ${res.statusCode} — ${err}`)));
        return;
      }
      const fileStream = fs.createWriteStream(file);
      res.pipe(fileStream);
      fileStream.on('finish', () => { console.log(`✓ ${file}`); resolve(); });
    });

    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function main() {
  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR);

  const start = parseInt(process.argv[2]) || 1;
  const end   = parseInt(process.argv[3]) || 100;
  const batch = scripts.filter(s => s.id >= start && s.id <= end);

  console.log(`Generating B${start}–B${end} (${batch.length} files)...\n`);

  for (const { id, text } of batch) {
    try {
      await generateAudio(path.join(OUTPUT_DIR, `B${id}.mp3`), text);
      await new Promise(r => setTimeout(r, 500));
    } catch (err) {
      console.error(`✗ B${id}: ${err.message}`);
    }
  }

  console.log('\nDone. Files in ./audio/');
}

main();
