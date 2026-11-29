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
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');

const WIDTH = 1280;
const HEIGHT = 960;
const FPS = 30;
const OUT = 'clips';

const args = process.argv.slice(2);
const mode = args[0];
const option = (name) => (args.find((a) => a.startsWith(`--${name}=`)) || '').split('=')[1];
const facePath = option('papa-face');
const sceneName = option('scene') || 'look3d';
const assetsRoot = option('assets') || '/home/claude/assets-src';
const sceneOptions = option('options') ? JSON.parse(option('options')) : null;
const label = sceneName === 'look3d' ? '3d' : sceneName;
const times = args.slice(1).filter((a) => !a.startsWith('--')).map(Number);

await mkdir(OUT, { recursive: true });
const bundle = await build({
  entryPoints: [`experiments/${sceneName === 'look3d' ? 'look3d' : `look3d-${sceneName}`}/entry.js`],
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  logLevel: 'warning',
});
const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#000}canvas{display:block}</style></head>
<body><canvas id="stage" width="${WIDTH}" height="${HEIGHT}"></canvas><script>${bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
// A local server: the page at /, model packs under /assets/. Nothing leaves this machine.
const ASSETS = {
  '/assets/hex/': path.join(assetsRoot, 'KayKit-Medieval-Hexagon-Pack-1.0/addons/kaykit_medieval_hexagon_pack/Assets/gltf/'),
  '/assets/chars/': path.join(assetsRoot, 'KayKit-Character-Pack-Adventures-1.0/addons/kaykit_character_pack_adventures/Characters/gltf/'),
  '/assets/city/': path.join(assetsRoot, 'KayKit-City-Builder-Bits-1.0/addons/kaykit_city_builder_bits/Assets/gltf/'),
};
const TYPES = { '.gltf': 'model/gltf+json', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html);
    return;
  }
  for (const [prefix, dir] of Object.entries(ASSETS)) {
    if (!url.startsWith(prefix)) continue;
    const file = path.join(dir, url.slice(prefix.length));
    if (!file.startsWith(dir)) break;
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }).end(body);
    } catch {
      console.log(`missing asset: ${url}`);
      res.writeHead(404).end();
    }
    return;
  }
  res.writeHead(404).end();
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const pageUrl = `http://127.0.0.1:${server.address().port}/`;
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
if (sceneOptions) {
  await page.addInitScript((value) => {
    window.__SCENE_OPTIONS = value;
  }, sceneOptions);
}
await page.goto(pageUrl);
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
    const file = path.join(OUT, `${label}-${t.toFixed(2)}.jpg`);
    await writeFile(file, await frame(t));
    console.log(`${file}  (${Date.now() - started} ms)`);
  }
} else if (mode === 'video') {
  const temp = path.join(OUT, `castle-hub-${label}.partial.mp4`);
  const final = path.join(OUT, `castle-hub-${label}.mp4`);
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
server.close();
