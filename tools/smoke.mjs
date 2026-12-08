// Smoke test: builds must already be in dist/. Serves dist/, opens the test
// channel in headless Chrome, taps Play, walks the hero forward and checks
// that nothing threw. Exits 1 on any page error.
//   node tools/smoke.mjs
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const ROOT = path.resolve('dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.gltf': 'model/gltf+json', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.wasm': 'application/wasm' };
const missing = [];
const server = createServer(async (req, res) => {
  let rel = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.join(ROOT, rel);
  let body;
  try {
    body = await readFile(file);
  } catch {
    missing.push(rel);
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  res.end(body);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/next/`;
await mkdir('clips', { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1194, height: 834 } });
// The play-through check starts in the park; the story has its own check (tools/shots.mjs story).
await page.addInitScript(() => localStorage.setItem('omft.story', '1'));
const problems = [];
page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) problems.push(m.text()); });
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
await page.goto(url);
await page.waitForFunction(() => window.__game, null, { timeout: 180000 });
await page.waitForTimeout(1500);
await page.screenshot({ path: 'clips/smoke-1-title.jpg', type: 'jpeg', quality: 88 });
await page.click('.title .play', { force: true });
// The glide from the castle to the family; slow in a software renderer.
await page.waitForFunction(() => window.__game.debug.mode.name === 'play', null, { timeout: 120000 });
await page.screenshot({ path: 'clips/smoke-2-start.jpg', type: 'jpeg', quality: 88 });
const before = await page.evaluate(() => window.__game.debug.hero.root.position.z);
await page.keyboard.down('ArrowUp');
await page.waitForTimeout(6000);
await page.keyboard.up('ArrowUp');
await page.click('.wand', { force: true });
await page.waitForTimeout(600);
await page.screenshot({ path: 'clips/smoke-3-walked.jpg', type: 'jpeg', quality: 88 });
await page.click('.sky');
await page.waitForTimeout(600);
const state = await page.evaluate(() => ({
  hero: window.__game.debug.hero.root.position.toArray().map((v) => +v.toFixed(2)),
  found: window.__game.debug.found.size,
  castle: window.__game.debug.world.castleKind,
  family: window.__game.debug.people.map((p) => (p.isModel ? 'yours' : p.isKit ? 'kit' : 'capsule')).join(','),
  calls: window.__game.debug.renderer.info.render.calls,
  triangles: window.__game.debug.renderer.info.render.triangles,
}));
if (!(state.hero[2] < before - 0.5)) problems.push(`the hero did not walk (z ${before} -> ${state.hero[2]})`);
console.log(JSON.stringify(state));
console.log('missing files (empty model slots are expected):', missing.join(', ') || 'none');
console.log(problems.length ? `PROBLEMS:\n${problems.join('\n')}` : 'no page errors');
await browser.close();
server.close();
process.exit(problems.length ? 1 : 0);
