// The family.
//
// Each person is either a real model from a slot (models/hero.glb and so on)
// or a simple stand-in: a capsule body with a round head. Either way the
// person gets a face patch on the front of the head, a walk and an idle.
// A person stands with feet at the origin and faces +z.

import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { faceTexture, makeFacePatch } from './faces.js';
import { castShadows, fitToHeight } from './slots.js';

const SKIN = '#edbb93';

function capsuleBody(height, color) {
  const group = new THREE.Group();
  const r = height * 0.19;
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(r, height * 0.3, 8, 20), new THREE.MeshLambertMaterial({ color }));
  body.position.y = r + height * 0.15 + height * 0.04;
  const headR = height * 0.21;
  const head = new THREE.Mesh(new THREE.SphereGeometry(headR, 28, 22), new THREE.MeshLambertMaterial({ color: SKIN }));
  head.position.y = height - headR;
  for (const side of [-1, 1]) {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(height * 0.075, 12, 10), new THREE.MeshLambertMaterial({ color: '#7c5233' }));
    foot.scale.set(1, 0.6, 1.5);
    foot.position.set(side * height * 0.09, height * 0.045, height * 0.03);
    group.add(foot);
  }
  group.add(body, head);
  castShadows(group, { receive: false });
  return { group, headCenter: new THREE.Vector3(0, height - headR, 0), headR };
}

export async function makePerson({ id, height, color, gltf = null }) {
  const root = new THREE.Group(); // moves around the world
  const pivot = new THREE.Group(); // bobs and leans
  root.add(pivot);
  const face = { patch: null, bone: null, offset: new THREE.Vector3() };
  let mixer = null;
  let walk = null;
  let idle = null;
  const isModel = Boolean(gltf);

  if (gltf) {
    const model = SkeletonUtils.clone(gltf.scene);
    castShadows(model, { receive: false });
    model.traverse((o) => {
      if (o.isMesh) o.frustumCulled = false;
      if (o.isBone && !face.bone && /^head$|head/i.test(o.name)) face.bone = o;
    });
    const fitted = fitToHeight(model, height);
    pivot.add(model);
    // A guess that suits most characters: the head is the top fifth.
    const headR = height * 0.11;
    face.patch = makeFacePatch(headR);
    face.offset.set(0, height - headR * 1.15, 0);
    face.depth = fitted.depth;
    if (gltf.animations && gltf.animations.length) {
      mixer = new THREE.AnimationMixer(model);
      const find = (pattern) => gltf.animations.find((clip) => pattern.test(clip.name));
      const walkClip = find(/walk/i) || find(/run/i);
      const idleClip = find(/idle/i);
      if (walkClip) walk = mixer.clipAction(walkClip);
      if (idleClip) idle = mixer.clipAction(idleClip);
      if (walk) walk.play();
      if (idle) idle.play();
      if (walk && idle) walk.setEffectiveWeight(0);
    }
  } else {
    const made = capsuleBody(height, color);
    pivot.add(made.group);
    face.patch = makeFacePatch(made.headR);
    face.offset.copy(made.headCenter);
  }
  face.patch.position.copy(face.offset);
  pivot.add(face.patch);
  face.patch.userData.setTexture(await faceTexture(null));

  const state = { phase: Math.random() * 6, moving: 0 };

  async function setFace(blob) {
    face.patch.userData.setTexture(await faceTexture(blob));
    // A drawn face needs no boost; a photo is lifted a little so it is not lost in shade.
    face.patch.material.emissiveIntensity = blob ? 0.35 : 0.15;
  }

  function update(dt, speed) {
    const target = speed > 0.2 ? 1 : 0;
    state.moving += (target - state.moving) * Math.min(1, dt * 8);
    state.phase += dt * (5 + speed * 2.2) * (0.3 + state.moving);
    if (mixer) {
      if (walk && idle) {
        walk.setEffectiveWeight(state.moving);
        idle.setEffectiveWeight(1 - state.moving);
      } else if (walk) {
        walk.timeScale = state.moving;
      }
      mixer.update(dt);
    }
    if (!isModel || !walk) {
      // The stand-in hops and leans as it goes.
      pivot.position.y = Math.abs(Math.sin(state.phase)) * height * 0.07 * state.moving;
      pivot.rotation.x = 0.1 * state.moving;
      pivot.rotation.z = Math.sin(state.phase) * 0.07 * state.moving;
      const squash = 1 + Math.cos(state.phase * 2) * 0.04 * state.moving;
      pivot.scale.set(2 - squash, squash, 2 - squash);
    }
    if (face.bone) {
      // Keep the face on the model's head as it animates.
      root.updateMatrixWorld(true);
      const at = face.bone.getWorldPosition(new THREE.Vector3());
      pivot.worldToLocal(at);
      face.patch.position.set(at.x, at.y + height * 0.06, at.z);
    }
  }

  return { id, root, height, setFace, update, isModel };
}
