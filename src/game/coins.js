// Coins: one instanced mesh, spinning, collected by walking or jumping into them.

import * as THREE from 'three';

export function createCoins(scene, spots) {
  const geometry = new THREE.CylinderGeometry(0.36, 0.36, 0.09, 18);
  geometry.rotateX(Math.PI / 2); // stand on edge
  const material = new THREE.MeshPhongMaterial({ color: '#ffd24a', emissive: '#c98a12', emissiveIntensity: 0.55, shininess: 100, specular: '#fff6c9' });
  const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
  mesh.castShadow = false;
  mesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const coins = spots.map(([x, y, z], i) => ({ x, y, z, taken: false, phase: i * 0.7 }));
  const place = (coin, i, time) => {
    if (coin.taken) {
      dummy.position.set(coin.x, -10, coin.z);
      dummy.scale.setScalar(0.001);
    } else {
      dummy.position.set(coin.x, coin.y + Math.sin(time * 2.2 + coin.phase) * 0.08, coin.z);
      dummy.rotation.set(0, time * 3 + coin.phase, 0);
      dummy.scale.setScalar(1);
    }
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  };
  coins.forEach((coin, i) => place(coin, i, 0));
  scene.add(mesh);

  return {
    count: coins.length,
    // Spin the coins near her and collect any she touches. `onTake(coin)` is
    // called for each one. `reach` is how close counts.
    update(time, x, y, z, reach, onTake) {
      for (let i = 0; i < coins.length; i += 1) {
        const coin = coins[i];
        if (coin.taken) continue;
        const dx = coin.x - x;
        const dz = coin.z - z;
        if (Math.abs(dx) > 48 || Math.abs(dz) > 48) continue; // far away: leave it be
        if (Math.hypot(dx, dz) < reach && Math.abs(coin.y - (y + 0.9)) < reach + 0.5) {
          coin.taken = true;
          onTake(coin);
        }
        place(coin, i, time);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
