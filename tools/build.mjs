// Builds one channel into dist/<channel>/:
//   index.html             everything inlined, with a content security policy
//   sw.js                  service worker stamped with the build id
//   manifest.webmanifest
//   icons/*.png            exported from public/icon.svg
//
// Usage: CHANNEL=next node tools/build.mjs      (channels: next, play)

import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { exportIcons, ICON_SIZES } from './icons.mjs';

const CHANNELS = ['next', 'play'];
const channel = process.env.CHANNEL || 'next';
if (!CHANNELS.includes(channel)) {
  throw new Error(`CHANNEL must be one of ${CHANNELS.join(', ')}; got "${channel}"`);
}

const LIMIT_RAW = 5 * 1024 * 1024;
const LIMIT_GZIP = 1.5 * 1024 * 1024;

const git = (cmd, fallback) => {
  try {
    return execSync(`git ${cmd}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return fallback;
  }
};

const buildInfo = {
  number: Number(process.env.BUILD_NUMBER || git('rev-list --count HEAD', '0')),
  sha: git('rev-parse --short HEAD', 'local'),
  channel,
  date: new Date().toISOString().slice(0, 10),
};
const buildId = `${buildInfo.number}-${buildInfo.sha}`;

const outDir = path.join('dist', channel);
await rm(outDir, { recursive: true, force: true });
await mkdir(path.join(outDir, 'icons'), { recursive: true });

// 1. Bundle the game into one script. SVG and CSS arrive as text.
const bundle = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  target: ['safari16.4'],
  minify: true,
  legalComments: 'none',
  write: false,
  loader: { '.svg': 'text', '.css': 'text' },
  define: {
    __BUILD__: JSON.stringify(buildInfo),
    __DEV_PANEL__: JSON.stringify(channel === 'next'),
  },
});
// An inline script must never contain a literal closing tag.
const js = bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = await readFile('src/styles.css', 'utf8');

// 2. The content security policy. connect-src 'self' is the privacy rule:
//    the page can reach its own address (for updates) and nothing else.
const scriptHash = createHash('sha256').update(js).digest('base64');
const csp = [
  "default-src 'none'",
  // 'self' and wasm are for the on-device cutout model in vendor/selfie/, which
  // ships with the game. No script from any other address can run.
  `script-src 'sha256-${scriptHash}' 'self' 'wasm-unsafe-eval'`,
  "style-src 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "media-src 'self' blob:",
  'font-src data:',
  // blob: is in-memory data (textures inside a .glb), not an address on the network.
  "connect-src 'self' blob:",
  "worker-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

// 3. index.html with everything inlined.
const template = await readFile('src/index.html', 'utf8');
const html = template
  .replace('%CSP%', csp)
  .replace('%BUILD_ID%', buildId)
  .replace('/*%CSS%*/', () => css)
  .replace('/*%JS%*/', () => js);
await writeFile(path.join(outDir, 'index.html'), html);

// 4. Icons, manifest, service worker.
await exportIcons('public/icon.svg', path.join(outDir, 'icons'));
const manifest = await readFile('public/manifest.webmanifest', 'utf8');
await writeFile(path.join(outDir, 'manifest.webmanifest'), manifest);

// Models: the park's pack pieces, plus anything dropped into the model slots.
await cp('public/models', path.join(outDir, 'models'), { recursive: true });
const modelFiles = (await readdir(path.join(outDir, 'models'), { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() && !entry.name.endsWith('.md'))
  .map((entry) => './' + path.relative(outDir, path.join(entry.parentPath ?? entry.path, entry.name)).split(path.sep).join('/'));

// Vendor: the on-device cutout model.
await cp('public/vendor', path.join(outDir, 'vendor'), { recursive: true });
const vendorFiles = (await readdir(path.join(outDir, 'vendor'), { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() && !entry.name.endsWith('.md'))
  .map((entry) => './' + path.relative(outDir, path.join(entry.parentPath ?? entry.path, entry.name)).split(path.sep).join('/'));

const precache = ['./', './manifest.webmanifest', ...ICON_SIZES.map((s) => `./icons/icon-${s}.png`), ...modelFiles, ...vendorFiles];
const sw = (await readFile('public/sw.js', 'utf8'))
  .replaceAll('__BUILD_ID__', buildId)
  .replaceAll('__CHANNEL__', channel)
  .replace("'__PRECACHE__'", JSON.stringify(precache));
await writeFile(path.join(outDir, 'sw.js'), sw);

// 5. Size report. The build fails when the page outgrows its budget.
const raw = (await stat(path.join(outDir, 'index.html'))).size;
const gz = gzipSync(html).length;
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
console.log(`build ${buildId} (${channel})  index.html ${kb(raw)} raw, ${kb(gz)} gzipped`);
if (raw > LIMIT_RAW || gz > LIMIT_GZIP) {
  throw new Error(`index.html is over budget (limits: ${kb(LIMIT_RAW)} raw, ${kb(LIMIT_GZIP)} gzipped)`);
}
