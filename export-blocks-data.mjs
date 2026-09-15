// Run from E:\paper-engine\
// node export-blocks-data.mjs
// Outputs: blocks-data.json

import fs from 'fs';
import path from 'path';

const BLOCKS_MD = './books/kindle-formatting-handbook/blocks.md';
const BOOK_JSON = './books/kindle-formatting-handbook/book.json';
const OUTPUT    = './blocks-data.json';

const md   = fs.readFileSync(BLOCKS_MD, 'utf8');
const book = JSON.parse(fs.readFileSync(BOOK_JSON, 'utf8'));

// Parse blocks.md
const blocks = [];
let current = null;

for (const line of md.split('\n')) {
  if (line.startsWith('#### ')) {
    if (current) blocks.push(current);
    current = { title: line.slice(5).trim(), social: '', audio: null, keyword: '' };
  } else if (current) {
    const social  = line.match(/^\s*-\s*\*\*Social:\*\*\s*(.+)/);
    const audio   = line.match(/BOOKKRAFTAI\.COM\/B(\d+)/);
    const keyword = line.match(/^\s*-\s*\*\*Keyword:\*\*\s*(.+)/);
    if (social)  current.social  = social[1].trim();
    if (audio)   current.audio   = parseInt(audio[1]);
    if (keyword) current.keyword = keyword[1].trim();
  }
}
if (current) blocks.push(current);

// Sort by audio B-number
blocks.sort((a, b) => a.audio - b.audio);

// Build output array
const output = blocks
  .filter(b => b.audio !== null)
  .map(b => ({
    id:      b.audio,
    title:   b.title,
    social:  b.social,
    keyword: b.keyword,
    audioUrl: `https://assets.bookkraftai.com/audio/opf/B${b.audio}.mp3`,
    pageUrl:  `https://bookkraftai.com/B${b.audio}`,
  }));

fs.writeFileSync(OUTPUT, JSON.stringify(output, null, 2));
console.log(`✓ ${output.length} blocks written to ${OUTPUT}`);
console.log(`  B1: ${output[0].title} — ${output[0].social.slice(0, 60)}...`);
console.log(`  B100: ${output[99].title}`);
