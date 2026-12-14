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
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
// VIEW=1366x768 tries another window size (the default is an 11-inch iPad on its side).
const [viewWidth, viewHeight] = (process.env.VIEW || '1194x834').split('x').map(Number);
const page = await browser.newPage({ viewport: { width: viewWidth, height: viewHeight } });
// Pictures are taken at full quality: this slow software renderer would otherwise trip the automatic lighter setting.
await page.addInitScript(() => { if (!localStorage.getItem('omft.quality')) localStorage.setItem('omft.quality', 'full'); });
// OPEN_ALL=1 starts with every level of the two newest rides open, to test one level alone (ONLY_LEVEL=3).
if (process.env.OPEN_ALL) await page.addInitScript(() => { for (const key of ['omft.mine', 'omft.jungle', 'omft.glider', 'omft.ice', 'omft.safari', 'omft.glowwing', 'omft.galaxy', 'omft.honey', 'omft.cosmic', 'omft.ghost', 'omft.kitchen', 'omft.spaceship', 'omft.everest', 'omft.smallworld', 'omft.pan', 'omft.pirates', 'omft.ranger', 'omft.flume', 'omft.dinosaur', 'omft.testtrack', 'omft.glowriver']) if (!localStorage.getItem(key)) localStorage.setItem(key, '{"open":3,"best":[1,1,0],"bonus":false}'); });
// ALMOST_ALL=1: every ride already ridden but the Friendly Ghost Manor (to test the all-rides prize).
if (process.env.ALMOST_ALL) await page.addInitScript(() => { const ids = ['carousel', 'flyers', 'teacups', 'kiddie', 'lagoon', 'mine', 'jungle', 'glider', 'ice', 'safari', 'glowwing', 'galaxy', 'honey', 'cosmic', 'kitchen', 'spaceship', 'everest', 'smallworld', 'pan', 'pirates', 'ranger', 'flume', 'dinosaur', 'testtrack', 'glowriver']; localStorage.setItem('omft.rides', JSON.stringify(Object.fromEntries(ids.map((id) => [id, 1])))); });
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
  await page.locator('.panel:visible .close').first().click();
  await shot([2.6, 1.5, 39.2], [0, 0.95, 44.6]);
  await snap('family-photo');
  await shot(null, null);
  await snap('behind-photo', 1500);
  await shot([-1.25, 1.7, 42.9], [-1.05, 1.55, 45]);
  await snap('papa-close');
  await shot([-3.0, 1.75, 43.6], [-1.05, 1.55, 45]);
  await snap('papa-side');
}
if (want('heads')) {
  // Photo heads: a face from the front, the back of the head from behind, never a face on a back.
  await shot([2.6, 1.5, 39.2], [0, 0.95, 44.6]);
  await snap('heads-front', 2500);
  await shot([-2.6, 1.6, 50.4], [0, 0.95, 44.6]);
  await snap('heads-behind', 2500);
  await shot([6.5, 1.4, 45.2], [0, 0.95, 44.6]);
  await snap('heads-side', 2500);
  await shot(null);
  await snap('heads-play', 2500);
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
// FROM=x,y,z TO=x,y,z NAME=picture (with the name 'at'): one picture from anywhere. NIGHT=1 for night.
if (process.env.FROM && want('at')) {
  if (process.env.PARK) { await page.evaluate((to) => window.__game.debug.travel(to), process.env.PARK); await page.waitForTimeout(9000); }
  await page.evaluate(() => { window.__game.debug.scene.fog.far = 2000; });
  if (process.env.NIGHT) await night(1);
  await shot(process.env.FROM.split(',').map(Number), process.env.TO.split(',').map(Number));
  if (process.env.ROCKETS) for (let i = 0; i < 5; i += 1) await page.evaluate(() => window.__game.debug.rocket());
  await snap(process.env.NAME || 'at', 2500);
  console.log('draw calls in one frame (all passes):', await page.evaluate(() => new Promise((done) => {
    const info = window.__game.debug.renderer.info;
    info.autoReset = false;
    requestAnimationFrame(() => {
      info.reset();
      requestAnimationFrame(() => {
        const r = info.render;
        done(`${r.calls} calls, ${r.triangles} triangles`);
        info.autoReset = true;
      });
    });
  })));
}
if (want('monotrip')) {
  // The monorail trip between parks: the scene part-way, then where she ends up.
  await page.evaluate(() => window.__game.debug.travel('epcot'));
  for (const [i, wait] of [[1, 700], [2, 1200], [3, 1500]]) await snap(`monotrip${i}`, wait);
  await page.waitForTimeout(2600);
  console.log('after the trip:', await page.evaluate(() => { const p = window.__game.debug.hero.root.position; return `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`; }), '| scene still open:', await page.evaluate(() => document.querySelector('.mono-trip').classList.contains('open')));
  await page.evaluate(() => window.__game.debug.travel('park'));
  await page.waitForTimeout(3500);
}
if (want('postcard')) {
  // The camera: snap one, check the album holds it, and look at the album.
  await page.waitForTimeout(3000);
  await page.click('.round.snap');
  await page.waitForTimeout(2500);
  console.log('album button:', await page.evaluate(() => { const b = document.querySelector('.pill.album'); return `${getComputedStyle(b).display} ${b.textContent.trim()}`; }));
  await page.click('.pill.album');
  await snap('postcard-album', 1200);
  await page.click('.pc-card');
  await snap('postcard-big', 1200);
  await page.click('.postcards .pc-back');
  await page.click('.postcards .close');
}
if (want('lagoonshow')) {
  // Epcot's lagoon show: start it from its stop, look part-way through, end it.
  const g = (fn, arg) => page.evaluate(fn, arg);
  await g(() => window.__game.debug.travel('epcot'));
  await page.waitForFunction(() => document.querySelector('.mono-trip').classList.contains('open'), null, { timeout: 60000 });
  await page.waitForFunction(() => !document.querySelector('.mono-trip').classList.contains('open'), null, { timeout: 60000 });
  await g(() => { const d = window.__game.debug; d.hero.root.position.set(-8.0, 0, 409.9); Object.assign(d.air, { y: 0, vy: 0, grounded: true }); });
  await page.waitForTimeout(2500);
  console.log('button:', await g(() => document.querySelector('.board').textContent.trim()));
  await page.click('.board', { force: true });
  await g(() => { window.__game.debug.speed = 2; });
  await snap('lagoonshow-1', 4000);
  await g(() => window.__game.debug.wand());
  await snap('lagoonshow-2', 3000);
  console.log('button during:', await g(() => document.querySelector('.board').textContent.trim()));
  await page.click('.board', { force: true });
  await g(() => { window.__game.debug.speed = 1; });
  await page.waitForTimeout(1500);
  console.log('after: camera free', await g(() => window.__game.debug.shot === null));
}
if (want('ridemap')) {
  // The ride map: open it, look, and jump to a ride in another park and one in this park.
  const g = (fn, arg) => page.evaluate(fn, arg);
  await page.waitForTimeout(3000);
  await page.click('.ridemap-open');
  await snap('ridemap', 1200);
  console.log('tiles here:', await g(() => [...document.querySelectorAll('.rm-tile .name')].map((n) => n.textContent).join(', ')));
  await page.click('.rm-tab[data-park="epcot"]');
  await page.locator('.rm-tile', { hasText: 'Kitchen' }).click();
  await page.waitForFunction(() => document.querySelector('.mono-trip').classList.contains('open'), null, { timeout: 60000 });
  await page.waitForFunction(() => !document.querySelector('.mono-trip').classList.contains('open'), null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  console.log('at:', await g(() => { const p = window.__game.debug.hero.root.position; return `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`; }), '| button:', await g(() => document.querySelector('.board').textContent.trim()));
  await snap('ridemap-arrived', 300);
  await page.click('.ridemap-open');
  await page.locator('.rm-tile', { hasText: 'Spaceship' }).click();
  await page.waitForTimeout(3500);
  console.log('at:', await g(() => { const p = window.__game.debug.hero.root.position; return `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`; }), '| button:', await g(() => document.querySelector('.board').textContent.trim()));
}
if (want('newfriends')) {
  // Chef Pip by the kitchen and the yeti by Everest sign the book.
  const g = (fn, arg) => page.evaluate(fn, arg);
  for (const [park, id, where] of [['epcot', 'pip', (d) => d.rides.find((r) => r.id === 'kitchen').pip], ['animal', 'yeti', (d) => d.rides.find((r) => r.id === 'everest').yeti]]) {
    await g((to) => window.__game.debug.travel(to), park);
    await page.waitForFunction(() => document.querySelector('.mono-trip').classList.contains('open'), null, { timeout: 60000 });
    await page.waitForFunction(() => !document.querySelector('.mono-trip').classList.contains('open'), null, { timeout: 60000 });
    await g((fn) => { const d = window.__game.debug; const spot = new Function('d', `return (${fn})(d)`)(d); d.hero.root.position.set(spot.x, 0, spot.z); Object.assign(d.air, { y: 0, vy: 0, grounded: true }); }, where.toString());
    await page.waitForTimeout(2500);
    const before = await g(() => document.querySelector('.board').textContent.trim());
    await page.click('.board', { force: true });
    await page.waitForTimeout(1200);
    const card = await g(() => document.querySelector('.panel.autograph.open .who')?.textContent || 'no card');
    console.log(`${id}: "${before}" -> ${card}`);
    await snap(`newfriend-${id}`, 300);
    await g(() => document.querySelectorAll('.panel.open .close').forEach((b) => b.click()));
  }
}
if (want('rangeraim')) {
  // Space Ranger Spin: tap a target on the screen with a real finger-style click, and check the score goes up.
  const g = (fn, arg) => page.evaluate(fn, arg);
  await page.waitForTimeout(3000);
  await g(() => { const d = window.__game.debug; const ride = d.rides.find((r) => r.id === 'ranger'); d.hero.root.position.set(ride.gate.x, 0, ride.gate.z); Object.assign(d.air, { y: 0, vy: 0, grounded: true }); });
  await page.waitForTimeout(2500);
  await page.click('.board', { force: true });
  await page.waitForTimeout(700);
  await page.click('.levels .tile:nth-child(1)', { force: true });
  await page.waitForTimeout(6000);
  let tries = 0;
  let before = await g(() => document.querySelector('.score').textContent);
  while (tries < 8) {
    tries += 1;
    const spot = await g(() => {
      const d = window.__game.debug;
      const camera = d.camera || d.scene.userData.camera;
      return null;
    });
    // Find a visible target and project it to the screen.
    const at = await g(() => {
      const d = window.__game.debug;
      const cam = d.cameraObject;
      const groups = [];
      d.scene.traverse((o) => { if (o.type === 'Group' && o.visible && o.children.length === 3 && o.children[0].geometry && o.children[0].geometry.type === 'CylinderGeometry' && o.children[0].geometry.parameters.radiusTop === 0.75) groups.push(o); });
      for (const group of groups) {
        let shown = true;
        for (let p = group; p; p = p.parent) if (!p.visible) shown = false;
        if (!shown) continue;
        const v = group.getWorldPosition(group.position.clone()).project(cam);
        if (v.z < 1 && Math.abs(v.x) < 0.8 && Math.abs(v.y) < 0.8) return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
      }
      return null;
    });
    if (at) {
      await page.mouse.click(at[0], at[1]);
      await page.waitForTimeout(800);
      const after = await g(() => document.querySelector('.score').textContent);
      console.log(`tap at ${at.map((v) => Math.round(v)).join(',')}: score ${before} -> ${after}`);
      if (after !== before) break;
      before = after;
    } else {
      await page.waitForTimeout(1500);
    }
  }
  await snap('ranger-aim', 300);
}
if (want('friendmap')) {
  // The ride map's Friends tab: go and find Ingrid the Viking in Epcot, then Sharky here.
  const g = (fn, arg) => page.evaluate(fn, arg);
  await page.waitForTimeout(3000);
  await page.click('.ridemap-open');
  await page.click('.rm-tab[data-park="friends"]');
  await snap('friendmap', 1000);
  console.log('friends listed:', await g(() => document.querySelectorAll('.rm-tile').length));
  await page.locator('.rm-tile', { hasText: 'Ingrid' }).click();
  await page.waitForFunction(() => document.querySelector('.mono-trip').classList.contains('open'), null, { timeout: 60000 });
  await page.waitForFunction(() => !document.querySelector('.mono-trip').classList.contains('open'), null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  console.log('by Ingrid:', await g(() => document.querySelector('.board').textContent.trim()));
  await page.click('.ridemap-open');
  await page.click('.rm-tab[data-park="friends"]');
  await page.locator('.rm-tile', { hasText: 'Yeti' }).click();
  await page.waitForFunction(() => document.querySelector('.mono-trip').classList.contains('open'), null, { timeout: 60000 });
  await page.waitForFunction(() => !document.querySelector('.mono-trip').classList.contains('open'), null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  console.log('by the yeti:', await g(() => document.querySelector('.board').textContent.trim()));
}
if (want('map')) {
  await page.evaluate(() => { window.__game.debug.scene.fog.far = 2000; });
  await shot([-11, 250, -36.9], [-11, 0, -37]);
  await snap('map', 2500);
  await page.evaluate(() => { window.__game.debug.scene.fog.far = 300; });
  const bad = await page.evaluate(() => {
    const g = window.__game.debug;
    return g.keys.filter((k) => g.world.colliders.some((c) => Math.hypot(k.x - c.x, k.z - c.z) < c.r + 0.4)).map((k) => [k.x, k.z]);
  });
  console.log('keys inside something:', JSON.stringify(bad));
}
if (want('lands')) {
  const views = {
    hub: [[0, 9, 6], [0, 6, -40]],
    adventure: [[-28, 7, -12], [-50, 2, -5]],
    frontier: [[-56, 8, -40], [-82, 3, -45]],
    liberty: [[-24, 6, -40], [-44, 3, -55]],
    fantasy: [[-26, 9, -76], [2, 2, -100]],
    circus: [[20, 7, -100], [44, 2, -116]],
    tomorrow: [[22, 6, -24], [56, 5, -26]],
    tomorrow2: [[40, 9, -44], [58, 3, -16]],
    tomorrow3: [[66, 7, -34], [50, 2, -14]],
    adventure2: [[-40, 6, 8], [-56, 3, -8]],
  };
  for (const [name, [from, to]] of Object.entries(views)) {
    await shot(from, to);
    await snap(`land-${name}`, 1500);
  }
  await night(1);
  await shot(...views.tomorrow);
  await snap('land-tomorrow-night', 1500);
  await shot(...views.adventure);
  await snap('land-adventure-night', 1500);
  await night(0);
}
if (want('looks')) {
  const tag = process.env.LOOK_TAG || 'look';
  const views = {
    street: [[0, 3.4, 58], [0, 4.5, 20]],
    hub: [[3, 4.2, -6], [-2, 7, -40]],
    adventure: [[-33, 6, -9], [-52, 2.5, -5]],
    frontier: [[-58, 4, -34], [-78, 3, -45]],
    fantasy: [[-20, 6, -80], [2, 3, -100]],
    tomorrow: [[36, 6, -24.5], [58, 4, -25]],
    port: [[47, 5, -33], [60, 3, -12]],
  };
  views.lake = [[-44, 6, -67], [-64, 2, -77]];
  for (const [name, [from, to]] of Object.entries(views)) {
    // Shadows are only drawn near the hero, so stand her just out of frame.
    await page.evaluate(([f]) => { window.__game.debug.hero.root.position.set(f[0], 0, f[2] + 2); }, [from]);
    await shot(from, to);
    await snap(`${tag}-${name}`, 1800);
  }
  await night(1);
  await shot(...views.hub);
  await snap(`${tag}-hub-night`, 2500);
  await shot(...views.fantasy);
  await snap(`${tag}-fantasy-night`, 1500);
  await night(0);
  await shot(null, null);
}
if (want('lagoon')) {
  const g = (fn, arg) => page.evaluate(fn, arg);
  const stand = (x, z, y = 0) => g(([px, pz, py]) => { const d = window.__game.debug; d.hero.root.position.set(px, py, pz); Object.assign(d.air, { y: py, vy: 0, grounded: py === 0 }); }, [x, z, y]);
  await stand(-44, -70);
  await shot([-46, 8, -60], [-63, 3, -76]);
  await snap('lagoon-ship', 2500);
  await shot([-66, 9, -52], [-63, 3, -76]);
  await snap('lagoon-bow');
  await shot([-45, 3.2, -80.5], [-62, 2, -76]);
  await snap('lagoon-pier');
  await night(1);
  await shot([-46, 8, -60], [-63, 3, -76]);
  await snap('lagoon-night', 1800);
  await night(0);
  await shot(null, null);
  // Walk west along the pier and onto the main deck without jumping.
  await stand(-44.5, -76.65);
  await g(() => { const d = window.__game.debug; d.view.yaw = -Math.PI / 2; d.speed = 3; });
  await page.keyboard.down('ArrowUp');
  for (let i = 0; i < 4; i += 1) {
    await page.waitForTimeout(1500);
    console.log('pier walk:', await g(() => { const d = window.__game.debug; return [d.hero.root.position.x, d.air.y, d.hero.root.position.z].map((v) => +v.toFixed(2)).join(', '); }));
  }
  await page.keyboard.up('ArrowUp');
  await g(() => { window.__game.debug.speed = 1; });
  await snap('lagoon-deck', 1500);
  // Drop onto the stern by the chest, and onto the bow by the Star Key.
  const before = await g(() => Number(localStorage.getItem('omft.coins') || 0));
  await g(() => { const d = window.__game.debug; d.speed = 3; const c = d.world.chests[2]; d.hero.root.position.set(c.x + 0.9, 6, c.z + 1.2); Object.assign(d.air, { y: 6, vy: 0, grounded: false }); d.view.yaw = 0; });
  await snap('lagoon-stern', 2600);
  console.log('stern:', await g(() => { const d = window.__game.debug; return JSON.stringify({ y: +d.air.y.toFixed(2), chestOpen: d.world.chests[2].done, coins: localStorage.getItem('omft.coins') }); }), 'coins before', before);
  await g(() => { const d = window.__game.debug; const k = d.keys[d.keys.length - 1]; d.hero.root.position.set(k.x, 7, k.z); Object.assign(d.air, { y: 7, vy: 0, grounded: false }); d.view.yaw = Math.PI; });
  await snap('lagoon-key', 2600);
  console.log('bow:', await g(() => { const d = window.__game.debug; return JSON.stringify({ y: +d.air.y.toFixed(2), keys: d.found.size }); }));
  // Wade out from the west shore.
  await stand(-79.5, -70);
  await g(() => { const d = window.__game.debug; d.view.yaw = Math.PI / 2; d.speed = 2; });
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(2600);
  await page.screenshot({ path: 'clips/shot-lagoon-wade.jpg', type: 'jpeg', quality: 88 });
  console.log('wading:', await g(() => { const d = window.__game.debug; return [d.hero.root.position.x, d.air.y, d.hero.root.position.z].map((v) => +v.toFixed(2)).join(', '); }));
  await page.waitForTimeout(3000);
  console.log('at the hull:', await g(() => { const d = window.__game.debug; return [d.hero.root.position.x, d.air.y, d.hero.root.position.z].map((v) => +v.toFixed(2)).join(', '); }));
  await page.keyboard.up('ArrowUp');
  await g(() => { window.__game.debug.speed = 1; });
  // Chests: none inside anything, all reachable.
  console.log('chests in the way of something:', await g(() => { const d = window.__game.debug; return JSON.stringify(d.world.chests.flatMap((c) => d.world.colliders.filter((o) => o.top === undefined && Math.hypot(c.x - o.x, c.z - o.z) > 0.01 && Math.hypot(c.x - o.x, c.z - o.z) < o.r + 1.2).map((o) => [c.x, c.z, 'near', o.x, o.z, o.r]))); }));
  await stand(8.5, 49.5);
  await g(() => { window.__game.debug.view.yaw = 2.6; });
  await snap('chest-closed', 1800);
  await stand(10.2, 48);
  await snap('chest-open', 700);
  await stand(0, 44);
}
if (want('shop')) {
  const g = (fn, arg) => page.evaluate(fn, arg);
  await shot(null, null);
  await g(() => { const d = window.__game.debug; d.hero.root.position.set(0, 0, 30); Object.assign(d.air, { y: 0, vy: 0, grounded: true }); d.view.yaw = Math.PI; d.addCoins(300 - Number(localStorage.getItem('omft.coins') || 0)); });
  await page.click('.pill.coins', { force: true });
  await snap('shop', 900);
  // Buy the purple gown, the snow trail and Trixie.
  await page.click('.shop .gowns .tile:nth-child(3)', { force: true });
  await page.click('.shop .trails .tile:nth-child(4)', { force: true });
  await page.click('.shop .fun .tile:nth-child(1)', { force: true });
  await snap('shop-bought', 900);
  console.log('after shopping:', await g(() => JSON.stringify({ coins: localStorage.getItem('omft.coins'), owned: localStorage.getItem('omft.owned'), gown: localStorage.getItem('omft.gown'), trail: localStorage.getItem('omft.trail'), pet: localStorage.getItem('omft.pet') })));
  await page.click('.shop .close', { force: true });
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(9000);
  await page.keyboard.up('ArrowUp');
  await page.waitForTimeout(2500);
  console.log('gaps to the hero (family, then Trixie):', await g(() => { const d = window.__game.debug; const h = d.hero.root.position; return [...d.people.slice(1), d.pet].map((p) => +Math.hypot(p.root.position.x - h.x, p.root.position.z - h.z).toFixed(1)).join(', '); }));
  const at = await g(() => { const d = window.__game.debug; const p = d.hero.root.position; return [p.x, p.z]; });
  await shot([at[0] + 3.2, 1.6, at[1] - 4.5], [at[0] + 0.6, 0.8, at[1] + 1.2]);
  await snap('shop-gown-pet', 1500);
  await shot(null, null);
  await snap('shop-walk', 1200);
  // A fireworks show from the shop.
  await page.click('.pill.coins', { force: true });
  await page.click('.shop .fun .tile:nth-child(2)', { force: true });
  await g(() => { window.__game.debug.speed = 4; });
  await snap('shop-show', 9000);
  console.log('the sky goes back to', await g(() => window.__game.debug.clock().showRestore), 'after the show (0 is day)');
  await g(() => { window.__game.debug.speed = 1; });
  console.log('after the show:', await g(() => localStorage.getItem('omft.coins')));
  // Everything is still there after closing and opening the game again.
  await page.reload();
  await page.waitForFunction(() => window.__game, null, { timeout: 180000 });
  await page.evaluate(() => window.__game.debug.skipIntro());
  await shot([2.8, 1.5, 39.4], [0.4, 0.9, 44.8]);
  await snap('shop-after-reload', 2500);
  console.log('after reload: pet showing', await g(() => window.__game.debug.pet.root.visible), 'gown', await g(() => localStorage.getItem('omft.gown')));
  await shot(null, null);
}
if (want('coaster')) {
  const g = (fn, arg) => page.evaluate(fn, arg);
  const toGate = () => g(() => { const d = window.__game.debug; const ride = d.rides[3]; d.hero.root.position.set(ride.gate.x, 0, ride.gate.z + 0.4); Object.assign(d.air, { y: 0, vy: 0, grounded: true }); });
  const rideOnce = async (level, auto, label) => {
    await shot(null, null);
    await toGate();
    await page.waitForTimeout(2500);
    await page.click('.board', { force: true });
    await page.waitForTimeout(600);
    if (label) await page.screenshot({ path: `clips/shot-coaster-${label}-pick.jpg`, type: 'jpeg', quality: 88 });
    await page.click(`.levels .tile:nth-child(${level})`, { force: true });
    await g(([a]) => { const d = window.__game.debug; d.rides[3].auto(a); d.speed = 2; }, [auto]);
    if (label) await snap(`coaster-${label}-ride`, 14000);
    await page.waitForFunction(() => !window.__game.debug.riding.ride, null, { timeout: 400000 });
    await g(() => { window.__game.debug.speed = 1; });
    await page.waitForTimeout(900);
    if (label) await page.screenshot({ path: `clips/shot-coaster-${label}-medal.jpg`, type: 'jpeg', quality: 88 });
    console.log(`level ${level}${auto ? ' (perfect play)' : ' (no input)'}:`, await g(() => [document.querySelector('.medal h2').textContent, document.querySelector('.medal .line').textContent, document.querySelector('.medal .extra').textContent].join(' | ')), '| saved', await g(() => localStorage.getItem('omft.coaster')));
    await page.click('.medal .close', { force: true });
  };
  // Level 2 is locked at first: tapping it must not start a ride.
  await toGate();
  await page.waitForTimeout(2500);
  await page.click('.board', { force: true });
  await page.click('.levels .tile:nth-child(2)', { force: true });
  console.log('locked level starts a ride:', await g(() => Boolean(window.__game.debug.riding.ride)));
  await page.click('.levels .close', { force: true });
  await rideOnce(1, false, 'one');
  await rideOnce(2, true, 'two');
  await rideOnce(3, true, 'three');
  await rideOnce(1, true, null);
  await shot([52, 9, -98], [62, 1.5, -106]);
  await snap('coaster-golden', 1500);
  await shot(null, null);
  console.log('sky target after the night level (0 is day):', await g(() => window.__game.debug.sky.target));
}
if (want('quality')) {
  const g = (fn, arg) => page.evaluate(fn, arg);
  await shot(null, null);
  await g(() => { const d = window.__game.debug; d.hero.root.position.set(0, 0, 20); d.view.yaw = Math.PI; });
  await snap('quality-full', 2500);
  await page.click('.gear', { force: true });
  await page.click('.drawing .pick[data-q="light"]', { force: true });
  await page.evaluate(() => { const sheet = document.querySelector('.panel.open .sheet'); sheet.scrollTop = sheet.scrollHeight; });
  await snap('quality-panel', 600);
  await page.click('.panel.open .close', { force: true });
  await snap('quality-light', 2500);
  console.log('light chosen:', await g(() => JSON.stringify({ choice: window.__game.debug.quality.choice, light: window.__game.debug.quality.light, ratio: window.__game.debug.renderer.getPixelRatio() })));
  // Auto: this renderer is slow, so it should settle on light by itself within a few stretches.
  await page.click('.gear', { force: true });
  await page.click('.drawing .pick[data-q="auto"]', { force: true });
  await page.click('.panel.open .close', { force: true });
  console.log('auto starts as:', await g(() => JSON.stringify({ light: window.__game.debug.quality.light })));
  await page.waitForTimeout(24000);
  console.log('auto after 24 s on a slow machine:', await g(() => JSON.stringify({ light: window.__game.debug.quality.light, found: localStorage.getItem('omft.quality.found') })));
  await g(() => { localStorage.setItem('omft.quality', 'full'); });
}
if (want('friends')) {
  const g = (fn, arg) => page.evaluate(fn, arg);
  await shot(null, null);
  const list = await g(() => window.__game.debug.friends.list.map((f) => ({ id: f.id, name: f.name, x: f.x, y: f.y, z: f.z })));
  console.log('friends loaded:', list.map((f) => f.id).join(', '));
  console.log('friends standing in something:', await g(() => { const d = window.__game.debug; return JSON.stringify(d.friends.list.flatMap((f) => d.world.colliders.filter((o) => o.top === undefined && Math.hypot(f.x - o.x, f.z - o.z) > 0.01 && Math.hypot(f.x - o.x, f.z - o.z) < o.r + 0.5).map((o) => [f.id, 'near', +o.x.toFixed(1), +o.z.toFixed(1), o.r]))); }));
  let park = 'park';
  for (const f of list) {
    if (process.env.ONLY_NEW && !['chef', 'viking', 'ranger', 'professor'].includes(f.id)) continue;
    const here = f.z > 300 ? 'epcot' : f.x < -300 ? 'animal' : 'park';
    if (here !== park) {
      await g((to) => window.__game.debug.travel(to), here);
      await page.waitForTimeout(4000);
      park = here;
    }
    await g(([x, y, z]) => { const d = window.__game.debug; d.hero.root.position.set(x + 1.6, y, z + 1.9); Object.assign(d.air, { y, vy: 0, grounded: true }); d.view.yaw = Math.atan2(-1.6, -1.9); }, [f.x, f.y, f.z]);
    await shot([f.x + 3.6, f.y + 2.1, f.z + 5.2], [f.x + 0.4, f.y + 1.2, f.z + 0.4]);
    await snap(`friend-${f.id}`, 3500);
    await shot(null, null);
    await page.waitForTimeout(400);
    console.log(f.id, 'button:', await g(() => document.querySelector('.board').classList.contains('show') ? document.querySelector('.board').textContent : 'none'));
    await page.click('.board', { force: true });
    await page.waitForTimeout(1200);
    if (f.id === 'captain') await page.screenshot({ path: 'clips/shot-friend-card.jpg', type: 'jpeg', quality: 88 });
    await page.click('.autograph .close', { force: true });
  }
  await page.click('.pill.book', { force: true });
  await snap('friend-book', 700);
  console.log('book:', await g(() => localStorage.getItem('omft.autographs')), 'coins', await g(() => localStorage.getItem('omft.coins')));
  await page.click('.book .close', { force: true });
}
if (want('parade')) {
  const g = (fn, arg) => page.evaluate(fn, arg);
  await shot(null, null);
  await g(() => { const d = window.__game.debug; d.hero.root.position.set(4.6, 0, 26); Object.assign(d.air, { y: 0, vy: 0, grounded: true }); d.view.yaw = Math.PI; d.startParade(true); d.parade.advance(34); });
  await page.waitForTimeout(3000);
  console.log('parade units at z:', await g(() => window.__game.debug.parade.units.map((u) => +u.z.toFixed(1)).join(', ')));
  const lead = await g(() => window.__game.debug.parade.units[1].z);
  await shot([6.5, 3.2, lead + 13], [0, 1.8, lead - 6]);
  await snap('parade-front', 1200);
  await shot([9, 2.4, lead - 8], [0, 1.6, lead - 10]);
  await snap('parade-side', 1200);
  await shot([-7, 5, lead - 26], [0, 1.5, lead - 34]);
  await snap('parade-back', 1200);
  await night(1);
  await shot([6.5, 3.2, lead + 13], [0, 1.8, lead - 6]);
  await snap('parade-night', 2500);
  await night(0);
  await shot(null, null);
  // Stand beside it and catch stars.
  const before = await g(() => Number(localStorage.getItem('omft.coins') || 0));
  await g(() => { const d = window.__game.debug; const z = d.parade.units[1].z; d.hero.root.position.set(4.2, 0, z + 1); d.view.yaw = -Math.PI / 2; });
  await snap('parade-catch', 6000);
  console.log('stars caught:', await g(() => window.__game.debug.parade.caught()), 'coins', before, '->', await g(() => localStorage.getItem('omft.coins')));
  await g(() => { window.__game.debug.speed = 8; });
  await page.waitForFunction(() => !window.__game.debug.parade.isOn(), null, { timeout: 240000 });
  await g(() => { window.__game.debug.speed = 1; });
  console.log('parade over; toast:', await g(() => document.querySelector('.toast').textContent));
}
if (want('show')) {
  const g = (fn, arg) => page.evaluate(fn, arg);
  await g(() => { const d = window.__game.debug; d.hero.root.position.set(0, 0, 4); Object.assign(d.air, { y: 0, vy: 0, grounded: true }); d.view.yaw = Math.PI; d.addCoins(40); });
  await night(1);
  await page.click('.pill.coins', { force: true });
  await page.click('.shop .fun .tile:nth-last-child(2)', { force: true });
  await g(() => { window.__game.debug.speed = 3; });
  await shot([0, 5, 6], [0, 15, -52]);
  await snap('show-castle', 9000);
  await snap('show-castle2', 5000);
  await shot(null, null);
  await snap('show-play', 3000);
  await g(() => { window.__game.debug.speed = 1; });
  await night(0);
}
if (want('raptors')) {
  const g = (fn, arg) => page.evaluate(fn, arg);
  await shot(null, null);
  await g(() => { const d = window.__game.debug; d.hero.root.position.set(-66, 0, -37); Object.assign(d.air, { y: 0, vy: 0, grounded: true }); });
  await page.waitForTimeout(1500);
  await g(() => { localStorage.setItem('omft.autographs', '["rexy","cousin"]'); });
  await g(() => window.__game.debug.mountDino());
  await page.waitForTimeout(2500);
  await g(() => document.querySelectorAll('.panel.open').forEach((el) => el.classList.remove('open')));
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(5000);
  // The family starts the test far away: bring them to where they would be.
  await g(() => { const d = window.__game.debug; const h = d.hero.root.position; d.people.slice(1).forEach((p, i) => p.root.position.set(h.x + [-2.6, 2.6, 0][i], 0, h.z - 3.5 - (i === 2 ? 3 : 0))); });
  await page.waitForTimeout(6000);
  await page.keyboard.up('ArrowDown');
  await page.waitForTimeout(2500);
  const at = await g(() => { const p = window.__game.debug.hero.root.position; return [p.x, p.z, window.__game.debug.hero.heading]; });
  await shot([at[0] + Math.sin(at[2]) * 9 + 4, 3.2, at[1] + Math.cos(at[2]) * 9], [at[0] - Math.sin(at[2]) * 2, 2, at[1] - Math.cos(at[2]) * 2]);
  await snap('raptors-front', 1500);
  await shot(null, null);
  await snap('raptors-play', 1200);
  console.log('raptors showing:', await g(() => window.__game.debug.raptors.list.map((r) => r.root.visible).join(',')), 'family heights:', await g(() => window.__game.debug.people.map((p) => +p.root.position.y.toFixed(2)).join(', ')));
  await g(() => window.__game.debug.hopOff());
  await page.waitForTimeout(2500);
  console.log('after hopping off:', await g(() => window.__game.debug.raptors.list.map((r) => r.root.visible).join(',')), await g(() => window.__game.debug.people.map((p) => +p.root.position.y.toFixed(2)).join(', ')));
}
if (want('story')) {
  const g = (fn, arg) => page.evaluate(fn, arg);
  const where = () => g(() => { const d = window.__game.debug; const p = d.hero.root.position; return `${d.story.step()} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`; });
  const button = () => g(() => (document.querySelector('.board').classList.contains('show') ? document.querySelector('.board').textContent : 'none'));
  // A grown-up chooses the video first (a two-second test clip, made outside the repo).
  await page.click('.gear', { force: true });
  const chooser = page.waitForEvent('filechooser');
  await page.click('.choose-video', { force: true });
  await (await chooser).setFiles('/tmp/testvideo/sample.mp4');
  await page.waitForTimeout(1500);
  console.log('video row:', await g(() => document.querySelector('.video-now').textContent));
  await page.click('.panel.open .close', { force: true });
  await shot(null, null);
  await g(() => window.__game.debug.story.begin());
  await snap('story-home', 3500);
  console.log('1.', await where(), '| button:', await button());
  await g(() => { const d = window.__game.debug; const p = d.hero.root.position; d.teleport(p.x, p.z - 8.2, Math.PI); });
  await snap('story-home-near', 2500);
  console.log('2.', await where(), '| button:', await button());
  await page.click('.board', { force: true });
  await snap('story-hug', 1500);
  await page.waitForTimeout(4500);
  console.log('3.', await where(), '| flight open:', await g(() => document.querySelector('.flight').classList.contains('open')));
  // Pressed like a finger (no forcing): this fails if anything covers the button.
  const moodBefore = await g(() => document.querySelector('.flight .mood i').style.width);
  for (let i = 0; i < 5; i += 1) { await page.click('.flight:not(.homeward) .peek', { timeout: 60000 }); await page.waitForTimeout(250); }
  console.log('3b. peekaboo pressed five times; mood bar', moodBefore, '->', await g(() => document.querySelector('.flight .mood i').style.width));
  await snap('story-flight', 300);
  await page.waitForTimeout(9000);
  await snap('story-flight-fussy', 300);
  await g(() => window.__game.debug.story.advance(60));
  await snap('story-flight-asleep', 1800);
  await page.waitForTimeout(5500);
  console.log('4.', await where(), '| button:', await button());
  await snap('story-hotel', 4000);
  await shot([330, 14, 150], [330, 3, 112]);
  await snap('story-hotel-wide', 1500);
  await shot(null, null);
  await g(() => { const d = window.__game.debug; d.teleport(341.5, 115.6, Math.PI); });
  await snap('story-door', 2500);
  console.log('5.', await where(), '| button:', await button());
  await page.click('.board', { force: true });
  await page.waitForFunction(() => document.querySelector('.theatre').classList.contains('open'), null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(4000);
  console.log('6.', await where(), '| video playing:', await g(() => { const v = document.querySelector('.theatre video'); return JSON.stringify({ open: document.querySelector('.theatre').classList.contains('open'), hasVideo: document.querySelector('.theatre').classList.contains('has-video'), paused: v.paused, t: +v.currentTime.toFixed(2), w: v.videoWidth }); }));
  await page.screenshot({ path: 'clips/shot-story-video.jpg', type: 'jpeg', quality: 88 });
  // Pressed like a finger: a real tap at the button's middle, if the short test clip has not already ended and moved on by itself.
  const spot = await g(() => {
    const b = document.querySelector('.theatre.open .next');
    if (!b) return null;
    const r = b.getBoundingClientRect();
    const x = r.x + r.width / 2;
    const y = r.y + r.height / 2;
    const top = document.elementFromPoint(x, y);
    return { x, y, onTop: top === b || b.contains(top) ? true : `covered by ${top ? `${top.tagName}.${String(top.className).trim().replace(/\s+/g, '.')}` : 'nothing'}` };
  });
  if (spot) {
    await page.mouse.click(spot.x, spot.y);
    console.log('6b. tapped "On to the park!" (on top:', spot.onTop, ')');
  } else {
    console.log('6b. the test clip ended and the room moved on by itself (the "taps" check covers the button)');
  }
  await page.waitForTimeout(6500);
  console.log('7.', await where(), '| seen:', await g(() => localStorage.getItem('omft.story')), '| toast:', await g(() => document.querySelector('.toast').textContent));
  await snap('story-park', 2500);
  // Without a video the door opens on a card instead.
  await page.click('.gear', { force: true });
  await page.click('.remove-video', { force: true });
  await page.click('.panel.open .close', { force: true });
}
if (want('voices')) {
  const g = (fn, arg) => page.evaluate(fn, arg);
  await page.click('.gear', { force: true });
  console.log('recording supported:', await g(() => window.__game.debug.voices.supported));
  // Record Anya (the test browser supplies a pretend microphone) and stop early; let Peepaw's run the full time.
  const rows = await g(() => [...document.querySelectorAll('.panel .row .who')].map((el) => el.textContent));
  console.log('rows:', rows.join(', '));
  const row = (name) => `.panel .row:nth-child(${rows.indexOf(name) + 1})`;
  await page.click(`${row('Anya')} .rec`, { force: true });
  await page.waitForTimeout(2200);
  await page.screenshot({ path: 'clips/shot-voices-recording.jpg', type: 'jpeg', quality: 88 });
  await page.click(`${row('Anya')} .rec`, { force: true });
  await page.waitForFunction(() => !window.__game.debug.voices.isRecording(), null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.click(`${row('Peepaw')} .rec`, { force: true });
  await page.waitForFunction(() => !window.__game.debug.voices.isRecording(), null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'clips/shot-voices-panel.jpg', type: 'jpeg', quality: 88 });
  console.log('saved:', await g(async () => { const v = window.__game.debug.voices; return JSON.stringify({ anya: await v.has('anya'), peepaw: await v.has('peepaw'), mama: await v.has('mama') }); }));
  console.log('play buttons enabled:', await g(() => [...document.querySelectorAll('.panel .row')].map((r) => `${r.querySelector('.who').textContent}:${r.querySelector('.hear').disabled ? 'no' : 'yes'}`).join(' ')));
  console.log('plays:', await g(async () => { const v = window.__game.debug.voices; return JSON.stringify({ anya: await v.play('anya'), againTooSoon: await v.play('anya', { cooldown: 30 }), mamaNone: await v.play('mama'), both: await v.say(['anya', 'peepaw']) }); }));
  await page.reload();
  await page.waitForFunction(() => window.__game, null, { timeout: 180000 });
  console.log('still saved after reopening:', await g(async () => window.__game.debug.voices.has('peepaw')));
  await g(() => window.__game.debug.skipIntro());
  await page.click('.gear', { force: true });
  await page.waitForTimeout(2500);
  await page.click(`${row('Anya')} .unvoice`, { force: true });
  await page.waitForTimeout(3500);
  console.log('after removing Anya:', await g(async () => window.__game.debug.voices.has('anya')));
  await page.click('.panel.open .close', { force: true });
}
if (want('cannon')) {
  const g = (fn, arg) => page.evaluate(fn, arg);
  const toGate = () => g(() => { const d = window.__game.debug; const ride = d.rides[4]; d.hero.root.position.set(ride.gate.x, ride.gate.y, ride.gate.z); Object.assign(d.air, { y: ride.gate.y, vy: 0, grounded: true }); d.view.yaw = -Math.PI / 2; });
  const play = async (level, auto, label) => {
    await shot(null, null);
    await toGate();
    await page.waitForTimeout(2500);
    if (label === 'one') await page.screenshot({ path: 'clips/shot-cannon-gate.jpg', type: 'jpeg', quality: 88 });
    console.log('button at the gate:', await g(() => (document.querySelector('.board').classList.contains('show') ? document.querySelector('.board').textContent : 'none')));
    await page.click('.board', { force: true });
    await page.waitForTimeout(600);
    await page.click(`.levels .tile:nth-child(${level})`, { force: true });
    await g(([a]) => { const d = window.__game.debug; d.rides[4].auto(a); d.speed = 2; }, [auto]);
    if (label) await snap(`cannon-${label}-a`, 9000);
    if (label) await snap(`cannon-${label}-b`, 7000);
    await page.waitForFunction(() => !window.__game.debug.riding.ride, null, { timeout: 500000 });
    await g(() => { window.__game.debug.speed = 1; });
    await page.waitForTimeout(900);
    console.log(`level ${level}${auto ? ' (perfect play)' : ' (no input)'}:`, await g(() => [document.querySelector('.medal h2').textContent, document.querySelector('.medal .line').textContent, document.querySelector('.medal .extra').textContent].join(' | ')), '| hero at', await g(() => { const p = window.__game.debug.hero.root.position; return [p.x, p.y, p.z].map((n) => +n.toFixed(1)).join(', '); }));
    await page.click('.medal .close', { force: true });
  };
  await play(1, true, 'one');
  await play(2, false, null);
  await play(3, true, 'three');
  console.log('saved:', await g(() => localStorage.getItem('omft.lagoon')), '| sky (0 is day):', await g(() => window.__game.debug.sky.target));
}
if (want('cannonlook')) {
  // One un-played minute of level 1, to see what she sees.
  const g = (fn, arg) => page.evaluate(fn, arg);
  await shot(null, null);
  await g(() => { const d = window.__game.debug; const ride = d.rides[4]; d.hero.root.position.set(ride.gate.x, ride.gate.y, ride.gate.z); Object.assign(d.air, { y: ride.gate.y, vy: 0, grounded: true }); });
  await page.waitForTimeout(2500);
  await page.click('.board', { force: true });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'clips/shot-cannon-levels.jpg', type: 'jpeg', quality: 88 });
  await page.click('.levels .tile:nth-child(1)', { force: true });
  await g(() => { window.__game.debug.speed = 3; });
  await snap('cannon-look-a', 12000);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(2500);
  await page.keyboard.up('ArrowRight');
  for (let i = 0; i < 6; i += 1) { await g(() => window.__game.debug.wand()); await page.waitForTimeout(500); }
  await snap('cannon-look-b', 400);
  await g(() => window.__game.debug.rides[4].auto(true));
  await snap('cannon-look-c', 2500);
  await page.waitForFunction(() => !window.__game.debug.riding.ride, null, { timeout: 300000 });
  await g(() => { window.__game.debug.speed = 1; });
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'clips/shot-cannon-medal.jpg', type: 'jpeg', quality: 88 });
  await page.click('.medal .close', { force: true });
}
if (want('quests')) {
  const g = (fn, arg) => page.evaluate(fn, arg);
  await shot(null, null);
  const meet = async (id) => {
    await g((fid) => { const d = window.__game.debug; const f = d.friends.list.find((x) => x.id === fid); d.hero.root.position.set(f.x + 1.5, f.y, f.z + 1.6); Object.assign(d.air, { y: f.y, vy: 0, grounded: true }); f.rest = 0; }, id);
    await page.waitForTimeout(2200);
    const label = await g(() => (document.querySelector('.board').classList.contains('show') ? document.querySelector('.board').textContent : 'none'));
    await page.click('.board', { force: true });
    await page.waitForTimeout(1200);
    return label;
  };
  console.log('meet Annie:', await meet('annie'), '| card job:', await g(() => document.querySelector('.autograph .job').textContent));
  await page.screenshot({ path: 'clips/shot-quest-card.jpg', type: 'jpeg', quality: 88 });
  await page.click('.autograph .close', { force: true });
  console.log('pill:', await g(() => document.querySelector('.pill.quest').textContent));
  await g(() => { const d = window.__game.debug; d.questAdd('annie'); d.questAdd('annie'); });
  console.log('pill after two chests:', await g(() => document.querySelector('.pill.quest').textContent));
  console.log('talk again:', await meet('annie'), '| toast:', await g(() => document.querySelector('.toast').textContent));
  await g(() => window.__game.debug.questAdd('annie'));
  await page.waitForTimeout(600);
  console.log('pill when done:', await g(() => document.querySelector('.pill.quest').textContent), '| toast:', await g(() => document.querySelector('.toast').textContent));
  await snap('quest-ready', 600);
  const before = await g(() => Number(localStorage.getItem('omft.coins') || 0));
  console.log('collect:', await meet('annie'), '| toast:', await g(() => document.querySelector('.toast').textContent), '| coins', before, '->', await g(() => localStorage.getItem('omft.coins')));
  console.log('saved:', await g(() => localStorage.getItem('omft.quests')), '| pill shown:', await g(() => document.querySelector('.pill.quest').classList.contains('show')));
  await page.click('.pill.book', { force: true });
  await snap('quest-book', 700);
  await page.click('.book .close', { force: true });
}
if (want('memories')) {
  const g = (fn, arg) => page.evaluate(fn, arg);
  console.log('easel places found:', await g(() => window.__game.debug.memories.spots.length));
  await page.click('.gear', { force: true });
  const chooser = page.waitForEvent('filechooser');
  await page.click('.add-photos', { force: true });
  await (await chooser).setFiles(['/tmp/testphotos/a.jpg', '/tmp/testphotos/b.jpg', '/tmp/testphotos/c.jpg']);
  await page.waitForFunction(() => window.__game.debug.memories.count() === 3, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  console.log('panel:', await g(() => document.querySelector('.photos-now').textContent));
  await page.evaluate(() => { const sheet = document.querySelector('.panel.open .sheet'); sheet.scrollTop = sheet.scrollHeight; });
  await page.screenshot({ path: 'clips/shot-memories-panel.jpg', type: 'jpeg', quality: 88 });
  await page.click('.panel.open .close', { force: true });
  const spots = await g(() => window.__game.debug.memories.spots.map((s) => ({ x: s.x, z: s.z, sx: s.sx, sz: s.sz, live: s.live })));
  console.log('easels showing:', spots.filter((s) => s.live).length, 'at', spots.filter((s) => s.live).map((s) => `${s.x.toFixed(0)},${s.z.toFixed(0)}`).join(' | '));
  for (let i = 0; i < 2; i += 1) {
    const s = spots[i];
    await shot(null, null);
    await g(([x, z, ex, ez]) => { const d = window.__game.debug; d.hero.root.position.set(x, 0, z); Object.assign(d.air, { y: 0, vy: 0, grounded: true }); d.view.yaw = Math.atan2(ex - x, ez - z); }, [s.sx, s.sz, s.x, s.z]);
    await shot([s.sx + (s.sx - s.x) * 2.2 + 1.2, 2.3, s.sz + (s.sz - s.z) * 2.2 + 0.8], [s.x, 1.9, s.z]);
    await snap(`memories-easel-${i}`, 2500);
    await shot(null, null);
    await page.waitForTimeout(500);
    console.log('button:', await g(() => (document.querySelector('.board').classList.contains('show') ? document.querySelector('.board').textContent : 'none')));
    await page.click('.board', { force: true });
    await page.waitForTimeout(900);
    await page.screenshot({ path: `clips/shot-memories-look-${i}.jpg`, type: 'jpeg', quality: 88 });
    await page.click('.memory .close', { force: true });
  }
  console.log('found:', await g(() => window.__game.debug.memories.found()), 'coins', await g(() => localStorage.getItem('omft.coins')));
  await page.reload();
  await page.waitForFunction(() => window.__game, null, { timeout: 180000 });
  console.log('after reopening: photos', await g(() => window.__game.debug.memories.count()), 'found', await g(() => window.__game.debug.memories.found()));
  await g(() => window.__game.debug.skipIntro());
  await g(() => window.__game.debug.memories.clear());
  console.log('after removing all: easels showing', await g(() => window.__game.debug.memories.spots.filter((s) => s.live).length));
}
if (want('backup')) {
  const g = (fn, arg) => page.evaluate(fn, arg);
  await page.click('.gear', { force: true });
  // Rename her sister, then save a backup (this browser has no share sheet, so it downloads).
  const rows = await g(() => [...document.querySelectorAll('.panel .row .who input')].map((el) => el.value));
  console.log('names:', rows.join(', '));
  await page.fill(`.panel .row:nth-child(${rows.indexOf('Nae Nae') + 1}) .who input`, 'Linnea');
  await page.keyboard.press('Tab');
  await g(() => { localStorage.setItem('omft.coins', '77'); Object.defineProperty(navigator, 'canShare', { value: undefined }); }); // no share sheet here: take the download path
  const download = page.waitForEvent('download', { timeout: 150000 });
  await page.click('.save-backup', { force: true });
  const file = await download;
  await file.saveAs('/tmp/testphotos/backup.json');
  await page.waitForTimeout(800);
  console.log('backup:', await g(() => document.querySelector('.backup-now').textContent));
  await page.evaluate(() => { const sheet = document.querySelector('.panel.open .sheet'); sheet.scrollTop = sheet.scrollHeight; });
  await page.screenshot({ path: 'clips/shot-backup-panel.jpg', type: 'jpeg', quality: 88 });
  // Wipe progress, then restore from the file.
  await g(() => { localStorage.setItem('omft.coins', '0'); localStorage.removeItem('omft.names'); });
  const chooser = page.waitForEvent('filechooser');
  await page.click('.load-backup', { force: true });
  await (await chooser).setFiles('/tmp/testphotos/backup.json');
  await page.waitForFunction(() => /Restored|could not/.test(document.querySelector('.backup-now').textContent), null, { timeout: 150000 });
  console.log('restore:', await g(() => document.querySelector('.backup-now').textContent));
  await page.waitForTimeout(3000);
  await page.waitForFunction(() => window.__game, null, { timeout: 180000 });
  console.log('after restore: coins', await g(() => localStorage.getItem('omft.coins')), '| names', await g(() => localStorage.getItem('omft.names')), '| row shows', await g(() => [...document.querySelectorAll('.panel .row .who input')].map((el) => el.value).join(', ')));
  await g(() => { localStorage.removeItem('omft.names'); window.__game.debug.skipIntro(); });
}
if (want('backupvoice')) {
  // A recorded voice survives a round trip through the backup file.
  const g = (fn, arg) => page.evaluate(fn, arg);
  await page.click('.gear', { force: true });
  const names = await g(() => [...document.querySelectorAll('.panel .row .who input')].map((el) => el.value));
  const row = `.panel .row:nth-child(${names.indexOf('Anya') + 1})`;
  await page.click(`${row} .rec`, { force: true });
  await page.waitForTimeout(2500);
  await page.click(`${row} .rec`, { force: true });
  await page.waitForFunction(() => !window.__game.debug.voices.isRecording(), null, { timeout: 60000 });
  await g(() => Object.defineProperty(navigator, 'canShare', { value: undefined }));
  const download = page.waitForEvent('download', { timeout: 150000 });
  await page.click('.save-backup', { force: true });
  await (await download).saveAs('/tmp/testphotos/backup-voice.json');
  await g(() => window.__game.debug.voices.remove('anya'));
  console.log('voice removed:', !(await g(() => window.__game.debug.voices.has('anya'))));
  const chooser = page.waitForEvent('filechooser');
  await page.click('.load-backup', { force: true });
  await (await chooser).setFiles('/tmp/testphotos/backup-voice.json');
  await page.waitForFunction(() => /Restored|could not/.test(document.querySelector('.backup-now').textContent), null, { timeout: 150000 });
  console.log('restore:', await g(() => document.querySelector('.backup-now').textContent));
  await page.waitForTimeout(3500);
  await page.waitForFunction(() => window.__game, null, { timeout: 180000 });
  console.log('voice back after restore:', await g(() => window.__game.debug.voices.has('anya')), '| plays:', await g(() => window.__game.debug.voices.play('anya')));
  await g(() => { window.__game.debug.voices.remove('anya'); window.__game.debug.skipIntro(); });
}
// The Mine Train and the Jungle River: how they look, then every level ridden
// (level 1 with no input, levels 2 and 3 with perfect play).
for (const [index, name, key, views] of [
  [5, 'mine', 'omft.mine', [[[-39, 34, -94], [-39, 0, -120]], [[-40, 5, -103], [-40, 1.5, -114]]]],
  [6, 'jungle', 'omft.jungle', [[[-52, 12, -2], [-76, 0, 24]], [[-60, 3.2, 6], [-70, 1, 16]]]],
  [7, 'glider', 'omft.glider', [[[-2, 5, 412], [-14, 3, 401]]]],
  [8, 'ice', 'omft.ice', [[[52, 16, 440], [79, 2, 419]], [[60, 3.4, 428], [74, 2, 419]]]],
  [9, 'safari', 'omft.safari', [[[-452, 16, 108], [-488, 0, 74]], [[-466, 3.4, 98], [-478, 1.2, 86]]]],
  [10, 'glowwing', 'omft.glowwing', [[[-452, 8, 150], [-476, 2, 162]], [[-396, 9, 142], [-380, 2, 160]]]],
  [11, 'galaxy', 'omft.galaxy', [[[78, 42, -40], [78, 0, -70]], [[54, 4, -57], [68, 2, -64]]]],
  [12, 'honey', 'omft.honey', [[[27, 34, -92], [27, 0, -62]], [[27, 4.5, -88], [26, 2, -76]]]],
  [13, 'cosmic', 'omft.cosmic', [[[58, 60, 318], [58, 4, 372]], [[10, 5, 384], [34, 4, 376]]]],
  [25, 'glowriver', 'omft.glowriver', [[[-474, 6, 166], [-462, 3, 182]]]],
  [24, 'testtrack', 'omft.testtrack', [[[-30, 5, 362], [-46, 4, 370]]]],
  [23, 'dinosaur', 'omft.dinosaur', [[[-378, 6, 160], [-360, 3, 170]]]],
  [22, 'flume', 'omft.flume', [[[-76, 6, -40], [-86, 3, -24]]]],
  [21, 'ranger', 'omft.ranger', [[[80, 22, 30], [72, 2, 4]]]],
  [20, 'pirates', 'omft.pirates', [[[-27, 4, 6], [-27, 4, 22]]]],
  [19, 'pan', 'omft.pan', [[[13, 5, -112], [13, 5, -129]]]],
  [18, 'smallworld', 'omft.smallworld', [[[30, 6, -98], [46, 6, -98]], [[34, 22, -74], [44, 2, -98]]]],
  [17, 'everest', 'omft.everest', [[[-440, 30, 40], [-402, 6, 77]], [[-426, 4, 96], [-412, 5, 78]], [[-372, 5, 104], [-384, 3, 92]]]],
  [16, 'spaceship', 'omft.spaceship', [[[-6, 3.5, 366], [0, 3, 380]]]],
  [15, 'kitchen', 'omft.kitchen', [[[-30, 4, 440], [-40, 2.5, 446]]]],
  [14, 'ghost', 'omft.ghost', [[[-54, 26, -62], [-54, 0, -34]], [[-47, 4.5, -47], [-55, 3, -34]], [[-62, 4, -22], [-52, 3, -30]]]],
]) {
  if (!want(name)) continue;
  const g = (fn, arg) => page.evaluate(fn, arg);
  if ((index >= 7 && index <= 10) || (index >= 13 && index !== 14 && index !== 18 && index !== 19 && index !== 20 && index !== 21 && index !== 22)) {
    // These two are in Epcot: take the monorail first.
    await g((to) => window.__game.debug.travel(to), (index >= 9 && index <= 10) || index === 17 || index === 23 || index === 25 ? 'animal' : 'epcot');
    await page.waitForFunction(() => document.querySelector('.mono-trip').classList.contains('open'), null, { timeout: 60000 });
    await page.waitForFunction(() => !document.querySelector('.mono-trip').classList.contains('open'), null, { timeout: 60000 });
    await page.waitForTimeout(1500);
  }
  for (const [i, [from, to]] of views.entries()) {
    await shot(from, to);
    await snap(`${name}-look${i + 1}`, 2500);
  }
  if (process.env.LOOK_ONLY) continue;
  for (const [level, auto] of [[1, false], [2, true], [3, true]].filter(([n]) => !process.env.ONLY_LEVEL || Number(process.env.ONLY_LEVEL) === n)) {
    await shot(null, null);
    await g((i) => { const d = window.__game.debug; const ride = d.rides[i]; d.hero.root.position.set(ride.gate.x, 0, ride.gate.z + 0.4); Object.assign(d.air, { y: 0, vy: 0, grounded: true }); }, index);
    await page.waitForTimeout(2500);
    await page.click('.board', { force: true });
    await page.waitForTimeout(700);
    if (level === 1) await page.screenshot({ path: `clips/shot-${name}-pick.jpg`, type: 'jpeg', quality: 88 });
    await page.click(`.levels .tile:nth-child(${level})`, { force: true });
    await g(([i, a]) => { const d = window.__game.debug; d.rides[i].auto(a); d.speed = 2; }, [index, auto]);
    if (name === 'cosmic') await snap(`cosmic-launch${level}`, 5000);
    await snap(`${name}-ride${level}`, name === 'cosmic' ? 11000 : 16000);
    if (level === 2) await snap(`${name}-ride2b`, name === 'cosmic' ? 24000 : 9000);
    if (level === 2 && name === 'flume') await snap('flume-ride2c', 9000);
    if (level === 2 && name === 'cosmic') await snap('cosmic-ride2c', 14000);
    if (level === 1 && name === 'honey') for (const k of [1, 2, 3]) await snap(`honey-friends${k}`, 7000);
    await g(() => { window.__game.debug.speed = 5; });
    await page.waitForFunction(() => !window.__game.debug.riding.ride, null, { timeout: 500000 });
    await g(() => { window.__game.debug.speed = 1; });
    await page.waitForTimeout(900);
    if (level === 2) await page.screenshot({ path: `clips/shot-${name}-medal.jpg`, type: 'jpeg', quality: 88 });
    if (process.env.ALMOST_ALL) { await page.waitForTimeout(4000); console.log('after the last new ride:', await g(() => document.querySelector('.toast').textContent), '| pill:', await g(() => document.querySelector('.stamps .rides').textContent)); }
    console.log(`${name} level ${level}${auto ? ' (perfect play)' : ' (no input)'}:`, await g(() => [document.querySelector('.medal h2').textContent, document.querySelector('.medal .line').textContent, document.querySelector('.medal .extra').textContent].join(' | ')), '| saved', await g((k) => localStorage.getItem(k), key));
    await page.click('.medal .close', { force: true });
  }
  console.log(`${name}: sky target after the night level (0 is day):`, await g(() => window.__game.debug.sky.target));
}
if (want('check')) {
  // The self-check in the grown-ups' panel.
  await page.waitForTimeout(8000);
  await page.click('.gear');
  await page.click('.run-check', { force: true });
  await page.waitForFunction(() => document.querySelectorAll('.check-list li').length > 3, null, { timeout: 60000 });
  await page.evaluate(() => document.querySelector('.check').scrollIntoView ? (document.querySelector('.panel .sheet').scrollTop = document.querySelector('.check').offsetTop - 40) : 0);
  await snap('check', 600);
  console.log('check:', await page.evaluate(() => [document.querySelector('.check-now').textContent, ...[...document.querySelectorAll('.check-list li')].map((li) => `[${li.className}] ${li.textContent}`)].join('\n  ')));
  await page.locator('.panel:visible .close').first().click();
}
if (want('epcot')) {
  // Epcot: an overview, each side of the lagoon, the way in, then the monorail there and back.
  const g = (fn, arg) => page.evaluate(fn, arg);
  for (const [name, from, to] of [
    ['above', [0, 150, 350], [0, 0, 430]],
    ['entrance', [0, 7, 355], [0, 3, 390]],
    ['ball', [-8, 5, 340], [0, 14, 376]],
    ['ballfar', [30, 20, 470], [0, 12, 376]],
    ['under', [1, 4.5, 366], [0, 3, 392]],
    ['east', [6, 9, 418], [42, 3, 436]],
    ['south', [0, 9, 430], [0, 4, 485]],
    ['west', [-6, 9, 418], [-42, 3, 436]],
    ['station', [2, 4, 366], [12, 1.5, 356]],
    ['parkstation', [4, 4, 46], [14, 1.5, 56]],
  ]) {
    if (process.env.ONLY_VIEW && process.env.ONLY_VIEW !== name) continue;
    await shot(from, to);
    await snap(`epcot-${name}`, 2500);
  }
  if (!process.env.ONLY_VIEW || process.env.ONLY_VIEW === 'ballnight') {
    await g(() => window.__game.debug.setNight(1));
    await shot([-8, 5, 340], [0, 14, 376]);
    await snap('epcot-ballnight', 3000);
    await g(() => window.__game.debug.setNight(0));
  }
  if (!process.env.LOOK_ONLY) {
    await shot(null, null);
    const where = () => g(() => { const p = window.__game.debug.hero.root.position; return `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`; });
    const button = () => g(() => { const b = document.querySelector('.board'); return b && b.offsetParent ? b.textContent.trim() : 'none'; });
    await g(() => { const d = window.__game.debug; d.hero.root.position.set(14, 0, 52.4); Object.assign(d.air, { y: 0, vy: 0, grounded: true }); });
    await page.waitForTimeout(2500);
    console.log('at the park stop:', await where(), '| button:', await button());
    await page.click('.board', { force: true });
    await page.waitForTimeout(4500);
    console.log('after the ride:', await where(), '| toast:', await g(() => document.querySelector('.toast').textContent));
    await snap('epcot-arrive', 2500);
    // Walk toward the lagoon for a while, then try to leave the park's edge.
    await g(() => { const d = window.__game.debug; d.hero.root.position.set(0, 0, 400); });
    await snap('epcot-walk', 2500);
    await g(() => { const d = window.__game.debug; d.hero.root.position.set(12, 0, 359.2); });
    await page.waitForTimeout(2500);
    console.log('at the Epcot stop:', await where(), '| button:', await button());
    await page.click('.board', { force: true });
    await page.waitForTimeout(4500);
    console.log('back again:', await where(), '| toast:', await g(() => document.querySelector('.toast').textContent));
  }
}
if (want('animal')) {
  // Animal Kingdom: an overview, the way in, the rock, Africa; then the stop's two buttons.
  const g = (fn, arg) => page.evaluate(fn, arg);
  for (const [name, from, to] of [
    ['above', [-430, 170, 250], [-430, 0, 130]],
    ['arrive', [-430, 6, 208], [-430, 4, 150]],
    ['africa', [-450, 9, 116], [-476, 2, 92]],
    ['station', [-432, 4, 198], [-417, 1.5, 208]],
  ]) {
    await shot(from, to);
    await snap(`animal-${name}`, 2500);
  }
  if (!process.env.LOOK_ONLY) {
    await shot(null, null);
    const where = () => g(() => { const p = window.__game.debug.hero.root.position; return `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`; });
    const button = () => g(() => { const b = document.querySelector('.board'); return b && b.offsetParent ? b.textContent.trim() : 'none'; });
    for (const [x, z, note] of [[10.6, 52.6, 'park stop, left end'], [17.4, 52.6, 'park stop, right end']]) {
      await g(([px, pz]) => { const d = window.__game.debug; d.hero.root.position.set(px, 0, pz); Object.assign(d.air, { y: 0, vy: 0, grounded: true }); }, [x, z]);
      await page.waitForTimeout(2500);
      console.log(`${note}:`, await button());
    }
    await page.click('.board', { force: true });
    await page.waitForTimeout(4500);
    console.log('after the ride:', await where(), '| toast:', await g(() => document.querySelector('.toast').textContent));
    await snap('animal-walk', 2500);
    for (const dx of [-3.4, 3.4]) {
      await g((d0) => { const d = window.__game.debug; d.hero.root.position.set(-417 + d0, 0, 205.1); }, dx);
      await page.waitForTimeout(2500);
      console.log('Animal Kingdom stop:', await where(), '|', await button());
    }
    await page.click('.board', { force: true });
    await page.waitForTimeout(4500);
    console.log('then:', await where(), '| toast:', await g(() => document.querySelector('.toast').textContent));
  }
}
if (want('snowmen')) {
  // Find Cousin Snowman: walk up to each of the eight, press the button, read what he says.
  const g = (fn, arg) => page.evaluate(fn, arg);
  const button = () => g(() => { const b = document.querySelector('.board'); return b && b.offsetParent ? b.textContent.trim() : 'none'; });
  const spots = await g(() => window.__game.debug.snowmen.list.map((item) => ({ id: item.spot.id, x: item.spot.x, z: item.spot.z })));
  let park = 'park';
  for (const spot of spots) {
    const want = spot.z > 300 ? 'epcot' : spot.x < -300 ? 'animal' : 'park';
    if (want !== park) {
      await g((to) => window.__game.debug.travel(to), want);
      await page.waitForTimeout(4000);
      park = want;
    }
    await g(([x, z]) => { const d = window.__game.debug; d.hero.root.position.set(x + 1.3, 0, z + 1.3); Object.assign(d.air, { y: 0, vy: 0, grounded: true }); }, [spot.x, spot.z]);
    await page.waitForTimeout(2500);
    const before = await button();
    if (['cart', 'ice', 'dino'].includes(spot.id)) await snap(`snowman-${spot.id}-hiding`, 500);
    await page.click('.board', { force: true });
    await page.waitForTimeout(1500);
    console.log(`${spot.id}: "${before}" ->`, await g(() => document.querySelector('.toast').textContent), '| pill', await g(() => document.querySelector('.pill.snow .n').textContent));
    if (['cart', 'ice', 'dino'].includes(spot.id)) await snap(`snowman-${spot.id}-found`, 2500);
  }
  console.log('saved:', await g(() => localStorage.getItem('omft.snowmen')), '| button now:', await button());
  await g(() => window.__game.debug.travel('park'));
  await page.waitForTimeout(4000);
}
if (want('flyhome')) {
  // Fly Home: the flight, the house, the scrapbook, the family photo, and back.
  const g = (fn, arg) => page.evaluate(fn, arg);
  const where = () => g(() => { const p = window.__game.debug.hero.root.position; return `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`; });
  const button = () => g(() => { const b = document.querySelector('.board'); return b && b.offsetParent ? b.textContent.trim() : 'none'; });
  const stand = (x, z) => g(([px, pz]) => { const d = window.__game.debug; d.hero.root.position.set(px, 0, pz); Object.assign(d.air, { y: 0, vy: 0, grounded: true }); }, [x, z]);
  await stand(-12, 51.6);
  await page.waitForTimeout(2500);
  console.log('1. at the signpost:', await button());
  await snap('flyhome-sign', 300);
  await page.click('.board', { force: true });
  // Wait for a cloud to drift in, and tap it the moment it is there.
  await page.waitForFunction(() => { const cloud = document.querySelector('.tapcloud:not(.done)'); if (!cloud) return false; cloud.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); return true; }, null, { timeout: 120000 });
  const clouds = await g(() => document.querySelectorAll('.tapcloud').length);
  await snap('flyhome-flight', 800);
  console.log('2. step:', await g(() => window.__game.debug.finale.step));
  console.log('2. flight open:', await g(() => document.querySelector('.flight.homeward').classList.contains('open')), '| clouds', clouds, '| tally', await g(() => document.querySelector('.homeward .tally').textContent));
  console.log('2. on top of the Land button:', await g(() => { const r = document.querySelector('.homeward .land').getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return top ? `${top.tagName}.${top.className}` : 'nothing'; }));
  if (process.env.STOP_AFTER === '2') { console.log('2. tally', await g(() => document.querySelector('.homeward .tally').textContent)); process.exit(0); }
  await page.click('.homeward .land', { force: true });
  await page.waitForTimeout(4000);
  console.log('3. landed at:', await where(), '| step:', await g(() => window.__game.debug.finale.step), '| toast:', await g(() => document.querySelector('.toast').textContent), '| problems:', problems.join(' / ') || 'none');
  await snap('flyhome-house', 2500);
  const home = await g(() => { const d = window.__game.debug; return d.finale.stops().map((s) => [s.x, s.z]); });
  await stand(home[0][0], home[0][1] + 1.2);
  await page.waitForTimeout(2500);
  console.log('4. by the grandparents:', await button());
  await page.click('.board', { force: true });
  await page.waitForTimeout(800);
  await g(() => document.querySelector('.tripbook .tb-page').click());
  await snap('flyhome-book', 800);
  console.log('5. scrapbook pages:', await g(() => document.querySelectorAll('.tripbook .tb-page').length), '| telling:', await g(() => document.querySelector('.tripbook .tb-telling').textContent));
  await page.click('.tripbook .close', { force: true });
  await stand(home[1][0], home[1][1]);
  await page.waitForTimeout(2500);
  console.log('6. photo spot:', await button());
  await page.click('.board', { force: true });
  await snap('flyhome-photo', 5000);
  await page.waitForFunction(() => window.__game.debug.shot === null, null, { timeout: 200000 });
  console.log('7. after the photo, camera free again:', await g(() => window.__game.debug.shot === null));
  await stand(home[2][0], home[2][1]);
  await page.waitForTimeout(2500);
  console.log('8. going back:', await button());
  await page.click('.board', { force: true });
  await page.waitForTimeout(3000);
  console.log('9. back at:', await where(), '| toast:', await g(() => document.querySelector('.toast').textContent), '| finale on:', await g(() => window.__game.debug.finale.isOn()));
}
if (want('drawcount')) {
  // What is in the scene, by top-level thing: how many separate meshes each brings (a rough guide to draw calls).
  const rows = await page.evaluate((deep) => {
    const scene = window.__game.debug.scene;
    const out = [];
    const walk = (object, tally) => {
      if (!object.visible) return;
      if (object.isMesh || object.isPoints || object.isSprite || object.isLine) {
        const n = Array.isArray(object.material) ? object.material.length : 1;
        tally.meshes += n;
        if (object.castShadow) tally.shadow += n;
        if (object.isSkinnedMesh) tally.skinned += n;
        if (object.isInstancedMesh) tally.instanced += 1;
        if (object.frustumCulled === false) tally.always += n;
      }
      for (const child of object.children) walk(child, tally);
    };
    const describe = (object) => {
      let first = null;
      object.traverse((o) => { if (!first && (o.isMesh || o.isPoints)) first = o; });
      const p = first ? first.getWorldPosition(first.position.clone()) : object.position;
      return `${object.type}${object.name ? ` "${object.name}"` : ''} near ${p.x.toFixed(0)},${p.z.toFixed(0)}`;
    };
    // The three park groups hold every ride: list their children one by one.
    const tops = [];
    for (const child of scene.children) {
      const isParkGroup = child.type === 'Group' && child.children.length > 20 && !child.name;
      if (isParkGroup && deep) tops.push(...child.children);
      else tops.push(child);
    }
    for (const child of tops) {
      const tally = { meshes: 0, shadow: 0, skinned: 0, instanced: 0, always: 0 };
      walk(child, tally);
      if (tally.meshes) out.push({ what: describe(child), ...tally });
    }
    out.sort((a, b) => b.meshes - a.meshes);
    const total = out.reduce((n, row) => n + row.meshes, 0);
    return [`top-level things: ${out.length}, meshes in all: ${total}`, ...out.slice(0, 28).map((row) => `${String(row.meshes).padStart(4)} meshes (${row.shadow} cast shadows, ${row.skinned} skinned, ${row.always} never culled)  ${row.what}`)];
  }, Boolean(process.env.DEEP));
  console.log(rows.join('\n'));
  console.log('the thing near -5,25:', await page.evaluate(() => {
    const scene = window.__game.debug.scene;
    for (const child of scene.children) {
      let first = null;
      child.traverse((o) => { if (!first && o.isMesh) first = o; });
      if (!first || child.children.length < 2) continue;
      const p = first.getWorldPosition(first.position.clone());
      if (Math.abs(p.x + 5) < 2.5 && Math.abs(p.z - 25) < 2.5) {
        const parts = [];
        child.traverse((o) => { if (o.isMesh) parts.push(`${o.geometry.type}${o.name ? `:${o.name}` : ''}/${o.material.type}${o.material.map ? '+map' : ''}`); });
        return `${child.children.length} children, userData keys: ${Object.keys(child.userData).join(',')} | ${parts.join(' ')}`;
      }
    }
    return 'not found';
  }));
}
if (want('classics')) {
  // Pooh and Piglet by the Honey Pot Ride, and Steamboat Mickey on the lake: how they look, and meeting each.
  const g = (fn, arg) => page.evaluate(fn, arg);
  const button = () => g(() => { const b = document.querySelector('.board'); return b && b.offsetParent ? b.textContent.trim() : 'none'; });
  const stand = (x, z) => g(([px, pz]) => { const d = window.__game.debug; d.hero.root.position.set(px, 0, pz); Object.assign(d.air, { y: 0, vy: 0, grounded: true }); }, [x, z]);
  await shot([24.6, 2.2, -69.6], [22.9, 1.4, -75]);
  await snap('classics-pooh', 2500);
  await shot([-48.6, 2.6, -88.8], [-54.6, 2.6, -82.2]);
  await snap('classics-steamboat', 3500);
  await shot([-51.9, 4.1, -85.6], [-54.4, 3.2, -82.4]);
  await snap('classics-mickey', 2500);
  await shot(null, null);
  for (const [id, x, z] of [['pooh', 25.1, -73.6], ['mickey', -50.9, -86.3], ['minnie', -50.9, -86.3]]) {
    await stand(x, z);
    await page.waitForTimeout(2500);
    const before = await button();
    await page.click('.board', { force: true });
    await page.waitForTimeout(1200);
    const card = await g(() => document.querySelector('.panel.autograph.open .who')?.textContent || 'no card');
    console.log(`${id}: "${before}" -> ${card} | button now: "${await button()}"`);
    if (id === 'mickey' || id === 'minnie') await snap(`classics-meet-${id}`, 300);
    await page.waitForTimeout(500);
    await g(() => document.querySelectorAll('.panel.open .close').forEach((b) => b.click()));
    await page.waitForTimeout(500);
  }
  console.log('book:', await g(() => JSON.parse(localStorage.getItem('omft.autographs') || '[]').filter((id) => ['pooh', 'mickey', 'minnie'].includes(id)).join(',')), '| pill:', await g(() => document.querySelector('.pill.book .n')?.textContent));
}
if (want('taps')) {
  // Every button on every screen must be the thing a finger lands on. Open each layer of the page
  // in turn and ask what is on top at the middle of each of its buttons. (Tests that press buttons
  // with a forced or scripted click cannot see a button that a finger would miss.)
  const result = await page.evaluate(() => {
    const out = [];
    const layers = [...document.querySelectorAll('#ui > *')];
    // Close anything an earlier check left open, so each layer is tested on its own.
    const before = layers.map((layer) => ({ layer, className: layer.className, hidden: layer.hidden }));
    for (const layer of layers) layer.classList.remove('open', 'show', 'on');
    for (const layer of layers) {
      const saved = { className: layer.className, hidden: layer.hidden };
      layer.hidden = false;
      layer.classList.add('open', 'show', 'on');
      const name = `${layer.tagName.toLowerCase()}.${String(saved.className).trim().replace(/\s+/g, '.')}`;
      for (const button of layer.querySelectorAll('button')) {
        if (!button.offsetParent || button.disabled || getComputedStyle(button).visibility === 'hidden') continue;
        const r = button.getBoundingClientRect();
        if (r.width < 4 || r.height < 4 || r.x + r.width < 0 || r.y + r.height < 0 || r.x > innerWidth || r.y > innerHeight) continue;
        const top = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.x + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.y + r.height / 2)));
        const ok = top === button || button.contains(top);
        if (!ok) out.push(`BLOCKED ${name} "${button.textContent.trim().slice(0, 30)}" covered by ${top ? `${top.tagName}.${String(top.className).trim().replace(/\s+/g, '.')}` : 'nothing'}`);
        else out.push(`OK ${name} "${button.textContent.trim().slice(0, 30)}"`);
      }
      layer.className = saved.className;
      layer.hidden = saved.hidden;
    }
    for (const { layer, className, hidden } of before) {
      layer.className = className;
      layer.hidden = hidden;
    }
    return out;
  });
  const blocked = result.filter((line) => line.startsWith('BLOCKED'));
  console.log(`taps: ${result.length - blocked.length} buttons OK, ${blocked.length} blocked`);
  console.log(blocked.join('\n'));
}
if (want('volume')) {
  // The volume setting in the grown-ups' panel: picks, saves, and survives a reload.
  await page.click('.gear');
  await page.evaluate(() => { const sheet = document.querySelector('.panel:not([hidden]) .sheet') || document.querySelector('.panel .sheet'); sheet.scrollTop = sheet.scrollHeight; });
  console.log('volume at first:', await page.evaluate(() => [window.__game.debug.audio.volume(), document.querySelector('.volume .vol.on').textContent].join(' / ')));
  await page.click('.volume .vol[data-v="quiet"]', { force: true });
  await snap('volume', 600);
  console.log('after Quiet:', await page.evaluate(() => [window.__game.debug.audio.volume(), document.querySelector('.volume .vol.on').textContent, localStorage.getItem('omft.volume')].join(' / ')));
  await page.locator('.panel:visible .close').first().click();
  await page.reload();
  await page.waitForFunction(() => window.__game, null, { timeout: 180000 });
  console.log('after a reload:', await page.evaluate(() => window.__game.debug.audio.volume()));
  await page.evaluate(() => window.__game.debug.skipIntro());
}
if (want('ridelevels')) {
  const g = (fn, arg) => page.evaluate(fn, arg);
  for (const [index, name, key] of [[0, 'carousel', 'omft.carousel'], [1, 'flyers', 'omft.flyers'], [2, 'teacups', 'omft.teacups']].filter(([, n]) => !process.env.ONLY_RIDE || process.env.ONLY_RIDE === n)) {
    await shot(null, null);
    await g((i) => { const d = window.__game.debug; const ride = d.rides[i]; d.hero.root.position.set(ride.gate.x, 0, ride.gate.z + 0.4); Object.assign(d.air, { y: 0, vy: 0, grounded: true }); }, index);
    await page.waitForTimeout(2500);
    await page.click('.board', { force: true });
    await page.waitForTimeout(700);
    await page.screenshot({ path: `clips/shot-levels-${name}.jpg`, type: 'jpeg', quality: 88 });
    await page.click('.levels .tile:nth-child(1)', { force: true });
    await g(() => { window.__game.debug.speed = 4; });
    if (name === 'flyers') await page.keyboard.down('ArrowUp');
    if (name === 'teacups') await page.keyboard.down('ArrowRight');
    let done = false;
    page.waitForFunction(() => !window.__game.debug.riding.ride, null, { timeout: 500000 }).then(() => { done = true; }).catch(() => { done = true; });
    while (!done) {
      if (name === 'carousel') await g(() => window.__game.debug.wand());
      await page.waitForTimeout(350);
    }
    await page.keyboard.up('ArrowUp');
    await page.keyboard.up('ArrowRight');
    await g(() => { window.__game.debug.speed = 1; });
    await page.waitForTimeout(900);
    await page.screenshot({ path: `clips/shot-levels-${name}-medal.jpg`, type: 'jpeg', quality: 88 });
    console.log(`${name}:`, await g(() => [document.querySelector('.medal h2').textContent, document.querySelector('.medal .line').textContent, document.querySelector('.medal .extra').textContent].join(' | ')), '| saved', await g((k) => localStorage.getItem(k), key));
    await page.click('.medal .close', { force: true });
  }
}
if (want('hotel')) {
  const g = (fn, arg) => page.evaluate(fn, arg);
  await g(() => { const d = window.__game.debug; d.teleport(330, 133, Math.PI); });
  await shot([330, 10, 152], [330, 6.5, 108]);
  await snap('hotel-wide', 2500);
  await shot([346, 3.2, 128], [338, 3.6, 110]);
  await snap('hotel-door', 1500);
  await night(1);
  await shot([330, 10, 152], [330, 6.5, 108]);
  await snap('hotel-night', 2500);
  await shot(null, null);
  await snap('hotel-play', 2500);
  await night(0);
  await g(() => { const d = window.__game.debug; d.teleport(0, 44, Math.PI); });
}
if (want('jump')) {
  await shot(null, null);
  await page.evaluate(() => { const g = window.__game.debug; g.hero.root.position.set(-12.6, 0, -25); g.view.yaw = -Math.PI / 2; g.speed = 3; });
  await snap('jump-start', 2500);
  // Drop onto each drum of the staircase in turn: she should come to rest on its top.
  for (const [x, z, expect] of [[-15.5, -25, 0.9], [-18.6, -24.4, 1.8], [-21.8, -25.4, 2.7]]) {
    await page.evaluate(([px, pz]) => { const g = window.__game.debug; g.hero.root.position.set(px, 0, pz); Object.assign(g.air, { y: 5, vy: 0, grounded: false }); }, [x, z]);
    await page.waitForTimeout(2500);
    console.log('drum', expect, '->', await page.evaluate(() => +window.__game.debug.air.y.toFixed(2)));
  }
  await page.keyboard.press('Space');
  await snap('jump-top', 350);
  console.log('on the top drum:', await page.evaluate(() => { const g = window.__game.debug; return JSON.stringify({ found: g.found.size, coins: localStorage.getItem('omft.coins') }); }));
  // Land on a crate: it should burst.
  await page.evaluate(() => { const g = window.__game.debug; g.hero.root.position.set(16, 0, -16); Object.assign(g.air, { y: 4, vy: 0, grounded: false }); });
  await page.waitForTimeout(2500);
  console.log('crates broken:', await page.evaluate(() => window.__game.debug.play.crates.filter((c) => c.gone).length), 'coins', await page.evaluate(() => localStorage.getItem('omft.coins')));
  // Bounce on the mushroom east of the hub.
  await page.evaluate(() => { const g = window.__game.debug; g.hero.root.position.set(14.5, 0, -31); g.air.y = 4; g.air.grounded = false; g.air.vy = 0; });
  await snap('bounce', 1800);
  console.log('after bounce:', await page.evaluate(() => { const g = window.__game.debug; return JSON.stringify({ y: +g.air.y.toFixed(2), found: g.found.size, coins: localStorage.getItem('omft.coins') }); }));
  await page.evaluate(() => { window.__game.debug.speed = 1; });
}
if (want('dino')) {
  await shot(null, null);
  await page.evaluate(() => { const g = window.__game.debug; g.hero.root.position.set(-66.5, 0, -38.5); g.view.yaw = -1.9; g.air.y = 0; g.air.grounded = true; });
  await snap('dino-meet', 3000);
  await page.click('.board', { force: true });
  await snap('dino-on', 2500);
  await page.evaluate(() => { window.__game.debug.speed = 3; });
  await page.keyboard.down('ArrowUp');
  await snap('dino-run', 4000);
  await page.keyboard.press('Space');
  await snap('dino-jump', 500);
  await page.keyboard.up('ArrowUp');
  await page.evaluate(() => window.__game.debug.wand());
  await snap('dino-roar', 600);
  await shot([-60, 3, -30], [-70, 2.4, -40]);
  await page.evaluate(() => { const g = window.__game.debug; g.hero.root.position.set(-70, 0, -40); g.hero.heading = 0.8; });
  await snap('dino-side', 1500);
  await shot(null, null);
  console.log('dino:', await page.evaluate(() => { const g = window.__game.debug; return JSON.stringify({ on: g.rider.on, pos: g.hero.root.position.toArray().map((v) => +v.toFixed(1)), coins: localStorage.getItem('omft.coins'), crates: g.play.crates.filter((c) => c.gone).length }); }));
  await page.click('.board', { force: true });
  await snap('dino-off', 1500);
  await page.evaluate(() => { window.__game.debug.speed = 1; });
}
if (want('folks')) {
  await page.evaluate(() => document.querySelectorAll('.panel.open').forEach((el) => el.classList.remove('open')));
  await shot([0, 3.2, 30], [0, 1.6, 44]);
  await snap('folks', 2500);
  for (const [who, x] of [['anya', -6.6], ['peepaw', 6.6]]) {
    const toward = x < 0 ? 1 : -1; // they face the street
    await shot([x + toward * 3, 1.6, 43.4], [x, 1.1, 42.6]);
    await snap(`folks-${who}-a`, 1200);
    await shot([x + toward * 1.6, 1.9, 40.4], [x, 1.2, 42.6]);
    await snap(`folks-${who}-b`, 1200);
  }
  await shot(null, null);
  await page.evaluate(() => { window.__game.debug.hero.root.position.set(5.2, 0, -14.6); });
  await snap('cart', 3000);
  await page.click('.board', { force: true });
  await snap('cart-treat', 900);
  console.log('toast:', await page.evaluate(() => document.querySelector('.toast').textContent), 'treats:', await page.evaluate(() => localStorage.getItem('omft.treats')));
}
for (const [index, name] of [[0, 'carousel'], [1, 'flyers'], [2, 'teacups'], [3, 'kiddie']]) {
  if (!want(name)) continue;
  await shot(null, null);
  await page.evaluate((i) => {
    const g = window.__game.debug;
    const ride = g.rides[i];
    g.hero.root.position.set(ride.gate.x, 0, ride.gate.z + 0.4);
  }, index);
  await snap(`${name}-gate`, 2500);
  await page.click('.board', { force: true });
  await page.click('.levels .tile:nth-child(1)', { force: true }); // every ride asks which level
  await snap(`${name}-1`, 5000);
  if (name === 'flyers') {
    await page.keyboard.down('ArrowUp');
    await snap(`${name}-up`, 5000);
    await page.keyboard.up('ArrowUp');
  }
  if (name === 'kiddie') {
    await page.evaluate(() => { window.__game.debug.speed = 4; });
    await page.keyboard.down('ArrowRight');
    await snap(`${name}-hill`, 8000);
    await snap(`${name}-top`, 6000);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.down('ArrowLeft');
    await snap(`${name}-drop`, 5000);
    await page.keyboard.up('ArrowLeft');
    await shot([52, 16, -92], [68, 2, -113]);
    await snap(`${name}-wide`, 1500);
    await shot(null, null);
    await page.evaluate(() => { window.__game.debug.speed = 1; });
  }
  if (name === 'teacups') {
    await page.evaluate(() => { window.__game.debug.speed = 5; });
    await page.keyboard.down('ArrowRight');
    await snap(`${name}-spin`, 9000);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.down('ArrowLeft');
    await snap(`${name}-spin2`, 9000);
    await page.keyboard.up('ArrowLeft');
    console.log('teapots so far:', await page.evaluate(() => document.querySelector('.score').textContent));
    await page.evaluate(() => { window.__game.debug.speed = 1; });
  }
  for (let i = 0; i < 6; i += 1) {
    await page.evaluate(() => window.__game.debug.wand());
    await page.waitForTimeout(700);
  }
  await snap(`${name}-2`, 300);
  await night(1);
  await snap(`${name}-night`, 3000);
  await night(0);
  console.log(name, 'score:', await page.evaluate(() => document.querySelector('.score').textContent));
  // Skip ahead to the last few seconds; a software renderer runs the game slowly.
  await page.evaluate(() => { const g = window.__game.debug; if (g.riding.ride.finished) g.speed = 8; else g.riding.since -= g.riding.ride.seconds - 4; });
  await page.waitForFunction(() => !window.__game.debug.riding.ride, null, { timeout: 240000 });
  await page.evaluate(() => { window.__game.debug.speed = 1; });
  await page.click('.medal .close', { force: true });
  await snap(`${name}-after`, 1500);
  console.log('toast:', await page.evaluate(() => document.querySelector('.toast').textContent), 'stamps:', await page.evaluate(() => localStorage.getItem('omft.rides')));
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
