// The two small sets the story before the park is played on: home, and the
// hotel. Both are original arrangements of the same public-domain pieces as
// the park. The hotel's real name appears only as plain text on a sign.

import * as THREE from 'three';
import { HOME, HOTEL } from './layout.js';
import { nameArch, starGeometry } from './shapes.js';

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
    // One long white building with red roofs: a big hall, two wings and a tower at each end.
    await put('hex', 'building_home_A_red', x, back - 0.5, 11.5, 0);
    await put('hex', 'building_home_B_red', x - 11.5, back + 1, 8.6, 0);
    await put('hex', 'building_home_B_red', x + 11.5, back + 1, 8.6, 0);
    await put('hex', 'building_tower_A_red', x - 21, back + 0.5, 8, 0);
    await put('hex', 'building_tower_A_red', x + 21, back + 0.5, 8, 0);
    for (let i = -4; i <= 4; i += 1) solid(x + i * 5.5, back + 0.5, 5.4);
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
    for (const bx of [-16.5, -3.6, 3.6, 7.2, 15.5]) await put('city', 'bush', x + bx, back + 6.3, 2.6, random() * 6.28);
    await put('city', 'bench', x - 13.5, z + 1, 2.8, 0);
    solid(x - 13.5, z + 1, 1.1);
    // Warm light from the windows after dark.
    for (const wx of [-21, -11.5, 0, 11.5, 21]) lampSpots.push({ x: x + wx, y: 3.4, z: back + 5.2, size: 11, tone: [1, 0.78, 0.45] });
    await ringOfTrees({ x, z: z - 4 }, 34, 40, (a) => Math.sin(a) > 0.55);
    // A gold star over her room's door, so she knows where to go.
    marker = new THREE.Mesh(starGeometry(), new THREE.MeshPhongMaterial({ color: '#ffd24a', emissive: '#f2a81d', emissiveIntensity: 0.8, shininess: 90 }));
    marker.scale.setScalar(1.7);
    marker.position.set(HOTEL.door.x, 3.4, HOTEL.door.z - 0.6);
    marker.visible = false;
    scene.add(marker);
    lampSpots.push({ x: HOTEL.door.x, y: 2.4, z: HOTEL.door.z - 1, size: 9, tone: [1, 0.85, 0.4] });
  }
  return { marker };
}
