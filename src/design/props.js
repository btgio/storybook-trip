// Shared cut-paper props: sky things, trees, bushes, lanterns, bunting, a
// snack cart. Every park map and ride draws from this one kit, which is a
// large part of what makes the parks look like one world.
// All designs are original.

import { tokens } from './tokens.js';
import { art, circle, ellipse, flat, line, path, piece, rect, sheet, starPath } from './svg-kit.js';
import { seeded } from '../core/rng.js';

const c = tokens.color;

export function cloudArt(variant = 0) {
  const shapes =
    variant === 0
      ? [circle(52, 58, 30), circle(96, 42, 38), circle(142, 48, 33), circle(178, 62, 24), rect(34, 56, 156, 32, 16)]
      : [circle(44, 50, 24), circle(80, 38, 30), circle(118, 50, 26), rect(28, 48, 104, 28, 14)];
  const w = variant === 0 ? 220 : 160;
  return art(w, 100, w / 2, 50, sheet(shapes, c.cream, 4));
}

export function sunArt() {
  let rays = '';
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const r1 = 58;
    const r2 = i % 2 === 0 ? 84 : 74;
    const spread = 0.11;
    const p = (r, da) => `${(90 + Math.cos(a + da) * r).toFixed(1)} ${(90 + Math.sin(a + da) * r).toFixed(1)}`;
    rays += piece(path(`M${p(r1, -spread)}L${p(r2, 0)}L${p(r1, spread)}Z`), c.gold, 2);
  }
  const body = rays + piece(circle(90, 90, 50), c.goldLight, 3) + flat(circle(78, 78, 30), '#fff3c7', 0.55);
  return art(180, 180, 90, 90, body);
}

export function moonArt() {
  const crescent = 'M92 18A58 58 0 1 0 142 118A46 46 0 1 1 92 18Z';
  return art(160, 160, 80, 80, piece(path(crescent), '#fff6d8', 3));
}

export function airBalloonArt() {
  const body =
    line('M28 82L38 108M72 82L62 108', c.plum, 1.6) +
    piece(ellipse(50, 48, 42, 46), c.coral, 3) +
    flat(ellipse(50, 48, 28, 46), c.cream) +
    flat(ellipse(50, 48, 13, 46), c.teal) +
    piece(rect(37, 106, 26, 18, 5), c.wood, 2) +
    flat(rect(37, 111, 26, 3), c.woodDeep, 0.6);
  return art(100, 130, 50, 60, body);
}

// Round storybook trees. palette: 'green', 'blossom' or 'teal'.
export function treeArt(palette = 'green', seed = 1) {
  const random = seeded(seed);
  const tones = {
    green: [c.canopyDeep, c.canopy, c.canopyLight, '#a6d59b'],
    blossom: ['#e58a97', c.pink, c.pinkLight, '#fde3e4'],
    teal: [c.tealDeep, c.teal, c.tealLight, '#a6ddd7'],
  }[palette];
  let body = piece(path('M52 176L54 108Q60 100 66 108L68 176Z'), c.wood, 2);
  body += line('M60 130L78 108M60 140L44 122', c.woodDeep, 4);
  body += piece(circle(34, 86, 30), tones[0], 4);
  body += piece(circle(88, 84, 32), tones[0], 4);
  body += piece(circle(60, 62, 46), tones[1], 4);
  body += piece(circle(40, 48, 26), tones[2], 3);
  body += piece(circle(80, 40, 24), tones[2], 3);
  for (let i = 0; i < 9; i += 1) {
    const a = random() * Math.PI * 2;
    const r = random() * 34;
    body += flat(circle(60 + Math.cos(a) * r, 58 + Math.sin(a) * r * 0.8, 3 + random() * 3), tones[3], 0.75);
  }
  return art(124, 182, 60, 176, body);
}

export function pineArt() {
  const tier = (top, bottom, half, fill) =>
    piece(path(`M46 ${top}L${46 - half} ${bottom}Q46 ${bottom + 12} ${46 + half} ${bottom}Z`), fill, 3);
  const body =
    piece(rect(40, 150, 12, 30, 4), c.wood, 2) +
    tier(70, 160, 42, c.canopyDeep) +
    tier(40, 122, 34, c.canopy) +
    tier(10, 82, 25, c.canopyLight);
  return art(92, 186, 46, 180, body);
}

function flower(x, y, r, petal, heart) {
  let out = '';
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    out += flat(circle(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.78), petal);
  }
  return out + flat(circle(x, y, r * 0.6), heart);
}

export function bushArt(seed = 3) {
  const random = seeded(seed);
  let body = '';
  body += piece(circle(60, 96, 52), c.canopyDeep, 4);
  body += piece(circle(214, 100, 48), c.canopyDeep, 4);
  body += piece(circle(136, 78, 66), c.grassDeep, 4);
  body += piece(circle(92, 104, 44), c.canopy, 3);
  body += piece(circle(186, 106, 42), c.canopy, 3);
  const petals = [c.coral, c.goldLight, c.cream, c.pink];
  for (let i = 0; i < 11; i += 1) {
    body += flower(30 + random() * 210, 60 + random() * 70, 6 + random() * 3, random.pick(petals), c.gold);
  }
  return art(270, 150, 135, 140, body);
}

// A lamp post. The lamp's glass is centered at LANTERN_LAMP in art units.
export const LANTERN_LAMP = { x: 30, y: 30 };
export function lanternArt() {
  const body =
    piece(rect(20, 140, 20, 9, 4), c.plumDeep, 2) +
    piece(rect(26.5, 46, 7, 98, 3.5), c.plum, 2) +
    piece(rect(22, 86, 16, 6, 3), c.plumDeep, 1) +
    piece(path('M14 16L30 2L46 16Z'), c.plumDeep, 2) +
    piece(rect(16, 15, 28, 32, 7), '#fff1bf', 2) +
    line('M30 16V46M16 31H44', c.plum, 2.4) +
    piece(rect(13, 44, 34, 6, 3), c.plumDeep, 1) +
    piece(circle(30, 2.5, 3), c.gold, 1);
  return art(60, 152, 30, 148, body);
}

// A string of flags that sags between two points `span` apart.
export function buntingArt(span = 240, sag = 44) {
  const colors = [c.coral, c.goldLight, c.teal, c.pink, c.cream];
  const point = (t) => ({
    x: 2 * (1 - t) * t * (span / 2) + t * t * span,
    y: 6 + 2 * (1 - t) * t * sag,
  });
  let flags = '';
  const count = Math.round(span / 28);
  for (let i = 0; i < count; i += 1) {
    const p = point((i + 0.5) / count);
    flags += piece(path(`M${p.x - 10} ${p.y}L${p.x + 10} ${p.y}L${p.x} ${p.y + 24}Z`), colors[i % colors.length], 2);
  }
  const string = line(`M0 6Q${span / 2} ${6 + sag} ${span} 6`, c.plum, 2);
  return art(span, sag + 36, 0, 6, flags + string);
}

export function cartArt() {
  let scallops = '';
  for (let i = 0; i < 7; i += 1) {
    scallops += piece(circle(18 + i * 19, 27, 9.5), i % 2 === 0 ? c.coral : c.cream, 2);
  }
  const wheel = (x) =>
    piece(circle(x, 130, 17), c.plumDeep, 2) +
    flat(circle(x, 130, 11), c.plum) +
    line(`M${x - 11} 130H${x + 11}M${x} 119V141`, c.plumDeep, 2) +
    flat(circle(x, 130, 4), c.gold);
  const body =
    piece(rect(24, 24, 6, 46, 3), c.wood, 2) +
    piece(rect(120, 24, 6, 46, 3), c.wood, 2) +
    wheel(40) +
    wheel(112) +
    piece(rect(18, 72, 114, 52, 12), c.teal, 3) +
    flat(rect(18, 98, 114, 9), c.tealLight, 0.9) +
    piece(rect(10, 64, 130, 12, 6), c.wood, 2) +
    // an ice-cream cone sign
    flat(circle(75, 96, 17), c.cream) +
    flat(path('M67 97L83 97L75 112Z'), c.gold) +
    flat(circle(75, 92, 8), c.pink) +
    scallops +
    piece(rect(8, 8, 134, 20, 8), c.coral, 3) +
    flat(rect(8, 8, 134, 7, 4), c.coralLight, 0.7);
  return art(150, 152, 75, 147, body);
}

export function balloonsArt() {
  const balloon = (x, y, fill) =>
    piece(ellipse(x, y, 16, 19), fill, 3) +
    flat(path(`M${x - 4} ${y + 18}L${x + 4} ${y + 18}L${x} ${y + 24}Z`), fill) +
    flat(ellipse(x - 5, y - 7, 4, 6), '#ffffff', 0.45);
  const body =
    line('M45 150Q36 100 26 62M45 150Q48 96 50 46M45 150Q58 104 68 70', c.plum, 1.4) +
    balloon(26, 40, c.coral) +
    balloon(68, 48, c.teal) +
    balloon(50, 24, c.goldLight);
  return art(90, 152, 45, 150, body);
}

export function pennantArt(fill) {
  return art(40, 24, 0, 12, piece(path('M0 2L38 12L0 22Z'), fill, 2));
}

export function wheelArt(r = 14) {
  const s = r + 3;
  const body =
    piece(circle(s, s, r), c.plumDeep, 2) +
    flat(circle(s, s, r * 0.66), c.cream) +
    line(`M${s - r * 0.66} ${s}H${s + r * 0.66}M${s} ${s - r * 0.66}V${s + r * 0.66}`, c.plum, 2.4) +
    flat(circle(s, s, r * 0.24), c.gold);
  return art(s * 2, s * 2 + 2, s, s, body);
}

export function sparkArt(shape, fill) {
  const d = shape === 'star' ? starPath(12, 12, 11) : null;
  const body = d
    ? path(d)(`fill="${fill}"`)
    : path('M12 22C2 15 3 4 9 4C11 4 12 6 12 8C12 6 13 4 15 4C21 4 22 15 12 22Z')(`fill="${fill}"`);
  return art(24, 24, 12, 12, body);
}
