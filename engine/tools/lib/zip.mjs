/* ==========================================================================
   lib/zip.mjs  -  the smallest ZIP writer that can write a legal EPUB
   --------------------------------------------------------------------------
   An EPUB is a ZIP with two rules a general-purpose zipper will happily break:

     1. "mimetype" must be the FIRST entry, and it must be STORED (method 0),
        never deflated, with no extra field.
     2. Everything else may be deflated.

   Node ships zlib and a CRC is thirty lines, so the engine writes the archive
   itself rather than taking a dependency for it. Timestamps are pinned, so
   building the same book twice gives you the same bytes.
   ========================================================================== */
import zlib from 'node:zlib';

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

/* A pinned DOS timestamp: 2020-01-01 00:00:00. Reproducible builds beat a
   "last modified" nobody reads inside an EPUB. */
const DOS_TIME = 0;
const DOS_DATE = ((2020 - 1980) << 9) | (1 << 5) | 1;

export class Zip {
  constructor() {
    this.parts = [];       // Buffers, in file order
    this.central = [];     // central-directory records
    this.offset = 0;
    this.names = new Set();
  }

  /** @param {string} name  @param {Buffer|string} data  @param {{store?:boolean}} opt */
  add(name, data, { store = false } = {}) {
    if (this.names.has(name)) throw new Error(`zip: duplicate entry ${name}`);
    this.names.add(name);

    const body = Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8');
    const deflated = store ? body : zlib.deflateRawSync(body, { level: 9 });
    /* deflate can grow tiny files; store those instead. */
    const useStore = store || deflated.length >= body.length;
    const payload = useStore ? body : deflated;
    const method = useStore ? 0 : 8;
    const crc = crc32(body);
    const nameBuf = Buffer.from(name, 'utf8');

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);             // version needed
    local.writeUInt16LE(0, 6);              // flags (no UTF-8 bit: names are ASCII)
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(payload.length, 18);
    local.writeUInt32LE(body.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);             // extra length: 0, required for mimetype

    this.parts.push(local, nameBuf, payload);

    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4);               // version made by
    cen.writeUInt16LE(20, 6);               // version needed
    cen.writeUInt16LE(0, 8);
    cen.writeUInt16LE(method, 10);
    cen.writeUInt16LE(DOS_TIME, 12);
    cen.writeUInt16LE(DOS_DATE, 14);
    cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(payload.length, 20);
    cen.writeUInt32LE(body.length, 24);
    cen.writeUInt16LE(nameBuf.length, 28);
    cen.writeUInt16LE(0, 30);               // extra
    cen.writeUInt16LE(0, 32);               // comment
    cen.writeUInt16LE(0, 34);               // disk
    cen.writeUInt16LE(0, 36);               // internal attrs
    cen.writeUInt32LE(0, 38);               // external attrs
    cen.writeUInt32LE(this.offset, 42);
    this.central.push(Buffer.concat([cen, nameBuf]));

    this.offset += local.length + nameBuf.length + payload.length;
    return this;
  }

  toBuffer() {
    const cd = Buffer.concat(this.central);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(0, 4);
    end.writeUInt16LE(0, 6);
    end.writeUInt16LE(this.central.length, 8);
    end.writeUInt16LE(this.central.length, 10);
    end.writeUInt32LE(cd.length, 12);
    end.writeUInt32LE(this.offset, 16);
    end.writeUInt16LE(0, 20);
    return Buffer.concat([...this.parts, cd, end]);
  }
}

/* -------------------------------------------------------------- reading back
   Just enough of the format to let check-epub.mjs open what we wrote (and any
   other EPUB) without a dependency. Stored and deflated entries only. */
export function unzip(buf) {
  const files = new Map();
  /* Find the end-of-central-directory, scanning back over any comment. */
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0 && i > buf.length - 22 - 65536; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd === -1) throw new Error('not a zip: no end-of-central-directory record');

  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('zip: bad central directory');
    const method = buf.readUInt16LE(p + 10);
    const crc = buf.readUInt32LE(p + 16);
    const compSize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const cmtLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nameLen).toString('utf8');

    const lNameLen = buf.readUInt16LE(local + 26);
    const lExtraLen = buf.readUInt16LE(local + 28);
    const start = local + 30 + lNameLen + lExtraLen;
    const raw = buf.slice(start, start + compSize);
    const data = method === 0 ? raw : zlib.inflateRawSync(raw);

    files.set(name, { name, data, method, crcOk: crc32(data) === crc, order: i, localOffset: local });
    p += 46 + nameLen + extraLen + cmtLen;
  }
  return files;
}
