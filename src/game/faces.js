// Family faces.
//
// A parent picks a photo on this iPad. It is cropped to a square, kept in this
// device's own storage (IndexedDB) and painted onto the front of a
// character's head. It is never sent anywhere.

import * as THREE from 'three';

const DB_NAME = 'omft';
const STORE = 'faces';
const SIZE = 512;

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function tx(mode, run) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const request = run(transaction.objectStore(STORE));
    transaction.oncomplete = () => resolve(request ? request.result : undefined);
    transaction.onerror = () => reject(transaction.error);
  });
}

export const faceStore = {
  get: (id) => tx('readonly', (store) => store.get(id)).catch(() => null),
  set: (id, blob) => tx('readwrite', (store) => store.put(blob, id)),
  remove: (id) => tx('readwrite', (store) => store.delete(id)),
};

// Opens the photo picker and returns the chosen file (or null).
export function pickPhoto() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    input.addEventListener('change', () => {
      resolve(input.files && input.files[0] ? input.files[0] : null);
      input.remove();
    });
    input.addEventListener('cancel', () => {
      resolve(null);
      input.remove();
    });
    document.body.appendChild(input);
    input.click();
  });
}

// Crops the middle square of a photo and returns it as a JPEG blob.
export async function cropToSquare(file) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height) * 0.9;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const g = canvas.getContext('2d');
  g.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  bitmap.close?.();
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
}

// Turns a stored face (or nothing) into a texture with soft round edges.
// With no photo, a friendly drawn face is used so a head is never blank.
export async function faceTexture(blob, skin = '#edbb93') {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const g = canvas.getContext('2d');
  if (blob) {
    const bitmap = await createImageBitmap(blob);
    g.drawImage(bitmap, 0, 0, SIZE, SIZE);
    bitmap.close?.();
    const mask = g.createRadialGradient(SIZE / 2, SIZE / 2, SIZE * 0.36, SIZE / 2, SIZE / 2, SIZE * 0.5);
    mask.addColorStop(0, 'rgba(0,0,0,1)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = mask;
    g.fillRect(0, 0, SIZE, SIZE);
  } else {
    g.fillStyle = skin;
    g.globalAlpha = 0;
    g.fillRect(0, 0, SIZE, SIZE);
    g.globalAlpha = 1;
    g.fillStyle = '#3b2f2a';
    for (const x of [0.36, 0.64]) {
      g.beginPath();
      g.ellipse(SIZE * x, SIZE * 0.44, SIZE * 0.045, SIZE * 0.06, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = 'rgba(242, 130, 140, 0.55)';
    for (const x of [0.24, 0.76]) {
      g.beginPath();
      g.arc(SIZE * x, SIZE * 0.58, SIZE * 0.07, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = '#3b2f2a';
    g.lineWidth = SIZE * 0.028;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(SIZE / 2, SIZE * 0.54, SIZE * 0.14, Math.PI * 0.18, Math.PI * 0.82);
    g.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// A curved patch that sits on the front of a head of the given radius.
export function makeFacePatch(radius) {
  const span = 0.98;
  const tall = 1.02;
  const geometry = new THREE.SphereGeometry(radius * 1.02, 28, 24, Math.PI / 2 - span, span * 2, Math.PI / 2 - tall, tall * 2);
  const material = new THREE.MeshLambertMaterial({
    transparent: true,
    depthWrite: false,
    emissive: '#ffffff',
    emissiveIntensity: 0.3,
  });
  const patch = new THREE.Mesh(geometry, material);
  patch.renderOrder = 3;
  patch.userData.setTexture = (texture) => {
    material.map?.dispose();
    material.map = texture;
    material.emissiveMap = texture;
    material.needsUpdate = true;
  };
  return patch;
}
