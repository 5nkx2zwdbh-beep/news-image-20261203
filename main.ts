// main.ts — news-image-20261203 entry.
//
// Copies the front-page image (entry.png) to the output directory,
// byte for byte, after checking it really is a PNG of at most
// 1024x1024 pixels and 1 MiB. Node 22, standard library only.
// No network, no clock, no randomness: two runs write identical bytes.
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const src = new URL('./entry.png', import.meta.url);
const buf = readFileSync(src);

if (buf.length > 1048576) {
  throw new Error('entry.png exceeds 1 MiB');
}
if (buf.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
  throw new Error('entry.png is not a PNG');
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
