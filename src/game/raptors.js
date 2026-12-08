// When Marella rides the T-Rex, the rest of the family ride raptors: one
// each, sized to its rider. The model is from Quaternius's public-domain
// dinosaur pack, repainted in friendly colours.

import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

// Body, markings, belly: one set per rider, in follower order (Mama, Papa, Nae Nae).
const COATS = [
  { Brown: '#ff8fa8', Black: '#c9486b', LightBrown: '#ffe3d6' },
  { Brown: '#4fb8c4', Black: '#2a7f8c', LightBrown: '#e2f6f1' },
  { Brown: '#ffc24a', Black: '#e58a1f', LightBrown: '#fff3cf' },
];

// `riders` is a list of { height } in follower order.
export async function createRaptors(scene, loader, base, riders) {
  let gltf = null;
  try {
    gltf = await loader.loadAsync(`${base}/kit/dino/Velociraptor.glb`);
  } catch {
    return null; // without them the family simply runs alongside
  }
  const clip = (pattern) => gltf.animations.find((c) => pattern.test(c.name));
  const list = riders.map((rider, i) => {
    const model = SkeletonUtils.clone(gltf.scene);
    const coat = COATS[i % COATS.length];
    let shoulders = null;
    model.traverse((o) => {
      if (o.isBone && o.name === 'Torso') shoulders = o;
      if (!o.isMesh) return;
      o.castShadow = true;
      o.frustumCulled = false;
      const paint = (material) => new THREE.MeshLambertMaterial({ color: coat[material.name] || coat.Brown });
      o.material = Array.isArray(o.material) ? o.material.map(paint) : paint(o.material);
    });
    // A raptor stands about a third taller than its rider.
    const height = rider.height * 1.3;
    const box = new THREE.Box3().setFromObject(model);
    model.scale.setScalar(height / (box.max.y - box.min.y));
    const root = new THREE.Group();
    root.add(model);
    root.visible = false;
    scene.add(root);
    const mixer = new THREE.AnimationMixer(model);
    const actions = { idle: mixer.clipAction(clip(/idle/i)), walk: mixer.clipAction(clip(/walk/i)), run: mixer.clipAction(clip(/run/i)), jump: mixer.clipAction(clip(/jump/i)) };
    for (const [key, action] of Object.entries(actions)) {
      action.play();
      action.setEffectiveWeight(key === 'idle' ? 1 : 0);
    }
    return { root, mixer, actions, shoulders, height, moving: 0, air: 0, grow: 0 };
  });
  const seat = new THREE.Vector3();

  return {
    list,
    // They pop into being when she climbs on the T-Rex and away again when she hops off.
    show(on) {
      for (const raptor of list) raptor.want = on;
    },
    // Puts raptor `i` under its rider. Returns the height its rider's feet should be at.
    place(i, dt, x, y, z, heading, speed, airborne) {
      const raptor = list[i];
      raptor.grow += ((raptor.want ? 1 : 0) - raptor.grow) * Math.min(1, dt * 7);
      raptor.root.visible = raptor.grow > 0.02;
      if (!raptor.root.visible) return y;
      raptor.root.position.set(x, y, z);
      raptor.root.rotation.y = heading;
      raptor.root.scale.setScalar(raptor.grow);
      raptor.moving += ((speed > 0.3 ? 1 : 0) - raptor.moving) * Math.min(1, dt * 8);
      raptor.air += ((airborne ? 1 : 0) - raptor.air) * Math.min(1, dt * 10);
      const running = Math.min(1, Math.max(0, (speed - 3) / 3));
      const rest = 1 - raptor.air;
      raptor.actions.idle.setEffectiveWeight((1 - raptor.moving) * rest);
      raptor.actions.walk.setEffectiveWeight(raptor.moving * (1 - running) * rest);
      raptor.actions.run.setEffectiveWeight(raptor.moving * running * rest);
      raptor.actions.jump.setEffectiveWeight(raptor.air);
      raptor.mixer.update(dt);
      if (raptor.shoulders) {
        raptor.root.updateMatrixWorld(true);
        raptor.shoulders.getWorldPosition(seat);
        return y + (seat.y - y + 0.05) * raptor.grow;
      }
      return y + raptor.height * 0.5 * raptor.grow;
    },
  };
}
