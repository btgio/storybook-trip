// Trixie, a baby triceratops who trots along behind the family once she has
// been adopted in the prize shop. The model is from Quaternius's
// public-domain dinosaur pack, recoloured in soft pastels.

import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

const HEIGHT = 0.85;
const COLORS = { Purple: '#b9a2f5', LightBrown: '#fff0cf', Brown: '#ff9ec4' };

export async function createPet(scene, loader, base) {
  let gltf = null;
  try {
    gltf = await loader.loadAsync(`${base}/kit/dino/Triceratops.glb`);
  } catch {
    return null; // the park works without her
  }
  const model = SkeletonUtils.clone(gltf.scene);
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.frustumCulled = false;
    const paint = (material) => new THREE.MeshLambertMaterial({ color: COLORS[material.name] || COLORS.Purple });
    o.material = Array.isArray(o.material) ? o.material.map(paint) : paint(o.material);
  });
  const box = new THREE.Box3().setFromObject(model);
  model.scale.setScalar(HEIGHT / (box.max.y - box.min.y));
  const root = new THREE.Group();
  root.add(model);
  root.visible = false;
  scene.add(root);

  const mixer = new THREE.AnimationMixer(model);
  const clip = (pattern) => gltf.animations.find((c) => pattern.test(c.name));
  const actions = { idle: mixer.clipAction(clip(/idle/i)), walk: mixer.clipAction(clip(/walk/i)), run: mixer.clipAction(clip(/run/i)), jump: mixer.clipAction(clip(/jump/i)) };
  for (const [key, action] of Object.entries(actions)) {
    action.play();
    action.setEffectiveWeight(key === 'idle' ? 1 : 0);
  }
  const state = { moving: 0, air: 0, hop: 0 };

  return {
    root,
    heading: 0,
    // A happy little hop on the spot.
    hop() {
      state.hop = 1;
    },
    update(dt, speed, airborne) {
      state.moving += ((speed > 0.3 ? 1 : 0) - state.moving) * Math.min(1, dt * 8);
      state.air += ((airborne ? 1 : 0) - state.air) * Math.min(1, dt * 10);
      const running = Math.min(1, Math.max(0, (speed - 2.5) / 2));
      const rest = 1 - state.air;
      actions.idle.setEffectiveWeight((1 - state.moving) * rest);
      actions.walk.setEffectiveWeight(state.moving * (1 - running) * rest);
      actions.run.setEffectiveWeight(state.moving * running * rest);
      actions.jump.setEffectiveWeight(state.air);
      state.hop = Math.max(0, state.hop - dt * 1.6);
      model.position.y = Math.abs(Math.sin(state.hop * Math.PI * 3)) * 0.35 * state.hop;
      mixer.update(dt);
    },
  };
}
