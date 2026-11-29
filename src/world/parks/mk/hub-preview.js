// A ten-second look at the castle hub: the family walks the promenade as
// day turns to night, the lanterns come on and fireworks open over the
// castle. It exists to set and check the look of the world. It runs on the
// real pieces (tokens, sprite baking, props, rig), so what it shows is what
// the game draws.

import { tokens } from '../../../design/tokens.js';
import { createAssets } from '../../../core/assets.js';
import { seeded } from '../../../core/rng.js';
import * as props from '../../../design/props.js';
import * as hub from './hub-art.js';
import { drawPerson, drawStroller, loadFamily } from '../../../characters/rig.js';

export const PREVIEW_SECONDS = 10;

const c = tokens.color;
const FRAME = tokens.frame;
const CENTER = { x: 600, y: 430 };

// ---- small helpers ------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, x) => {
  const u = clamp01((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
const outCubic = (u) => 1 - (1 - u) ** 3;
const lerp = (a, b, t) => a + (b - a) * t;

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mixColor = (a, b, t) => {
  const p = rgb(a);
  const q = rgb(b);
  return `rgb(${p.map((v, i) => Math.round(lerp(v, q[i], t))).join(',')})`;
};
const toHex = (color) => {
  const m = color.match(/\d+/g).map(Number);
  return `#${m.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};
const mix3 = (day, sunset, night, s, n) => mixColor(toHex(mixColor(day, night, n)), sunset, s * 0.85);

// ---- where things stand (world units, 1200 x 800 frame) -----------------

const GROUND = { x: -250, y: 540 };
const FEET_Y = GROUND.y + hub.PROMENADE_Y;
const PROP_Y = 668;
const CASTLE = { x: 610, y: 534 };
const LANTERNS = [170, 410, 800, 1040, 1280];
const BUNTING = [170, 800, 1040];

const NEAR_TREES = [
  { x: -30, y: 646, kind: 'pine', scale: 1.05 },
  { x: 72, y: 652, kind: 'green', scale: 1.12 },
  { x: 292, y: 640, kind: 'blossom', scale: 0.98 },
  { x: 1140, y: 646, kind: 'teal', scale: 1.05 },
  { x: 1236, y: 638, kind: 'pine', scale: 0.92 },
  { x: 1370, y: 650, kind: 'blossom', scale: 1.1 },
];
const FAR_TREES = [
  { x: 30, kind: 'green', scale: 0.62 },
  { x: 150, kind: 'pine', scale: 0.6 },
  { x: 262, kind: 'teal', scale: 0.56 },
  { x: 372, kind: 'green', scale: 0.5 },
  { x: 880, kind: 'blossom', scale: 0.52 },
  { x: 985, kind: 'green', scale: 0.62 },
  { x: 1100, kind: 'pine', scale: 0.62 },
  { x: 1225, kind: 'green', scale: 0.58 },
  { x: 1340, kind: 'teal', scale: 0.6 },
];
const CLOUDS = [
  { x: 150, y: 128, kind: 'cloudA', scale: 1, speed: 7 },
  { x: 690, y: 64, kind: 'cloudB', scale: 0.7, speed: 4 },
  { x: 1010, y: 300, kind: 'cloudB', scale: 0.62, speed: 5 },
  { x: 1180, y: 96, kind: 'cloudA', scale: 0.85, speed: 8 },
];
const BUSHES = [
  { x: 20, y: 866, kind: 'bushA', scale: 1.3 },
  { x: 1215, y: 870, kind: 'bushB', scale: 1.35 },
  { x: 1560, y: 864, kind: 'bushA', scale: 1.25 },
];

const BURSTS = [
  { at: 7.9, x: 338, y: 196, shape: 'heart', size: 104, colors: ['#ff9fb0', '#ffd0d6', '#fff3e0'] },
  { at: 8.5, x: 868, y: 184, shape: 'star', size: 108, colors: ['#ffd978', '#fff3c7', '#ffb85c'] },
  { at: 9.05, x: 512, y: 112, shape: 'ring', size: 76, colors: ['#8fe3dc', '#e9fffb', '#74c2c0'] },
];

function burstPoints(shape, count) {
  const points = [];
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2;
    if (shape === 'heart') {
      const x = 16 * Math.sin(a) ** 3;
      const y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
      points.push({ x: x / 17, y: y / 17 - 0.1 });
    } else if (shape === 'star') {
      // walk the outline of a five-point star
      const seg = (i / count) * 10;
      const k = Math.floor(seg);
      const f = seg - k;
      const corner = (j) => {
        const r = j % 2 === 0 ? 1 : 0.45;
        const t = -Math.PI / 2 + (j * Math.PI) / 5;
        return { x: Math.cos(t) * r, y: Math.sin(t) * r };
      };
      const p = corner(k);
      const q = corner(k + 1);
      points.push({ x: lerp(p.x, q.x, f), y: lerp(p.y, q.y, f) });
    } else {
      points.push({ x: Math.cos(a), y: Math.sin(a) });
    }
  }
  return points;
}

// ---- the scene ----------------------------------------------------------

export async function createHubPreview(platform, { pixelScale }) {
  const assets = createAssets(platform, { scale: pixelScale * 1.06 });
  const S = {};
  const load = async (key, artwork, options) => {
    S[key] = await assets.sprite(key, artwork, options);
  };

  await load('sun', props.sunArt(), { shadow: 'none', grainAlpha: 0.3 });
  await load('moon', props.moonArt(), { shadow: 'none', grainAlpha: 0.3 });
  await load('cloudA', props.cloudArt(0));
  await load('cloudB', props.cloudArt(1));
  await load('airBalloon', props.airBalloonArt());
  await load('hillFar', hub.hillFarArt(), { shadow: 'low' });
  await load('hillMid', hub.hillMidArt());
  await load('hillNear', hub.hillNearArt());
  await load('castle', hub.castleArt());
  await load('castleLights', hub.castleLightsArt(), { shadow: 'none', grainAlpha: 0 });
  await load('pennant.coral', props.pennantArt(c.coral), { shadow: 'low' });
  await load('pennant.gold', props.pennantArt(c.goldLight), { shadow: 'low' });
  await load('ground', hub.groundArt());
  await load('tree.green', props.treeArt('green', 1));
  await load('tree.blossom', props.treeArt('blossom', 2));
  await load('tree.teal', props.treeArt('teal', 3));
  await load('tree.pine', props.pineArt());
  await load('lantern', props.lanternArt());
  await load('bunting', props.buntingArt(240, 46), { shadow: 'low' });
  await load('cart', props.cartArt());
  await load('balloons', props.balloonsArt(), { shadow: 'low' });
  await load('bushA', props.bushArt(3));
  await load('bushB', props.bushArt(8));
  const rig = await loadFamily(assets);

  const random = seeded(99);
  const stars = Array.from({ length: 80 }, () => ({
    x: random.range(-60, 1260),
    y: random.range(10, 380),
    r: random.range(0.9, 2.6),
    twinkle: random.range(0, 6.28),
    speed: random.range(1.5, 4),
  }));
  const petals = Array.from({ length: 14 }, () => ({
    x: random.range(0, 1300),
    y: random.range(380, 700),
    drift: random.range(14, 30),
    fall: random.range(8, 18),
    spin: random.range(1, 3),
    phase: random.range(0, 6.28),
    size: random.range(4, 7),
  }));
  const bursts = BURSTS.map((b) => ({
    ...b,
    outline: burstPoints(b.shape, 42),
    inner: Array.from({ length: 16 }, () => {
      const a = random.range(0, Math.PI * 2);
      const r = random.range(0.15, 0.6);
      return { x: Math.cos(a) * r, y: Math.sin(a) * r };
    }),
  }));

  const state = { time: 0, distance: 0, phase: 0 };
  let world = null;
  let tintLayer = null;

  function update(dt) {
    const t = state.time;
    const walk = 1 - smooth(6.9, 7.5, t);
    state.distance += 56 * walk * dt;
    state.phase += 7.4 * walk * dt;
    state.time += dt;
  }

  function seek(seconds) {
    state.time = 0;
    state.distance = 0;
    state.phase = 0;
    const step = 1 / 60;
    for (let t = 0; t < seconds; t += step) update(step);
  }

  // -- drawing --

  function drawSky(g, view, sunset, night) {
    const sky = tokens.sky;
    const gradient = g.createLinearGradient(0, 0, 0, view.height * 0.62);
    gradient.addColorStop(0, mix3(sky.day.top, sky.sunset.top, sky.night.top, sunset, night));
    gradient.addColorStop(1, mix3(sky.day.bottom, sky.sunset.bottom, sky.night.bottom, sunset, night));
    g.fillStyle = gradient;
    g.fillRect(0, 0, view.width, view.height);
  }

  function drawStars(g, t, night) {
    if (night <= 0.01) return;
    g.fillStyle = '#fff6d8';
    for (const s of stars) {
      g.globalAlpha = night * (0.55 + 0.45 * Math.sin(t * s.speed + s.twinkle));
      g.beginPath();
      g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  function glow(g, x, y, r, color, alpha) {
    if (alpha <= 0.003) return;
    const gradient = g.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, `rgba(${color}, ${alpha})`);
    gradient.addColorStop(0.35, `rgba(${color}, ${alpha * 0.45})`);
    gradient.addColorStop(1, `rgba(${color}, 0)`);
    g.fillStyle = gradient;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function sparkPath(g, shape, x, y, r, turn) {
    g.beginPath();
    if (shape === 'heart') {
      g.moveTo(x, y + r);
      g.bezierCurveTo(x - r * 1.5, y, x - r * 0.7, y - r * 1.1, x, y - r * 0.35);
      g.bezierCurveTo(x + r * 0.7, y - r * 1.1, x + r * 1.5, y, x, y + r);
    } else if (shape === 'star') {
      for (let i = 0; i < 10; i += 1) {
        const reach = i % 2 === 0 ? r * 1.15 : r * 0.5;
        const a = turn + (i * Math.PI) / 5;
        g.lineTo(x + Math.cos(a) * reach, y + Math.sin(a) * reach);
      }
    } else {
      g.arc(x, y, r * 0.8, 0, Math.PI * 2);
    }
    g.closePath();
  }

  function drawFireworks(g, t) {
    g.globalCompositeOperation = 'lighter';
    for (const b of bursts) {
      const age = t - b.at;
      // the rocket climbing
      if (age > -0.6 && age < 0) {
        const u = outCubic(1 + age / 0.6);
        const x = lerp(b.x + 26, b.x, u);
        const y = lerp(470, b.y, u);
        glow(g, x, y, 26, '255, 240, 200', 0.9);
        for (let i = 1; i < 7; i += 1) glow(g, x + i * 1.2, y + i * 9, 10 - i, '255, 220, 160', 0.5 - i * 0.06);
      }
      if (age < 0 || age > 2.1) continue;
      const open = outCubic(Math.min(1, age / 0.6));
      const fade = 1 - smooth(0.9, 2.0, age);
      const droop = 24 * age * age;
      glow(g, b.x, b.y, 420, '255, 236, 200', 0.26 * (1 - smooth(0, 0.7, age)));
      const all = [...b.outline.map((p, i) => ({ p, i, inner: false })), ...b.inner.map((p, i) => ({ p, i, inner: true }))];
      for (const { p, i, inner } of all) {
        const x = b.x + p.x * b.size * open;
        const y = b.y + p.y * b.size * open + droop * (inner ? 1.4 : 1);
        const twinkle = 0.72 + 0.28 * Math.sin(age * 17 + i * 1.7);
        const r = (inner ? 4.2 : 6.4) * (1 - 0.25 * age) * twinkle;
        const color = b.colors[i % b.colors.length];
        const [cr, cg, cb] = rgb(color);
        glow(g, x, y, r * 3.6, `${cr}, ${cg}, ${cb}`, 0.42 * fade);
        g.globalAlpha = fade;
        g.fillStyle = color;
        sparkPath(g, b.shape, x, y, r, age * 2 + i);
        g.fill();
        g.globalAlpha = 1;
      }
    }
    g.globalCompositeOperation = 'source-over';
  }

  function render(g, view) {
    const t = state.time;
    const night = smooth(5.6, 7.3, t);
    const sunset = smooth(4.5, 5.9, t) * (1 - smooth(6.2, 7.4, t));
    const lit = smooth(6.3, 6.9, t);
    const cheer = smooth(7.85, 8.25, t);
    const walk = 1 - smooth(6.9, 7.5, t);
    const cam = 120 * ease(clamp01(t / 9));
    const zoom = 1 + 0.045 * ease(clamp01(t / PREVIEW_SECONDS));

    if (!world || world.width !== view.width || world.height !== view.height) {
      world = platform.createCanvas(view.width, view.height);
      tintLayer = platform.createCanvas(view.width, view.height);
    }

    // Frame units -> pixels, with the slow push-in.
    const frame = (ctx) => {
      ctx.setTransform(view.pixelScale, 0, 0, view.pixelScale, view.offsetX, view.offsetY);
      ctx.translate(CENTER.x, CENTER.y);
      ctx.scale(zoom, zoom);
      ctx.translate(-CENTER.x, -CENTER.y);
    };
    const layer = (ctx, parallax, draw) => {
      ctx.save();
      ctx.translate(-cam * parallax, 0);
      draw();
      ctx.restore();
    };

    // 1. sky, stars, sun and moon
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    drawSky(g, view, sunset, night);
    frame(g);
    drawStars(g, t, night);
    layer(g, 0.03, () => {
      const sunY = 126 + 400 * smooth(4.4, 6.9, t);
      assets.draw(g, S.sun, 1010, sunY, { rotate: t * 0.12, alpha: 1 - night });
      assets.draw(g, S.moon, 1030, lerp(150, 108, night), { rotate: -0.25, alpha: night });
    });

    // 2. the paper world, drawn to its own layer so night can tint it
    const w = world.getContext('2d');
    w.setTransform(1, 0, 0, 1, 0, 0);
    w.clearRect(0, 0, view.width, view.height);
    frame(w);

    layer(w, 0.08, () => {
      for (const cloud of CLOUDS) {
        const x = cloud.x + t * cloud.speed;
        assets.draw(w, S[cloud.kind], x, cloud.y + Math.sin(t * 0.6 + cloud.x) * 3, { scaleX: cloud.scale, scaleY: cloud.scale });
      }
    });
    layer(w, 0.12, () => {
      assets.draw(w, S.airBalloon, 132 + t * 3, 300 - t * 4 + Math.sin(t * 1.3) * 3, { rotate: Math.sin(t * 0.9) * 0.05, scaleX: 0.8, scaleY: 0.8 });
    });
    layer(w, 0.2, () => assets.draw(w, S.hillFar, -150, 330));
    layer(w, 0.4, () => {
      assets.draw(w, S.hillMid, -250, 392);
      assets.draw(w, S.castle, CASTLE.x, CASTLE.y);
      hub.CASTLE_POLES.forEach((pole, i) => {
        const x = CASTLE.x - 220 + pole.x + 1.5;
        const y = CASTLE.y - 404 + pole.y + 9;
        assets.draw(w, S[`pennant.${pole.color}`], x, y, {
          rotate: Math.sin(t * 4.2 + i * 1.9) * 0.14,
          scaleX: 0.86 + Math.sin(t * 6.3 + i) * 0.1,
        });
      });
    });
    layer(w, 0.6, () => {
      assets.draw(w, S.hillNear, -200, 456);
      FAR_TREES.forEach((tree, i) => {
        assets.draw(w, S[`tree.${tree.kind}`], tree.x, 524 + (i % 3) * 5, {
          rotate: Math.sin(t * 1.1 + i * 1.3) * 0.02,
          scaleX: tree.scale,
          scaleY: tree.scale,
        });
      });
    });
    layer(w, 1, () => {
      assets.draw(w, S.ground, GROUND.x, GROUND.y);
      NEAR_TREES.forEach((tree, i) => {
        assets.draw(w, S[`tree.${tree.kind}`], tree.x, tree.y, {
          rotate: Math.sin(t * 1.3 + i * 2.1) * 0.025,
          scaleX: tree.scale,
          scaleY: tree.scale,
        });
      });
      for (const x of BUNTING) {
        assets.draw(w, S.bunting, x, PROP_Y - 104, { scaleY: 1 + Math.sin(t * 2.4 + x) * 0.07 });
      }
      for (const x of LANTERNS) assets.draw(w, S.lantern, x, PROP_Y);
      assets.draw(w, S.balloons, 986, PROP_Y - 108, { rotate: Math.sin(t * 1.7) * 0.07 });
      assets.draw(w, S.cart, 924, PROP_Y + 8);

      // falling blossom petals
      for (const p of petals) {
        const x = (p.x + t * p.drift) % 1400;
        const y = 380 + ((p.y - 380 + t * p.fall) % 330);
        w.save();
        w.translate(x, y + Math.sin(t * 1.8 + p.phase) * 6);
        w.rotate(t * p.spin + p.phase);
        w.fillStyle = c.pinkLight;
        w.beginPath();
        w.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
        w.fill();
        w.restore();
      }

      // the family, in a bouncy line: Papa pushes the stroller, then Mama, then Marella in front
      const lead = 440 + state.distance;
      const pose = (offset) => ({ phase: state.phase + offset, walk, cheer, time: t + offset });
      const strollerX = lead - 228;
      drawPerson(w, assets, rig.family.papa, strollerX - 134, FEET_Y, { ...pose(1.1), push: cheer < 0.5 });
      drawStroller(w, assets, rig, strollerX, FEET_Y + 2, { ...pose(0), distance: state.distance });
      drawPerson(w, assets, rig.family.mama, lead - 104, FEET_Y - 2, pose(2.2));
      drawPerson(w, assets, rig.family.marella, lead, FEET_Y + 2, pose(0.4));
    });
    layer(w, 1.3, () => {
      BUSHES.forEach((bush, i) => {
        assets.draw(w, S[bush.kind], bush.x, bush.y, { rotate: Math.sin(t * 1.2 + i) * 0.012, scaleX: bush.scale, scaleY: bush.scale });
      });
    });

    // 3. tint the world for sunset and night, then lay it over the sky
    const tintColor = mix3(tokens.tint.day, tokens.tint.sunset, tokens.tint.night, sunset * 0.8, night);
    if (night > 0.004 || sunset > 0.004) {
      const tl = tintLayer.getContext('2d');
      tl.setTransform(1, 0, 0, 1, 0, 0);
      tl.globalCompositeOperation = 'copy';
      tl.drawImage(world, 0, 0);
      tl.globalCompositeOperation = 'source-in';
      tl.fillStyle = tintColor;
      tl.fillRect(0, 0, view.width, view.height);
      w.setTransform(1, 0, 0, 1, 0, 0);
      w.globalCompositeOperation = 'multiply';
      w.drawImage(tintLayer, 0, 0);
      w.globalCompositeOperation = 'source-over';
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(world, 0, 0);

    // 4. lights
    frame(g);
    layer(g, 0.4, () => {
      assets.draw(g, S.castleLights, CASTLE.x, CASTLE.y, { alpha: lit });
      g.globalCompositeOperation = 'lighter';
      for (const spot of hub.CASTLE_GLOWS) {
        glow(g, CASTLE.x - 220 + spot.x, CASTLE.y - 404 + spot.y, spot.r, tokens.glow.window, 0.34 * lit);
      }
      g.globalCompositeOperation = 'source-over';
    });
    layer(g, 1, () => {
      g.globalCompositeOperation = 'lighter';
      LANTERNS.forEach((x, i) => {
        const flicker = 0.94 + 0.06 * Math.sin(t * 9 + i * 2.3);
        const on = lit * flicker;
        glow(g, x, PROP_Y - 118, 150, tokens.glow.lamp, 0.5 * on);
        glow(g, x, PROP_Y - 118, 30, '255, 244, 200', 0.95 * on);
        // a pool of light on the path
        g.save();
        g.translate(x, PROP_Y + 30);
        g.scale(1, 0.26);
        glow(g, 0, 0, 150, tokens.glow.lamp, 0.26 * on);
        g.restore();
      });
      g.globalCompositeOperation = 'source-over';
    });
    frame(g);
    drawFireworks(g, t);

    // 5. one sheet of paper over everything, and a soft vignette
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 0.14;
    for (let y = 0; y < view.height; y += 256) {
      for (let x = 0; x < view.width; x += 256) g.drawImage(assets.grain, x, y);
    }
    g.globalAlpha = 1;
    const vignette = g.createRadialGradient(
      view.width / 2, view.height / 2, view.height * 0.45,
      view.width / 2, view.height / 2, view.height * 0.95,
    );
    vignette.addColorStop(0, 'rgba(40, 26, 22, 0)');
    vignette.addColorStop(1, 'rgba(40, 26, 22, 0.26)');
    g.fillStyle = vignette;
    g.fillRect(0, 0, view.width, view.height);
  }

  return { update, seek, render, state, assets, frame: FRAME };
}
