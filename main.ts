// main.ts — news-image-20261203 entry.
//
// Copies the front-page image (entry.png) to the output directory,
// byte for byte, after checking it really is a complete, valid PNG
// of at most 1024x1024 pixels and 1 MiB. Node 22, standard library
// only. No network, no clock, no randomness: two runs write identical
// bytes.
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[i] = c >>> 0;
}

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = crcTable[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const src = new URL('./entry.png', import.meta.url);
const buf = readFileSync(src);

if (buf.length > 1048576) {
  throw new Error('entry.png exceeds 1 MiB');
}
if (buf.length < 24 || buf.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
  throw new Error('entry.png is not a PNG');
}

let offset = 8;
let sawIend = false;
while (offset < buf.length) {
  if (offset + 12 > buf.length) {
    throw new Error('entry.png has a truncated chunk');
  }
  const length = buf.readUInt32BE(offset);
  const end = offset + 12 + length;
  if (end > buf.length) {
    throw new Error('entry.png has a truncated chunk');
  }
  const type = buf.subarray(offset + 4, offset + 8).toString('ascii');
  const expectedCrc = buf.readUInt32BE(end - 4);
  const actualCrc = crc32(buf.subarray(offset + 4, end - 4));
  if (actualCrc !== expectedCrc) {
    throw new Error(`entry.png chunk ${type} has an invalid CRC32`);
  }
  offset = end;
  if (type === 'IEND') {
    if (length !== 0 || offset !== buf.length) {
      throw new Error('entry.png has trailing data after IEND');
    }
    sawIend = true;
    break;
  }
}
if (!sawIend) {
  throw new Error('entry.png is missing an IEND chunk');
}

const width = buf.readUInt32BE(16);
const height = buf.readUInt32BE(20);
if (width > 1024 || height > 1024) {
  throw new Error(`entry.png is ${width}x${height}, over 1024x1024`);
}

mkdirSync(outDir, { recursive: true });
const dest = join(outDir, 'entry.png');
copyFileSync(src, dest);

// Read the copy back and compare byte for byte; a silent partial
// or corrupted write must fail loudly instead of shipping.
if (!readFileSync(dest).equals(buf)) {
  throw new Error('entry.png copy does not match the source');
}
