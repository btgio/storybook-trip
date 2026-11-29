// Family faces.
//
// A grown-up picks a photo on this iPad, slides and zooms it so the face sits
// inside an oval, and the result is kept in this device's own storage and
// painted onto the front of a character's head. It is never sent anywhere.
//
// Everything here is written to be forgiving on iPad Safari: photos are opened
// three different ways before giving up, very large photos are shrunk first,
// and a face is stored as plain text (a small JPEG "data URL"), which every
// version of Safari can keep.

import * as THREE from 'three';

const DB_NAME = 'omft';
const STORE = 'faces';
const SIZE = 512;
const WORK = 1400; // photos are shrunk to this many pixels on the long side
const OVAL = { rx: 0.34, ry: 0.44 }; // the face oval, as a share of the square

// ---- storage ---------------------------------------------------------------

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('storage would not open'));
    request.onblocked = () => reject(new Error('storage is busy'));
  });
}

async function tx(mode, run) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = run(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request ? request.result : undefined);
      transaction.onerror = () => reject(transaction.error || new Error('storage error'));
      transaction.onabort = () => reject(transaction.error || new Error('storage stopped'));
    });
  } finally {
    db.close();
  }
}

const spare = (id) => `omft.face.${id}`;

export const faceStore = {
  // Returns the saved face (text, or a picture blob from an older build) or null.
  async get(id) {
    try {
      const saved = await tx('readonly', (store) => store.get(id));
      if (saved) return saved;
    } catch {
      /* fall through to the spare copy */
    }
    try {
      return localStorage.getItem(spare(id));
    } catch {
      return null;
    }
  },
  // Saves a face. If the main storage refuses, a spare place is used instead.
  async set(id, dataUrl) {
    try {
      await tx('readwrite', (store) => store.put(dataUrl, id));
      try {
        localStorage.removeItem(spare(id));
      } catch {
        /* nothing to tidy */
      }
    } catch (error) {
      try {
        localStorage.setItem(spare(id), dataUrl);
      } catch {
        throw new Error(`could not save it on this iPad (${error && error.message ? error.message : 'storage'})`);
      }
    }
  },
  async remove(id) {
    try {
      localStorage.removeItem(spare(id));
    } catch {
      /* nothing there */
    }
    try {
      await tx('readwrite', (store) => store.delete(id));
    } catch {
      /* nothing there */
    }
  },
};

// ---- opening a photo ---------------------------------------------------------

// Opens the photo picker and returns the chosen file (or null).
export function pickPhoto() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    // Kept on the page but out of sight; iPad Safari is happier with that
    // than with a hidden input.
    Object.assign(input.style, { position: 'fixed', left: '-200px', top: '0', width: '1px', height: '1px', opacity: '0' });
    let done = false;
    const finish = (file) => {
      if (done) return;
      done = true;
      resolve(file);
      setTimeout(() => input.remove(), 0);
    };
    input.addEventListener('change', () => finish(input.files && input.files[0] ? input.files[0] : null));
    input.addEventListener('cancel', () => finish(null));
    document.body.appendChild(input);
    input.click();
  });
}

function viaImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('the picture would not open'));
    image.src = url;
  });
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error('the file could not be read'));
    reader.readAsDataURL(file);
  });
}

// Opens a photo (a picked file, an old saved blob, or saved text) as something
// that can be drawn. Tries three ways, because each fails on some photo.
async function openPicture(source) {
  if (typeof source === 'string') return viaImage(source);
  const tries = [
    async () => {
      const url = URL.createObjectURL(source);
      try {
        return await viaImage(url);
      } finally {
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      }
    },
    async () => viaImage(await readAsDataUrl(source)),
    async () => createImageBitmap(source),
  ];
  let last = null;
  for (const attempt of tries) {
    try {
      const picture = await attempt();
      const width = picture.naturalWidth || picture.width;
      if (width > 0) return picture;
    } catch (error) {
      last = error;
    }
  }
  throw last || new Error('the picture would not open');
}

// Shrinks a photo onto a canvas no bigger than WORK pixels on its long side.
// Camera photos can be huge; an iPad cannot hold one on a canvas full size.
async function toWorkCanvas(source) {
  const picture = await openPicture(source);
  const width = picture.naturalWidth || picture.width;
  const height = picture.naturalHeight || picture.height;
  const scale = Math.min(1, WORK / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const g = canvas.getContext('2d');
  if (!g) throw new Error('no drawing surface');
  g.drawImage(picture, 0, 0, canvas.width, canvas.height);
  if (picture.close) picture.close();
  return canvas;
}

// ---- lining the face up ---------------------------------------------------------

// Shows the photo in a square with an oval guide. The grown-up drags and
// zooms until the face fills the oval, then taps "Use this face".
// Returns the cropped square as saved text, or null if they cancel.
export async function adjustFace(file, ui, name = '') {
  const work = await toWorkCanvas(file);
  return new Promise((resolve) => {
    const VIEW = 360;
    const overlay = document.createElement('div');
    overlay.className = 'panel open adjust';
    overlay.innerHTML = `
      <div class="sheet">
        <h2></h2>
        <p>Slide the photo with one finger and pinch (or use the slider) until the face fills the oval.</p>
        <canvas class="crop" width="${VIEW * 2}" height="${VIEW * 2}"></canvas>
        <input class="zoom" type="range" min="0" max="1000" value="0" aria-label="Zoom">
        <div class="foot">
          <button class="wide remove cancel">Cancel</button>
          <button class="wide use">Use this face</button>
        </div>
      </div>`;
    overlay.querySelector('h2').textContent = name ? `Line up ${name}'s face` : 'Line up the face';
    ui.appendChild(overlay);
    const canvas = overlay.querySelector('.crop');
    const slider = overlay.querySelector('.zoom');
    const g = canvas.getContext('2d');
    const S = canvas.width;

    // The photo is drawn so that `side` of its pixels fill the square, centred on (cx, cy).
    const fit = Math.min(work.width, work.height);
    const state = { cx: work.width / 2, cy: work.height * 0.45, side: fit * 0.8 };
    const minSide = fit * 0.12;
    const maxSide = Math.max(work.width, work.height) * 1.15;
    const zoomToSide = (v) => maxSide * (minSide / maxSide) ** (v / 1000);
    const sideToZoom = (side) => (1000 * Math.log(side / maxSide)) / Math.log(minSide / maxSide);
    slider.value = String(Math.round(sideToZoom(state.side)));

    const paint = (target, size, guide) => {
      target.fillStyle = '#e9d9bd';
      target.fillRect(0, 0, size, size);
      const k = size / state.side;
      target.drawImage(work, (0 - (state.cx - state.side / 2)) * k, (0 - (state.cy - state.side / 2)) * k, work.width * k, work.height * k);
      if (!guide) return;
      target.save();
      target.fillStyle = 'rgba(59, 47, 42, 0.55)';
      target.beginPath();
      target.rect(0, 0, size, size);
      target.ellipse(size / 2, size / 2, size * OVAL.rx, size * OVAL.ry, 0, 0, Math.PI * 2, true);
      target.fill('evenodd');
      target.strokeStyle = '#fffaf0';
      target.lineWidth = size * 0.008;
      target.setLineDash([size * 0.03, size * 0.02]);
      target.beginPath();
      target.ellipse(size / 2, size / 2, size * OVAL.rx, size * OVAL.ry, 0, 0, Math.PI * 2);
      target.stroke();
      target.restore();
    };
    const draw = () => paint(g, S, true);
    draw();

    const pointers = new Map();
    let pinch = 0;
    const spread = () => {
      const [a, b] = [...pointers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    canvas.addEventListener('pointerdown', (event) => {
      canvas.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 2) pinch = spread();
    });
    canvas.addEventListener('pointermove', (event) => {
      const before = pointers.get(event.pointerId);
      if (!before) return;
      const now = { x: event.clientX, y: event.clientY };
      pointers.set(event.pointerId, now);
      const shown = canvas.getBoundingClientRect().width || VIEW;
      if (pointers.size === 1) {
        state.cx -= ((now.x - before.x) / shown) * state.side;
        state.cy -= ((now.y - before.y) / shown) * state.side;
      } else if (pointers.size === 2) {
        const next = spread();
        if (pinch > 0 && next > 0) {
          state.side = Math.min(maxSide, Math.max(minSide, (state.side * pinch) / next));
          slider.value = String(Math.round(sideToZoom(state.side)));
        }
        pinch = next;
      }
      draw();
    });
    const lift = (event) => {
      pointers.delete(event.pointerId);
      pinch = 0;
    };
    canvas.addEventListener('pointerup', lift);
    canvas.addEventListener('pointercancel', lift);
    slider.addEventListener('input', () => {
      state.side = zoomToSide(Number(slider.value));
      draw();
    });

    const close = (result) => {
      overlay.remove();
      resolve(result);
    };
    overlay.querySelector('.cancel').addEventListener('click', () => close(null));
    overlay.querySelector('.use').addEventListener('click', () => {
      const out = document.createElement('canvas');
      out.width = SIZE;
      out.height = SIZE;
      paint(out.getContext('2d'), SIZE, false);
      close(out.toDataURL('image/jpeg', 0.9));
    });
  });
}

// ---- the face on the head ---------------------------------------------------------

function drawnFace(g) {
  g.fillStyle = '#3b2f2a';
  for (const x of [0.38, 0.62]) {
    g.beginPath();
    g.ellipse(SIZE * x, SIZE * 0.44, SIZE * 0.04, SIZE * 0.055, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = 'rgba(242, 130, 140, 0.55)';
  for (const x of [0.28, 0.72]) {
    g.beginPath();
    g.arc(SIZE * x, SIZE * 0.57, SIZE * 0.06, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = '#3b2f2a';
  g.lineWidth = SIZE * 0.026;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(SIZE / 2, SIZE * 0.53, SIZE * 0.13, Math.PI * 0.18, Math.PI * 0.82);
  g.stroke();
}

// Draws a saved face onto a square canvas with soft oval edges.
// Throws if the picture will not open.
async function ovalPhoto(saved, matchSkin = null) {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const g = canvas.getContext('2d');
  const picture = await openPicture(saved);
  g.drawImage(picture, 0, 0, SIZE, SIZE);
  if (picture.close) picture.close();
  // The person's own skin tone, taken from the cheeks and nose.
  const patch = g.getImageData(Math.round(SIZE * 0.36), Math.round(SIZE * 0.48), Math.round(SIZE * 0.28), Math.round(SIZE * 0.2)).data;
  const tone = [0, 0, 0];
  for (let i = 0; i < patch.length; i += 4) {
    tone[0] += patch[i];
    tone[1] += patch[i + 1];
    tone[2] += patch[i + 2];
  }
  const n = patch.length / 4;
  for (let k = 0; k < 3; k += 1) tone[k] = Math.max(1, tone[k] / n);
  if (matchSkin) {
    // Nudge the photo's light and colour toward the character's skin, so a
    // photo taken in a dim room does not look like a dark mask.
    const want = [parseInt(matchSkin.slice(1, 3), 16), parseInt(matchSkin.slice(3, 5), 16), parseInt(matchSkin.slice(5, 7), 16)];
    const light = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
    const lift = Math.min(1.8, Math.max(0.75, 1 + (light(want) / light(tone) - 1) * 0.8));
    // Mostly a change of brightness, with only a hint of colour correction.
    const gain = want.map((v, k) => lift * (1 + (v / tone[k] / (light(want) / light(tone)) - 1) * 0.25));
    const all = g.getImageData(0, 0, SIZE, SIZE);
    const px = all.data;
    for (let i = 0; i < px.length; i += 4) {
      px[i] = Math.min(255, px[i] * gain[0]);
      px[i + 1] = Math.min(255, px[i + 1] * gain[1]);
      px[i + 2] = Math.min(255, px[i + 2] * gain[2]);
    }
    g.putImageData(all, 0, 0);
    for (let k = 0; k < 3; k += 1) tone[k] = Math.min(255, tone[k] * gain[k]);
  }
  // Fade the photo out toward the edge of the oval so it melts into the head.
  g.save();
  g.globalCompositeOperation = 'destination-in';
  g.translate(SIZE / 2, SIZE / 2);
  g.scale(OVAL.rx / OVAL.ry, 1);
  const reach = SIZE * OVAL.ry * 1.06;
  const mask = g.createRadialGradient(0, 0, reach * 0.7, 0, 0, reach);
  mask.addColorStop(0, 'rgba(0,0,0,1)');
  mask.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = mask;
  g.fillRect(-SIZE, -SIZE, SIZE * 2, SIZE * 2);
  g.restore();
  return { canvas, tone: tone.map((v) => Math.round(v)) };
}

// Turns a saved face (or nothing) into a texture.
// With no photo, or a photo that will not open, a friendly drawn face is used
// so a head is never blank. Returns { texture, isPhoto }.
//
// `wrap` is for the pack characters, whose cartoon eyes and nose stick out:
// the texture then covers the whole front of the head in skin colour with
// the photo in the middle, so the cartoon face is hidden behind it.
//   wrap = { aspect: width / height of the patch, skin: the character's skin colour }
export async function faceTexture(saved, wrap = null) {
  let photo = null;
  if (saved) {
    try {
      photo = await ovalPhoto(saved, wrap ? wrap.skin : null);
    } catch {
      photo = null;
    }
  }
  let canvas = null;
  if (photo && wrap) {
    const H = 400;
    const W = Math.round(H * wrap.aspect);
    canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const g = canvas.getContext('2d');
    g.fillStyle = wrap.skin;
    g.fillRect(0, 0, W, H);
    // The person's skin tone spreads out from the face and eases into the character's.
    g.save();
    g.translate(W / 2, H / 2);
    g.scale(0.78, 1);
    const spread = g.createRadialGradient(0, 0, H * 0.34, 0, 0, H * 0.8);
    spread.addColorStop(0, `rgba(${photo.tone.join(',')},1)`);
    spread.addColorStop(1, `rgba(${photo.tone.join(',')},0)`);
    g.fillStyle = spread;
    g.fillRect(-W, -H, W * 2, H * 2);
    g.restore();
    // The photo: a touch taller than the patch so the oval runs chin to fringe.
    const tall = H * 1.3;
    const wide = tall * 1.08;
    g.drawImage(photo.canvas, (W - wide) / 2, (H - tall) / 2, wide, tall);
    // Soft edges all round so the patch melts into the head.
    g.globalCompositeOperation = 'destination-in';
    const across = g.createLinearGradient(0, 0, W, 0);
    across.addColorStop(0, 'rgba(0,0,0,0)');
    across.addColorStop(0.1, 'rgba(0,0,0,1)');
    across.addColorStop(0.9, 'rgba(0,0,0,1)');
    across.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = across;
    g.fillRect(0, 0, W, H);
    const down = g.createLinearGradient(0, 0, 0, H);
    down.addColorStop(0, 'rgba(0,0,0,0)');
    down.addColorStop(0.08, 'rgba(0,0,0,1)');
    down.addColorStop(0.8, 'rgba(0,0,0,1)');
    down.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = down;
    g.fillRect(0, 0, W, H);
  } else if (photo) {
    canvas = photo.canvas;
  } else {
    canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    drawnFace(canvas.getContext('2d'));
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, isPhoto: Boolean(photo) };
}

// For the pack characters: a shell just in front of the whole face, from the
// chin up to the fringe and round to the cheeks. Sizes are in the pack's own
// units (the head is about one unit wide); `scale` converts to metres.
export const KIT_FACE = { centerY: 1.55, radius: 0.545, side: 1.08, up: 0.42, down: 0.72, skin: '#f7c5a2' };
export function makeFaceShell(scale) {
  const { radius, side, up, down } = KIT_FACE;
  const patch = makeFacePatch(radius * scale, { wide: side, top: up, bottom: down });
  patch.userData.wrap = { aspect: (side * 2) / (up + down), skin: KIT_FACE.skin };
  return patch;
}

// A curved patch that sits on the front of a head. `radius` is the head's
// half-width. `wide` is how far it wraps to each side and `top` / `bottom`
// how far above and below the middle, all as angles in radians.
export function makeFacePatch(radius, { wide = 0.86, tall = 1.0, top = tall, bottom = tall } = {}) {
  const geometry = new THREE.SphereGeometry(radius, 32, 24, Math.PI / 2 - wide, wide * 2, Math.PI / 2 - top, top + bottom);
  const material = new THREE.MeshLambertMaterial({
    transparent: true,
    depthWrite: false,
    emissive: '#ffffff',
    emissiveIntensity: 0.3,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const patch = new THREE.Mesh(geometry, material);
  patch.renderOrder = 3;
  patch.userData.setTexture = (texture) => {
    if (material.map) material.map.dispose();
    material.map = texture;
    material.emissiveMap = texture;
    material.needsUpdate = true;
  };
  return patch;
}
