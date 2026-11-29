// Cut-paper parts for the family: a head (with expressions), a torso, an arm
// and a leg for each person, plus Nae Nae's stroller.
//
// These are the cartoon defaults. A photo face, when the family adds one, is
// drawn inside the same head circle with hair and headwear on top.
// All designs are original paper-doll figures.

import { tokens } from '../design/tokens.js';
import { art, circle, ellipse, flat, line, path, piece, rect } from '../design/svg-kit.js';

const c = tokens.color;

const SKIN = '#edbb93';
const SKIN_SHADE = '#dfa57c';
const HAIR_DARK = '#4a3024';
const HAIR_BROWN = '#6b4530';

export const FAMILY = {
  marella: {
    k: 0.58, headK: 0.8, dress: true,
    hair: HAIR_BROWN, style: 'pigtails', top: c.goldLight, trim: c.coral, legs: SKIN, shoes: c.coral,
  },
  mama: {
    k: 0.92, headK: 0.9, dress: true,
    hair: HAIR_DARK, style: 'long', top: c.coral, trim: c.cream, legs: SKIN, shoes: c.plum,
  },
  papa: {
    k: 1, headK: 0.94, dress: false,
    hair: HAIR_DARK, style: 'short', top: c.teal, trim: c.tealLight, legs: c.plum, shoes: c.woodDeep,
  },
  naenae: {
    k: 0.4, headK: 0.6, dress: true,
    hair: HAIR_BROWN, style: 'tuft', top: c.pink, trim: c.cream, legs: SKIN, shoes: c.cream,
  },
};

// The face circle, shared by every head: center and radius in head art units.
export const FACE = { cx: 50, cy: 54, r: 32 };

function hairBack(p) {
  if (p.style === 'long') {
    return piece(path('M12 56Q8 12 50 12Q92 12 88 56L92 98Q74 108 66 92L34 92Q26 108 8 98Z'), p.hair, 3);
  }
  if (p.style === 'pigtails') {
    return piece(circle(9, 64, 13), p.hair, 2) + piece(circle(91, 64, 13), p.hair, 2);
  }
  return '';
}

function hairFront(p) {
  const fringe = 'M17 50Q15 19 50 18Q85 19 83 50Q66 31 44 34Q28 36 17 50Z';
  if (p.style === 'short') {
    return piece(path('M17 52Q13 18 50 17Q87 18 83 52Q76 36 56 33Q36 32 17 52Z'), p.hair, 2);
  }
  if (p.style === 'long') return piece(path(fringe), p.hair, 2);
  if (p.style === 'pigtails') {
    return (
      piece(path(fringe), p.hair, 2) +
      flat(circle(18, 54, 4.5), c.coral) +
      flat(circle(82, 54, 4.5), c.coral) +
      // a souvenir kitty-ear headband
      piece(path('M25 27L27 5L43 17Z'), c.pink, 2) +
      piece(path('M75 27L73 5L57 17Z'), c.pink, 2) +
      flat(path('M29 22L30 11L38 17Z'), c.pinkLight) +
      flat(path('M71 22L70 11L62 17Z'), c.pinkLight) +
      line('M21 33Q50 10 79 33', c.pink, 5)
    );
  }
  // tuft: a toddler's wisp and a bow
  return (
    piece(path('M22 44Q24 22 50 21Q76 22 78 44Q64 31 50 31Q36 31 22 44Z'), p.hair, 2) +
    piece(path('M41 25Q44 8 52 16Q59 6 60 25Z'), p.hair, 1) +
    piece(path('M70 26L58 18L58 34Z'), c.coral, 1.5) +
    piece(path('M70 26L82 18L82 34Z'), c.coral, 1.5) +
    flat(circle(70, 26, 4), c.coralDeep)
  );
}

function face(expression) {
  const eye = (x, r) => flat(circle(x, 56, r), c.ink) + flat(circle(x + r * 0.3, 56 - r * 0.35, r * 0.34), '#ffffff');
  const cheeks = flat(circle(31, 67, 6.5), c.pink, 0.6) + flat(circle(69, 67, 6.5), c.pink, 0.6);
  if (expression === 'wow') {
    return (
      cheeks +
      eye(39, 4.6) +
      eye(61, 4.6) +
      line('M33 45Q39 41 45 45M55 45Q61 41 67 45', c.ink, 2) +
      flat(ellipse(50, 72, 5.5, 7), c.ink) +
      flat(ellipse(50, 74.5, 3.4, 3), c.coral)
    );
  }
  return cheeks + eye(39, 3.8) + eye(61, 3.8) + line('M41 67Q50 77 59 67', c.ink, 2.8);
}

function headArt(p, expression) {
  const body =
    hairBack(p) +
    flat(circle(18, 58, 6), SKIN_SHADE) +
    flat(circle(82, 58, 6), SKIN_SHADE) +
    piece(circle(FACE.cx, FACE.cy, FACE.r), SKIN, 3) +
    face(expression) +
    hairFront(p);
  return art(100, 112, 50, 90, body);
}

function torsoArt(p) {
  if (p.dress) {
    const body =
      piece(path('M34 8Q50 1 66 8Q76 12 76 28L96 92Q50 110 4 92L24 28Q24 12 34 8Z'), p.top, 3) +
      flat(path('M9 80L4 92Q50 110 96 92L91 80Q50 96 9 80Z'), p.trim, 0.9) +
      flat(path('M38 8Q50 18 62 8Q50 3 38 8Z'), p.trim, 0.9) +
      flat(circle(36, 50, 3.4), p.trim, 0.8) +
      flat(circle(62, 44, 3.4), p.trim, 0.8) +
      flat(circle(50, 66, 3.4), p.trim, 0.8) +
      flat(circle(26, 70, 3.4), p.trim, 0.8) +
      flat(circle(74, 68, 3.4), p.trim, 0.8);
    return art(100, 112, 50, 6, body);
  }
  const body =
    piece(path('M14 10Q36 0 58 10Q69 14 67 30L63 80Q36 88 9 80L5 30Q3 14 14 10Z'), p.top, 3) +
    flat(path('M26 7Q36 20 46 7Q36 2 26 7Z'), p.trim, 0.9) +
    flat(rect(8, 40, 56, 9), p.trim, 0.55) +
    flat(path('M9 72L9 80Q36 88 63 80L63 72Q36 80 9 72Z'), c.plumDeep, 0.9);
  return art(72, 92, 36, 6, body);
}

function armArt(p) {
  const body = piece(rect(3, 2, 16, 60, 8), SKIN, 2) + flat(rect(2, 0, 18, 24, 8), p.top) + flat(rect(2, 18, 18, 5), p.trim, 0.8);
  return art(22, 68, 11, 8, body);
}

function legArt(p) {
  const body = piece(rect(4, 2, 16, 58, 8), p.legs, 2) + piece(ellipse(13, 63, 12.5, 7.5), p.shoes, 2);
  return art(26, 76, 12, 6, body);
}

export function personArt(p) {
  return {
    head: headArt(p, 'happy'),
    headWow: headArt(p, 'wow'),
    torso: torsoArt(p),
    arm: armArt(p),
    leg: legArt(p),
  };
}

// The stroller is drawn in two layers so the toddler sits between them.
// STROLLER marks where things attach, in stroller art units.
export const STROLLER = {
  w: 156, h: 128, ax: 78, ay: 124,
  wheels: [{ x: 44, y: 110 }, { x: 116, y: 110 }],
  seat: { x: 100, y: 74 },
  handle: { x: 8, y: 30 },
};

export function strollerBackArt() {
  const body =
    line('M32 62Q16 44 8 30', c.plum, 5) +
    line('M58 96L44 110M100 96L116 110M58 96H100', c.plum, 4) +
    piece(path('M24 66A34 40 0 0 1 88 66Z'), c.coral, 3) +
    flat(path('M24 66A34 40 0 0 1 56 26Q44 44 44 66Z'), c.coralLight, 0.55) +
    line('M66 28Q70 46 70 66', c.coralDeep, 1.6, 'opacity="0.6"') +
    piece(circle(8, 30, 5), c.plumDeep, 1);
  return art(STROLLER.w, STROLLER.h, STROLLER.ax, STROLLER.ay, body);
}

export function strollerFrontArt() {
  let dots = '';
  for (let i = 0; i < 6; i += 1) dots += flat(circle(46 + i * 14, 80 + (i % 2) * 8, 2.6), c.cream, 0.8);
  const body =
    piece(path('M30 64H128Q130 98 100 100H58Q30 98 30 64Z'), c.tealLight, 3) +
    flat(path('M30 64H128Q128 70 127 74H31Q30 70 30 64Z'), c.teal, 0.9) +
    dots;
  return art(STROLLER.w, STROLLER.h, STROLLER.ax, STROLLER.ay, body);
}
