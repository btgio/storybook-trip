// The friendly T-Rex. She waits in Frontierland; walk up and hop on, and the
// stick steers her. She runs fast, jumps high, and her roar (the wand) and
// her stomping feet burst crates into coins.
//
// The model is from Quaternius's public-domain dinosaur pack, recoloured in
// bright, friendly colours.

import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export const DINO_HOME = { x: -70.5, z: -40.5, yaw: 1.2 };
const HEIGHT = 4.3;
const COLORS = { Green: '#5cc45a', LightGreen: '#c9ec8a', LightYellow: '#fff3c4', Red: '#ff8fa3', Black: '#2b2622' };

export async function createDino(scene, loader, base) {
  let gltf = null;
  try {
    gltf = await loader.loadAsync(`${base}/kit/dino/TRex.glb`);
  } catch {
    return null; // the park works without her
  }
  const model = SkeletonUtils.clone(gltf.scene);
  const root = new THREE.Group();
  let shoulders = null;
  model.traverse((o) => {
    if (o.isBone && o.name === 'Shoulders') shoulders = o;
    if (!o.isMesh) return;
    o.castShadow = true;
    o.frustumCulled = false;
    const paint = (material) => {
      const fresh = new THREE.MeshLambertMaterial({ color: COLORS[material.name] || '#5cc45a' });
      fresh.name = material.name;
      return fresh;
    };
    o.material = Array.isArray(o.material) ? o.material.map(paint) : paint(o.material);
  });
  const box = new THREE.Box3().setFromObject(model);
  const scale = HEIGHT / (box.max.y - box.min.y);
  model.scale.setScalar(scale);
  root.add(model);
  root.position.set(DINO_HOME.x, 0, DINO_HOME.z);
  root.rotation.y = DINO_HOME.yaw;
  scene.add(root);

  const mixer = new THREE.AnimationMixer(model);
  const clip = (pattern) => gltf.animations.find((c) => pattern.test(c.name));
  const actions = {
    idle: mixer.clipAction(clip(/idle/i)),
    walk: mixer.clipAction(clip(/walk/i)),
    run: mixer.clipAction(clip(/run/i)),
    jump: mixer.clipAction(clip(/jump/i)),
    roar: mixer.clipAction(clip(/attack/i)),
  };
  for (const key of ['idle', 'walk', 'run', 'jump']) {
    actions[key].play();
    actions[key].setEffectiveWeight(key === 'idle' ? 1 : 0);
  }
  actions.roar.setLoop(THREE.LoopOnce, 1);
  actions.roar.clampWhenFinished = true;
  const state = { moving: 0, air: 0, roar: 0, roarLength: actions.roar.getClip().duration, step: 0 };
  const seat = new THREE.Vector3();

  return {
    root,
    radius: 1.6,
    // Where a rider's feet go, in the world.
    seat() {
      if (shoulders) shoulders.getWorldPosition(seat);
      else seat.copy(root.position).setY(root.position.y + HEIGHT * 0.6);
      seat.y += 0.15;
      return seat;
    },
    roar() {
      state.roar = state.roarLength;
      actions.roar.reset().play();
    },
    // speed in metres a second; airborne true while jumping. Returns true on a footstep.
    update(dt, speed, airborne) {
      state.moving += ((speed > 0.3 ? 1 : 0) - state.moving) * Math.min(1, dt * 8);
      state.air += ((airborne ? 1 : 0) - state.air) * Math.min(1, dt * 10);
      let roaring = 0;
      if (state.roar > 0) {
        state.roar -= dt;
        roaring = Math.min(1, state.roar * 6, (state.roarLength - state.roar) * 8);
      }
      const running = Math.min(1, Math.max(0, (speed - 3.5) / 3));
      const rest = (1 - state.air) * (1 - roaring);
      actions.idle.setEffectiveWeight((1 - state.moving) * rest);
      actions.walk.setEffectiveWeight(state.moving * (1 - running) * rest);
      actions.run.setEffectiveWeight(state.moving * running * rest);
      actions.jump.setEffectiveWeight(state.air * (1 - roaring));
      actions.roar.setEffectiveWeight(roaring);
      mixer.update(dt);
      // Footsteps for the stomp sound and dust.
      let stepped = false;
      if (speed > 0.3 && !airborne) {
        state.step -= dt * (0.9 + speed * 0.22);
        if (state.step <= 0) {
          state.step = 1;
          stepped = true;
        }
      }
      return stepped;
    },
  };
}
