// Turns SVG art into sprites, once, when a scene is entered.
//
// Each sprite is rasterized at the device's resolution, given a paper grain,
// and given a soft drop shadow. All three are baked into one bitmap, so a
// frame costs one drawImage per sprite and nothing else.
//
// `platform` hides the two things that differ between the iPad and the Node
// tools: making a canvas and decoding an SVG.
//   platform.createCanvas(w, h) -> canvas
//   platform.loadSvg(svgText)   -> Promise<image>

import { seeded } from './rng.js';

const GRAIN_SIZE = 256;

function makeGrain(platform) {
  const tile = platform.createCanvas(GRAIN_SIZE, GRAIN_SIZE);
  const g = tile.getContext('2d');
  const image = g.createImageData(GRAIN_SIZE, GRAIN_SIZE);
  const random = seeded(7);
  for (let i = 0; i < image.data.length; i += 4) {
    // Dark and light speckles around a transparent middle.
    const v = random() - 0.5;
    const shade = v < 0 ? 40 : 255;
    image.data[i] = shade;
    image.data[i + 1] = shade;
    image.data[i + 2] = shade;
    image.data[i + 3] = Math.abs(v) * 2 * 48;
  }
  g.putImageData(image, 0, 0);
  // A few paper fibers.
  g.lineCap = 'round';
  for (let i = 0; i < 90; i += 1) {
    const x = random() * GRAIN_SIZE;
    const y = random() * GRAIN_SIZE;
    const a = random() * Math.PI;
    const len = 4 + random() * 10;
    g.strokeStyle = random() < 0.5 ? 'rgba(255,255,255,0.20)' : 'rgba(60,40,30,0.12)';
    g.lineWidth = 0.6 + random() * 0.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  return tile;
}

export function createAssets(platform, { scale = 1 } = {}) {
  const grain = makeGrain(platform);
  const sprites = new Map();
  let bytes = 0;

  function tileGrain(g, width, height, alpha) {
    g.save();
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = alpha;
    for (let y = 0; y < height; y += GRAIN_SIZE) {
      for (let x = 0; x < width; x += GRAIN_SIZE) g.drawImage(grain, x, y);
    }
    g.restore();
  }

  // shadow: 'soft' (a lifted piece of card), 'low' (lying close to the page), 'none'.
  async function sprite(key, artwork, { shadow = 'soft', grainAlpha = 0.5 } = {}) {
    if (sprites.has(key)) return sprites.get(key);
    const { w, h, ax, ay, body } = artwork;
    const pw = Math.ceil(w * scale);
    const ph = Math.ceil(h * scale);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${pw}" height="${ph}">${body}</svg>`;
    const image = await platform.loadSvg(svg);

    const flatCanvas = platform.createCanvas(pw, ph);
    const fg = flatCanvas.getContext('2d');
    fg.drawImage(image, 0, 0, pw, ph);
    if (grainAlpha > 0) tileGrain(fg, pw, ph, grainAlpha);

    const blur = shadow === 'soft' ? 12 : shadow === 'low' ? 5 : 0;
    const drop = shadow === 'soft' ? 6 : shadow === 'low' ? 2 : 0;
    const pad = shadow === 'none' ? 0 : Math.ceil((blur + drop) * scale * 1.6);
    let canvas = flatCanvas;
    if (shadow !== 'none') {
      canvas = platform.createCanvas(pw + pad * 2, ph + pad * 2);
      const g = canvas.getContext('2d');
      g.shadowColor = 'rgba(46, 32, 28, 0.30)';
      g.shadowBlur = blur * scale;
      g.shadowOffsetY = drop * scale;
      g.drawImage(flatCanvas, pad, pad);
    }

    const made = { key, canvas, w, h, ax, ay, pad: pad / scale, dw: canvas.width / scale, dh: canvas.height / scale };
    bytes += canvas.width * canvas.height * 4;
    sprites.set(key, made);
    return made;
  }

  // Draws a sprite with its anchor at (x, y), in the units of the current transform.
  function draw(g, s, x, y, { rotate = 0, scaleX = 1, scaleY = 1, alpha = 1 } = {}) {
    if (!s) return;
    const plain = rotate === 0 && scaleX === 1 && scaleY === 1;
    if (alpha <= 0) return;
    const before = g.globalAlpha;
    if (alpha !== 1) g.globalAlpha = before * alpha;
    if (plain) {
      g.drawImage(s.canvas, x - s.ax - s.pad, y - s.ay - s.pad, s.dw, s.dh);
    } else {
      g.save();
      g.translate(x, y);
      if (rotate) g.rotate(rotate);
      if (scaleX !== 1 || scaleY !== 1) g.scale(scaleX, scaleY);
      g.drawImage(s.canvas, -s.ax - s.pad, -s.ay - s.pad, s.dw, s.dh);
      g.restore();
    }
    g.globalAlpha = before;
  }

  function release() {
    sprites.clear();
    bytes = 0;
  }

  return { sprite, draw, release, grain, get: (key) => sprites.get(key), stats: () => ({ count: sprites.size, bytes }) };
}
