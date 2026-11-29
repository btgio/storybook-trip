// Cut-paper art for the castle hub: the castle, the hills behind it and the
// promenade in front.
//
// The castle is an original design: a squat, friendly storybook castle with
// uneven towers, coral and teal hat-roofs with scalloped trim, a round
// flower window and bunting across the wall. It is deliberately not modeled
// on any real or film castle.

import { tokens } from '../../../design/tokens.js';
import { art, circle, ellipse, flat, heartPath, line, path, piece, rect } from '../../../design/svg-kit.js';
import { seeded } from '../../../core/rng.js';

const c = tokens.color;

// ---- castle -------------------------------------------------------------

const arch = (cx, y, w, h) =>
  `M${cx - w / 2} ${y + h}V${y + w / 2}A${w / 2} ${w / 2} 0 0 1 ${cx + w / 2} ${y + w / 2}V${y + h}Z`;

// Windows are listed once so the night-lights sprite lines up exactly.
const WINDOWS = [
  { cx: 115, y: 246, w: 20, h: 34 },
  { cx: 323, y: 184, w: 18, h: 30 },
  { cx: 323, y: 238, w: 18, h: 30 },
  { cx: 58, y: 276, w: 14, h: 22 },
  { cx: 383, y: 268, w: 14, h: 22 },
  { cx: 180, y: 262, w: 14, h: 24 },
  { cx: 260, y: 262, w: 14, h: 24 },
  { cx: 110, y: 352, w: 16, h: 26 },
  { cx: 330, y: 352, w: 16, h: 26 },
];
const ROSE = { cx: 220, cy: 228, r: 21 };

// Flag poles: the pennants are separate sprites so they can wave.
export const CASTLE_POLES = [
  { x: 220, y: 30, color: 'coral' },
  { x: 323, y: 24, color: 'gold' },
  { x: 115, y: 104, color: 'gold' },
];

// Where the warm window glows sit, in castle art units.
export const CASTLE_GLOWS = [
  { x: ROSE.cx, y: ROSE.cy, r: 70 },
  { x: 220, y: 372, r: 80 },
  ...WINDOWS.map((w) => ({ x: w.cx, y: w.y + w.h / 2, r: 38 })),
];

function tower(x, y, w, h) {
  return (
    piece(rect(x, y, w, h, 5), c.wall, 3) +
    flat(rect(x + w * 0.66, y, w * 0.34, h, 5), c.wallShade, 0.75) +
    flat(rect(x, y + 12, w, 6), c.coralLight, 0.55)
  );
}

function roof(cx, baseY, w, h, tone) {
  const [main, light, deep] =
    tone === 'coral' ? [c.coral, c.coralLight, c.coralDeep] : [c.teal, c.tealLight, c.tealDeep];
  const x1 = cx - w / 2;
  const x2 = cx + w / 2;
  const tip = baseY - h;
  const hat = `M${x1} ${baseY}Q${cx - w * 0.15} ${baseY - h * 0.4} ${cx} ${tip}Q${cx + w * 0.15} ${baseY - h * 0.4} ${x2} ${baseY}Z`;
  const fold = `M${x1} ${baseY}Q${cx - w * 0.15} ${baseY - h * 0.4} ${cx} ${tip}L${cx - w * 0.1} ${baseY}Z`;
  const count = Math.max(4, Math.round(w / 15));
  const r = w / count / 2;
  let trim = '';
  for (let i = 0; i < count; i += 1) trim += piece(circle(x1 + r + i * r * 2, baseY - 1, r), deep, 2);
  return (
    trim +
    piece(path(hat), main, 4) +
    flat(path(fold), light, 0.6) +
    piece(circle(cx, tip - 3, 5.5), c.gold, 2)
  );
}

const pole = (p) => piece(rect(p.x - 1.5, p.y, 3, 34, 1.5), c.plum, 1);

function windowFrame(w) {
  return flat(path(arch(w.cx, w.y - 3, w.w + 8, w.h + 6)), c.wallShade) + flat(path(arch(w.cx, w.y, w.w, w.h)), c.plum);
}

export function castleArt() {
  const random = seeded(11);
  let body = CASTLE_POLES.map(pole).join('');

  // outer turrets
  body += tower(38, 262, 40, 76) + roof(58, 264, 58, 56, 'coral');
  body += tower(362, 252, 42, 86) + roof(383, 254, 60, 60, 'coral');
  // side towers: one short and stout, one tall and slim
  body += tower(84, 218, 62, 110) + roof(115, 220, 86, 82, 'teal');
  body += tower(296, 152, 54, 170) + roof(323, 154, 78, 96, 'teal');
  body += piece(rect(290, 276, 66, 9, 4), c.wallShade, 2);
  // the keep
  body += tower(160, 172, 120, 150) + roof(220, 174, 154, 110, 'coral');

  // the wall, with rounded battlements
  for (let i = 0; i < 10; i += 1) body += piece(rect(73 + i * 30.4, 296, 20, 24, 6), c.wall, 2);
  body += piece(rect(66, 310, 308, 96, 8), c.wall, 3);
  body += flat(rect(66, 384, 308, 22, 8), c.wallShade, 0.6);
  for (let i = 0; i < 16; i += 1) {
    const x = 76 + random() * 280;
    const y = 322 + random() * 56;
    if (Math.abs(x - 214) < 46) continue;
    body += flat(rect(x, y, 14 + random() * 8, 7, 3), c.wallShade, 0.55);
  }

  // windows
  body += WINDOWS.map(windowFrame).join('');
  body += flat(circle(ROSE.cx, ROSE.cy, ROSE.r + 6), c.wallShade);
  body += flat(circle(ROSE.cx, ROSE.cy, ROSE.r), c.plum);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    body += flat(circle(ROSE.cx + Math.cos(a) * 11, ROSE.cy + Math.sin(a) * 11, 6.5), c.wall, 0.9);
  }
  body += flat(circle(ROSE.cx, ROSE.cy, 5.5), c.goldLight);

  // the gate
  body += flat(path(arch(220, 328, 76, 78)), c.wallShade);
  body += piece(path(arch(220, 336, 60, 70)), c.wood, 2);
  body += line('M220 338V406', c.woodDeep, 3);
  body += line('M200 356V406M240 356V406', c.woodDeep, 1.6, 'opacity="0.6"');
  body += flat(circle(212, 378, 3.2), c.goldLight) + flat(circle(228, 378, 3.2), c.goldLight);
  body += piece(path(heartPath(220, 306, 20)), c.coral, 2);

  // bunting along the wall
  const flags = [c.coral, c.goldLight, c.teal, c.pink];
  const half = (x0, x1) => {
    let out = line(`M${x0} 318Q${(x0 + x1) / 2} 338 ${x1} 318`, c.plum, 1.4);
    for (let i = 0; i < 4; i += 1) {
      const t = (i + 0.5) / 4;
      const x = x0 + (x1 - x0) * t;
      const y = 318 + 2 * (1 - t) * t * 20;
      out += piece(path(`M${x - 7} ${y}L${x + 7} ${y}L${x} ${y + 15}Z`), flags[(i + (x0 > 200 ? 2 : 0)) % 4], 1.5);
    }
    return out;
  };
  body += half(78, 180) + half(260, 362);

  return art(440, 412, 220, 404, body);
}

// The same windows, cut from warm yellow paper. Faded in at night.
export function castleLightsArt() {
  const glow = '#ffe08a';
  let body = WINDOWS.map((w) => flat(path(arch(w.cx, w.y, w.w, w.h)), glow)).join('');
  body += flat(circle(ROSE.cx, ROSE.cy, ROSE.r), glow);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    body += flat(circle(ROSE.cx + Math.cos(a) * 11, ROSE.cy + Math.sin(a) * 11, 6.5), '#fff6cf');
  }
  body += flat(circle(ROSE.cx, ROSE.cy, 5.5), '#ffffff');
  return art(440, 412, 220, 404, body);
}

// ---- land ---------------------------------------------------------------

export function hillFarArt() {
  const random = seeded(21);
  const ridge = 'M0 250V112Q150 48 320 92T660 84T1000 104T1340 74T1700 112V250Z';
  let body = piece(path(ridge), c.hillFar, 3);
  for (let i = 0; i < 26; i += 1) {
    const x = 30 + random() * 1640;
    const y = 120 + random() * 34;
    const r = 7 + random() * 6;
    body += flat(rect(x - 1.2, y, 2.4, r + 6, 1), c.hillMid, 0.9) + flat(circle(x, y, r), c.hillMid, 0.9);
  }
  return art(1700, 250, 0, 0, body);
}

export function hillMidArt() {
  const ridge = 'M0 260V96Q200 30 430 70T860 44T1260 78T1700 60V260Z';
  let body = piece(path(ridge), c.hillMid, 4);
  body += flat(ellipse(420, 150, 220, 34), c.hillNear, 0.35);
  body += flat(ellipse(1180, 140, 260, 30), c.hillNear, 0.35);
  body += flat(ellipse(840, 120, 180, 22), '#b5dcaa', 0.5);
  return art(1700, 260, 0, 0, body);
}

export function hillNearArt() {
  const ridge = 'M0 220V70Q220 18 470 54T920 60T1380 40T1800 70V220Z';
  let body = piece(path(ridge), c.hillNear, 4);
  body += flat(ellipse(300, 120, 200, 26), c.grass, 0.4);
  body += flat(ellipse(1100, 110, 260, 28), c.grass, 0.4);
  body += flat(ellipse(700, 96, 150, 16), '#9ccf96', 0.5);
  return art(1800, 220, 0, 0, body);
}

// The promenade: grass, a wide stitched path and a branch that winds up over
// the crest toward the castle. PROMENADE_Y is where feet go, in art units.
export const PROMENADE_Y = 178;

export function groundArt() {
  const random = seeded(31);
  const lawn = 'M0 300V44Q230 8 480 36T960 30T1460 38T1900 24V300Z';
  let body = piece(path(lawn), c.grass, 4);

  // mown bands and soft patches
  for (let i = 0; i < 12; i += 1) {
    body += flat(ellipse(80 + i * 160 + random() * 60, 70 + random() * 30, 90 + random() * 60, 12 + random() * 8), c.grassLight, 0.4);
  }
  for (let i = 0; i < 9; i += 1) {
    body += flat(ellipse(120 + i * 210 + random() * 80, 262 + random() * 24, 120, 16), c.grassDeep, 0.35);
  }

  // the branch up to the castle, then the promenade over it
  const branch = 'M836 140C820 104 892 84 872 32L940 30C968 82 902 104 968 140Z';
  body += piece(path(branch), c.path, 2);
  body += line('M850 138C838 104 906 84 886 34', c.pathEdge, 2, 'stroke-dasharray="9 8"');
  body += line('M954 138C900 104 956 82 928 32', c.pathEdge, 2, 'stroke-dasharray="9 8"');

  const walk = 'M0 132Q470 104 950 132T1900 122V226Q1430 246 950 232T0 238Z';
  body += piece(path(walk), c.path, 3);
  body += line('M0 144Q470 116 950 144T1900 134', c.pathEdge, 2.4, 'stroke-dasharray="12 10"');
  body += line('M0 226Q470 232 950 220T1900 214', c.pathEdge, 2.4, 'stroke-dasharray="12 10"');
  // a few paving pebbles
  for (let i = 0; i < 40; i += 1) {
    const x = random() * 1900;
    const y = 156 + random() * 56;
    body += flat(ellipse(x, y, 7 + random() * 7, 3 + random() * 2), c.pathEdge, 0.35);
  }

  // flowers and tufts in the grass
  const petals = [c.coral, c.goldLight, c.cream, c.pink];
  for (let i = 0; i < 70; i += 1) {
    const x = random() * 1900;
    const upper = random() < 0.55;
    const y = upper ? 56 + random() * 54 : 250 + random() * 40;
    if (upper && x > 810 && x < 990) continue;
    if (random() < 0.5) {
      body += line(`M${x - 5} ${y}L${x - 2} ${y - 9}M${x} ${y}V${y - 12}M${x + 5} ${y}L${x + 2} ${y - 9}`, c.grassDeep, 2);
    } else {
      const fill = random.pick(petals);
      body += flat(circle(x - 3.5, y, 3.2), fill) + flat(circle(x + 3.5, y, 3.2), fill);
      body += flat(circle(x, y - 3.5, 3.2), fill) + flat(circle(x, y + 3.5, 3.2), fill);
      body += flat(circle(x, y, 2.2), c.gold);
    }
  }
  return art(1900, 300, 0, 0, body);
}
