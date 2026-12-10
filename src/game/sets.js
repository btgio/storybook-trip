// The two small sets the story before the park is played on: home, and the
// hotel. Both are original arrangements of the same public-domain pieces as
// the park. The hotel's real name appears only as plain text on a sign.

import * as THREE from 'three';
import { HOME, HOTEL } from './layout.js';
import { nameArch, starGeometry } from './shapes.js';

// The hotel: a long white building with red roofs, built here from plain
// shapes so that it reads as one grand place. It is this game's own design:
// three storeys with a veranda, a taller middle with a round tower, and a
// pavilion at each end.
function grandHotel(scene, batch, x, back) {
  const wall = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#fff3dc', emissiveIntensity: 0.2, flatShading: true });
  const trim = new THREE.MeshLambertMaterial({ color: '#e6dabd', flatShading: true });
  const roof = new THREE.MeshLambertMaterial({ color: '#c9483b', flatShading: true });
  const glass = new THREE.MeshLambertMaterial({ color: '#9fd6ee', emissive: '#ffd27a', emissiveIntensity: 0.35 });
  const door = new THREE.MeshLambertMaterial({ color: '#2f8f8a', flatShading: true });
  const gold = new THREE.MeshLambertMaterial({ color: '#f2c14e' });
  const parts = [];
  const box = (material, w, h, d, px, py, pz) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(px, py, pz);
    parts.push(mesh);
    return mesh;
  };
  // A hipped roof: a four-sided pyramid stretched to the building's footprint.
  const hip = (w, d, h, px, py, pz) => {
    const geometry = new THREE.CylinderGeometry(0.001, Math.SQRT1_2, 1, 4, 1);
    geometry.rotateY(Math.PI / 4);
    const mesh = new THREE.Mesh(geometry, roof);
    mesh.scale.set(w, h, d);
    mesh.position.set(px, py + h / 2, pz);
    parts.push(mesh);
  };
  const FLOOR = 3.1;
  // The long main block, three storeys.
  box(wall, 49, FLOOR * 3, 9, x, FLOOR * 1.5, back);
  box(trim, 49.6, 0.35, 9.6, x, FLOOR * 3 + 0.1, back);
  hip(51, 11, 4.2, x, FLOOR * 3 + 0.2, back);
  // The middle, a storey taller and standing forward, with a round tower on top.
  box(wall, 13, FLOOR * 4, 12, x, FLOOR * 2, back + 1.6);
  box(trim, 13.8, 0.35, 12.8, x, FLOOR * 4 + 0.1, back + 1.6);
  hip(15, 14, 4.6, x, FLOOR * 4 + 0.2, back + 1.6);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 4.2, 12), wall);
  drum.position.set(x, FLOOR * 4 + 4.4, back + 1.6);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(3.1, 4.6, 12), roof);
  cap.position.set(x, FLOOR * 4 + 8.8, back + 1.6);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), gold);
  ball.position.set(x, FLOOR * 4 + 11.3, back + 1.6);
  parts.push(drum, cap, ball);
  // A pavilion at each end.
  for (const side of [-1, 1]) {
    box(wall, 9.5, FLOOR * 3 + 1.6, 11, x + side * 21, (FLOOR * 3 + 1.6) / 2, back + 0.9);
    box(trim, 10.2, 0.35, 11.7, x + side * 21, FLOOR * 3 + 1.7, back + 0.9);
    hip(11.2, 12.8, 4.4, x + side * 21, FLOOR * 3 + 1.8, back + 0.9);
  }
  // The veranda along the front: a red lean-to roof on white columns, with a rail.
  const front = back + 4.5;
  for (const side of [-1, 1]) {
    const from = 6.6;
    const to = 16.2;
    const mid = x + side * (from + to) / 2;
    const cover = box(roof, to - from, 0.3, 3, mid, FLOOR + 0.25, front + 1.4);
    cover.rotation.x = 0.16;
    box(trim, to - from, 0.22, 0.22, mid, 1.0, front + 2.7);
    for (let cx = from; cx <= to + 0.01; cx += 2.4) {
      const column = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, FLOOR, 8), wall);
      column.position.set(x + side * cx, FLOOR / 2, front + 2.7);
      parts.push(column);
    }
  }
  // The way in, under a little gable.
  box(door, 2.6, 2.7, 0.2, x, 1.35, back + 7.65);
  box(trim, 3.4, 0.3, 0.4, x, 2.9, back + 7.7);
  hip(4.4, 1.6, 1.5, x, 3.05, back + 8.0); // a little roof over the way in
  // Room doors along the veranda (hers is under the gold star) and rows of windows above.
  for (const side of [-1, 1]) for (const dx of [8.3, 11.5, 14.7]) box(door, 1.25, 2.3, 0.16, x + side * dx, 1.15, front + 0.05);
  const panes = [];
  for (let floor = 0; floor < 3; floor += 1) {
    for (let wx = -23; wx <= 23; wx += 2.3) {
      if (Math.abs(wx) < 7.2) continue; // the middle has its own
      const inPavilion = Math.abs(wx) > 16.4;
      if (floor === 0 && !inPavilion) continue; // doors there instead
      panes.push([x + wx, FLOOR * floor + 1.75, inPavilion ? back + 6.42 : front + 0.03]);
    }
  }
  for (let floor = 0; floor < 4; floor += 1) for (const wx of [-4.6, -2.3, 2.3, 4.6]) if (floor > 0 || Math.abs(wx) > 3) panes.push([x + wx, FLOOR * floor + 1.75, back + 7.62]);
  for (const a of [-0.9, -0.3, 0.3, 0.9]) panes.push([x + Math.sin(a) * 2.32, FLOOR * 4 + 4.6, back + 1.6 + Math.cos(a) * 2.32, a]);
  const paneGeo = new THREE.BoxGeometry(1.0, 1.45, 0.1);
  const windows = new THREE.InstancedMesh(paneGeo, glass, panes.length);
  const m = new THREE.Matrix4();
  panes.forEach(([px, py, pz, turn = 0], i) => {
    m.makeRotationY(turn).setPosition(px, py, pz);
    windows.setMatrixAt(i, m);
  });
  scene.add(windows);
  for (const part of parts) {
    part.castShadow = true;
    part.receiveShadow = true;
    scene.add(part);
    batch.add(part);
  }
}

export async function buildSets(tools) {
  const { scene, put, solid, random, lampSpots, batch } = tools;
  const paving = (x, z, width, depth, color) => {
    const slab = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.MeshLambertMaterial({ color }));
    slab.rotation.x = -Math.PI / 2;
    slab.position.set(x, 0.03, z);
    slab.receiveShadow = true;
    scene.add(slab);
  };
  const ringOfTrees = async (centre, radius, count, skip) => {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2 + random.range(-0.08, 0.08);
      if (skip(a)) continue;
      const r = radius + random.range(0, 7);
      await put('hex', random.pick(['trees_A_large', 'trees_B_large', 'trees_A_medium', 'tree_single_A', 'tree_single_B']), centre.x + Math.cos(a) * r, centre.z + Math.sin(a) * r, random.range(5.5, 8), random() * 6.28, 0, { skin: await tools.swaySkin('hex', 'tree_single_A') });
    }
  };

  // ---------------------------------------------------------------- home
  {
    const { x, z } = HOME;
    await put('hex', 'building_home_A_blue', x, z - 10.5, 8.4, 0);
    solid(x, z - 10.5, 5.6);
    solid(x - 5, z - 9.5, 3);
    solid(x + 5, z - 9.5, 3);
    paving(x, z + 2.5, 4.2, 23, '#ecd9a6');
    await put('hex', 'building_well_blue', x - 9, z - 2, 5, 0.6);
    solid(x - 9, z - 2, 1.7);
    // Suitcases by the path, ready to go.
    await put('hex', 'crate_A_big', x + 3.4, z + 6.2, 2.6, 0.3);
    await put('hex', 'crate_B_small', x + 4.3, z + 5.2, 2.6, 1.1);
    await put('hex', 'sack', x + 3.2, z + 5, 2.6, 2);
    solid(x + 3.7, z + 5.6, 1.2);
    for (const [bx, bz] of [[-3.4, -4.2], [3.4, -4.2], [-3.2, 3], [3.2, 0.5], [-3.2, 9]]) await put('city', 'bush', x + bx, z + bz, 2.4, random() * 6.28);
    await put('city', 'bench', x - 4.6, z + 4.6, 2.6, Math.PI / 2);
    solid(x - 4.6, z + 4.6, 1);
    await put('city', 'streetlight', x + 3, z + 11.5, 2.6, -Math.PI / 2);
    lampSpots.push({ x: x + 2.2, y: 4.3, z: z + 11.5, size: 7, tone: [1, 0.85, 0.55] });
    await ringOfTrees(HOME, 19, 30, (a) => Math.sin(a) > 0.3); // none behind the camera
  }

  // ---------------------------------------------------------------- the hotel
  let marker = null;
  {
    const { x, z } = HOTEL;
    const back = z - 13;
    grandHotel(scene, batch, x, back);
    for (let i = -4; i <= 4; i += 1) solid(x + i * 5.6, back + 1.2, 4.6);
    solid(x - 5, back + 5.2, 2.6);
    solid(x + 5, back + 5.2, 2.6);
    paving(x, z + 3, 44, 22, '#f3e7c9');
    paving(x, z + 15, 6, 10, '#f3e7c9');
    // The name on a plain sign over the way in.
    const sign = nameArch('Grand Floridian', { width: 11, height: 5.5, color: '#b5342c' });
    sign.position.set(x, 0, z + 10.5);
    scene.add(sign);
    batch.add(sign);
    solid(x - 5.5, z + 10.5, 0.4);
    solid(x + 5.5, z + 10.5, 0.4);
    // Palms, lamps, benches and flower tubs along the front.
    for (const px of [-19, -14, -6.5, 6.5, 16.5, 21]) {
      const kind = random.pick([1, 2, 3]);
      await put('pirate', `PalmTree_${kind}`, x + px, z + random.range(-1, 9), random.range(6, 8) / (kind === 1 ? 3.6 : 2.7), random() * 6.28, 0, { skin: await tools.swaySkin('pirate', 'PalmTree_1') });
    }
    for (const lx of [-9, 9]) {
      await put('city', 'streetlight', x + lx, z + 5.5, 2.8, lx < 0 ? 0 : Math.PI);
      lampSpots.push({ x: x + lx + (lx < 0 ? 0.8 : -0.8), y: 4.6, z: z + 5.5, size: 8, tone: [1, 0.85, 0.55] });
      solid(x + lx, z + 5.5, 0.35);
    }
    for (const bx of [-17.2, -6, 6, 17.2]) await put('city', 'bush', x + bx, back + 8.3, 2.6, random() * 6.28);
    await put('city', 'bench', x - 13.5, z + 1, 2.8, 0);
    solid(x - 13.5, z + 1, 1.1);
    // Warm light from the windows after dark.
    for (const wx of [-21, -11.5, 0, 11.5, 21]) lampSpots.push({ x: x + wx, y: 3.4, z: back + 7.2, size: 12, tone: [1, 0.78, 0.45] });
    for (const wx of [-14, 0, 14]) lampSpots.push({ x: x + wx, y: 8, z: back + 6.6, size: 13, tone: [1, 0.8, 0.5] });
    await ringOfTrees({ x, z: z - 4 }, 34, 40, (a) => Math.sin(a) > 0.55);
    // A gold star over her room's door, so she knows where to go.
    marker = new THREE.Mesh(starGeometry(), new THREE.MeshPhongMaterial({ color: '#ffd24a', emissive: '#f2a81d', emissiveIntensity: 0.8, shininess: 90 }));
    marker.scale.setScalar(1.7);
    marker.position.set(HOTEL.door.x, 4.7, HOTEL.z - 4.9); // out in front of the veranda roof
    marker.userData.y = 4.7;
    marker.visible = false;
    scene.add(marker);
    lampSpots.push({ x: HOTEL.door.x, y: 2.4, z: HOTEL.door.z - 1, size: 9, tone: [1, 0.85, 0.4] });
  }
  return { marker };
}
