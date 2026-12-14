// Family faces.
//
// A grown-up picks a photo on this iPad and slides and zooms it so the whole
// head, hair and all, sits inside an outline. The head is cut out of its
// background on the iPad, kept in this device's own storage, and worn by a
// character as a cut-out photo head. It is never sent anywhere.
//
// Everything here is written to be forgiving on iPad Safari: photos are opened
// three different ways before giving up, very large photos are shrunk first,
// and a face is stored as plain text (a small JPEG "data URL"), which every
// version of Safari can keep.

import * as THREE from 'three';
import { personMask } from './cutout.js';

const DB_NAME = 'omft';
const STORE = 'faces';
const SIZE = 512;
const WORK = 1400; // photos are shrunk to this many pixels on the long side
const OVAL = { rx: 0.34, ry: 0.44 }; // the face oval for round stand-in heads
// The head outline, as shares of the square: half-width, half-height, and how
// much narrower the chin is than the crown. Roomy when the background can be
// removed for real; snug when the outline is the only cut there is.
const ROOMY = { a: 0.4, b: 0.485, k: 0.17 };
const SNUG = { a: 0.36, b: 0.47, k: 0.13 };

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

// Videos chosen on this iPad (the story's "best day" video). Kept in the same
// private storage as the faces, as raw bytes; never sent anywhere.
export const mediaStore = {
  async set(id, file) {
    const data = await file.arrayBuffer();
    await tx('readwrite', (store) => store.put({ type: file.type || 'video/mp4', data, name: file.name || '' }, `media:${id}`));
  },
  // Returns a Blob, or null when nothing has been chosen.
  async get(id) {
    try {
      const saved = await tx('readonly', (store) => store.get(`media:${id}`));
      return saved && saved.data ? new Blob([saved.data], { type: saved.type }) : null;
    } catch {
      return null;
    }
  },
  async remove(id) {
    try {
      await tx('readwrite', (store) => store.delete(`media:${id}`));
    } catch {
      /* nothing there */
    }
  },
};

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
export function pickPhoto(accept = 'image/*') {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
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

// Several photos at once (the trip photos shown on easels round the park).
export function pickPhotos() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = true;
    input.style.display = 'none';
    document.body.appendChild(input);
    input.addEventListener('change', () => {
      const files = [...(input.files || [])];
      input.remove();
      resolve(files);
    });
    input.addEventListener('cancel', () => {
      input.remove();
      resolve([]);
    });
    input.click();
  });
}

// A photo made small enough to keep: a JPEG no bigger than `max` on its long side, as text.
export async function shrinkPhoto(file, max = 1024) {
  const work = await toWorkCanvas(file);
  const scale = Math.min(1, max / Math.max(work.width, work.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(work.width * scale));
  canvas.height = Math.max(1, Math.round(work.height * scale));
  canvas.getContext('2d').drawImage(work, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.86);
}

// The trip photos: a list of pictures (as text), kept in the same private storage as the faces.
export const memoryStore = {
  async get() {
    try {
      const saved = await tx('readonly', (store) => store.get('memories'));
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  },
  async set(list) {
    await tx('readwrite', (store) => store.put(list, 'memories'));
  },
};

// Postcards she snaps with the camera button: a list of small JPEG pictures, newest last.
export const postcardStore = {
  async get() {
    try {
      const saved = await tx('readonly', (store) => store.get('postcards'));
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  },
  async set(list) {
    await tx('readwrite', (store) => store.put(list, 'postcards'));
  },
};

// ---- lining the head up ---------------------------------------------------------

function eggPath(g, size, shape) {
  g.beginPath();
  for (let i = 0; i <= 72; i += 1) {
    const t = (i / 72) * Math.PI * 2;
    const x = size / 2 + Math.cos(t) * shape.a * size * (1 - shape.k * Math.sin(t));
    const y = size / 2 + Math.sin(t) * shape.b * size;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
}

// Shows the photo in a square with a head-shaped outline. The grown-up drags
// and zooms until the whole head fits, then taps "Use this head". Meanwhile
// the iPad works out where the person is, so the background can be removed.
// Returns what to save (text), or null if they cancel.
export async function adjustFace(file, ui, name = '') {
  const work = await toWorkCanvas(file);
  return new Promise((resolve) => {
    const VIEW = 360;
    const overlay = document.createElement('div');
    overlay.className = 'panel open adjust';
    overlay.innerHTML = `
      <div class="sheet">
        <h2></h2>
        <p>Slide the photo with one finger and pinch (or use the slider) until the whole head, hair to chin, fits inside the outline.</p>
        <canvas class="crop" width="${VIEW * 2}" height="${VIEW * 2}"></canvas>
        <div class="note">Finding the head…</div>
        <input class="zoom" type="range" min="0" max="1000" value="0" aria-label="Zoom">
        <div class="foot">
          <button class="wide remove cancel">Cancel</button>
          <button class="wide use">Use this head</button>
        </div>
      </div>`;
    overlay.querySelector('h2').textContent = name ? `Line up ${name}'s head` : 'Line up the head';
    ui.appendChild(overlay);
    const canvas = overlay.querySelector('.crop');
    const slider = overlay.querySelector('.zoom');
    const note = overlay.querySelector('.note');
    const g = canvas.getContext('2d');
    const S = canvas.width;
    const scratch = document.createElement('canvas');
    let mask = null;
    let open = true;

    // The photo is drawn so that `side` of its pixels fill the square, centred on (cx, cy).
    const fit = Math.min(work.width, work.height);
    const state = { cx: work.width / 2, cy: work.height * 0.5, side: fit * 1.04 };
    const minSide = fit * 0.15;
    const maxSide = Math.max(work.width, work.height) * 1.6;
    const zoomToSide = (v) => maxSide * (minSide / maxSide) ** (v / 1000);
    const sideToZoom = (side) => (1000 * Math.log(side / maxSide)) / Math.log(minSide / maxSide);
    slider.value = String(Math.round(sideToZoom(state.side)));
    const shape = () => (mask ? ROOMY : SNUG);

    const place = (target, size, picture) => {
      const k = size / state.side;
      target.drawImage(picture, (0 - (state.cx - state.side / 2)) * k, (0 - (state.cy - state.side / 2)) * k, work.width * k, work.height * k);
    };
    // Draws just the part that will be kept: inside the outline, background removed.
    const kept = (size, alphaOnly = false) => {
      scratch.width = size;
      scratch.height = size;
      const c = scratch.getContext('2d');
      c.clearRect(0, 0, size, size);
      if (alphaOnly) {
        c.fillStyle = '#ffffff';
        c.fillRect(0, 0, size, size);
      } else {
        place(c, size, work);
      }
      c.globalCompositeOperation = 'destination-in';
      if (mask) place(c, size, mask);
      eggPath(c, size, shape());
      c.fillStyle = '#000000';
      c.fill();
      c.globalCompositeOperation = 'source-over';
      return scratch;
    };
    const draw = () => {
      g.fillStyle = '#e9d9bd';
      g.fillRect(0, 0, S, S);
      // The rest of the photo, faint, so it is easy to see where you are.
      g.globalAlpha = 0.3;
      place(g, S, work);
      g.globalAlpha = 1;
      g.drawImage(kept(S), 0, 0);
      g.save();
      g.strokeStyle = '#fffaf0';
      g.lineWidth = S * 0.008;
      g.setLineDash([S * 0.03, S * 0.02]);
      eggPath(g, S, shape());
      g.stroke();
      g.restore();
    };
    draw();

    // A first guess at where the head is, from the shape of the person: the
    // head is the top of the shape, down to where the shoulders spread out.
    const guess = (found) => {
      const w = found.width;
      const h = found.height;
      const px = found.getContext('2d').getImageData(0, 0, w, h).data;
      const rows = [];
      for (let y = 0; y < h; y += 1) {
        let left = -1;
        let right = -1;
        for (let x = 0; x < w; x += 1) {
          if (px[(y * w + x) * 4 + 3] > 128) {
            if (left < 0) left = x;
            right = x;
          }
        }
        rows.push(left < 0 ? null : { left, right, width: right - left + 1 });
      }
      const top = rows.findIndex((row) => row && row.width > w * 0.04);
      if (top < 0) return;
      let widest = 0;
      let mid = 0;
      let count = 0;
      for (let y = top; y < Math.min(h, top + h * 0.34); y += 1) {
        const row = rows[y];
        if (!row) continue;
        // Shoulders: a sudden spread well past the widest part of the head so far.
        if (y > top + h * 0.12 && row.width > widest * 1.45) break;
        widest = Math.max(widest, row.width);
        mid += (row.left + row.right) / 2;
        count += 1;
      }
      if (!count || widest < w * 0.06) return;
      const toWork = work.width / w;
      const headTall = widest * 1.4 * toWork;
      state.side = Math.min(maxSide, Math.max(minSide, headTall / (ROOMY.b * 2 * 0.97)));
      state.cx = (mid / count) * toWork;
      state.cy = top * toWork + headTall * 0.5 - state.side * 0.005;
      slider.value = String(Math.round(sideToZoom(state.side)));
    };
    let touched = false;

    personMask(work).then((found) => {
      if (!open) return;
      mask = found;
      if (found && !touched) guess(found);
      note.textContent = found ? 'Background removed.' : 'Tip: a photo against a plain wall cuts out best.';
      draw();
    });

    const pointers = new Map();
    let pinch = 0;
    const spread = () => {
      const [a, b] = [...pointers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    canvas.addEventListener('pointerdown', (event) => {
      touched = true;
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
      touched = true;
      state.side = zoomToSide(Number(slider.value));
      draw();
    });

    const close = (result) => {
      open = false;
      overlay.remove();
      resolve(result);
    };
    overlay.querySelector('.cancel').addEventListener('click', () => close(null));
    overlay.querySelector('.use').addEventListener('click', () => {
      // Saved as two small pictures: the square photo, and the shape to cut it to.
      const out = document.createElement('canvas');
      out.width = SIZE;
      out.height = SIZE;
      const c = out.getContext('2d');
      c.fillStyle = '#e9d9bd';
      c.fillRect(0, 0, SIZE, SIZE);
      place(c, SIZE, work);
      const photo = out.toDataURL('image/jpeg', 0.9);
      const cut = kept(256, true).toDataURL('image/png');
      close(JSON.stringify({ v: 2, photo, cut }));
    });
  });
}

// ---- turning a saved head into something to draw ---------------------------------

// Older builds saved a bare picture; newer ones save a photo plus its cut-out shape.
function unpack(saved) {
  if (typeof saved === 'string' && saved[0] === '{') {
    try {
      const data = JSON.parse(saved);
      if (data && data.photo) return { photo: data.photo, cut: data.cut || null };
    } catch {
      /* fall through */
    }
    return { photo: null, cut: null };
  }
  return { photo: saved, cut: null };
}

// The cut-out photo head for a pack character: the whole head with its hair,
// background removed, with a thin white edge like a paper cut-out.
// Returns a texture, or null when there is no photo or it will not open.
export async function headTexture(saved) {
  if (!saved) return null;
  const { photo, cut } = unpack(saved);
  if (!photo) return null;
  let picture = null;
  let shapePicture = null;
  try {
    picture = await openPicture(photo);
    if (cut) shapePicture = await openPicture(cut);
  } catch {
    return null;
  }
  const head = document.createElement('canvas');
  head.width = SIZE;
  head.height = SIZE;
  const h = head.getContext('2d');
  h.drawImage(picture, 0, 0, SIZE, SIZE);
  h.globalCompositeOperation = 'destination-in';
  if (shapePicture) {
    h.imageSmoothingQuality = 'high';
    h.drawImage(shapePicture, 0, 0, SIZE, SIZE);
  } else {
    eggPath(h, SIZE, SNUG);
    h.fill();
  }
  h.globalCompositeOperation = 'source-over';
  if (picture.close) picture.close();

  // A white silhouette, stamped in a ring, makes the paper edge.
  const white = document.createElement('canvas');
  white.width = SIZE;
  white.height = SIZE;
  const w = white.getContext('2d');
  w.drawImage(head, 0, 0);
  w.globalCompositeOperation = 'source-in';
  w.fillStyle = '#fffaf0';
  w.fillRect(0, 0, SIZE, SIZE);

  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const g = canvas.getContext('2d');
  const inset = SIZE * 0.03;
  const inner = SIZE - inset * 2;
  const edge = SIZE * 0.014;
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    g.drawImage(white, inset + Math.cos(a) * edge, inset + Math.sin(a) * edge, inner, inner);
  }
  g.drawImage(head, inset, inset, inner, inner);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  // The back of the same head, for when she is walking away from the camera:
  // the same outline filled with the person's own hair colour, so a face is
  // never seen on the back of a head.
  try {
    const back = document.createElement('canvas');
    back.width = SIZE;
    back.height = SIZE;
    const b = back.getContext('2d');
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      b.drawImage(white, inset + Math.cos(a) * edge, inset + Math.sin(a) * edge, inner, inner);
    }
    const hair = hairColor(h);
    const fill = document.createElement('canvas');
    fill.width = SIZE;
    fill.height = SIZE;
    const f = fill.getContext('2d');
    f.drawImage(head, 0, 0);
    f.globalCompositeOperation = 'source-in';
    f.fillStyle = `rgb(${hair[0]}, ${hair[1]}, ${hair[2]})`;
    f.fillRect(0, 0, SIZE, SIZE);
    // A soft shine up top, a shadow low down, and a few strands, so it reads as hair.
    f.globalCompositeOperation = 'source-atop';
    const shine = f.createRadialGradient(SIZE * 0.42, SIZE * 0.3, SIZE * 0.04, SIZE * 0.5, SIZE * 0.45, SIZE * 0.6);
    shine.addColorStop(0, 'rgba(255, 255, 255, 0.2)');
    shine.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
    shine.addColorStop(1, 'rgba(0, 0, 0, 0.26)');
    f.fillStyle = shine;
    f.fillRect(0, 0, SIZE, SIZE);
    f.strokeStyle = 'rgba(0, 0, 0, 0.13)';
    f.lineWidth = SIZE * 0.012;
    for (let i = -3; i <= 3; i += 1) {
      f.beginPath();
      f.moveTo(SIZE * (0.5 + i * 0.03), SIZE * 0.1);
      f.quadraticCurveTo(SIZE * (0.5 + i * 0.1), SIZE * 0.45, SIZE * (0.5 + i * 0.085), SIZE * 0.95);
      f.stroke();
    }
    b.drawImage(fill, inset, inset, inner, inner);
    const backTexture = new THREE.CanvasTexture(back);
    backTexture.colorSpace = THREE.SRGBColorSpace;
    backTexture.anisotropy = 4;
    texture.userData.back = backTexture;
  } catch {
    // without it the head simply always shows its face, as before
  }
  return texture;
}

// The colour of a cut-out head's hair: the average of what is at the very top of it.
function hairColor(context) {
  const { data } = context.getImageData(0, 0, SIZE, SIZE);
  let top = SIZE;
  let bottom = 0;
  for (let y = 0; y < SIZE; y += 4) {
    for (let x = 0; x < SIZE; x += 4) {
      if (data[(y * SIZE + x) * 4 + 3] > 128) {
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  if (bottom <= top) return [70, 50, 40];
  const until = top + (bottom - top) * 0.2;
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let y = top; y < until; y += 2) {
    for (let x = 0; x < SIZE; x += 2) {
      const i = (y * SIZE + x) * 4;
      if (data[i + 3] < 200) continue;
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      n += 1;
    }
  }
  return n ? [Math.round((r / n) * 0.92), Math.round((g / n) * 0.92), Math.round((b / n) * 0.92)] : [70, 50, 40];
}

// A flat card that wears the cut-out head. `size` is its height in metres.
export function makeHeadCard(size) {
  const material = new THREE.MeshBasicMaterial({ transparent: false, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide });
  const card = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
  card.visible = false;
  let front = null;
  let showingBack = false;
  card.userData.setTexture = (texture) => {
    if (front) {
      if (front.userData.back) front.userData.back.dispose();
      front.dispose();
    }
    front = texture;
    showingBack = false;
    material.map = texture;
    material.needsUpdate = true;
    card.visible = Boolean(texture);
  };
  // Shows the back of the head (when the person has turned away from the camera) or the face.
  card.userData.showBack = (on) => {
    if (!front || !front.userData.back || on === showingBack) return;
    showingBack = on;
    material.map = on ? front.userData.back : front;
    material.needsUpdate = true;
  };
  card.userData.isBack = () => showingBack;
  return card;
}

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

// For round stand-in heads and dropped-in models: the photo with soft oval
// edges on a curved patch. With no photo, or a photo that will not open, a
// friendly drawn face is used. Returns { texture, isPhoto }.
export async function faceTexture(saved) {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const g = canvas.getContext('2d');
  let isPhoto = false;
  const { photo } = saved ? unpack(saved) : { photo: null };
  if (photo) {
    try {
      const picture = await openPicture(photo);
      g.drawImage(picture, 0, 0, SIZE, SIZE);
      if (picture.close) picture.close();
      g.save();
      g.globalCompositeOperation = 'destination-in';
      g.translate(SIZE / 2, SIZE / 2);
      g.scale(OVAL.rx / OVAL.ry, 1);
      const reach = SIZE * OVAL.ry * 1.06;
      const fade = g.createRadialGradient(0, 0, reach * 0.74, 0, 0, reach);
      fade.addColorStop(0, 'rgba(0,0,0,1)');
      fade.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = fade;
      g.fillRect(-SIZE, -SIZE, SIZE * 2, SIZE * 2);
      g.restore();
      isPhoto = true;
    } catch {
      g.clearRect(0, 0, SIZE, SIZE);
    }
  }
  if (!isPhoto) drawnFace(g);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, isPhoto };
}

// A curved patch that sits on the front of a round head. `radius` is the
// head's half-width; `wide` and `tall` are how far it wraps, in radians.
export function makeFacePatch(radius, { wide = 0.86, tall = 1.0 } = {}) {
  const geometry = new THREE.SphereGeometry(radius, 28, 24, Math.PI / 2 - wide, wide * 2, Math.PI / 2 - tall, tall * 2);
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
