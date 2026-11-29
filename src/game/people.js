// The family.
//
// Each person is built one of three ways, in this order:
//   1. a model you dropped into a slot (models/hero.glb and so on);
//   2. a dressed, animated character from the public-domain KayKit pack;
//   3. if neither can load, a simple capsule stand-in.
// Either way the person can wear a photo face on the front of the head.
// A person stands with feet at the origin and faces +z.

import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { makeBow, makeSkirt, makeTiara, repaint } from './dress.js';
import { KIT_FACE, faceTexture, makeFacePatch, makeFaceShell } from './faces.js';
import { castShadows, fitToHeight } from './slots.js';
import { smooth } from './util.js';

const SKIN = '#edbb93';
const HIDE = /sword|shield|axe|staff|wand|crossbow|knife|dagger|spellbook|mug|quiver|arrow|throwable|smokebomb|1h_|2h_/i;

const ICE = { h: 197, s: 0.78, base: 0.5, gain: 0.5 };
const ROSE = { h: 350, s: 0.62, base: 0.34, gain: 0.55 };
const PINK = { h: 328, s: 0.78, base: 0.52, gain: 0.42 };
const TEAL = { h: 186, s: 0.55, base: 0.2, gain: 0.6, from: [215, 320] };

// How each family member is dressed when no model has been dropped in.
export const LOOKS = {
  marella: {
    kit: 'Rogue', hide: /Cape/, cloth: ICE, hair: { h: 28, s: 0.5, gain: 0.95 }, bareArms: true,
    skirt: { top: '#8fd6f2', hem: '#ffffff', pattern: 'snow', length: 0.27, flare: 0.3 }, tiara: true,
  },
  mama: {
    kit: 'Rogue', hide: /Cape/, cloth: ROSE, hair: { h: 22, s: 0.4, gain: 0.5 }, bareArms: true,
    skirt: { top: '#d9566b', hem: '#fff3ea', pattern: 'dots', length: 0.3, flare: 0.27 },
  },
  papa: { kit: 'Mage', hide: /Hat|Cape/, cloth: TEAL },
  naenae: {
    kit: 'Rogue', hide: /Cape/, cloth: PINK, hair: { h: 32, s: 0.55, gain: 1.1 }, bareArms: true,
    skirt: { top: '#f58fc0', hem: '#ffffff', pattern: 'dots', length: 0.2, flare: 0.3 }, bow: '#ff6fae',
  },
};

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

const repainted = new Map();

// Builds a dressed pack character. Returns what makePerson needs to drive it.
function kitBody(kit, height, look, id) {
  const model = SkeletonUtils.clone(kit.scene);
  const bones = {};
  model.traverse((o) => {
    if (HIDE.test(o.name) || (look.hide && look.hide.test(o.name))) o.visible = false;
    if (o.isBone && (o.name === 'hips' || o.name === 'head')) bones[o.name] = o;
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = false;
      o.frustumCulled = false;
      if ((look.cloth || look.hair) && o.material.map) {
        const isHead = /_Head$/.test(o.name);
        const isArm = /_Arm/.test(o.name);
        const key = `${o.material.map.uuid}|${id}|${isHead}|${isArm}`;
        if (!repainted.has(key)) {
          repainted.set(key, repaint(o.material.map, { cloth: look.cloth, hair: isHead ? look.hair : null, skin: isArm && look.bareArms }));
        }
        o.material = o.material.clone();
        o.material.map = repainted.get(key);
      }
    }
  });
  // Measure the body itself, not hidden hats, capes or weapons.
  const measure = (pattern) => {
    const box = new THREE.Box3();
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      if (o.isMesh && pattern.test(o.name)) {
        o.geometry.computeBoundingBox();
        box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
      }
    });
    return box;
  };
  const body = measure(/_(Head|Body|LegLeft|LegRight)$/);
  model.scale.setScalar(height / (body.max.y - body.min.y));
  model.position.y = -body.min.y * model.scale.y;
  const holder = new THREE.Group();
  holder.add(model);
  holder.updateMatrixWorld(true);
  const head = measure(/_Head$/);
  return { holder, model, bones, head, scale: model.scale.y, lift: model.position.y };
}

export async function makePerson({ id, height, color, gltf = null, kit = null, look = null }) {
  const root = new THREE.Group(); // moves around the world
  const pivot = new THREE.Group(); // bobs and leans
  root.add(pivot);
  const face = { patch: null, ownFace: false };
  let mixer = null;
  const actions = { idle: null, walk: null, run: null, cheer: null };
  const isModel = Boolean(gltf);
  const isKit = !gltf && Boolean(kit && look);
  let clips = [];
  let animated = null;

  if (gltf) {
    const model = SkeletonUtils.clone(gltf.scene);
    castShadows(model, { receive: false });
    let headBone = null;
    model.traverse((o) => {
      if (o.isMesh) o.frustumCulled = false;
      if (o.isBone && !headBone && /head/i.test(o.name)) headBone = o;
    });
    fitToHeight(model, height);
    pivot.add(model);
    // A guess that suits most characters: the head is the top fifth.
    const headR = height * 0.11;
    face.patch = makeFacePatch(headR * 1.02);
    face.patch.position.set(0, height - headR * 1.15, 0);
    pivot.add(face.patch);
    if (headBone) {
      root.updateMatrixWorld(true);
      headBone.attach(face.patch);
    }
    face.ownFace = true; // a dropped-in model keeps its own face until a photo is chosen
    clips = gltf.animations || [];
    animated = model;
  } else if (isKit) {
    const made = kitBody(kit, height, look, id);
    pivot.add(made.holder);
    root.updateMatrixWorld(true);
    // A shell over the whole cartoon face, sized from the pack's head shape.
    face.patch = makeFaceShell(made.scale);
    face.patch.position.set(0, made.lift + KIT_FACE.centerY * made.scale, 0);
    pivot.add(face.patch);
    const extras = [];
    if (look.skirt && made.bones.hips) {
      const skirt = makeSkirt(height, look.skirt);
      const at = made.bones.hips.getWorldPosition(new THREE.Vector3());
      skirt.position.set(at.x, at.y + height * 0.05, at.z);
      pivot.add(skirt);
      extras.push([skirt, made.bones.hips]);
    }
    if (look.tiara) {
      const tiara = makeTiara(height);
      tiara.position.set(0, made.lift + 2.04 * made.scale, 0.14 * made.scale);
      pivot.add(tiara);
      extras.push([tiara, made.bones.head]);
    }
    if (look.bow) {
      const bow = makeBow(height, look.bow);
      bow.position.set(0.3 * made.scale, made.lift + 2.14 * made.scale, 0.12 * made.scale);
      pivot.add(bow);
      extras.push([bow, made.bones.head]);
    }
    extras.push([face.patch, made.bones.head]);
    root.updateMatrixWorld(true);
    // Pin each extra to its bone so it moves with the animation.
    for (const [object, bone] of extras) if (bone) bone.attach(object);
    face.ownFace = true; // the pack's cartoon face shows until a photo is chosen
    clips = kit.animations || [];
    animated = made.model;
  } else {
    const made = capsuleBody(height, color);
    pivot.add(made.group);
    face.patch = makeFacePatch(made.headR * 1.02, { wide: 0.98, tall: 1.02 });
    face.patch.position.copy(made.headCenter);
    pivot.add(face.patch);
  }

  if (animated && clips.length) {
    mixer = new THREE.AnimationMixer(animated);
    const find = (pattern) => clips.find((clip) => pattern.test(clip.name));
    const use = (clip) => (clip ? mixer.clipAction(clip) : null);
    actions.idle = use(find(/^idle$/i) || find(/idle/i));
    actions.walk = use(find(/^walking_a$/i) || find(/walk/i));
    actions.run = use(find(/^running_a$/i) || find(/run/i));
    actions.cheer = use(find(/cheer/i) || find(/jump/i));
    if (!actions.walk) actions.walk = actions.run;
    for (const key of ['idle', 'walk', 'run']) {
      const action = actions[key];
      if (action && !action.isRunning()) {
        action.play();
        action.setEffectiveWeight(key === 'idle' ? 1 : 0);
      }
    }
    if (actions.cheer) {
      actions.cheer.setLoop(THREE.LoopOnce, 1);
      actions.cheer.clampWhenFinished = true;
    }
  }

  const state = { phase: Math.random() * 6, moving: 0, cheer: 0, cheerLength: 1, hop: 0 };
  const hasWalk = Boolean(mixer && actions.walk);

  async function setFace(saved) {
    const wrap = face.patch.userData.wrap || null;
    const { texture, isPhoto } = await faceTexture(saved, wrap);
    face.patch.userData.setTexture(texture);
    face.patch.visible = isPhoto || !face.ownFace;
    // A photo is lifted a little so it is not lost in shade. On the pack
    // characters only slightly, so it still matches the skin around it.
    face.patch.material.emissiveIntensity = wrap ? 0.05 : isPhoto ? 0.35 : 0.15;
    return isPhoto;
  }

  // A happy moment: arms up (or a hop for stand-ins).
  function cheer() {
    if (actions.cheer) {
      state.cheerLength = actions.cheer.getClip().duration;
      state.cheer = state.cheerLength;
      actions.cheer.reset().play();
    }
    state.hop = 1;
  }

  function update(dt, speed) {
    const target = speed > 0.2 ? 1 : 0;
    state.moving += (target - state.moving) * Math.min(1, dt * 8);
    state.phase += dt * (5 + speed * 2.2) * (0.3 + state.moving);
    state.hop = Math.max(0, state.hop - dt * 1.6);
    if (mixer) {
      let cheering = 0;
      if (state.cheer > 0) {
        state.cheer -= dt;
        const t = state.cheerLength - state.cheer;
        cheering = Math.min(smooth(0, 0.15, t), smooth(0, 0.2, state.cheer));
      }
      const running = actions.run && actions.run !== actions.walk ? smooth(2.4, 3.8, speed * (1.7 / Math.max(height, 0.9)) ** 0.5) : 0;
      const rest = 1 - cheering;
      if (actions.idle) actions.idle.setEffectiveWeight((hasWalk ? 1 - state.moving : 1) * rest);
      if (actions.walk) actions.walk.setEffectiveWeight(state.moving * (1 - running) * rest);
      if (actions.run && actions.run !== actions.walk) actions.run.setEffectiveWeight(state.moving * running * rest);
      if (actions.cheer) actions.cheer.setEffectiveWeight(cheering);
      mixer.update(dt);
    }
    if (!hasWalk) {
      // The stand-in hops and leans as it goes.
      pivot.position.y = Math.abs(Math.sin(state.phase)) * height * 0.07 * state.moving;
      pivot.rotation.x = 0.1 * state.moving;
      pivot.rotation.z = Math.sin(state.phase) * 0.07 * state.moving;
      const squash = 1 + Math.cos(state.phase * 2) * 0.04 * state.moving;
      pivot.scale.set(2 - squash, squash, 2 - squash);
    }
    if (!actions.cheer) pivot.position.y += Math.sin((1 - state.hop) * Math.PI) * height * 0.25 * (state.hop > 0 ? 1 : 0);
  }

  return { id, root, height, setFace, update, cheer, isModel, isKit };
}
