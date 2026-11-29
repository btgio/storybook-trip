// Screenshot tour: builds must already be in dist/. Opens the test channel in
// headless Chrome and saves pictures of the main moments into clips/.
//   node tools/shots.mjs [--face=/path/to/photo.jpg] [name ...]
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const ROOT = path.resolve('dist');
const args = process.argv.slice(2);
const facePath = (args.find((a) => a.startsWith('--face=')) || '').slice(7);
const only = args.filter((a) => !a.startsWith('--'));
const want = (name) => !only.length || only.includes(name);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.gltf': 'model/gltf+json', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.wasm': 'application/wasm' };
const server = createServer(async (req, res) => {
  let rel = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.join(ROOT, rel);
  let body;
  try {
    body = await readFile(file);
  } catch {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  res.end(body);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
await mkdir('clips', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1194, height: 834 } });
const problems = [];
page.on('console', (m) => { if (m.type() === 'error' && !/404|MIME/.test(m.text())) problems.push(m.text()); });
page.on('response', (r) => { if (r.status() === 404 && /vendor/.test(r.url())) console.log('vendor 404:', r.url()); });
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
await page.goto(`http://127.0.0.1:${server.address().port}/next/`);
await page.waitForFunction(() => window.__game, null, { timeout: 180000 });
const snap = async (name, wait = 1200) => {
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `clips/shot-${name}.jpg`, type: 'jpeg', quality: 88 });
  console.log('saved', name);
};
const shot = (from, to) => page.evaluate(([f, t]) => { window.__game.debug.shot = f ? { from: f, to: t } : null; }, [from, to]);
const night = (k) => page.evaluate((v) => window.__game.debug.setNight(v), k);

if (want('title')) {
  for (let i = 0; i < 6; i += 1) await page.evaluate(() => window.__game.debug.rocket());
  await snap('title', 2600);
}
await page.evaluate(() => window.__game.debug.skipIntro());
await night(0);
if (want('street')) await snap('street', 2500);
if (want('family')) {
  await shot([2.6, 1.5, 39.2], [0, 0.95, 44.6]);
  await snap('family');
}
if (want('marella')) {
  await shot([0.5, 1.25, 42.4], [0, 0.85, 44]);
  await snap('marella');
}
if (facePath) {
  await page.click('.gear');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('.row:nth-child(3) .choose')]);
  await chooser.setFiles(facePath);
  await page.waitForSelector('.adjust .use', { timeout: 20000 });
  await page.waitForFunction(() => !/Finding/.test(document.querySelector('.adjust .note').textContent), null, { timeout: 60000 });
  console.log('cutout note:', await page.evaluate(() => document.querySelector('.adjust .note').textContent));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'clips/shot-adjust.jpg', type: 'jpeg', quality: 88 });
  await page.click('.adjust .use');
  await page.waitForTimeout(1500);
  console.log('toast after photo:', await page.evaluate(() => document.querySelector('.toast').textContent));
  // Everyone else gets the same photo, to check sizes, the tiara and the bow.
  for (const n of [1, 2, 4]) {
    const [again] = await Promise.all([page.waitForEvent('filechooser'), page.click(`.row:nth-child(${n}) .choose`)]);
    await again.setFiles(facePath);
    await page.waitForFunction(() => document.querySelector('.adjust .note') && !/Finding/.test(document.querySelector('.adjust .note').textContent), null, { timeout: 60000 });
    await page.click('.adjust .use');
    await page.waitForFunction(() => !document.querySelector('.adjust'), null, { timeout: 20000 });
    await page.waitForTimeout(400);
  }
  await page.click('.panel .close');
  await shot([2.6, 1.5, 39.2], [0, 0.95, 44.6]);
  await snap('family-photo');
  await shot(null, null);
  await snap('behind-photo', 1500);
  await shot([-1.25, 1.7, 42.9], [-1.05, 1.55, 45]);
  await snap('papa-close');
  await shot([-3.0, 1.75, 43.6], [-1.05, 1.55, 45]);
  await snap('papa-side');
}
if (want('castle')) {
  await shot([0, 7, -6], [0, 13, -52]);
  await snap('castle');
  await night(1);
  for (let i = 0; i < 5; i += 1) await page.evaluate(() => window.__game.debug.rocket());
  await snap('castle-night', 2400);
  await night(0);
}
if (want('carousel')) {
  await shot([-12, 5, -4], [-27, 3, -14]);
  await snap('carousel');
  await night(1);
  await snap('carousel-night');
  await night(0);
}
if (want('ride')) {
  await shot(null, null);
  await page.evaluate(() => {
    const g = window.__game.debug;
    const ride = g.rides[0];
    g.hero.root.position.set(ride.gate.x + 0.5, 0, ride.gate.z);
  });
  await snap('ride-gate', 2500);
  await page.click('.board', { force: true });
  await snap('ride-1', 5000);
  await page.evaluate(() => window.__game.debug.wand());
  await snap('ride-2', 4000);
  await night(1);
  await snap('ride-night', 3000);
  await night(0);
  // Skip ahead to the last few seconds; a software renderer runs the game slowly.
  await page.evaluate(() => { window.__game.debug.riding.since -= 26; });
  await page.waitForFunction(() => !window.__game.debug.riding.ride, null, { timeout: 240000 });
  await snap('ride-after', 1500);
  console.log('stamps:', await page.evaluate(() => localStorage.getItem('omft.rides')));
}
if (want('walk')) {
  await shot(null, null);
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(9000);
  await page.screenshot({ path: 'clips/shot-walking.jpg', type: 'jpeg', quality: 88 });
  await page.keyboard.up('ArrowUp');
  await page.evaluate(() => window.__game.debug.wand());
  await snap('wand', 900);
  await night(1);
  await snap('street-night', 2500);
}
const state = await page.evaluate(() => ({
  hero: window.__game.debug.hero.root.position.toArray().map((v) => +v.toFixed(2)),
  found: window.__game.debug.found.size,
  castle: window.__game.debug.world.castleKind,
  kit: window.__game.debug.people.map((p) => (p.isModel ? 'yours' : p.isKit ? 'kit' : 'capsule')).join(','),
  calls: window.__game.debug.renderer.info.render.calls,
  triangles: window.__game.debug.renderer.info.render.triangles,
}));
console.log(JSON.stringify(state));
console.log(problems.length ? `PROBLEMS:\n${problems.join('\n')}` : 'no page errors');
await browser.close();
server.close();
process.exit(problems.length ? 1 : 0);
