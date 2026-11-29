// Fails if any photo or video file is in the repo. Family media lives only
// on the iPad. Icons are generated into dist/ at build time, never committed.

import { readdir } from 'node:fs/promises';
import path from 'node:path';

const SKIP = new Set(['node_modules', 'dist', '.git', 'clips']); // clips/ is local render output, never committed
const MEDIA = /\.(jpe?g|png|heic|heif|gif|webp|avif|bmp|tiff?|mp4|mov|m4v|avi|mkv|webm)$/i;
const BACKUP = /^family-backup.*\.json$/i;
// 3D models ship with texture images; those live in public/models and nowhere else.
const MODELS = path.join('public', 'models') + path.sep;

async function walk(dir, found = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, found);
    else if ((MEDIA.test(entry.name) && !full.startsWith(MODELS)) || BACKUP.test(entry.name)) found.push(full);
  }
  return found;
}

const found = await walk('.');
if (found.length) {
  console.error('Media lint failed. These files must not be in the repo:');
  for (const f of found) console.error(`  ${f}`);
  process.exit(1);
}
console.log('media lint: ok');
