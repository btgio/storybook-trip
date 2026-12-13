// Memory easels: real photos from the trip, standing on easels beside the
// park's paths. A grown-up adds them on this iPad (the gear panel); they are
// kept only in this iPad's private storage, like the faces. Easels appear
// only for photos that exist, so the park is never dotted with empty frames.

import * as THREE from 'three';
import { mergeInside } from './bake.js';
import { memoryStore, shrinkPhoto } from './faces.js';
import { alongPath } from './layout.js';

export const MEMORY_MAX = 10;
// Where easels may stand: [path number, metres along it, which side].
const SPOTS = [[0, 30, -1], [1, 16, 1], [6, 14, -1], [2, 16, -1], [0, 62, 1], [4, 18, -1], [5, 24, 1], [7, 26, 1], [3, 14, 1], [8, 14, -1]];

function makeEasel() {
  const group = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: '#9a6a3c' });
  const goldMat = new THREE.MeshLambertMaterial({ color: '#f2c14e' });
  for (const [x, lean] of [[-0.75, 0.1], [0.75, -0.1]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.1, 0.12), wood);
    leg.position.set(x, 1.5, 0);
    leg.rotation.z = lean;
    group.add(leg);
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.2, 0.12), wood);
  back.position.set(0, 1.5, -0.7);
  back.rotation.x = -0.42;
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.3), wood);
  shelf.position.set(0, 0.95, 0.1);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.1), goldMat);
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
  photo.position.z = 0.06;
  const holder = new THREE.Group();
  holder.add(frame, photo);
  holder.rotation.x = -0.12;
  group.add(back, shelf);
  group.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  mergeInside(group); // the wooden stand is drawn as one object
  frame.castShadow = true;
  group.add(holder);
  group.userData = { frame, photo, holder };
  return group;
}

// `game` gives: scene, ui, blocked(x, z, r), addSolid(x, z, r), onFirstLook(index, found, total).
export async function createMemories(game) {
  const { scene, ui } = game;
  // Find a clear place for each easel: step along the path until nothing is in the way.
  const easels = [];
  for (const [path, distance, side] of SPOTS) {
    for (let step = 0; step < 6; step += 1) {
      const at = alongPath(path, distance + step * 3.5);
      if (!at) break;
      const nx = Math.cos(at.turn) * side;
      const nz = -Math.sin(at.turn) * side;
      const x = at.x + nx * (at.width / 2 + 1.7);
      const z = at.z + nz * (at.width / 2 + 1.7);
      if (game.blocked(x, z, 1.1)) continue;
      const easel = makeEasel();
      easel.position.set(x, 0, z);
      easel.rotation.y = Math.atan2(-nx, -nz);
      easel.visible = false;
      scene.add(easel);
      easels.push({ easel, x, z, sx: x - nx * 1.6, sz: z - nz * 1.6, live: false, url: null });
      break;
    }
  }
  const seen = new Set();
  try {
    for (const i of JSON.parse(localStorage.getItem('omft.memories.seen')) || []) seen.add(i);
  } catch {
    // none seen yet
  }
  let photos = [];
  const loader = new THREE.TextureLoader();

  async function show() {
    photos = await memoryStore.get();
    easels.forEach((spot, i) => {
      const url = photos[i] || null;
      const wasLive = spot.live;
      spot.live = Boolean(url);
      spot.easel.visible = spot.live;
      if (spot.live && !wasLive) game.addSolid(spot);
      if (spot.block) spot.block.x = spot.live ? spot.x : 1e6; // an easel that is gone is no longer in the way
      if (url && url !== spot.url) {
        const { frame, photo, holder } = spot.easel.userData;
        loader.load(url, (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace;
          if (photo.material.map) photo.material.map.dispose();
          photo.material.map = texture;
          photo.material.needsUpdate = true;
          // Fit the frame to the picture's shape: 1.9 m on its long side.
          const aspect = texture.image.width / texture.image.height;
          const w = aspect >= 1 ? 1.9 : 1.9 * aspect;
          const h = aspect >= 1 ? 1.9 / aspect : 1.9;
          photo.scale.set(w, h, 1);
          frame.scale.set(w + 0.24, h + 0.24, 1);
          holder.position.set(0, 1.02 + (h + 0.24) / 2, 0.2); // in front of the legs
        });
      }
      spot.url = url;
    });
  }
  await show();

  // The big view when she taps "Look".
  const viewer = document.createElement('div');
  viewer.className = 'memory';
  viewer.innerHTML = '<div class="polaroid"><img alt=""><div class="line"></div></div><button class="wide close">Back to the park</button>';
  ui.appendChild(viewer);
  viewer.querySelector('.close').addEventListener('click', () => viewer.classList.remove('open'));
  const LINES = ['Remember this?', 'What a day!', 'Look at us!', 'Best trip ever!', 'So much fun!'];

  return {
    spots: easels,
    count: () => photos.length,
    capacity: () => Math.min(MEMORY_MAX, easels.length),
    found: () => easels.filter((spot, i) => spot.live && seen.has(i)).length,
    // The big buttons by each easel that has a photo.
    stops: () => easels.map((spot, i) => ({ x: spot.sx, z: spot.sz, reach: 2.6, label: '🖼 Look at the photo', ready: () => spot.live, go: () => {
      viewer.querySelector('img').src = spot.url;
      viewer.querySelector('.line').textContent = LINES[i % LINES.length];
      viewer.classList.add('open');
      if (!seen.has(i)) {
        seen.add(i);
        localStorage.setItem('omft.memories.seen', JSON.stringify([...seen]));
        game.onFirstLook(i, easels.filter((s, n) => s.live && seen.has(n)).length, easels.filter((s) => s.live).length);
      }
    } })),
    // Adds photos (File objects). Returns how many were kept.
    async add(files) {
      const list = await memoryStore.get();
      let kept = 0;
      for (const file of files) {
        if (list.length >= Math.min(MEMORY_MAX, easels.length)) break;
        try {
          list.push(await shrinkPhoto(file, 1024));
          kept += 1;
        } catch {
          // a picture the iPad could not open is skipped
        }
      }
      await memoryStore.set(list);
      await show();
      return kept;
    },
    async clear() {
      await memoryStore.set([]);
      seen.clear();
      localStorage.removeItem('omft.memories.seen');
      await show();
    },
  };
}
