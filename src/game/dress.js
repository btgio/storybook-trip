// Dressing the pack characters: recolouring their outfits and adding a
// skirt, a tiara or a hair bow. All original shapes drawn here in code.

import * as THREE from 'three';
import { seeded } from './util.js';

export function toHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

export function fromHsl(h, s, l) {
  const f = (n) => {
    const k = (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [f(0), f(8), f(4)];
}

// Repaints a pack texture: `cloth` replaces the greens of the original outfit,
// `hair` replaces the darker browns (used on the head only), and `tone`
// ({ h, s, l }) is the person's own skin colour, in place of the pack's.
export function repaint(map, { cloth, hair, skin, tone }) {
  const image = map.image;
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const g = canvas.getContext('2d');
  g.drawImage(image, 0, 0);
  const data = g.getImageData(0, 0, canvas.width, canvas.height);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    const [h, sat, l] = toHsl(px[i], px[i + 1], px[i + 2]);
    let out = null;
    const [lo, hi] = cloth && cloth.from ? cloth.from : [60, 195];
    if (cloth && sat > 0.22 && h > lo && h < hi) out = fromHsl(cloth.h, cloth.s, Math.min(0.95, cloth.base + l * cloth.gain));
    else if (skin && sat > 0.22 && h > 4 && h < 38 && l < 0.58) out = tone ? fromHsl(tone.h, tone.s, Math.min(0.9, tone.l * (0.86 + l * 0.3))) : fromHsl(24, 0.62, Math.min(0.86, 0.58 + l * 0.42));
    else if (hair && sat > 0.22 && h > 4 && h < 38 && l < 0.58) out = fromHsl(hair.h, hair.s, Math.min(0.9, l * hair.gain));
    else if (tone && sat > 0.18 && h > 4 && h < 46 && l >= 0.58) out = fromHsl(tone.h, tone.s, Math.min(0.92, tone.l * (l / 0.74)));
    if (out) {
      px[i] = out[0];
      px[i + 1] = out[1];
      px[i + 2] = out[2];
    }
  }
  g.putImageData(data, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  return texture;
}

// A bell-shaped skirt. `pattern` paints it: 'snow' scatters snowflakes on ice blue.
export function makeSkirt(height, { top, hem, pattern, length = 0.3, flare = 0.3 }) {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const g = canvas.getContext('2d');
  const fade = g.createLinearGradient(0, 0, 0, S);
  fade.addColorStop(0, hem);
  fade.addColorStop(0.16, hem);
  fade.addColorStop(0.3, top);
  fade.addColorStop(1, top);
  g.fillStyle = fade;
  g.fillRect(0, 0, S, S);
  if (pattern === 'snow') {
    const random = seeded(12);
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.lineCap = 'round';
    for (let i = 0; i < 26; i += 1) {
      const x = random() * S;
      const y = 60 + random() * (S - 80);
      const r = 5 + random() * 7;
      g.lineWidth = 1.6;
      for (let k = 0; k < 3; k += 1) {
        const a = (k / 3) * Math.PI;
        g.beginPath();
        g.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r);
        g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        g.stroke();
      }
    }
  } else if (pattern === 'dots') {
    const random = seeded(4);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 40; i += 1) {
      g.beginPath();
      g.arc(random() * S, 60 + random() * (S - 70), 4.5, 0, Math.PI * 2);
      g.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.set(3, 1);
  const waist = height * 0.15;
  const points = [];
  for (let i = 0; i <= 10; i += 1) {
    const t = i / 10;
    points.push(new THREE.Vector2(waist + (height * flare - waist) * (t ** 0.7), -t * height * length));
  }
  const skirt = new THREE.Mesh(new THREE.LatheGeometry(points, 32), new THREE.MeshLambertMaterial({ map: texture, side: THREE.DoubleSide }));
  skirt.castShadow = true;
  return skirt;
}

export function makeTiara(height) {
  const tiara = new THREE.Group();
  const gold = new THREE.MeshPhongMaterial({ color: '#f2c14e', shininess: 90, specular: '#fff3c0' });
  const band = new THREE.Mesh(new THREE.TorusGeometry(height * 0.13, height * 0.012, 8, 24, Math.PI), gold);
  band.rotation.x = -Math.PI / 2 + 0.5;
  tiara.add(band);
  for (const [x, s] of [[0, 1], [-0.055, 0.7], [0.055, 0.7]]) {
    const point = new THREE.Mesh(new THREE.ConeGeometry(height * 0.022 * s, height * 0.075 * s, 4), gold);
    point.position.set(height * x, height * 0.045 * s, height * 0.12);
    tiara.add(point);
  }
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(height * 0.02), new THREE.MeshPhongMaterial({ color: '#8fe3ff', shininess: 120, emissive: '#3fb8e6', emissiveIntensity: 0.5 }));
  gem.position.set(0, height * 0.02, height * 0.135);
  tiara.add(gem);
  return tiara;
}

export function makeBow(height, tone) {
  const bow = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: tone });
  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.ConeGeometry(height * 0.07, height * 0.12, 8), mat);
    loop.rotation.z = side * Math.PI / 2;
    loop.position.x = side * height * 0.06;
    bow.add(loop);
  }
  bow.add(new THREE.Mesh(new THREE.SphereGeometry(height * 0.035, 10, 8), mat));
  return bow;
}

// A close crop: returns a copy of a head's geometry without its hair. The
// pack paints hair, brows and eyes from the same dark colours, so hair is
// told apart by where it is: dark triangles that are not on the front of the
// face. `keep` (0..1) leaves a band of hair low at the back and sides.
export function cropHair(geometry, map, keep = 0.42) {
  const image = map.image;
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, 0);
  const px = g.getImageData(0, 0, canvas.width, canvas.height).data;
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const index = geometry.index;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const size = box.getSize(new THREE.Vector3());
  const kept = [];
  let removed = 0;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    const b = index.getX(i + 1);
    const c = index.getX(i + 2);
    const u = (uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3;
    const v = (uv.getY(a) + uv.getY(b) + uv.getY(c)) / 3;
    const at = (Math.min(canvas.height - 1, Math.max(0, Math.floor(v * canvas.height))) * canvas.width + Math.min(canvas.width - 1, Math.max(0, Math.floor(u * canvas.width)))) * 4;
    const light = (px[at] + px[at + 1] + px[at + 2]) / 765;
    const y = ((position.getY(a) + position.getY(b) + position.getY(c)) / 3 - box.min.y) / size.y;
    const z = ((position.getZ(a) + position.getZ(b) + position.getZ(c)) / 3 - box.min.z) / size.z;
    const dark = light < 0.3;
    const onFace = z > 0.62 && y < 0.72; // brows, eyes, mouth
    const lowBand = y < keep && z < 0.45; // a little hair left round the back
    if (dark && !onFace && !lowBand) removed += 1;
    else kept.push(a, b, c);
  }
  const out = geometry.clone();
  out.setIndex(kept);
  out.userData.removed = removed;
  return out;
}
