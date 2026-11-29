// Smoke test: builds must already be in dist/. Serves dist/, opens the test
// channel in headless Chrome, walks the hero forward and saves screenshots.
//   node tools/smoke.mjs
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const ROOT = path.resolve('dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.gltf': 'model/gltf+json', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream' };
const missing = [];
const server = createServer(async (req, res) => {
  let rel = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.join(ROOT, rel);
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }).end(body);
  } catch {
    missing.push(rel);
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/next/`;
await mkdir('clips', { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1194, height: 834 } });
const problems = [];
page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) problems.push(m.text()); });
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
await page.goto(url);
await page.waitForFunction(() => window.__game, null, { timeout: 120000 });
await page.waitForTimeout(1500);
await page.screenshot({ path: 'clips/smoke-1-start.jpg', type: 'jpeg', quality: 88 });
await page.keyboard.down('ArrowUp');
await page.waitForTimeout(6000);
await page.keyboard.up('ArrowUp');
await page.screenshot({ path: 'clips/smoke-2-walked.jpg', type: 'jpeg', quality: 88 });
await page.keyboard.down('ArrowDown');
await page.waitForTimeout(1800);
await page.keyboard.up('ArrowDown');
await page.evaluate(() => { const v = window.__game.debug.view; v.yaw = 0; v.distance = 5; v.height = 1.8; });
await page.waitForTimeout(2500);
await page.screenshot({ path: 'clips/smoke-3-facing.jpg', type: 'jpeg', quality: 88 });
const state = await page.evaluate(() => ({
  hero: window.__game.debug.hero.root.position.toArray().map((v) => +v.toFixed(2)),
  found: window.__game.debug.found.size,
  realHero: window.__game.usesRealHero,
  realCastle: window.__game.usesRealCastle,
  calls: window.__game.debug.renderer.info.render.calls,
  triangles: window.__game.debug.renderer.info.render.triangles,
}));
console.log(JSON.stringify(state));
console.log('missing files (model slots are expected):', missing.join(', ') || 'none');
console.log(problems.length ? `PROBLEMS:\n${problems.join('\n')}` : 'no page errors');
await browser.close();
server.close();
process.exit(problems.length ? 1 : 0);
