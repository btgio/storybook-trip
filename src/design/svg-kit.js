// Helpers for drawing cut-paper art as SVG text.
//
// The look: every shape is a piece of colored paper. A piece is drawn twice,
// once as a hard shadow a few units below and once in its color, so stacked
// pieces read as layers of card. The soft shadow around a whole sprite, and
// the paper grain, are baked in later by core/assets.js.
//
// Art rules (they keep every file rasterizing in iPad Safari): no <filter>,
// no <text>, no <foreignObject>, no outside references.

export const HARD_SHADOW = 'rgba(58, 40, 32, 0.2)';

const n = (v) => Math.round(v * 100) / 100;

// Shapes are functions of an attribute string, so one shape can be drawn as
// a shadow and as a fill.
export const path = (d) => (attrs) => `<path d="${d}" ${attrs}/>`;
export const circle = (cx, cy, r) => (attrs) => `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" ${attrs}/>`;
export const ellipse = (cx, cy, rx, ry) => (attrs) =>
  `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" ${attrs}/>`;
export const rect = (x, y, w, h, r = 0) => (attrs) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(r)}" ${attrs}/>`;

// One piece of paper with its hard shadow.
export const piece = (shape, fill, drop = 3) =>
  `<g transform="translate(0 ${drop})">${shape(`fill="${HARD_SHADOW}"`)}</g>${shape(`fill="${fill}"`)}`;

// Several shapes cut from one sheet: one shared shadow, no seams between them.
export const sheet = (shapes, fill, drop = 3) =>
  `<g transform="translate(0 ${drop})">${shapes.map((s) => s(`fill="${HARD_SHADOW}"`)).join('')}</g>` +
  shapes.map((s) => s(`fill="${fill}"`)).join('');

// Paper laid flat on the piece below it: no shadow.
export const flat = (shape, fill, opacity = 1) => shape(`fill="${fill}" opacity="${opacity}"`);

// A drawn line (stitching, string, a smile).
export const line = (d, color, width = 2, extra = '') =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;

// A five-point star path centered on (cx, cy).
export function starPath(cx, cy, outer, inner = outer * 0.45, turn = -Math.PI / 2) {
  let d = '';
  for (let i = 0; i < 10; i += 1) {
    const reach = i % 2 === 0 ? outer : inner;
    const a = turn + (i * Math.PI) / 5;
    d += `${i === 0 ? 'M' : 'L'}${n(cx + Math.cos(a) * reach)} ${n(cy + Math.sin(a) * reach)}`;
  }
  return `${d}Z`;
}

// A heart path that fits a box of the given width, top-centered on (cx, cy).
export function heartPath(cx, cy, w) {
  const h = w * 0.9;
  return (
    `M${n(cx)} ${n(cy + h)}` +
    `C${n(cx - w * 0.7)} ${n(cy + h * 0.55)} ${n(cx - w * 0.6)} ${n(cy - h * 0.1)} ${n(cx - w * 0.25)} ${n(cy)}` +
    `C${n(cx - w * 0.1)} ${n(cy)} ${n(cx)} ${n(cy + h * 0.12)} ${n(cx)} ${n(cy + h * 0.25)}` +
    `C${n(cx)} ${n(cy + h * 0.12)} ${n(cx + w * 0.1)} ${n(cy)} ${n(cx + w * 0.25)} ${n(cy)}` +
    `C${n(cx + w * 0.6)} ${n(cy - h * 0.1)} ${n(cx + w * 0.7)} ${n(cy + h * 0.55)} ${n(cx)} ${n(cy + h)}Z`
  );
}

// An art object: its size in art units, its anchor point and its SVG body.
export const art = (w, h, ax, ay, body) => ({ w, h, ax, ay, body });
