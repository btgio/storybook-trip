// Model slots.
//
// A slot is a file name in the models folder, such as models/hero.glb. If the
// file is there, the game uses it. If it is not, the game uses a simple
// stand-in shape. Nothing else in the game needs to know which one it got.

import * as THREE from 'three';

// Tries to load a model. A missing file is normal and returns null.
export async function loadSlot(loader, url) {
  try {
    return await loader.loadAsync(url);
  } catch {
    return null;
  }
}

// Scales a model to a target height, centers it and stands it on the ground.
// Returns its footprint radius, for collisions.
export function fitToHeight(object, height) {
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const scale = height / Math.max(size.y, 0.0001);
  object.scale.multiplyScalar(scale);
  object.updateMatrixWorld(true);
  const fitted = new THREE.Box3().setFromObject(object);
  const center = fitted.getCenter(new THREE.Vector3());
  object.position.x -= center.x;
  object.position.z -= center.z;
  object.position.y -= fitted.min.y;
  const after = fitted.getSize(new THREE.Vector3());
  return { radius: Math.max(after.x, after.z) / 2, width: after.x, depth: after.z, height: after.y };
}

export function castShadows(object, { cast = true, receive = true } = {}) {
  object.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = cast;
      o.receiveShadow = receive;
    }
  });
  return object;
}
