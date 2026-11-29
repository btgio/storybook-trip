// Renders the 3D look test in headless Chrome and writes stills or a clip.
//
//   node tools/clip3d.mjs stills 1 5 9.5 [--papa-face=/path/to/photo]
//   node tools/clip3d.mjs video [--papa-face=/path/to/photo]
//
// A face photo is read from wherever it lives, passed to the page in memory
// and never copied into the repo.

import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');

const WIDTH = 1280;
const HEIGHT = 960;
const FPS = 30;
const OUT = 'clips';

const args = process.argv.slice(2);
const mode = args[0];
const facePath = (args.find((a) => a.startsWith('--papa-face=')) || '').split('=')[1];
const times = args.slice(1).filter((a) => !a.startsWith('--')).map(Number);

await mkdir(OUT, { recursive: true });
const bundle = await build({
  entryPoints: ['experiments/look3d/entry.js'],
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  logLevel: 'warning',
});
const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#000}canvas{display:block}</style></head>
<body><canvas id="stage" width="${WIDTH}" height="${HEIGHT}"></canvas><script>${bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
const pagePath = path.resolve(OUT, 'look3d.html');
await writeFile(pagePath, html);
console.log(`bundle ${(bundle.outputFiles[0].text.length / 1024).toFixed(0)} KB`);

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
});
const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') console.log(`[page ${m.type()}] ${m.text()}`);
});
page.on('pageerror', (e) => console.log(`[page error] ${e.message}`));
if (facePath) {
  const bytes = await readFile(facePath);
  const type = facePath.endsWith('.png') ? 'image/png' : 'image/jpeg';
  await page.addInitScript((url) => {
    window.__PAPA_FACE = url;
  }, `data:${type};base64,${bytes.toString('base64')}`);
}
await page.goto(pathToFileURL(pagePath).href);
await page.evaluate(() => window.__ready);
const seconds = await page.evaluate(() => window.__clipSeconds);

const frame = async (t) => {
  const url = await page.evaluate((time) => {
    window.__scene.render(time);
    return document.getElementById('stage').toDataURL('image/jpeg', 0.93);
  }, t);
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
};

if (mode === 'stills') {
  for (const t of times) {
    const started = Date.now();
    const file = path.join(OUT, `3d-${t.toFixed(2)}.jpg`);
    await writeFile(file, await frame(t));
    console.log(`${file}  (${Date.now() - started} ms)`);
  }
} else if (mode === 'video') {
  const temp = path.join(OUT, 'castle-hub-3d.partial.mp4');
  const final = path.join(OUT, 'castle-hub-3d.mp4');
  const ffmpeg = spawn(
    'ffmpeg',
    ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', 'pipe:0',
      '-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', temp],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  const done = new Promise((resolve, reject) => {
    ffmpeg.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited with ${code}`))));
  });
  const total = Math.round(seconds * FPS);
  const started = Date.now();
  for (let i = 0; i < total; i += 1) {
    const jpeg = await frame(i / FPS);
    if (!ffmpeg.stdin.write(jpeg)) await new Promise((r) => ffmpeg.stdin.once('drain', r));
    if (i % 60 === 59) console.log(`frame ${i + 1}/${total}`);
  }
  ffmpeg.stdin.end();
  await done;
  await rename(temp, final);
  console.log(`${final}  (${total} frames in ${((Date.now() - started) / 1000).toFixed(0)} s)`);
} else {
  console.log('usage: node tools/clip3d.mjs stills <seconds...> | video  [--papa-face=/path]');
}
await browser.close();
