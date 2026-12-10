// The family.
//
// Each person is built one of three ways, in this order:
//   1. a model you dropped into a slot (models/hero.glb and so on);
//   2. a dressed, animated character from the public-domain KayKit pack;
//   3. if neither can load, a simple capsule stand-in.
// A pack character with a photo wears it as a cut-out photo head: the whole
// head, hair and all, in place of the cartoon head, always turned to face the
// camera. Stand-ins and dropped-in models wear the photo as a face patch.
// A person stands with feet at the origin and faces +z.

import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { cropHair, makeBow, makeSkirt, makeTiara, repaint } from './dress.js';
import { faceTexture, headTexture, makeFacePatch, makeHeadCard } from './faces.js';
import { castShadows, fitToHeight } from './slots.js';
import { smooth } from './util.js';

const SKIN = '#edbb93';
const HIDE = /sword|shield|axe|staff|wand|crossbow|knife|dagger|spellbook|mug|quiver|arrow|throwable|smokebomb|1h_|2h_/i;

const ICE = { h: 197, s: 0.78, base: 0.5, gain: 0.5 };
const ROSE = { h: 350, s: 0.62, base: 0.34, gain: 0.55 };
const PINK = { h: 328, s: 0.78, base: 0.52, gain: 0.42 };
const TEAL = { h: 186, s: 0.55, base: 0.2, gain: 0.6, from: [215, 320] };

// How each family member is dressed when no model has been dropped in.
// `head` is the height of the photo head in metres. They are big on purpose,
// bobblehead style, so faces read clearly from the walking camera.
export const LOOKS = {
  marella: {
    head: 1.0, kit: 'Rogue', hide: /Cape/, cloth: ICE, hair: { h: 28, s: 0.5, gain: 0.95 }, bareArms: true,
    skirt: { top: '#8fd6f2', hem: '#ffffff', pattern: 'snow', length: 0.27, flare: 0.3 }, tiara: true,
  },
  mama: {
    head: 1.26, kit: 'Rogue', hide: /Cape/, cloth: ROSE, hair: { h: 22, s: 0.4, gain: 0.5 }, bareArms: true,
    skirt: { top: '#d9566b', hem: '#fff3ea', pattern: 'dots', length: 0.3, flare: 0.27 },
  },
  papa: { head: 1.32, kit: 'Mage', hide: /Hat|Cape/, cloth: TEAL },
  // The grandparents and Cousin stand in the park rather than following.
  anya: {
    // Anya: warm tan skin and dark hair.
    head: 1.2, kit: 'Rogue', hide: /Cape/, cloth: { h: 268, s: 0.42, base: 0.42, gain: 0.5 }, hair: { h: 24, s: 0.3, gain: 0.3 }, tone: { h: 25, s: 0.5, l: 0.6 }, bareArms: false,
    skirt: { top: '#b79cf2', hem: '#fff3ea', pattern: 'dots', length: 0.33, flare: 0.24 },
  },
  // Peepaw: deep brown skin, and only a little hair, cropped close.
  peepaw: { head: 1.28, kit: 'Mage', hide: /Hat|Cape/, cloth: { h: 130, s: 0.4, base: 0.22, gain: 0.55, from: [215, 320] }, hair: { h: 24, s: 0.2, gain: 0.32 }, tone: { h: 22, s: 0.46, l: 0.33 }, crop: { hair: '#4a4440', fit: 0.95, lift: 1.3, back: 1.14 } },
  cousin: { head: 1.28, kit: 'Mage', hide: /Hat|Cape/, cloth: { h: 4, s: 0.7, base: 0.3, gain: 0.55, from: [215, 320] } },
  naenae: {
    head: 0.9, kit: 'Rogue', hide: /Cape/, cloth: PINK, hair: { h: 32, s: 0.55, gain: 1.1 }, bareArms: true,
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
  const painted = []; // the meshes whose colours can be changed later
  let cropped = null; // a head whose pack hair was cut away (see `crop`)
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
          repainted.set(key, repaint(o.material.map, { cloth: look.cloth, hair: isHead ? look.hair : null, skin: isArm && look.bareArms, tone: look.tone }));
        }
        painted.push({ mesh: o, original: o.material.map, isHead, isArm, own: null });
        o.material = o.material.clone();
        o.material.map = repainted.get(key);
        if (isHead && look.crop) {
          o.geometry = cropHair(o.geometry, painted[painted.length - 1].original, 0);
          o.material.side = THREE.DoubleSide;
          cropped = o;
        }
      }
    }
  });
  // A cropped head is an open shell, so it gets a smooth scalp in the person's
  // skin colour and a low band of short hair round the back and sides.
  if (cropped && bones.head) {
    model.updateMatrixWorld(true);
    const box = new THREE.Box3();
    const position = cropped.geometry.attributes.position;
    const index = cropped.geometry.index;
    const v = new THREE.Vector3();
    for (let i = 0; i < index.count; i += 1) box.expandByPoint(v.fromBufferAttribute(position, index.getX(i)));
    const r = (box.max.x - box.min.x) * 0.5 * (look.crop.fit || 0.97);
    const centre = new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y + r * (look.crop.lift || 0.98), box.max.z - r * (look.crop.back || 1.04)).applyMatrix4(cropped.matrixWorld);
    const boneScale = bones.head.getWorldScale(new THREE.Vector3()).x || 1;
    const worldR = r * cropped.getWorldScale(new THREE.Vector3()).x;
    const tone = look.tone || { h: 24, s: 0.55, l: 0.7 };
    const scalp = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshLambertMaterial({ color: new THREE.Color().setHSL(tone.h / 360, tone.s * 1.05, tone.l * 0.7) }));
    const band = new THREE.Mesh(new THREE.SphereGeometry(1.035, 28, 10, Math.PI * 0.93, Math.PI * 1.14, Math.PI * 0.4, Math.PI * 0.3), new THREE.MeshLambertMaterial({ color: look.crop.hair || '#4a4440', side: THREE.DoubleSide }));
    const cap = new THREE.Group();
    cap.add(scalp, band);
    cap.scale.setScalar(worldR / boneScale);
    cap.position.copy(bones.head.worldToLocal(centre));
    cap.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    bones.head.add(cap);
    cropped.userData.cap = cap;
  }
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
  const headMeshes = [];
  model.traverse((o) => {
    if (o.isMesh && /_Head$/.test(o.name)) headMeshes.push(o);
  });
  // Repaint the outfit in a new colour (the prize shop's gowns).
  const recolor = (cloth) => {
    for (const part of painted) {
      const map = repaint(part.original, { cloth, hair: part.isHead ? look.hair : null, skin: part.isArm && look.bareArms, tone: look.tone });
      part.mesh.material.map = map;
      part.mesh.material.needsUpdate = true;
      if (part.own) part.own.dispose();
      part.own = map;
    }
  };
  return { holder, model, bones, headMeshes, recolor, scale: model.scale.y, lift: model.position.y };
}

export async function makePerson({ id, height, color, gltf = null, kit = null, look = null }) {
  const root = new THREE.Group(); // moves around the world
  const pivot = new THREE.Group(); // bobs and leans
  root.add(pivot);
  const face = { patch: null, ownFace: false };
  let kitHead = null;
  let mixer = null;
  const actions = { idle: null, walk: null, run: null, cheer: null, sit: null };
  const isModel = Boolean(gltf);
  const isKit = !gltf && Boolean(kit && look);
  const facing = new THREE.Vector3();
  const outfit = { recolor: null, skirt: null };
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
    outfit.recolor = made.recolor;
    pivot.add(made.holder);
    root.updateMatrixWorld(true);
    const s = made.scale;
    const at = (x, y, z) => new THREE.Vector3(x * s, made.lift + y * s, z * s);
    kitHead = { meshes: made.headMeshes, bone: made.bones.head, rig: new THREE.Group(), card: null, extras: [], rest: new THREE.Vector3(), wearing: false };
    if (kitHead.bone) kitHead.bone.getWorldPosition(kitHead.rest);
    pivot.add(kitHead.rig);
    // The photo head is much bigger than the cartoon one, bobblehead style,
    // and sits just in front of the neck so the collar never hides the chin.
    const size = look.head || 1.24 * s; // metres
    kitHead.card = makeHeadCard(size);
    kitHead.card.position.set(0, 0, 0.3 * s);
    kitHead.rig.add(kitHead.card);
    kitHead.center = at(0, 1.2, 0); // chin rests about on the collar
    kitHead.center.y += size * 0.45;
    if (look.skirt && made.bones.hips) {
      const skirt = makeSkirt(height, look.skirt);
      outfit.skirt = skirt;
      const hips = made.bones.hips.getWorldPosition(new THREE.Vector3());
      skirt.position.set(hips.x, hips.y + height * 0.05, hips.z);
      pivot.add(skirt);
      made.bones.hips.attach(skirt);
    }
    // A tiara or bow has two places: on the cartoon head (pinned to the head
    // bone), or on top of the photo head (pinned to the card).
    const addExtra = (object, onCartoon, onCard, cardScale) => {
      object.position.copy(onCartoon);
      pivot.add(object);
      if (kitHead.bone) kitHead.bone.attach(object);
      kitHead.extras.push({
        object,
        cartoon: { position: object.position.clone(), quaternion: object.quaternion.clone(), scale: object.scale.clone() },
        card: onCard,
        cardScale,
      });
    };
    if (look.tiara) addExtra(makeTiara(height), at(0, 2.04, 0.14), new THREE.Vector3(0, size * 0.3, 0.34 * s), (size * 0.42) / (height * 0.26));
    if (look.bow) addExtra(makeBow(height, look.bow), at(0.3, 2.14, 0.12), new THREE.Vector3(size * 0.22, size * 0.38, 0.34 * s), (size * 0.34) / (height * 0.24));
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
    actions.sit = use(find(/sit_chair_idle/i) || find(/sit.*idle/i));
    if (!actions.walk) actions.walk = actions.run;
    for (const key of ['idle', 'walk', 'run', 'sit']) {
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

  const state = { phase: Math.random() * 6, moving: 0, cheer: 0, cheerLength: 1, hop: 0, sitting: false, seated: 0 };
  const hasWalk = Boolean(mixer && actions.walk);

  // Shows or hides the cartoon head. Hidden, it still casts its shadow.
  function wearPhotoHead(wearing) {
    kitHead.wearing = wearing;
    for (const mesh of kitHead.meshes) {
      mesh.material.colorWrite = !wearing;
      mesh.material.depthWrite = !wearing;
      if (mesh.userData.cap) mesh.userData.cap.visible = !wearing; // the photo brings its own hair
    }
    for (const extra of kitHead.extras) {
      if (wearing) {
        kitHead.rig.add(extra.object);
        extra.object.position.copy(extra.card);
        extra.object.quaternion.identity();
        extra.object.scale.setScalar(extra.cardScale);
      } else if (kitHead.bone) {
        kitHead.bone.add(extra.object);
        extra.object.position.copy(extra.cartoon.position);
        extra.object.quaternion.copy(extra.cartoon.quaternion);
        extra.object.scale.copy(extra.cartoon.scale);
      }
    }
  }

  async function setFace(saved) {
    if (kitHead) {
      const texture = await headTexture(saved);
      kitHead.card.userData.setTexture(texture);
      wearPhotoHead(Boolean(texture));
      return Boolean(texture);
    }
    const { texture, isPhoto } = await faceTexture(saved);
    face.patch.userData.setTexture(texture);
    face.patch.visible = isPhoto || !face.ownFace;
    // A drawn face needs no boost; a photo is lifted a little so it is not lost in shade.
    face.patch.material.emissiveIntensity = isPhoto ? 0.35 : 0.15;
    return isPhoto;
  }

  // Photo heads are not lit by the scene, so the game dims them a little at night.
  function setShade(color) {
    if (kitHead) kitHead.card.material.color.copy(color);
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

  const parentTurn = new THREE.Quaternion();
  const bonePlace = new THREE.Vector3();

  // Stretch (positive) or squash (negative) for jumps and landings.
  function stretch(amount) {
    if (!isKit) return;
    pivot.scale.set(1 - amount * 0.5, 1 + amount, 1 - amount * 0.5);
  }

  // Sitting down for a ride, or standing up again.
  function sit(on) {
    state.sitting = on;
  }

  function update(dt, speed, camera = null) {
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
      state.seated += ((state.sitting && actions.sit ? 1 : 0) - state.seated) * Math.min(1, dt * 6);
      // Cheering while seated is only half a cheer, so the rider stays on the horse.
      if (state.seated > 0.5) cheering *= 0.55;
      const rest = (1 - cheering) * (1 - state.seated);
      if (actions.sit) actions.sit.setEffectiveWeight(state.seated * (1 - cheering));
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
    if (kitHead && kitHead.wearing) {
      // The photo head rides on the neck and always turns to face the camera.
      root.updateMatrixWorld(true);
      if (kitHead.bone) {
        kitHead.bone.getWorldPosition(bonePlace);
        pivot.worldToLocal(bonePlace);
        kitHead.rig.position.set(
          kitHead.center.x + (bonePlace.x - kitHead.rest.x),
          kitHead.center.y + (bonePlace.y - kitHead.rest.y),
          kitHead.center.z + (bonePlace.z - kitHead.rest.z),
        );
      } else {
        kitHead.rig.position.copy(kitHead.center);
      }
      if (camera) {
        pivot.getWorldQuaternion(parentTurn).invert();
        kitHead.rig.quaternion.copy(parentTurn).multiply(camera.quaternion);
        // Facing away from the camera, the head shows its back, not a face.
        // (A little slack either side of sideways stops it flickering.)
        root.getWorldDirection(facing);
        const toward = facing.x * (camera.position.x - root.position.x) + facing.z * (camera.position.z - root.position.z);
        const far = Math.hypot(camera.position.x - root.position.x, camera.position.z - root.position.z) || 1;
        const turned = toward / far;
        if (turned < -0.3) kitHead.card.userData.showBack(true);
        else if (turned > -0.1) kitHead.card.userData.showBack(false);
      }
    }
  }

  // Change the colour of the outfit and the skirt (pack characters only).
  function setOutfit({ cloth, skirt }) {
    if (!outfit.recolor) return;
    outfit.recolor(cloth);
    if (outfit.skirt && skirt) {
      const fresh = makeSkirt(height, { ...look.skirt, ...skirt });
      outfit.skirt.material.map.dispose();
      outfit.skirt.material.dispose();
      outfit.skirt.material = fresh.material;
      fresh.geometry.dispose();
    }
  }
  return { id, root, height, setFace, setShade, setOutfit, update, cheer, sit, stretch, isModel, isKit };
}
