/* ==========================================================================
   splice-outro.mjs  -  take the numbered outro off every recorded clip
   --------------------------------------------------------------------------
   The clips were recorded ending "One Page, One Fix, fix number N.", and N
   was the clip's B-number, not its place in the book. Each clip is cut just
   before that outro and ends on the fix itself, with a short fade. Nothing
   is appended, and nothing is sent to ElevenLabs.

   The cut is found from the WORDS, not from pauses alone: faster-whisper
   (transcribe-words.py) gives every word a time, the outro starts at the
   last "One Page", and the cut goes at the end of the silence just before
   it. Then every cut clip is transcribed again and its last three words are
   checked against the last three words of its script, so a bad cut shows up
   in the report instead of in someone's earphones.

   Reads audio-old/ (the untouched originals, copied from audio/ on the first
   run), so a second run never cuts a clip twice. Names stay B1..B100: they
   are the addresses the printed QR codes point at.

   Usage:
       node splice-outro.mjs 1 16 100     test these clips -> audio-test/
       node splice-outro.mjs --all        all 100          -> audio/
   Exits 1 if any clip has no outro to find, or its kept ending does not match.
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const TRANSCRIBER = path.join(path.dirname(fileURLToPath(import.meta.url)), 'transcribe-words.py');

const argv = process.argv.slice(2);
const all = argv.includes('--all');
const ids = all ? Array.from({ length: 100 }, (_, i) => i + 1) : argv.map(Number).filter(Boolean);
if (!ids.length) { console.error('Usage: node splice-outro.mjs <id> [id ...] | --all'); process.exit(1); }

const ORIG = './audio-old';
const OUT = all ? './audio' : './audio-test';
const FADE = 0.15;                // s: fade over the end of the kept pause, so no click

if (!fs.existsSync(ORIG)) {
  fs.cpSync('./audio', ORIG, { recursive: true });
  console.log(`backed up ./audio -> ${ORIG}`);
}
fs.mkdirSync(OUT, { recursive: true });

/* ffmpeg reports on stderr */
const ff = (args) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr.split('\n').slice(-3).join(' '));
  return r.stderr;
};
const duration = (f) => Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration',
  '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout);
const silences = (f) => {
  const log = ff(['-i', f, '-af', 'silencedetect=noise=-35dB:d=0.05', '-f', 'null', '-']);
  const starts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => +m[1]);
  const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1]);
  return starts.map((s, i) => ({ start: s, end: ends[i] ?? duration(f) }));
};
/* one python process, one model load, for every file */
const transcribe = (files) => {
  const r = spawnSync('python', [TRANSCRIBER, ...files], { encoding: 'utf8', maxBuffer: 64 << 20 });
  if (r.status !== 0) throw new Error(`transcribe-words.py failed:\n${r.stderr.split('\n').slice(-5).join('\n')}`);
  return JSON.parse(r.stdout);
};
/* Words are compared after one normalisation, on both sides: lower case, punctuation
   to spaces, and every number spelled out. Whisper writes "1 page, 1 fix" for "One
   Page, One Fix", and "8.99" for a script's "8.99" or "eight ninety-nine". */
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven',
  'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const say = (n) => n < 20 ? ONES[n]
  : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : '')
  : n < 1000 ? `${ONES[Math.floor(n / 100)]} hundred` + (n % 100 ? ` ${say(n % 100)}` : '')
  : n < 1e6 ? `${say(Math.floor(n / 1000))} thousand` + (n % 1000 ? ` ${say(n % 1000)}` : '')
  : String(n);
const words = (s) => String(s).toLowerCase()
  .replace(/['’]/g, '')                                   // "can't" and "cant" are one word
  .replace(/\d+/g, (d) => ` ${say(Number(d))} `)
  .replace(/[^a-z0-9\s]/g, ' ')
  .split(/\s+/).filter(Boolean);
/* a transcript as normalised words, each keeping the time of the word it came from */
const tokens = (ws) => ws.flatMap((x) => words(x.w).map((t) => ({ t, start: x.start, end: x.end })));

/* each script's last three words, outro removed, to check the cut against */
const scriptEnd = new Map([...fs.readFileSync('./generate-audio.mjs', 'utf8')
  .matchAll(/\{ id: (\d+), title: "[^"]+", text: "((?:[^"\\]|\\.)*)" \}/g)]
  .map((m) => [+m[1], words(m[2].replace(/ One Page, One Fix, fix number [a-z -]+\.$/, '')).slice(-3).join(' ')]));

const srcOf = (id) => path.join(ORIG, `B${id}.mp3`);
const dstOf = (id) => path.join(OUT, `B${id}.mp3`);
console.log(`transcribing ${ids.length} original clip(s)...`);
const before = transcribe(ids.map(srcOf));

const done = [];
const rows = [];
for (const id of ids) {
  const src = srcOf(id);
  const w = tokens(before[src]);
  /* the outro starts at the LAST "one page" that is followed by "fix" */
  let at = -1;
  for (let i = w.length - 2; i > 0; i--) {
    if (w[i].t === 'one' && w[i + 1].t === 'page' && w.slice(i + 2).some((x) => x.t === 'fix')) { at = i; break; }
  }
  if (at < 1) {
    /* a clip that cannot be cut goes back to its original, never a stale earlier cut */
    if (all) fs.copyFileSync(src, dstOf(id));
    rows.push({ id, fail: 'no "One Page ... fix" outro found in the transcript (original kept)' });
    continue;
  }
  /* Whisper's word times only FIND the outro; they run up to 0.4 s early, so they never
     place the cut. The cut is the end of the last measured silence that finishes before
     "page" does: the sentence break before "One Page". The comma after "One Page," comes
     later and is ruled out by the same test. */
  /* The sentence break is the LONGEST silence between the start of the fix's last word
     and the end of "page". The gap between "One" and "Page" is always short (0.05-0.07 s),
     so picking the last silence instead, as before, left "...one" on the end of a clip. */
  const from = w[at - 1].start, pageEnd = w[at + 1].end;
  const gap = silences(src).filter((s) => s.start >= from && s.end <= pageEnd)
    .sort((a, b) => (b.end - b.start) - (a.end - a.start))[0];
  if (!gap) {
    if (all) fs.copyFileSync(src, dstOf(id));
    rows.push({ id, fail: `no silence between the last word and "One Page" (original kept)` });
    continue;
  }
  const cut = gap.end, pause = gap.end - gap.start;
  const fade = Math.min(FADE, pause);
  ff(['-i', src, '-af', `atrim=0:${cut.toFixed(3)},afade=t=out:st=${(cut - fade).toFixed(3)}:d=${fade.toFixed(3)}`,
    '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '128k', '-y', dstOf(id)]);
  done.push(id);
  rows.push({ id, cut, pause, removed: duration(src) - cut });
}

console.log(`transcribing ${done.length} cut clip(s) to check them...`);
const after = done.length ? transcribe(done.map(dstOf)) : {};
let bad = 0;
const lines = rows.map((r) => {
  if (r.fail) { bad += 1; return `  B${r.id}  NOT CUT: ${r.fail}`; }
  const kept = tokens(after[dstOf(r.id)]).map((x) => x.t);
  const last3 = kept.slice(-3).join(' ');
  /* a leftover "one" or a clipped last word both show up as a different last three */
  const ok = last3 === scriptEnd.get(r.id);
  if (!ok) bad += 1;
  return `  B${String(r.id).padEnd(3)} ${ok ? 'ok      ' : 'CHECK   '} kept "...${last3}"` +
    `${ok ? '' : `   script ends "...${scriptEnd.get(r.id)}"`}` +
    `   cut ${r.cut.toFixed(2)} s, pause kept ${r.pause.toFixed(2)} s, removed ${r.removed.toFixed(2)} s`;
});
console.log(lines.join('\n'));
console.log(`\n${done.length} cut, ${rows.length - done.length} not, ${bad} to check` +
  (all ? '' : '  (test run: ./audio is untouched)'));
process.exit(bad ? 1 : 0);
