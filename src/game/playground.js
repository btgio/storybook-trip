// Things to jump on, bounce off, smash and collect between the rides:
// stacks of drums to climb, mushrooms that bounce, crates that burst into
// coins when landed on, and trails of coins along every path.

import * as THREE from 'three';
import { mergeInside } from './bake.js';
import { ANIMAL, CRATES, DECKS, DRUMS, EPCOT, LAKE, LANDS, MUSHROOMS, PATHS, PIER, PLAZA, SHIP, alongPath, onShip, roundLagoon } from './layout.js';

const PASTELS = ['#f7b7d2', '#a9dcf5', '#ffe08a', '#b9e6c9', '#c9b8f2', '#ffc4a3'];

const CRATE = 1.25; // a crate's size

function crateTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const g = canvas.getContext('2d');
  g.fillStyle = '#c9965a';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#8a5a3a';
  g.lineWidth = 12;
  g.strokeRect(6, 6, 116, 116);
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(10, 10);
  g.lineTo(118, 118);
  g.moveTo(118, 10);
  g.lineTo(10, 118);
  g.stroke();
  g.fillStyle = '#ffd24a';
  g.beginPath();
  g.arc(64, 64, 17, 0, Math.PI * 2);
  g.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function buildPlayground(scene, world) {
  const platforms = []; // { x, z, r, top, bounce?, crate? }
  const coinSpots = []; // [x, y, z]
  const dummy = new THREE.Object3D();

  // ---- drums ----
  const cream = new THREE.MeshLambertMaterial({ color: '#fff3dc' });
  const drums = new THREE.Group();
  DRUMS.forEach(([x, z, top, r], i) => {
    const side = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, top, 24, 1, true), new THREE.MeshLambertMaterial({ color: PASTELS[i % PASTELS.length] }));
    side.position.set(x, top / 2, z);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.03, r * 1.03, 0.14, 24), cream);
    lid.position.set(x, top - 0.07, z);
    const hoop = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.06, r * 1.06, 0.14, 24), cream);
    hoop.position.set(x, 0.07, z);
    for (const mesh of [side, lid, hoop]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      drums.add(mesh);
    }
    platforms.push({ x, z, r, top });
    coinSpots.push([x, top + 0.9, z]);
  });
  mergeInside(drums);
  scene.add(drums);

  // ---- mushrooms ----
  const capMat = new THREE.MeshLambertMaterial({ color: '#e8475c' });
  const stemMat = new THREE.MeshLambertMaterial({ color: '#fff3dc' });
  const mushrooms = MUSHROOMS.map(([x, z]) => {
    const group = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.8, 16), stemMat);
    stem.position.y = 0.4;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
    cap.scale.y = 0.55;
    cap.position.y = 0.7;
    group.add(stem, cap);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), stemMat);
      dot.scale.y = 0.4;
      dot.position.set(Math.cos(a) * 0.85, 1.32, Math.sin(a) * 0.85);
      group.add(dot);
    }
    group.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    mergeInside(group);
    group.position.set(x, 0, z);
    scene.add(group);
    const pad = { x, z, r: 1.45, top: 1.3, bounce: 17.5, group, squash: 0 };
    platforms.push(pad);
    // A column of coins to bounce up through.
    for (let y = 3; y <= 7; y += 1) coinSpots.push([x, y, z]);
    return pad;
  });

  // ---- crates ----
  const crateMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(CRATE, CRATE, CRATE), new THREE.MeshLambertMaterial({ map: crateTexture() }), CRATES.length);
  crateMesh.castShadow = true;
  crateMesh.receiveShadow = true;
  const crates = CRATES.map(([x, z], i) => {
    dummy.position.set(x, CRATE / 2, z);
    dummy.rotation.set(0, (i * 0.7) % 1.5, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    crateMesh.setMatrixAt(i, dummy.matrix);
    const crate = { x, z, r: CRATE * 0.62, top: CRATE, crate: true, index: i, gone: false };
    platforms.push(crate);
    return crate;
  });
  scene.add(crateMesh);

  // ---- the pier and the pirate ship's decks ----
  // The models are drawn by lands.js; these are the round patches she stands on.
  const pierEnd = SHIP.x + 2.3 * SHIP.scale;
  for (let x = PIER.from - 0.1; x > pierEnd; x -= 1.25) {
    const piece = Math.min(PIER.tops.length - 1, Math.max(0, Math.floor((PIER.from + PIER.step / 2 - x) / PIER.step)));
    platforms.push({ x, z: PIER.z, r: 1.5, top: PIER.tops[piece] });
    if (piece >= 1) coinSpots.push([x, PIER.tops[piece] + 0.9, PIER.z]);
  }
  for (const [along, across, r, top] of DECKS) {
    const spot = onShip(along, across);
    platforms.push({ x: spot.x, z: spot.z, r: r * SHIP.scale, top: top * SHIP.scale });
  }
  for (const [along, across, top] of [[-1.6, -1.2, 1], [0, -1.5, 1], [1.6, -1.2, 1], [-1.6, 1.2, 1], [1.6, 1.2, 1], [-4, 0, 1.48], [-5.2, 0.9, 1.48], [-5.2, -0.9, 1.48], [-6.6, 0, 1.6]]) {
    const spot = onShip(along, across);
    coinSpots.push([spot.x, top * SHIP.scale + 0.9, spot.z]);
  }
  // Coins floating over the water, for wading out to.
  for (let i = 0; i < 12; i += 1) {
    const a = 2.2 + (i / 12) * 2.6;
    coinSpots.push([LAKE.x + Math.cos(a) * (LAKE.r - 3.2), 0.75, LAKE.z + Math.sin(a) * (LAKE.r - 3.2)]);
  }

  for (const p of platforms) world.colliders.push(p); // they block walking unless she is high enough to stand on them

  // ---- coin trails ----
  // Along every path, weaving a little from side to side.
  PATHS.forEach(([, width], index) => {
    for (let d = index === 0 ? 34 : 5; ; d += 2.6) {
      const spot = alongPath(index, d);
      const end = alongPath(index, 1e6);
      if (!spot || Math.hypot(spot.x - end.x, spot.z - end.z) < 3) break;
      if (Math.hypot(spot.x - PLAZA.x, spot.z - PLAZA.z) < PLAZA.r - 1) continue;
      const weave = Math.sin(d * 0.55) * (width * 0.22);
      coinSpots.push([spot.x + Math.cos(spot.turn) * weave, 0.9, spot.z - Math.sin(spot.turn) * weave]);
    }
  });
  // A ring of coins in each land's clearing.
  for (const land of Object.values(LANDS)) {
    if (!land.name) continue;
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      coinSpots.push([land.x + Math.cos(a) * (land.r * 0.55), 0.9, land.z + Math.sin(a) * (land.r * 0.55)]);
    }
  }

  // ---- Epcot ----
  // A weaving trail all the way round the promenade, three coins up to each country's door,
  // a line down the way in, a ring in the shallows and a trail out to the ice boats.
  for (let turn = 6; turn < 360; turn += 5) {
    if (turn % 30 === 0) continue; // leave each country's sign clear
    const spot = roundLagoon(turn, EPCOT.ring + Math.sin(turn * 0.21) * 1.6);
    coinSpots.push([spot.x, 0.9, spot.z]);
  }
  for (const country of EPCOT.countries) {
    for (const d of [39.5, 37.5]) {
      const spot = roundLagoon(country.turn, d);
      coinSpots.push([spot.x, 0.9, spot.z]);
    }
  }
  for (let z = EPCOT.plaza.z + EPCOT.plaza.r + 6; z < EPCOT.z - EPCOT.ring - 6; z += 3) coinSpots.push([EPCOT.x + Math.sin(z * 0.5) * 1.2, 0.9, z]);
  for (let i = 0; i < 12; i += 1) {
    const spot = roundLagoon(i * 30 + 15, EPCOT.lagoon - 2.6);
    coinSpots.push([spot.x, 0.75, spot.z]);
  }
  for (let d = 38; d < 60; d += 3.2) {
    const spot = roundLagoon(75, d);
    coinSpots.push([spot.x, 0.9, spot.z]);
  }
  // A ring high over the plaza fountain's rim, for a jump from its edge.
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    coinSpots.push([EPCOT.plaza.x + Math.cos(a) * 6.6, 1.6, EPCOT.plaza.z + Math.sin(a) * 6.6]);
  }

  // ---- Animal Kingdom ----
  // A trail round the rock, down every path, a ring in each land, and a line under the dinosaur's ribs.
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    coinSpots.push([ANIMAL.x + Math.cos(a) * (ANIMAL.ring + Math.sin(i * 1.3) * 1.2), 0.9, ANIMAL.z + Math.sin(a) * (ANIMAL.ring + Math.sin(i * 1.3) * 1.2)]);
  }
  for (const land of Object.values(ANIMAL.lands)) {
    const d = Math.hypot(land.x - ANIMAL.x, land.z - ANIMAL.z);
    for (let along = ANIMAL.ring + 5; along < d - land.r; along += 3.2) coinSpots.push([ANIMAL.x + ((land.x - ANIMAL.x) / d) * along, 0.9, ANIMAL.z + ((land.z - ANIMAL.z) / d) * along]);
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + 0.4;
      coinSpots.push([land.x + Math.cos(a) * land.r * 0.5, 0.9, land.z + Math.sin(a) * land.r * 0.5]);
    }
  }
  for (let z = ANIMAL.z + ANIMAL.ring + 6; z < ANIMAL.plaza.z - 4; z += 3) coinSpots.push([ANIMAL.x + Math.sin(z * 0.5) * 1.2, 0.9, z]);
  for (let i = 0; i < 7; i += 1) coinSpots.push([ANIMAL.lands.dino.x + 5, 1.2, ANIMAL.lands.dino.z - 7.2 + i * 2.4 + 1.2]);

  return {
    platforms,
    coinSpots,
    crates,
    // The height of the ground under a point, for someone whose feet are at `y`.
    // A platform only counts if she is above it (or close enough to step up).
    groundAt(x, z, y) {
      let ground = -world.depthAt(x, z); // the lake is shallow enough to wade in
      for (const p of platforms) {
        if (p.gone || p.top > y + 0.4 || p.top <= ground) continue;
        if (Math.hypot(x - p.x, z - p.z) < p.r) ground = p.top;
      }
      return ground;
    },
    // What she just landed on, if anything.
    under(x, z, y) {
      for (const p of platforms) {
        if (!p.gone && Math.abs(p.top - y) < 0.1 && Math.hypot(x - p.x, z - p.z) < p.r) return p;
      }
      return null;
    },
    // Break a crate. Returns true if it was whole.
    smash(crate) {
      if (crate.gone) return false;
      crate.gone = true;
      crate.r = 0; // no longer in the way
      dummy.position.set(crate.x, -5, crate.z);
      dummy.scale.setScalar(0.001);
      dummy.updateMatrix();
      crateMesh.setMatrixAt(crate.index, dummy.matrix);
      crateMesh.instanceMatrix.needsUpdate = true;
      return true;
    },
    // Mushrooms squash and spring back when bounced on.
    update(dt) {
      for (const pad of mushrooms) {
        if (pad.squash <= 0) continue;
        pad.squash = Math.max(0, pad.squash - dt * 3);
        const s = 1 - Math.sin(pad.squash * Math.PI) * 0.35;
        pad.group.scale.set(2 - s, s, 2 - s);
      }
    },
  };
}
