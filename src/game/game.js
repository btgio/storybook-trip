// The game: a title screen over the castle at night, then the hero walks the
// park with the family following, a camera that stays behind, golden Star
// Keys to find, a wand that throws sparkles, day and night, and fireworks
// over the castle when every key is found.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createAudio } from './audio.js';
import { CART_STOP, COUSIN_SPOT, TREATS, buildCart, makeTreatPopup } from './cart.js';
import { createCoins } from './coins.js';
import { createDino } from './dino.js';
import { adjustFace, faceStore, mediaStore, pickPhoto, pickPhotos } from './faces.js';
import { glowUniforms, makeGlow, makeSparkles } from './glow.js';
import { createInput } from './input.js';
import { createLooks } from './looks.js';
import { LOOKS, makePerson } from './people.js';
import { createParade } from './parade.js';
import { createMemories } from './memories.js';
import { createPet } from './pet.js';
import { createPrologue } from './prologue.js';
import { createRaptors } from './raptors.js';
import { makeBackup, restoreBackup, saveFile } from './backup.js';
import { QUESTS, createBook, createFriends, PAGES } from './friends.js';
import { buildPlayground } from './playground.js';
import { createCarousel } from './rides/carousel.js';
import { createFlyers } from './rides/flyers.js';
import { createKiddie } from './rides/kiddie.js';
import { createGlider } from './rides/glider.js';
import { createGlowWing } from './rides/glowwing.js';
import { createHoney } from './rides/honey.js';
import { createIce } from './rides/ice.js';
import { createJungle } from './rides/jungle.js';
import { createLagoon } from './rides/lagoon.js';
import { createMine } from './rides/mine.js';
import { createSafari } from './rides/safari.js';
import { createTeacups } from './rides/teacups.js';
import { nameArch, starGeometry } from './shapes.js';
import { createFinale } from './finale.js';
import { createCosmic } from './rides/cosmic.js';
import { createGalaxy } from './rides/galaxy.js';
import { createGhostManor } from './rides/ghost.js';
import { createKitchen } from './rides/kitchen.js';
import { createSpaceship } from './rides/spaceship.js';
import { createEverest } from './rides/everest.js';
import { createSmallWorld } from './rides/smallworld.js';
import { createPanFlight } from './rides/peterpan.js';
import { createPirates } from './rides/pirates.js';
import { createSpaceRanger } from './rides/spaceranger.js';
import { createFlume } from './rides/flume.js';
import { createDinosaur } from './rides/dinosaur.js';
import { createTestTrack } from './rides/testtrack.js';
import { createGlowRiver } from './rides/glowriver.js';
import { createSnowmen } from './snowmen.js';
import { createSteamboat } from './steamboat.js';
import { createShop } from './shop.js';
import { styleScene, styleUniforms } from './style.js';
import { createVoices } from './voices.js';
import { loadSlot } from './slots.js';
import { createMonorailTrip } from './monorail-trip.js';
import { createPostcards } from './postcards.js';
import { SHOW_SECONDS, createLagoonShow } from './lagoon-show.js';
import { createRideMap } from './ridemap.js';
import { ANIMAL, EPCOT, HOME, MONORAIL, SHIP, onShip, roundLagoon } from './layout.js';
import { BALL } from './epcot.js';
import { clamp, lerp, smooth, turnToward } from './util.js';
import { BOUNDS, CASTLE, PLAZA, buildWorld } from './world.js';

const MODELS = './models';
const FAMILY = [
  { id: 'marella', name: 'Marella', file: 'hero.glb', height: 1.25, color: '#8fd6f2' },
  { id: 'mama', name: 'Mama', file: 'mama.glb', height: 1.7, color: '#d9566b' },
  { id: 'papa', name: 'Papa', file: 'papa.glb', height: 1.85, color: '#3f9aa0' },
  { id: 'naenae', name: 'Nae Nae', file: 'naenae.glb', height: 0.9, color: '#f58fc0' },
];
// Star Keys, spread over every land of all three parks so there is a reason to explore.
// Each is [x, z] or [x, z, height]: some sit on top of things and take a climb or a bounce to reach.
const KEY_SPOTS = [
  [0, 20], [-21.8, -25.4, 4.2], [14.5, -31, 8.2], // Main Street and the hub
  [-52, -1], [-42.6, 3.4, 4.1], // Adventureland
  [-82, -40], [-61.5, -23.5, 8.2], // Frontierland (over a bouncy mushroom)
  [-35.6, -61.4, 3.3], // Liberty Square
  [-12, -88, 8.2], [44, -110], [21.6, -81.2, 5.1], // Fantasyland
  [48.5, -41.5, 8.2], // Tomorrowland
  [onShip(-6.6).x, onShip(-6.6).z, 1.6 * SHIP.scale + 1.3], // the bow of the pirate ship
  // Epcot (added in build 55; keys are saved by their place in this list, so new ones go on the end)
  [roundLagoon(195, 33).x, roundLagoon(195, 33).z], // across the lagoon, by The American Adventure
  [roundLagoon(75, 41).x, roundLagoon(75, 41).z], // between Norway and China
  [roundLagoon(315, 40).x, roundLagoon(315, 40).z], // between the United Kingdom and Canada
  // Animal Kingdom
  [ANIMAL.lands.dino.x + 6, ANIMAL.lands.dino.z + 6], // DinoLand
  [ANIMAL.lands.glow.x - 5, ANIMAL.lands.glow.z + 7], // Glow-Wing Grove
  [ANIMAL.lands.africa.x + 7, ANIMAL.lands.africa.z - 3], // Africa
];
// Family who stand in the park instead of following: the grandparents wave
// by the entrance and Cousin runs the treat cart on the hub.
const OTHERS = [
  { id: 'anya', name: 'Anya', height: 1.62, color: '#b79cf2', x: -6.6, z: 42.6, yaw: Math.PI / 2 },
  { id: 'peepaw', name: 'Peepaw', height: 1.8, color: '#5fae6a', x: 6.6, z: 42.6, yaw: -Math.PI / 2 },
  { id: 'cousin', name: 'Cousin', height: 1.8, color: '#e8475c', x: COUSIN_SPOT.x, z: COUSIN_SPOT.z, yaw: COUSIN_SPOT.yaw },
];
const WALK_SPEED = 4.8;
const WATER_TONES = ['#ffffff', '#bfe9ff', '#7fd0f5'].map((tone) => new THREE.Color(tone));
const SPARK_TONES = ['#ff5fa2', '#ffb300', '#35c4e8', '#b05cff', '#ff7a3d'].map((tone) => new THREE.Color(tone));
const FIRE_TONES = ['#ff5a7a', '#ffd24a', '#6fd6ff', '#b98cff', '#7dffb0', '#ff9a4a', '#ffffff'].map((tone) => new THREE.Color(tone));

export async function createGame({ canvas, ui, onProgress = () => {} }) {
  // Names a grown-up has changed in the gear panel replace the built-in ones.
  const savedNames = (() => {
    try {
      return JSON.parse(localStorage.getItem('omft.names')) || {};
    } catch {
      return {};
    }
  })();
  for (const member of [...FAMILY, ...OTHERS]) if (typeof savedNames[member.id] === 'string' && savedNames[member.id].trim()) member.name = savedNames[member.id].trim().slice(0, 14);
  const audio = createAudio();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#e3f0f4', 80, 330);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.3, 1200);
  const looks = createLooks(renderer, scene, camera);

  // ---- light: one set for day, blended toward moonlight at night ----
  // Sky light from above, warm light bounced up from the ground, and a warm sun.
  const hemi = new THREE.HemisphereLight('#d8eaff', '#d9c39a', 1.55);
  const sun = new THREE.DirectionalLight('#ffedc6', 3.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 200 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.05;
  const lantern = new THREE.PointLight('#ffd9a0', 0, 16, 1.2); // a warm glow that walks with the family at night
  scene.add(hemi, sun, sun.target, lantern);
  const sunOffset = new THREE.Vector3(36, 46, 18); // from the right and a little behind, so shadows fall across the view
  const DAY = { sky: new THREE.Color('#d8eaff'), ground: new THREE.Color('#d9c39a'), sun: new THREE.Color('#ffedc6'), fog: new THREE.Color('#e3f0f4') };
  const HEAD_NIGHT = new THREE.Color('#c9c4f2');
  const NIGHT = { sky: new THREE.Color('#8f9cff'), ground: new THREE.Color('#4a3f86'), sun: new THREE.Color('#aebfff'), fog: new THREE.Color('#3a2f6e') };

  // ---- drawing quality: full, or a lighter setting for older iPads ----
  // 'auto' watches how smoothly the park runs and switches to light by itself.
  const quality = { choice: localStorage.getItem('omft.quality') || 'auto', light: false, slow: 0, frames: 0, total: 0, settled: false };
  if (!['auto', 'full', 'light'].includes(quality.choice)) quality.choice = 'auto';
  let showQuality = () => {}; // filled in once the grown-ups' panel exists
  function applyQuality() {
    const light = quality.choice === 'light' || (quality.choice === 'auto' && localStorage.getItem('omft.quality.found') === 'light');
    quality.light = light;
    looks.setLight(light);
    const size = light ? 1024 : 2048;
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.mapSize.set(size, size);
      if (sun.shadow.map) {
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
    }
    resize();
  }
  // Called every frame with the real time it took. Two slow five-second
  // stretches in a row while playing switch 'auto' to the lighter setting.
  function watchSpeed(seconds) {
    if (quality.choice !== 'auto' || quality.light || quality.settled || mode.name !== 'play' || seconds > 2) return; // a gap over two seconds is a pause, not a slow frame
    quality.frames += 1;
    quality.total += seconds;
    if (quality.total < 5) return;
    const fps = quality.frames / quality.total;
    quality.fps = fps;
    quality.frames = 0;
    quality.total = 0;
    if (fps < 38) quality.slow += 1;
    else {
      quality.slow = 0;
      quality.checks = (quality.checks || 0) + 1;
      if (quality.checks >= 6) quality.settled = true; // it runs well here: stop watching
    }
    if (quality.slow >= 2) {
      localStorage.setItem('omft.quality.found', 'light');
      applyQuality();
      showQuality();
    }
  }

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, quality.light ? 1.25 : looks.fancy ? 1.5 : 2);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    looks.setSize(width, height, ratio);
    camera.aspect = width / height;
    // A tall, narrow screen needs a wider view to keep the family in frame.
    camera.fov = camera.aspect < 1 ? 68 : 50;
    camera.updateProjectionMatrix();
    // Lets glowing points be sized in metres.
    glowUniforms.scale.value = (height * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360));
  }
  window.addEventListener('resize', resize);
  resize();

  // ---- world ----
  const loader = new GLTFLoader();
  onProgress('Building the park…');
  const world = await buildWorld(scene, loader, MODELS);

  // ---- family ----
  onProgress('Waking the family…');
  const kits = new Map();
  const loadKit = (name) => {
    if (!kits.has(name)) kits.set(name, loadSlot(loader, `${MODELS}/kit/chars/${name}.glb`));
    return kits.get(name);
  };
  const people = [];
  for (const member of FAMILY) {
    const gltf = await loadSlot(loader, `${MODELS}/${member.file}`);
    const look = LOOKS[member.id];
    const kit = gltf ? null : await loadKit(look.kit);
    const person = await makePerson({ ...member, gltf, kit, look });
    person.name = member.name;
    await person.setFace(await faceStore.get(member.id));
    scene.add(person.root);
    people.push(person);
  }
  const others = [];
  for (const member of OTHERS) {
    const look = LOOKS[member.id];
    const person = await makePerson({ ...member, kit: await loadKit(look.kit), look });
    person.name = member.name;
    await person.setFace(await faceStore.get(member.id));
    person.root.position.set(member.x, 0, member.z);
    person.root.rotation.y = member.yaw;
    person.home = member.yaw;
    person.wave = Math.random() * 3;
    scene.add(person.root);
    world.colliders.push({ x: member.x, z: member.z, r: 0.6 });
    others.push(person);
  }
  const everyone = [...people, ...others];
  buildCart(scene, world.colliders);
  const treatPopup = makeTreatPopup(scene);
  const treats = new Set(JSON.parse(localStorage.getItem('omft.treats') || '[]'));
  const hero = people[0];
  const start = { x: 0, z: 44 };
  people.forEach((person, i) => {
    person.root.position.set(start.x + (i % 2 ? 0.9 : -0.9) * (i > 0 ? 1 : 0), 0, start.z + i * 1.5);
    person.root.rotation.y = Math.PI;
    person.heading = Math.PI;
  });
  const trail = [];
  for (let i = 0; i < 60; i += 1) trail.push({ x: start.x, z: start.z + i * 0.2, y: 0 });

  // ---- things to jump on and collect, and the T-Rex ----
  onProgress('Scattering coins…');
  const play = buildPlayground(scene, world);
  const coins = createCoins(scene, play.coinSpots);
  let coinTotal = Number(localStorage.getItem('omft.coins') || 0);
  const dino = await createDino(scene, loader, MODELS);
  const dinoBlock = { x: 0, z: 0, r: 0 }; // keeps walkers from passing through her while she waits
  if (dino) {
    Object.assign(dinoBlock, { x: dino.root.position.x, z: dino.root.position.z, r: 1.9 });
    world.colliders.push(dinoBlock);
  }
  const pet = await createPet(scene, loader, MODELS);
  const raptors = await createRaptors(scene, loader, MODELS, FAMILY.slice(1));
  let trailTones = SPARK_TONES;
  const rider = { on: false };
  // Jumping: feet height, upward speed, and what makes a jump feel fair.
  const air = { y: 0, vy: 0, grounded: true, coyote: 0, jumps: 0, buffer: 0, squash: 0 };

  // ---- Star Keys ----
  const found = new Set(JSON.parse(localStorage.getItem('omft.keys') || '[]'));
  const keyGeo = starGeometry();
  const keyMat = new THREE.MeshPhongMaterial({ color: '#ffd24a', emissive: '#f2a81d', emissiveIntensity: 0.6, shininess: 90, specular: '#fff6c9' });
  const keyGlow = makeGlow(KEY_SPOTS.length, { twinkle: 0.4, speed: 3, strength: 0.5 });
  const keys = KEY_SPOTS.map(([x, z, y = 1.15], index) => {
    const mesh = new THREE.Mesh(keyGeo, keyMat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.visible = !found.has(index);
    scene.add(mesh);
    keyGlow.position.setXYZ(index, x, y, z);
    keyGlow.color.setXYZ(index, 1, 0.8, 0.3);
    keyGlow.size.setX(index, mesh.visible ? 3.2 : 0);
    keyGlow.phase.setX(index, index * 0.21);
    return { index, mesh, x, y, z, pop: 0, sparkle: 0 };
  });
  scene.add(keyGlow.points);

  // ---- sparkles and fireworks ----
  const sparkles = makeSparkles(420, { solid: true });
  const fire = makeSparkles(1800, { strength: 1.5 });
  scene.add(sparkles.points, fire.points);
  const rockets = [];
  let showUntil = 0;
  let nextRocket = 0;
  let showArmed = false;
  let showRestore = null; // the sky to go back to after a show bought in the prize shop
  // During a fireworks show the castle is washed in colour and searchlights sweep the sky.
  const castleShow = { level: 0, wash: makeGlow(14, { strength: 0 }), beams: [] };
  {
    const spots = [[0, 9, 7], [-9, 7, 6], [9, 7, 6], [-16, 6, 4], [16, 6, 4], [0, 19, 3], [-7, 15, 3], [7, 15, 3], [0, 28, 1], [-13, 12, 2], [13, 12, 2], [0, 4, 9], [-5, 23, 2], [5, 23, 2]];
    spots.forEach(([x, y, z], i) => {
      castleShow.wash.position.setXYZ(i, CASTLE.x + x, y, CASTLE.z + z);
      castleShow.wash.size.setX(i, 15 - y * 0.2);
      castleShow.wash.phase.setX(i, i * 0.13);
    });
    scene.add(castleShow.wash.points);
    const beamGeo = new THREE.ConeGeometry(4.5, 80, 18, 1, true);
    beamGeo.rotateX(Math.PI);
    beamGeo.translate(0, 40, 0);
    for (const [x, tone, phase] of [[-22, '#ff7ac8', 0], [-9, '#7ad0ff', 1.7], [9, '#ffe07a', 3.1], [22, '#b98cff', 4.4]]) {
      const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: tone, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      beam.position.set(CASTLE.x + x, 0, CASTLE.z - 8);
      beam.visible = false;
      beam.renderOrder = 4;
      scene.add(beam);
      castleShow.beams.push({ beam, phase });
    }
  }
  const WASH = [new THREE.Color('#ff5fb0'), new THREE.Color('#5fb4ff'), new THREE.Color('#ffd25f'), new THREE.Color('#a77bff')];
  const washTone = new THREE.Color();

  function burst(x, y, z, count, { speed = 3, size = 0.36, span = 0.9, up = 1.5, color = null } = {}) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const b = Math.acos(2 * Math.random() - 1);
      const s = speed * (0.4 + Math.random() * 0.6);
      sparkles.emit(x, y, z, {
        vx: Math.sin(b) * Math.cos(a) * s,
        vy: Math.cos(b) * s + up,
        vz: Math.sin(b) * Math.sin(a) * s,
        color: color || SPARK_TONES[i % SPARK_TONES.length],
        span: span * (0.6 + Math.random() * 0.6),
        size: size * (0.7 + Math.random() * 0.6),
        drag: 2.2,
        gravity: 2.4,
      });
    }
  }

  // Fireworks go up over whichever park she is in: the castle, Epcot's lagoon, or the great rock.
  function launchRocket(sound = true) {
    let x = CASTLE.x + (Math.random() - 0.5) * 64;
    let z = CASTLE.z + (Math.random() - 0.5) * 14;
    let y = 14;
    if (activeBounds === EPCOT.box) {
      x = EPCOT.x + (Math.random() - 0.5) * 40;
      z = EPCOT.z + 6 + (Math.random() - 0.5) * 24;
      y = 1;
    } else if (activeBounds === ANIMAL.box) {
      x = ANIMAL.x + (Math.random() - 0.5) * 40;
      z = ANIMAL.z - 8 + (Math.random() - 0.5) * 14;
      y = 10;
    }
    const top = activeBounds === EPCOT.box ? 24 + Math.random() * 12 : 40 + Math.random() * 22; // lower over the lagoon, to fit the view
    rockets.push({ x, y, z, top, speed: 52 + Math.random() * 8, tone: FIRE_TONES[Math.floor(Math.random() * FIRE_TONES.length)], sound });
    if (sound) audio.whoosh();
  }

  function explode(rocket) {
    const second = FIRE_TONES[Math.floor(Math.random() * FIRE_TONES.length)];
    const count = 110;
    const power = 13 + Math.random() * 6;
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const b = Math.acos(2 * Math.random() - 1);
      const inner = i % 3 === 0;
      const s = power * (inner ? 0.5 : 0.92 + Math.random() * 0.16);
      fire.emit(rocket.x, rocket.y, rocket.z, {
        vx: Math.sin(b) * Math.cos(a) * s,
        vy: Math.cos(b) * s,
        vz: Math.sin(b) * Math.sin(a) * s,
        color: inner ? second : rocket.tone,
        span: 1.5 + Math.random() * 0.7,
        size: inner ? 2.1 : 2.7,
        drag: 1.5,
        gravity: 2.6,
      });
    }
    if (rocket.sound) audio.boom();
  }

  // ---- HUD ----
  const hud = document.createElement('div');
  hud.className = 'hud hidden';
  hud.innerHTML = `
    <div class="pill keys"><span class="star">★</span><span class="count"></span></div>
    <button class="pill coins" aria-label="Prize shop"><span class="coin"></span><span class="n"></span><span class="bag">🛍️</span></button>
    <div class="pill stamps"><span class="ticket">🎟</span><span class="rides"></span></div>
    <button class="pill book" aria-label="Autograph book"><span class="ticket">📖</span><span class="n"></span></button>
    <div class="pill snow"><span class="ticket">⛄</span><span class="n"></span></div>
    <div class="pill quest"></div>
    <button class="jump" aria-label="Jump"><span>⬆</span></button>
    <button class="board"></button>
    <div class="score"></div>
    <div class="buttons">
      <button class="round sky" aria-label="Day or night"></button>
      <button class="round mute" aria-label="Sound"></button>
      <button class="round gear" aria-label="For grown-ups">⚙</button>
    </div>
    <button class="wand" aria-label="Magic wand"><span>✨</span></button>
    <div class="toast"></div>`;
  ui.appendChild(hud);
  // The camera button and the postcard album. Where she is goes on the postcard.
  const postcards = createPostcards({
    ui,
    hud,
    renderer,
    audio,
    toast: (words, seconds) => toast(words, seconds),
    where: () => {
      if (riding.ride) return riding.ride.name;
      if (activeBounds === EPCOT.box) return 'Epcot';
      if (activeBounds === ANIMAL.box) return 'Animal Kingdom';
      if (activeBounds === BOUNDS) return 'Magic Kingdom';
      return 'Our Magical Family Trip';
    },
  });
  const countEl = hud.querySelector('.count');
  const toastEl = hud.querySelector('.toast');
  const muteEl = hud.querySelector('.mute');
  const skyEl = hud.querySelector('.sky');
  const showCount = () => {
    countEl.textContent = `${found.size} / ${keys.length}`;
  };
  const showMute = () => {
    muteEl.textContent = audio.isMuted() ? '\u{1F507}' : '\u{1F50A}';
  };
  // ---- rides ----
  // Everything a ride builds goes into a group for its park, so that only the park she is in
  // is drawn and kept moving. (A ride only ever calls scene.add.)
  const parkGroups = { park: new THREE.Group(), epcot: new THREE.Group(), animal: new THREE.Group() };
  const into = {};
  for (const [name, group] of Object.entries(parkGroups)) {
    scene.add(group);
    into[name] = { add: (...objects) => group.add(...objects) };
  }
  const rides = [createCarousel({ scene: into.park, world }), createFlyers({ scene: into.park, world }), createTeacups({ scene: into.park, world }), createKiddie({ scene: into.park, world }), createLagoon({ scene: into.park, world }), createMine({ scene: into.park, world }), createJungle({ scene: into.park, world, loader, models: MODELS }), createGlider({ scene: into.epcot }), createIce({ scene: into.epcot, world }), createSafari({ scene: into.animal, world, say: (words, seconds) => toast(words, seconds) }), createGlowWing({ scene: into.animal }), createGalaxy({ scene: into.park, world }), createHoney({ scene: into.park, world }), createCosmic({ scene: into.epcot, world }), createGhostManor({ scene: into.park, world }), createKitchen({ scene: into.epcot, world }), createSpaceship({ scene: into.epcot, world, say: (words, seconds) => toast(words, seconds) }), createEverest({ scene: into.animal, world }), createSmallWorld({ scene: into.park, world }), createPanFlight({ scene: into.park, world }), createPirates({ scene: into.park, world }), createSpaceRanger({ scene: into.park, world }), createFlume({ scene: into.park, world }), createDinosaur({ scene: into.animal, world, loader, models: MODELS }), createTestTrack({ scene: into.epcot, world }), createGlowRiver({ scene: into.animal, world })];
  // Epcot's lagoon show (a globe, fountains and fireworks at night).
  const lagoonShow = createLagoonShow({ scene: into.epcot, sparkles });
  const RIDE_PARK = new Map();
  rides.forEach((ride) => RIDE_PARK.set(ride, { glider: 'epcot', ice: 'epcot', cosmic: 'epcot', kitchen: 'epcot', spaceship: 'epcot', testtrack: 'epcot', safari: 'animal', glowwing: 'animal', everest: 'animal', dinosaur: 'animal', glowriver: 'animal' }[ride.id] || 'park'));
  const stamps = JSON.parse(localStorage.getItem('omft.rides') || '{}');
  const ridesEl = hud.querySelector('.rides');
  const boardEl = hud.querySelector('.board');
  // A button that only ends something (the lagoon show) is drawn smaller, out of the way of the view.
  new MutationObserver(() => boardEl.classList.toggle('mini', boardEl.textContent.startsWith('✕'))).observe(boardEl, { childList: true, characterData: true, subtree: true });
  const showStamps = () => {
    const total = Object.values(stamps).reduce((sum, n) => sum + n, 0);
    // How many different rides she has been on, out of all of them.
    const tried = rides.filter((ride) => stamps[ride.id]).length;
    ridesEl.textContent = `${tried} / ${rides.length}`;
    hud.querySelector('.stamps').style.display = total ? '' : 'none';
  };
  const scoreEl = hud.querySelector('.score');
  const riding = { ride: null, since: 0, near: null, tap: false, shown: '' };
  const coinEl = hud.querySelector('.coins .n');
  const showCoins = () => {
    coinEl.textContent = String(coinTotal);
  };
  let shopHint = localStorage.getItem('omft.shopHint') === '1';
  const addCoins = (n) => {
    coinTotal += n;
    if (!shopHint && n > 0 && coinTotal >= 25) {
      shopHint = true;
      localStorage.setItem('omft.shopHint', '1');
      setTimeout(() => toast('Tap your coins to visit the prize shop!  🛍️', 5), 1200);
    }
    localStorage.setItem('omft.coins', String(coinTotal));
    showCoins();
    hud.querySelector('.coins').classList.remove('pop');
    void coinEl.offsetWidth;
    hud.querySelector('.coins').classList.add('pop');
  };
  showCoins();
  showStamps();
  showCount();
  showMute();
  let toastTimer = 0;
  const toast = (text, seconds = 3) => {
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), seconds * 1000);
  };
  muteEl.addEventListener('click', () => {
    audio.unlock();
    audio.setMuted(!audio.isMuted());
    showMute();
  });

  // ---- day and night ----
  const sky = { level: 1, target: 1 }; // the title screen is at night
  const showSky = () => {
    skyEl.textContent = sky.target > 0.5 ? '☀️' : '🌙';
  };
  const tint = new THREE.Color();
  const RIM_DAY = new THREE.Color('#fff0d2');
  const RIM_NIGHT = new THREE.Color('#9db4ff');
  function applyNight(k) {
    hemi.color.copy(tint.copy(DAY.sky).lerp(NIGHT.sky, k));
    hemi.groundColor.copy(tint.copy(DAY.ground).lerp(NIGHT.ground, k));
    hemi.intensity = lerp(1.55, 1.15, k);
    sun.color.copy(tint.copy(DAY.sun).lerp(NIGHT.sun, k));
    sun.intensity = lerp(3.5, 0.75, k);
    scene.fog.color.copy(tint.copy(DAY.fog).lerp(NIGHT.fog, k));
    lantern.intensity = k * 7;
    lantern.visible = k > 0.003;
    // The rim of light on everything: warm sun by day, cool moon by night.
    styleUniforms.uRim.value.copy(tint.copy(RIM_DAY).lerp(RIM_NIGHT, k));
    styleUniforms.uRimStrength.value = lerp(0.3, 0.42, k);
    keyGlow.setStrength(lerp(0.45, 1.0, k));
    // Photo heads are stickers, not lit shapes; dim and cool them a touch after dark.
    tint.set('#ffffff').lerp(HEAD_NIGHT, k);
    for (const person of everyone) person.setShade(tint);
    world.setNight(k);
    looks.setNight(k);
  }
  applyNight(sky.level);
  skyEl.addEventListener('click', () => {
    audio.unlock();
    sky.target = sky.target > 0.5 ? 0 : 1;
    showSky();
    audio.sparkle();
    toast(sky.target > 0.5 ? 'The stars come out…' : 'Good morning!', 2.2);
  });

  // ---- the wand ----
  let wandReady = 0;
  let time = 0;
  let wandTapped = false; // true for the one frame after the wand is waved in the park
  hud.querySelector('.wand').addEventListener('click', () => {
    audio.unlock();
    if (time < wandReady) return;
    wandTapped = !riding.ride;
    if (riding.ride) {
      // On a ride the wand is the ride's button.
      wandReady = time + 0.25;
      riding.tap = true;
      hero.cheer();
      return;
    }
    const hp = hero.root.position;
    if (rider.on) {
      // On the T-Rex the wand is her roar, which bursts every crate nearby.
      wandReady = time + 1.2;
      dino.roar();
      audio.roar();
      burst(hp.x, 3.4, hp.z, 30, { speed: 6, size: 0.4, span: 0.8 });
      smashNear(hp.x, hp.z, 7.5);
      return;
    }
    wandReady = time + 0.7;
    hero.cheer();
    audio.sparkle();
    burst(hp.x, hero.height * 0.9, hp.z, 46, { speed: 4.2, size: 0.42, span: 1.2, up: 2.4 });
    launchRocket();
    if (lagoonShow.active()) lagoonShow.splash(); // more fountains during the lagoon show
  });

  // ---- the prize shop: what coins are for ----
  const shop = createShop(ui, {
    coins: () => coinTotal,
    spend: (n) => addCoins(-n),
    hasPet: Boolean(pet),
    celebrate: () => {
      audio.treasure();
      hero.cheer();
    },
    apply: (kind, item) => {
      if (kind === 'gown') hero.setOutfit(item);
      if (kind === 'trail') trailTones = item.tones.map((tone) => new THREE.Color(tone));
      if (kind === 'pet' && pet) {
        pet.root.visible = Boolean(item);
        if (item) {
          const hp = hero.root.position;
          pet.root.position.set(hp.x - Math.sin(hero.heading) * 2.4 + 1, air.y, hp.z - Math.cos(hero.heading) * 2.4);
          pet.hop();
        }
      }
    },
    startParade: () => startParade(true),
    paradeOn: () => parade.isOn(),
    launchShow: () => {
      // The sky goes dark for the show and comes back to how it was afterwards.
      audio.unlock();
      if (showRestore === null) showRestore = sky.target;
      sky.target = 1;
      showUntil = time + 20;
      nextRocket = time + 1.2;
      toast('Fireworks!', 2);
    },
  });
  {
    // Put back what she had on last time.
    const saved = shop.saved();
    if (saved.gown.price > 0) hero.setOutfit(saved.gown);
    if (saved.trail.price > 0) trailTones = saved.trail.tones.map((tone) => new THREE.Color(tone));
    if (saved.pet && pet) {
      pet.root.visible = true;
      pet.root.position.set(start.x + 1.6, 0, start.z + 5);
    }
  }
  hud.querySelector('.coins').addEventListener('click', () => {
    if (mode.name !== 'play' || riding.ride) return;
    audio.unlock();
    shop.open();
  });

  const voices = createVoices({ isMuted: () => audio.isMuted() });

  // ---- memory easels: real trip photos beside the paths ----
  const memories = await createMemories({
    scene,
    ui,
    blocked: (x, z, r) => world.colliders.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + r),
    addSolid: (spot) => {
      if (!spot.block) {
        spot.block = { x: spot.x, z: spot.z, r: 0.7 };
        world.colliders.push(spot.block);
      }
    },
    onFirstLook: (index, found, total) => {
      addCoins(3);
      audio.treasure();
      if (found >= total && total > 1) {
        setTimeout(() => {
          addCoins(20);
          audio.fanfare();
          toast(`You found all ${total} photos!  +20 coins`, 5);
        }, 1800);
      } else {
        toast(`A photo from the trip!  ${found} of ${total} found`, 4);
      }
    },
  });

  // ---- grown-ups' panel: family faces ----
  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.innerHTML = `
    <div class="sheet">
      <h2>For grown-ups: faces and voices</h2>
      <p>Pick a photo for each person, then fit the whole head inside the outline. A clear, front-on photo works best. Photos stay on this iPad and are never sent anywhere.</p>
      <div class="voicehint">🎙 records up to six seconds of that person's real voice, kept only on this iPad. Ideas: Anya and Peepaw say goodbye (it plays at the hug in the story), Mama and Papa cheer "Great job!" (after a ride), Cousin says hello (at his cart), and a giggle from her sister (on the flight).</div>
      <div class="rows"></div>
      <div class="drawing backup">
        <span class="label">Backup</span>
        <button class="wide save-backup">Save a backup file</button>
        <button class="wide load-backup">Restore from a file</button>
        <span class="now backup-now">A backup holds the faces, voices, trip photos and her progress (not the story video, which can be very large). Keep it somewhere safe in case the iPad is replaced.</span>
      </div>
      <div class="drawing check">
        <span class="label">Check</span>
        <button class="wide run-check">Check this iPad</button>
        <span class="now check-now">Lists what is set up on this iPad and what is still missing, before it is wrapped.</span>
        <ul class="check-list"></ul>
      </div>
      <div class="drawing tripphotos">
        <span class="label">Trip photos</span>
        <button class="wide add-photos">Add photos</button>
        <button class="wide clear-photos">Remove all</button>
        <span class="now photos-now"></span>
      </div>
      <div class="drawing storyvideo">
        <span class="label">Story video</span>
        <button class="wide choose-video">Choose video</button>
        <button class="wide remove-video">No video</button>
        <span class="now video-now"></span>
      </div>
      <div class="drawing volume">
        <span class="label">Volume</span>
        <button class="wide vol" data-v="quiet">Quiet</button>
        <button class="wide vol" data-v="medium">Medium</button>
        <button class="wide vol" data-v="loud">Loud</button>
        <span class="now">Music and sounds. The 🔊 button in the park turns everything off and on.</span>
      </div>
      <div class="drawing">
        <span class="label">Drawing</span>
        <button class="wide pick" data-q="auto">Auto</button>
        <button class="wide pick" data-q="full">Full</button>
        <button class="wide pick" data-q="light">Light</button>
        <span class="now quality-now"></span>
      </div>
      <div class="foot">
        <button class="wide reset">Hide the Star Keys again</button>
        <button class="wide close">Done</button>
      </div>
    </div>`;
  ui.appendChild(panel);
  const rows = panel.querySelector('.rows');
  const reason = (error) => (error && error.message ? String(error.message).slice(0, 80) : 'unknown');
  for (const person of everyone) {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = `<span class="who"></span><button class="wide choose">Choose photo</button><button class="wide remove">No photo</button><span class="voice"><button class="round rec" aria-label="Record voice">🎙</button><button class="round hear" aria-label="Play voice">▶</button><button class="round unvoice" aria-label="Remove voice">✕</button></span>`;
    // The name can be changed: it is used in the story, the book and the messages.
    {
      const who = row.querySelector('.who');
      who.innerHTML = '<input type="text" maxlength="14" aria-label="Name">';
      const input = who.querySelector('input');
      input.value = person.name;
      input.addEventListener('change', () => {
        const name = input.value.trim().slice(0, 14);
        if (!name) {
          input.value = person.name;
          return;
        }
        savedNames[person.id] = name;
        localStorage.setItem('omft.names', JSON.stringify(savedNames));
        toast(`${name} it is. The new name shows everywhere the next time the game is opened.`, 5);
      });
    }
    // A few seconds of this person's real voice (not for Marella herself: she is the player).
    {
      const box = row.querySelector('.voice');
      const rec = box.querySelector('.rec');
      const hear = box.querySelector('.hear');
      const drop = box.querySelector('.unvoice');
      if (person.id === 'marella' || !voices.supported) box.classList.add('none');
      const show = async () => {
        const has = await voices.has(person.id);
        hear.disabled = !has;
        drop.disabled = !has;
        rec.textContent = '🎙';
        rec.classList.remove('live');
      };
      rec.addEventListener('click', async () => {
        if (voices.isRecording()) {
          voices.stop();
          return;
        }
        audio.unlock();
        try {
          await voices.record(person.id, (left) => {
            rec.textContent = `⏹ ${left}`;
            rec.classList.add('live');
          });
          await show();
          voices.play(person.id);
        } catch (error) {
          await show();
          toast(`The microphone could not be used (${reason(error)}). Check that this app is allowed to use it in Settings.`, 8);
        }
      });
      hear.addEventListener('click', () => voices.play(person.id));
      drop.addEventListener('click', async () => {
        await voices.remove(person.id);
        await show();
      });
      show();
    }
    row.querySelector('.choose').addEventListener('click', async () => {
      const file = await pickPhoto();
      if (!file) return;
      let face = null;
      try {
        face = await adjustFace(file, ui, person.name);
      } catch (error) {
        toast(`That photo would not open. Try another one. (${reason(error)})`, 7);
        return;
      }
      if (!face) return;
      try {
        await person.setFace(face);
        if (person.id === 'cousin') snowmen.setFace(face);
      } catch (error) {
        toast(`That photo could not be shown. (${reason(error)})`, 7);
        return;
      }
      try {
        await faceStore.set(person.id, face);
        toast(`${person.name} is in the game!`);
      } catch (error) {
        toast(`Showing it now, but it could not be saved. (${reason(error)})`, 7);
      }
    });
    row.querySelector('.remove').addEventListener('click', async () => {
      await faceStore.remove(person.id);
      await person.setFace(null);
      if (person.id === 'cousin') snowmen.setFace(null);
    });
    rows.appendChild(row);
  }
  // A backup file to keep, and to restore from.
  {
    const now = panel.querySelector('.backup-now');
    const ids = [...FAMILY, ...OTHERS].map((member) => member.id);
    panel.querySelector('.save-backup').addEventListener('click', async () => {
      now.textContent = 'Making the backup…';
      try {
        const file = await makeBackup(ids);
        const how = await saveFile(file);
        now.textContent = how === 'cancelled' ? 'No backup was saved.' : `Backup made (${(file.size / 1048576).toFixed(1)} MB): ${file.name}. Keep it in Files or send it to yourself.`;
      } catch (error) {
        now.textContent = `The backup could not be made (${reason(error)}).`;
      }
    });
    panel.querySelector('.load-backup').addEventListener('click', async () => {
      const file = await pickPhoto('application/json,.json');
      if (!file) return;
      try {
        const done = await restoreBackup(file);
        now.textContent = `Restored ${done.faces} faces, ${done.voices} voices and ${done.photos} photos. The game will now reopen.`;
        setTimeout(() => window.location.reload(), 2200);
      } catch (error) {
        now.textContent = `That file could not be used (${reason(error)}).`;
      }
    });
  }
  // Real photos from the trip, shown on easels beside the paths for her to find.
  {
    const now = panel.querySelector('.photos-now');
    const show = () => {
      const n = memories.count();
      now.textContent = n ? `${n} photo${n === 1 ? ' is' : 's are'} on easels beside the paths (room for ${memories.capacity()}). She has found ${memories.found()}.` : `No trip photos yet. Add up to ${memories.capacity()}: each one stands on an easel beside a path for her to find. They stay on this iPad.`;
    };
    panel.querySelector('.add-photos').addEventListener('click', async () => {
      const files = await pickPhotos();
      if (!files.length) return;
      now.textContent = 'Adding the photos…';
      const kept = await memories.add(files);
      show();
      if (kept < files.length) toast(`${kept} of ${files.length} photos were added (there is room for ${memories.capacity()}).`, 6);
    });
    panel.querySelector('.clear-photos').addEventListener('click', async () => {
      await memories.clear();
      show();
    });
    hud.querySelector('.gear').addEventListener('click', show);
    show();
  }
  // The "best day" video that plays when she opens the hotel room door in the story.
  {
    const now = panel.querySelector('.video-now');
    const show = async () => {
      const blob = await mediaStore.get('bestday');
      now.textContent = blob ? `A video is saved on this iPad (${(blob.size / 1048576).toFixed(1)} MB). It plays when she opens her hotel room door in the story.` : 'No video yet. Choose the one where she says it was the best day of her life. It stays on this iPad and is never sent anywhere.';
    };
    panel.querySelector('.choose-video').addEventListener('click', async () => {
      const file = await pickPhoto('video/*');
      if (!file) return;
      now.textContent = 'Saving the video…';
      try {
        await mediaStore.set('bestday', file);
        await show();
      } catch (error) {
        now.textContent = `That video could not be saved (${error && error.message ? String(error.message).slice(0, 80) : 'unknown'}). A shorter one may work.`;
      }
    });
    panel.querySelector('.remove-video').addEventListener('click', async () => {
      await mediaStore.remove('bestday');
      await show();
    });
    show();
  }
  showQuality = () => {
    panel.querySelectorAll('.drawing .pick').forEach((button) => button.classList.toggle('on', button.dataset.q === quality.choice));
    panel.querySelector('.quality-now').textContent = quality.choice === 'auto' ? (quality.light ? 'Auto chose Light: this iPad runs smoother without the glow.' : 'Auto is using Full.') : quality.choice === 'light' ? 'Lighter drawing: no glow, softer shadows, smoother on older iPads.' : 'Full drawing with glow.';
  };
  // ---- the self-check: what is set up on this iPad, and what is missing ----
  panel.querySelector('.run-check').addEventListener('click', async () => {
    const list = panel.querySelector('.check-list');
    list.innerHTML = '<li class="wait">Checking…</li>';
    const lines = []; // [state, words]: 'ok', 'todo' (something to do) or 'note'
    const everyone = [...FAMILY, ...OTHERS];
    try {
      const installed = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
      lines.push(installed ? ['ok', 'Installed on the Home Screen.'] : ['todo', 'Not on the Home Screen yet. In Safari tap Share, then "Add to Home Screen", and add the photos in that copy: it keeps its own.']);
      const offline = Boolean(navigator.serviceWorker && navigator.serviceWorker.controller);
      lines.push(offline ? ['ok', 'Saved for playing with no internet.'] : ['todo', 'Not saved for offline yet. Stay online for a minute, then close and reopen the game.']);
      if (navigator.storage && navigator.storage.persisted) {
        const kept = await navigator.storage.persisted();
        if (!kept && !installed) lines.push(['note', 'iPadOS may clear a web page\'s saved photos after weeks without use. The Home Screen copy is not cleared that way.']);
      }
      const missing = [];
      for (const member of everyone) if (!(await faceStore.get(member.id))) missing.push(member.name);
      lines.push(missing.length ? ['todo', `No photo yet for: ${missing.join(', ')}.`] : ['ok', `All ${everyone.length} faces have a photo.`]);
      let spoken = 0;
      for (const member of everyone) if (await voices.has(member.id)) spoken += 1;
      lines.push(spoken ? ['ok', `${spoken} of ${everyone.length} voices recorded.`] : ['note', voices.supported ? 'No voices recorded (optional).' : 'This iPad cannot record voices here (optional).']);
      lines.push((await mediaStore.get('bestday')) ? ['ok', 'The story video is chosen.'] : ['todo', 'No story video yet: the hotel door opens on a card instead.']);
      lines.push(memories.count() ? ['ok', `${memories.count()} trip photos on easels.`] : ['note', 'No trip photos added (optional).']);
      const fps = quality.fps;
      if (!fps) lines.push(['note', 'Speed: play for ten seconds, then check again.']);
      else if (fps >= 40) lines.push(['ok', `Runs smoothly (about ${Math.round(fps)} pictures a second).`]);
      else if (quality.light) lines.push([fps >= 24 ? 'ok' : 'note', `About ${Math.round(fps)} pictures a second on the lighter drawing setting.`]);
      else lines.push(['todo', `About ${Math.round(fps)} pictures a second: set Drawing to Light for a smoother game.`]);
      lines.push(['note', `Sound is ${audio.isMuted() ? 'switched off (the 🔊 button in the park)' : `on, volume ${audio.volume()}`}.`]);
    } catch (error) {
      lines.push(['todo', 'The check could not read this iPad\'s saved data. Close the game fully and open it again.']);
    }
    list.innerHTML = '';
    for (const [state, words] of lines) {
      const item = document.createElement('li');
      item.className = state;
      item.textContent = words;
      list.appendChild(item);
    }
    const todo = lines.filter(([state]) => state === 'todo').length;
    panel.querySelector('.check-now').textContent = todo ? `${todo} thing${todo === 1 ? '' : 's'} still to do:` : 'Everything is in place.';
  });
  const showVolume = () => panel.querySelectorAll('.volume .vol').forEach((button) => button.classList.toggle('on', button.dataset.v === audio.volume()));
  showVolume();
  panel.querySelectorAll('.volume .vol').forEach((button) => {
    button.addEventListener('click', () => {
      audio.unlock();
      audio.setVolume(button.dataset.v);
      showVolume();
      audio.chime(2); // so the grown-up hears how loud that is
    });
  });
  panel.querySelectorAll('.drawing .pick').forEach((button) => {
    button.addEventListener('click', () => {
      quality.choice = button.dataset.q;
      localStorage.setItem('omft.quality', quality.choice);
      if (quality.choice === 'auto') {
        // Start measuring again from scratch.
        localStorage.removeItem('omft.quality.found');
        Object.assign(quality, { slow: 0, frames: 0, total: 0, settled: false, checks: 0 });
      }
      applyQuality();
      showQuality();
    });
  });
  applyQuality();
  showQuality();
  hud.querySelector('.gear').addEventListener('click', () => panel.classList.add('open'));
  panel.querySelector('.close').addEventListener('click', () => panel.classList.remove('open'));
  panel.querySelector('.reset').addEventListener('click', () => {
    found.clear();
    localStorage.setItem('omft.keys', '[]');
    keys.forEach((key) => {
      key.mesh.visible = true;
      key.mesh.scale.setScalar(1);
      key.pop = 0;
      keyGlow.size.setX(key.index, 3.2);
    });
    keyGlow.size.needsUpdate = true;
    showCount();
    panel.classList.remove('open');
  });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  // ---- getting on and off rides ----
  // A ride can ask for night while it runs; the sky goes back to how it was afterwards.
  let rideSky = null;
  const rideContext = {
    people,
    hero,
    audio,
    burst,
    move: { x: 0, y: 0 },
    tap: false,
    night(on) {
      if (on && rideSky === null) {
        rideSky = sky.target;
        sky.target = 1;
      } else if (!on && rideSky !== null) {
        sky.target = rideSky;
        rideSky = null;
      }
    },
  };

  // ---- rides with levels: a picker on the way in, a medal on the way out ----
  const MEDAL_ICONS = ['☆', '🥉', '🥈', '🥇'];
  const levelPanel = document.createElement('div');
  levelPanel.className = 'panel levels';
  levelPanel.innerHTML = '<div class="sheet"><h2></h2><div class="note">Every ride wins a medal. A medal opens the next level.</div><div class="tiles"></div><div class="foot"><button class="wide close">Not now</button></div></div>';
  ui.appendChild(levelPanel);
  levelPanel.querySelector('.close').addEventListener('click', () => levelPanel.classList.remove('open'));
  function chooseLevel(ride) {
    if (mode.name !== 'play' || riding.ride || rider.on) return;
    audio.unlock();
    levelPanel.querySelector('h2').textContent = `${ride.icon} ${ride.name}`;
    const tiles = levelPanel.querySelector('.tiles');
    tiles.textContent = '';
    ride.levels().forEach((level, i) => {
      const button = document.createElement('button');
      button.className = 'tile level';
      button.classList.toggle('locked', level.locked);
      button.innerHTML = `<span class="art">${level.locked ? '🔒' : level.icon}</span><span class="name">Level ${i + 1}<br>${level.name}</span><span class="tag">${level.locked ? `Win a medal on level ${i}` : `${MEDAL_ICONS[level.medal]} ${level.medal ? 'Best so far' : 'New!'}`}</span>`;
      button.addEventListener('click', () => {
        if (level.locked) {
          button.classList.remove('wiggle');
          void button.offsetWidth;
          button.classList.add('wiggle');
          return;
        }
        levelPanel.classList.remove('open');
        ride.pick(i);
        startRide(ride);
      });
      tiles.appendChild(button);
    });
    levelPanel.classList.add('open');
  }
  const medalPanel = document.createElement('div');
  medalPanel.className = 'panel medal';
  medalPanel.innerHTML = '<div class="sheet"><div class="big"></div><h2></h2><div class="line"></div><div class="extra"></div><div class="foot"><button class="wide again">Ride again</button><button class="wide close">Back to the park</button></div></div>';
  ui.appendChild(medalPanel);
  let medalRide = null;
  medalPanel.querySelector('.close').addEventListener('click', () => medalPanel.classList.remove('open'));
  medalPanel.querySelector('.again').addEventListener('click', () => {
    medalPanel.classList.remove('open');
    if (medalRide) chooseLevel(medalRide);
  });
  function showMedal(ride, reward) {
    medalRide = ride;
    medalPanel.querySelector('.big').textContent = MEDAL_ICONS[reward.medal];
    medalPanel.querySelector('h2').textContent = `${reward.medalName} medal!`;
    medalPanel.querySelector('.line').textContent = `${reward.level}: ${reward.points} of ${reward.possible} points.  +${reward.coins} coins`;
    const extra = [];
    if (reward.golden) extra.push(reward.goldenNote || 'Gold on every level! The train has turned golden.');
    else if (reward.opened) extra.push(`${reward.opened} is now open!`);
    if (reward.canGoHigher && !reward.golden) extra.push(reward.higherNote || (reward.medal === 1 ? 'Grab more stars for silver.' : 'Nearly all of them wins gold.'));
    medalPanel.querySelector('.extra').textContent = extra.join('  ');
    medalPanel.classList.add('open');
  }

  // A ride that happens somewhere else (`teleports`, like the giant kitchen) starts and ends
  // behind the same soft fade as the monorail, and the camera jumps instead of flying there.
  let rideFading = false;
  function startRide(ride) {
    if (mode.name !== 'play' || riding.ride || rider.on || rideFading) return;
    if (ride.teleports) {
      rideFading = true;
      audio.unlock();
      audio.whoosh();
      boardEl.classList.remove('show');
      travelFade.classList.add('on');
      setTimeout(() => {
        rideFading = false;
        beginRide(ride);
        riding.snap = true;
        setTimeout(() => travelFade.classList.remove('on'), 250);
      }, 650);
      return;
    }
    beginRide(ride);
  }
  function beginRide(ride) {
    if (mode.name !== 'play' || riding.ride || rider.on) return;
    audio.unlock();
    Object.assign(air, { y: 0, vy: 0, grounded: true, jumps: 0 });
    hero.stretch(0);
    riding.ride = ride;
    riding.since = time;
    mode.name = 'ride';
    boardEl.classList.remove('show');
    people.forEach((person) => burst(person.root.position.x, person.height * 0.6, person.root.position.z, 14, { speed: 2.5, size: 0.3, span: 0.7 }));
    ride.begin(rideContext);
    audio.bell();
    audio.setTempo(1.3);
    riding.tap = false;
    riding.shown = '';
    scoreEl.classList.add('show');
    toast(`${ride.icon} ${ride.name}! ${ride.hint}`, 5);
  }
  function finishRide() {
    const ride = riding.ride;
    if (ride.teleports && !riding.leaving) {
      riding.leaving = true;
      travelFade.classList.add('on');
      setTimeout(() => {
        endRide();
        riding.leaving = false;
        cameraSnap = true;
        setTimeout(() => travelFade.classList.remove('on'), 250);
      }, 650);
      return;
    }
    if (!riding.leaving) endRide();
  }
  function endRide() {
    const ride = riding.ride;
    const summary = ride.summary();
    const reward = ride.reward ? ride.reward() : null;
    ride.end(rideContext);
    riding.ride = null;
    scoreEl.classList.remove('show');
    riding.near = null; // so the board button comes back if she is still by the gate
    audio.setTempo(1);
    // Everyone steps off at the ride's exit, facing the way it says.
    const { x: ex, z: ez, yaw } = ride.exit;
    people.forEach((person, i) => {
      const side = [0, -1.1, 1.1, 0][i] || 0;
      const back = [0, 0.9, 0.9, 1.8][i] || 0;
      person.root.position.set(ex - Math.sin(yaw) * back + Math.cos(yaw) * side, 0, ez - Math.cos(yaw) * back - Math.sin(yaw) * side);
      person.heading = yaw;
      person.root.rotation.y = yaw;
      person.cheer();
    });
    trail.length = 0;
    for (let i = 0; i < 60; i += 1) trail.push({ x: ex - Math.sin(yaw) * i * 0.2, z: ez - Math.cos(yaw) * i * 0.2 });
    view.yaw = yaw;
    const firstTime = !stamps[ride.id];
    stamps[ride.id] = (stamps[ride.id] || 0) + 1;
    localStorage.setItem('omft.rides', JSON.stringify(stamps));
    showStamps();
    // Every ride in all three parks: a big prize, once.
    if (firstTime && rides.every((r) => stamps[r.id]) && !localStorage.getItem('omft.allrides')) {
      localStorage.setItem('omft.allrides', '1');
      setTimeout(() => {
        addCoins(100);
        toast(`🏆 You rode EVERY ride in all three parks! You are a Ride Champion! +100 coins`, 8);
        if (showRestore === null) showRestore = sky.target;
        sky.target = 1;
        showUntil = time + 20;
        nextRocket = time + 1.5;
      }, 2500);
    }
    audio.fanfare();
    burst(hero.root.position.x, 1.4, hero.root.position.z, 50, { speed: 4.5, size: 0.42, span: 1.2, up: 2.4 });
    setTimeout(() => voices.play(Math.random() < 0.5 ? 'mama' : 'papa', { cooldown: 15 }).then((ok) => ok || voices.play('mama', { cooldown: 15 }).then((again) => again || voices.play('papa', { cooldown: 15 }))), 900);
    if (reward) {
      addCoins(reward.coins);
      if (ride.id === 'lagoon') questAdd('captain');
      if (ride.id === 'ice') questAdd('viking');
      if (ride.id === 'safari') questAdd('ranger');
      showMedal(ride, reward);
    } else {
      toast(`${ride.icon} ${summary} You earned a stamp!`, 5);
    }
    mode.name = 'play';
    mode.since = time;
  }
  // ---- Cousin's Cart ----
  let treatReady = 0;
  function getTreat() {
    if (mode.name !== 'play' || time < treatReady) return;
    audio.unlock();
    treatReady = time + 5;
    // A new treat each visit until all eight are collected, then any of them.
    let pick = TREATS.findIndex((_, i) => !treats.has(i));
    if (pick < 0) pick = Math.floor(Math.random() * TREATS.length);
    treats.add(pick);
    localStorage.setItem('omft.treats', JSON.stringify([...treats]));
    const hp = hero.root.position;
    treatPopup.show(TREATS[pick], hp.x, hp.z);
    audio.chime(treats.size + 2);
    burst(hp.x, 1.6, hp.z, 30, { speed: 3.5, size: 0.36, span: 1 });
    people.forEach((person) => person.cheer());
    others[2].cheer();
    toast(`Cousin gave you ${TREATS[pick]}  (${treats.size} of ${TREATS.length} treats)`, 4);
    setTimeout(() => autograph('cousin'), 1800);
    voices.play('cousin');
    boardEl.classList.remove('show');
    riding.near = null;
  }
  // ---- the story before the park ----
  let activeBounds = BOUNDS; // where she can walk: the park, or one of the story's sets
  // Puts the whole family somewhere, facing `yaw`, with the camera behind them.
  function teleport(x, z, yaw) {
    people.forEach((person, i) => {
      const side = [0, -1.1, 1.1, 0][i] || 0;
      const back = [0, 0.9, 0.9, 1.8][i] || 0;
      person.root.position.set(x - Math.sin(yaw) * back + Math.cos(yaw) * side, 0, z - Math.cos(yaw) * back - Math.sin(yaw) * side);
      person.heading = yaw;
      person.root.rotation.y = yaw;
      person.ground = 0;
    });
    Object.assign(air, { y: 0, vy: 0, grounded: true });
    trail.length = 0;
    for (let i = 0; i < 60; i += 1) trail.push({ x: x - Math.sin(yaw) * i * 0.2, z: z - Math.cos(yaw) * i * 0.2, y: 0 });
    view.yaw = yaw;
    if (pet && pet.root.visible) pet.root.position.set(x + 1.6, 0, z - Math.cos(yaw) * 3);
    cameraSnap = true;
  }
  let cameraSnap = false;
  const story = createPrologue({
    ui,
    audio,
    names: { hero: FAMILY[0].name, sister: FAMILY[3].name, grandma: OTHERS[0].name, grandpa: OTHERS[1].name },
    teleport,
    setBounds: (box) => {
      activeBounds = box || BOUNDS;
    },
    setSky: (k) => {
      sky.target = k;
      showSky();
    },
    marker: (on) => {
      if (world.sets.marker) world.sets.marker.visible = on;
    },
    // Anya and Peepaw wait at home for the goodbye, then go back to their usual spots.
    placeFolks: (atHome) => {
      [others[0], others[1]].forEach((person, i) => {
        const spec = OTHERS[i];
        const x = atHome ? HOME.folks.x + (i ? 1.5 : -1.5) : spec.x;
        const z = atHome ? HOME.folks.z : spec.z;
        person.root.position.set(x, 0, z);
        person.home = atHome ? 0 : spec.yaw;
        person.root.rotation.y = person.home;
      });
    },
    voice: (ids) => voices.say(ids),
    giggle: () => voices.play('naenae', { cooldown: 7 }),
    hearts: (x, z) => {
      burst(x, 2, z, 46, { speed: 3.6, size: 0.42, span: 1.4, up: 2.2, color: new THREE.Color('#ff6fa8') });
    },
    cheer: () => {
      people.forEach((person) => person.cheer());
      others[0].cheer();
      others[1].cheer();
    },
    getFace: (id) => faceStore.get(id),
    getVideo: () => mediaStore.get('bestday'),
    onFinish: () => {
      teleport(start.x, start.z, Math.PI);
      audio.fanfare();
      toast('Good morning! Welcome to the Magic Kingdom.', 5);
    },
  });

  // ---- Pooh by the Honey Pot Ride, and Mickey on his steamboat (both from the public domain: D-049) ----
  const steamboat = createSteamboat({ scene: into.park, colliders: world.colliders });
  const honeyRide = rides.find((ride) => ride.id === 'honey');
  const kitchenRide = rides.find((ride) => ride.id === 'kitchen');
  const everestRide = rides.find((ride) => ride.id === 'everest');
  const POOH_LINES = ['Oh, bother! There is honey on my nose.', 'Piglet says hello too!', 'Is it time for a little something?', 'Shall we go and look for honey?'];
  function meetStoryFriend(id) {
    if (mode.name !== 'play') return;
    audio.unlock();
    if (id === 'pooh') {
      honeyRide.greetPooh();
      audio.boing();
    } else if (id === 'pip') {
      kitchenRide.greetPip();
      audio.giggle();
    } else if (id === 'yeti') {
      everestRide.greetYeti(audio);
    } else {
      steamboat.greet(audio);
    }
    if (autograph(id)) return;
    people.forEach((person) => person.cheer());
    if (id === 'pip' || id === 'yeti') {
      toast(id === 'pip' ? '🧀 "Bonjour! Shall we cook something yummy?"' : '🐾 The yeti gives you a big, soft, snowy hug!', 4);
      return;
    }
    toast(id === 'pooh' ? `🍯 "${POOH_LINES[Math.floor(Math.random() * POOH_LINES.length)]}"` : '🎵 Steamboat Mickey and Minnie whistle a happy tune!', 4);
  }

  // ---- Find Cousin Snowman: eight hiding places across the three parks ----
  const snowmen = createSnowmen({ scene, colliders: world.colliders });
  faceStore.get('cousin').then((saved) => snowmen.setFace(saved)).catch(() => {});
  const snowPill = hud.querySelector('.pill.snow');
  const showSnow = () => {
    snowPill.querySelector('.n').textContent = `${snowmen.count()} / ${snowmen.total}`;
    snowPill.classList.toggle('show', snowmen.count() > 0);
  };
  showSnow();
  const foundSnowman = (item, first, line) => {
    const { x, z } = item.spot;
    burst(x, 1.4, z, first ? 70 : 30, { speed: 4.5, size: 0.4, span: 1.2, up: 2, color: new THREE.Color('#ffffff') });
    audio.boing();
    audio.sparkle();
    people.forEach((person) => person.cheer());
    if (!first) {
      toast(`⛄ "${line}"`, 4);
      return;
    }
    addCoins(15);
    showSnow();
    if (snowmen.count() === snowmen.total) {
      addCoins(100);
      audio.fanfare();
      toast(`⛄ "${line}"  You found Cousin Snowman all ${snowmen.total} times! +100 coins`, 8);
    } else if (snowmen.count() === 1) {
      toast(`⛄ "${line}"  Cousin Snowman is hiding in ${snowmen.total - 1} more places, in all three parks!`, 7);
    } else {
      toast(`⛄ "${line}"  That is ${snowmen.count()} of ${snowmen.total}!`, 5);
    }
  };

  // ---- Fly Home: the end of the trip, at Anya and Peepaw's house ----
  const FLY_HOME = { x: -12, z: 52.4 };
  {
    const sign = nameArch('Fly Home', { width: 4.4, height: 2.9, color: '#3b6fd6' });
    sign.position.set(FLY_HOME.x, 0, FLY_HOME.z + 2);
    scene.add(sign);
    for (const side of [-2.2, 2.2]) world.colliders.push({ x: FLY_HOME.x + side, z: FLY_HOME.z + 2, r: 0.4 });
  }
  const welcome = nameArch('Welcome Home!', { width: 8.5, height: 4.8, color: '#e8475c' });
  welcome.position.set(HOME.folks.x, 0, HOME.folks.z - 1.5);
  welcome.visible = false;
  scene.add(welcome);
  const RIDE_LINES = {
    carousel: 'We rode the golden horses round and round!',
    flyers: 'We flew up high on the elephants!',
    teacups: 'We spun super fast in the teacups!',
    kiddie: 'We zoomed on the roller coaster!',
    lagoon: 'I fired star cannons on a pirate ship!',
    mine: 'We scooped up sparkly gems on the mine train!',
    jungle: 'We said hello to baby dinosaurs on the river!',
    glider: 'We flew over the whole world on a glider!',
    ice: 'We sailed past snowmen at the ice palace!',
    safari: 'Look at the giraffe we saw on safari!',
    glowwing: 'We rode a giant glowing moth at night!',
    galaxy: 'We zoomed through the stars on a rocket!',
    honey: 'We bounced along in a giant honey pot, and met Pooh and Piglet!',
    cosmic: 'We launched BACKWARDS into space and spun round the planets!',
    ghost: 'We rode round the Friendly Ghost Manor and the ghosts did silly tricks!',
    kitchen: 'We shrank as small as mice and drove round a giant kitchen with Chef Pip!',
    spaceship: 'We rode a time machine inside the big silver ball, all the way up to the stars!',
    everest: 'We zoomed round a snowy mountain and waved to a friendly yeti!',
    smallworld: 'We floated round the whole world in a little boat, and the dolls sang to us!',
    pan: 'We flew a pirate ship over the city at night, all the way to an island!',
    pirates: 'We sailed past singing pirates, a dog with the keys, and a cave full of treasure!',
    ranger: 'We zapped glowing star targets in a spinning space car!',
    flume: 'We floated past singing frogs, then SPLASH down the big drop!',
    dinosaur: 'We took photos of real dinosaurs, and a big T-Rex roared hello!',
    testtrack: 'We drove a test car super fast round the test track!',
    glowriver: 'We floated down a glowing river at night and woke up the flowers!',
  };
  const finale = createFinale({
    ui,
    audio,
    names: { grandma: OTHERS[0].name, grandpa: OTHERS[1].name },
    teleport,
    setBounds: (box) => {
      activeBounds = box || BOUNDS;
    },
    setSky: (k) => {
      sky.target = k;
      showSky();
    },
    // `spread` and `forward` move them out beside the family for the photo.
    placeFolks: (atHome, spread = 1.5, forward = 0) => {
      [others[0], others[1]].forEach((person, i) => {
        const spec = OTHERS[i];
        person.root.position.set(atHome ? HOME.folks.x + (i ? spread : -spread) : spec.x, 0, atHome ? HOME.folks.z + forward : spec.z);
        person.home = atHome ? 0 : spec.yaw;
        person.root.rotation.y = person.home;
      });
    },
    banner: (on) => {
      welcome.visible = on;
    },
    // The four of them side by side for the photo, the girls in front, so nobody hides anybody.
    lineUp: (x, z) => {
      const spots = [[-0.6, 1.0], [-1.6, 0], [1.6, 0], [0.6, 1.0]];
      people.forEach((person, i) => {
        const [dx, dz] = spots[i % spots.length];
        person.root.position.set(x + dx, 0, z + dz);
        person.heading = 0;
        person.root.rotation.y = 0;
      });
    },
    hearts: (x, z) => burst(x, 2, z, 46, { speed: 3.6, size: 0.42, span: 1.4, up: 2.2, color: new THREE.Color('#ff6fa8') }),
    cheer: () => {
      people.forEach((person) => person.cheer());
      others[0].cheer();
      others[1].cheer();
    },
    voice: (ids) => voices.say(ids),
    say: (words, seconds) => toast(words, seconds),
    look: (from, to) => {
      debug.shot = from ? { from, to } : null;
    },
    // What she did on the trip, one line of the scrapbook each.
    trip: () => {
      const medals = ['', '🥉', '🥈', '🥇'];
      const pages = rides.map((ride) => {
        const best = ride.levels ? ride.levels().map((level) => level.medal || 0) : [];
        const won = best.filter((m) => m > 0);
        return {
          icon: ride.icon,
          title: ride.name,
          note: won.length ? best.map((m) => medals[m] || '·').join(' ') : 'Next time!',
          line: won.length ? RIDE_LINES[ride.id] || `We rode the ${ride.name}!` : 'We saved that one for next time!',
        };
      });
      pages.push({ icon: '⭐', title: 'Star Keys', note: `${found.size} of ${keys.length}`, line: found.size ? `I found ${found.size} Star Keys hidden in the park!` : 'There are Star Keys hidden all over the park!' });
      pages.push({ icon: '⛄', title: 'Cousin Snowman', note: `${snowmen.count()} of ${snowmen.total}`, line: snowmen.count() ? `I found Cousin hiding in the snow ${snowmen.count()} times!` : 'Cousin was hiding somewhere. I will find him next time!' });
      pages.push({ icon: '🪙', title: 'Coins', note: String(coinTotal), line: `I have ${coinTotal} coins for the prize shop!` });
      return pages;
    },
    onFinish: () => {
      teleport(start.x, start.z, Math.PI);
      audio.fanfare();
      toast('🏰 Welcome back to the Magic Kingdom!', 5);
    },
  });

  // ---- the Storybook Parade down Main Street ----
  const parade = await createParade(scene, loader, MODELS);
  world.colliders.push(...parade.blocks());
  let nextParade = 75; // seconds of play until the first one; then every five minutes
  let playClock = 0;
  function startParade(asked) {
    if (!parade.start()) return false;
    audio.setParade(true);
    audio.fanfare();
    toast(asked ? '🎺 Here comes the Storybook Parade! Find it on Main Street.' : '🎺 The Storybook Parade is coming down Main Street!', 6);
    return true;
  }

  // ---- park friends and the autograph book ----
  const friends = await createFriends(scene, loader, MODELS, (x, z, r) => world.colliders.push({ x, z, r }));
  // ---- jobs from the park friends ----
  const quests = (() => {
    try {
      return JSON.parse(localStorage.getItem('omft.quests')) || {};
    } catch {
      return {};
    }
  })();
  const questOf = (id) => quests[id] || (quests[id] = { on: false, n: 0, done: false });
  const questPill = hud.querySelector('.pill.quest');
  function showQuest() {
    // The pill shows a prize waiting first, otherwise the job she is on.
    const names = Object.fromEntries(friends.list.map((friend) => [friend.id, friend.name]));
    const active = Object.keys(QUESTS).filter((id) => questOf(id).on && !questOf(id).done && names[id]);
    const ready = active.find((id) => questOf(id).n >= QUESTS[id].goal);
    const id = ready || active[0];
    questPill.classList.toggle('show', Boolean(id));
    questPill.classList.toggle('ready', Boolean(ready));
    if (id) questPill.textContent = ready ? `🎁 ${names[id]} has a prize for you!` : `🎯 ${QUESTS[id].short}: ${questOf(id).n} / ${QUESTS[id].goal}`;
  }
  const saveQuests = () => {
    localStorage.setItem('omft.quests', JSON.stringify(quests));
    showQuest();
  };
  // Counts one more toward a friend's job, if she has been given it.
  function questAdd(id, n = 1) {
    const quest = questOf(id);
    if (!quest.on || quest.done || quest.n >= QUESTS[id].goal) return;
    quest.n = Math.min(QUESTS[id].goal, quest.n + n);
    saveQuests();
    if (quest.n >= QUESTS[id].goal) {
      const friend = friends.list.find((f) => f.id === id);
      audio.fanfare();
      toast(`🎯 Job done! Go back to ${friend ? friend.name : 'your friend'} for your prize.`, 6);
    }
  }
  showQuest();
  const book = createBook(ui, hud.querySelector('.pill.book'), {
    questDone: (id) => Boolean(quests[id] && quests[id].done),
    name: FAMILY[0].name,
    onComplete: () => {
      setTimeout(() => {
        addCoins(30);
        audio.fanfare();
        toast('Your autograph book is full!  +30 coins', 5);
      }, 2500);
    },
  });
  // A page signed: a little celebration, and five coins the first time.
  function autograph(id) {
    if (!book.sign(id)) return false;
    addCoins(5);
    audio.treasure();
    people.forEach((person) => person.cheer());
    const hp = hero.root.position;
    burst(hp.x, 1.6, hp.z, 30, { speed: 3.5, size: 0.36, span: 1 });
    return true;
  }
  // What the big button says by a friend: meet them, talk about the job, or collect the prize.
  function friendLabel(friend) {
    const quest = quests[friend.id];
    const spec = QUESTS[friend.id];
    if (!book.has(friend.id)) return `✍️ Meet ${friend.name}`;
    if (spec && quest && quest.on && !quest.done) return quest.n >= spec.goal ? `🎁 Get your prize from ${friend.name}` : `💬 Talk to ${friend.name}`;
    return `👋 Say hello to ${friend.name}`;
  }
  function meetFriend(friend) {
    if (mode.name !== 'play') return;
    audio.unlock();
    friends.greet(friend);
    const quest = questOf(friend.id);
    const spec = QUESTS[friend.id];
    const firstTime = autograph(friend.id); // the card also tells her the job
    if (spec && !quest.on) {
      quest.on = true;
      // Anything she has already done counts.
      if (friend.id === 'captain' && localStorage.getItem('omft.lagoon')) quest.n = 1;
      saveQuests();
      if (!firstTime) toast(`${friend.icon} ${friend.name}: "${spec.ask}"`, 8);
    } else if (spec && !quest.done && quest.n >= spec.goal) {
      quest.done = true;
      saveQuests();
      book.refresh();
      addCoins(spec.coins);
      audio.treasure();
      people.forEach((person) => person.cheer());
      burst(friend.x, friend.y + 2, friend.z, 40, { speed: 4, size: 0.4, span: 1.1 });
      toast(`🎁 ${friend.name}: "You did it! Here are ${spec.coins} coins."`, 6);
    } else if (spec && !quest.done) {
      hero.cheer();
      toast(`${friend.icon} ${friend.name}: "${spec.ask}"  (${quest.n} of ${spec.goal})`, 7);
    } else if (!firstTime) {
      hero.cheer();
      audio.chime(3);
      toast(`${friend.icon} ${friend.name} is happy to see you again!`, 3);
    }
    friend.rest = time + 4;
    boardEl.classList.remove('show');
    riding.near = null;
  }
  // ---- the monorail between the two parks ----
  const travelFade = document.createElement('div');
  travelFade.className = 'story-fade';
  ui.appendChild(travelFade);
  const PARKS = {
    park: { box: BOUNDS, label: '🚝 To the Magic Kingdom', hello: '🚝 Welcome back to the Magic Kingdom!' },
    epcot: { box: EPCOT.box, label: '🚝 To Epcot', hello: '🚝 Welcome to Epcot! Cosmic Rewind is on your left, and the countries are all round the lagoon.' },
    animal: { box: ANIMAL.box, label: '🚝 To Animal Kingdom', hello: '🚝 Welcome to Animal Kingdom! The safari is up the path to the left.' },
  };
  let travelling = false;
  // ---- the lagoon show: night, fireworks, music, and a camera looking out over the water ----
  let lagoonShowOn = false;
  function startLagoonShow() {
    if (mode.name !== 'play' || lagoonShow.active()) return;
    audio.unlock();
    if (showRestore === null) showRestore = sky.target;
    sky.target = 1;
    showSky();
    showUntil = time + SHOW_SECONDS - 5;
    nextRocket = time + 4;
    lagoonShow.start(time);
    lagoonShowOn = true;
    audio.setParade(true);
    debug.shot = { from: [EPCOT.x - 8, 4.5, EPCOT.z - EPCOT.ring - 5], to: [EPCOT.x, 14, EPCOT.z + 6] }; // beside the World Showcase sign, not behind it
    toast('🌍 The lagoon show! Tap your wand for more fireworks and fountains!', 6);
  }
  function endLagoonShow() {
    if (lagoonShow.active()) lagoonShow.stopNow();
    lagoonShowOn = false;
    showUntil = Math.min(showUntil, time);
    audio.setParade(false);
    debug.shot = null;
  }
  const monorailTrip = createMonorailTrip({ ui, family: () => FAMILY, getFace: (id) => faceStore.get(id) });
  const PARK_NAMES = { park: 'the Magic Kingdom', epcot: 'Epcot', animal: 'Animal Kingdom' };
  // `place`, if given, puts the family somewhere else in the new park than the monorail stop.
  function travel(to, place = null, hello = null) {
    if (travelling || !MONORAIL[to]) return;
    travelling = true;
    if (rider.on) hopOff();
    audio.whoosh();
    audio.bell();
    monorailTrip
      .play(`🚝 Next stop: ${PARK_NAMES[to]}!`, () => {
        const { arrive } = MONORAIL[to];
        activeBounds = PARKS[to].box;
        if (place) place();
        else teleport(arrive.x, arrive.z, arrive.yaw);
      })
      .then(() => {
        toast(hello || PARKS[to].hello, 5);
        travelling = false;
      });
  }
  // ---- the ride map: straight to any ride's entrance ----
  const herePark = () => (activeBounds === EPCOT.box ? 'epcot' : activeBounds === ANIMAL.box ? 'animal' : activeBounds === BOUNDS ? 'park' : null);
  function goToRide(ride) {
    const now = herePark();
    if (mode.name !== 'play' || riding.ride || travelling || !now) return;
    const park = RIDE_PARK.get(ride);
    // Stand a couple of steps from the entrance, facing it.
    const stand = () => {
      let dx = ride.exit.x - ride.gate.x;
      let dz = ride.exit.z - ride.gate.z;
      const d = Math.hypot(dx, dz) || 1;
      dx /= d;
      dz /= d;
      const x = ride.gate.x + dx * 2.4;
      const z = ride.gate.z + dz * 2.4;
      teleport(x, z, Math.atan2(ride.gate.x - x, ride.gate.z - z));
    };
    const hello = `${ride.icon} Here we are at ${ride.name}! Tap "Ride!" to get on.`;
    goSomewhere(park, stand, hello);
  }
  // Takes the family to `park` and calls `stand` to put them in place (by monorail if it is another park).
  function goSomewhere(park, stand, hello) {
    const now = herePark();
    if (mode.name !== 'play' || riding.ride || travelling || !now) return;
    if (park !== now) {
      travel(park, stand, hello);
      return;
    }
    travelling = true;
    if (rider.on) hopOff();
    audio.whoosh();
    travelFade.classList.add('on');
    setTimeout(() => {
      stand();
      toast(hello, 4);
      setTimeout(() => {
        travelFade.classList.remove('on');
        travelling = false;
      }, 300);
    }, 650);
  }
  // Where to find each friend who signs the book, for the ride map's Friends tab.
  const parkAt = (x, z) => (z > 300 ? 'epcot' : x < -300 ? 'animal' : 'park');
  function friendSpots() {
    const spots = [];
    const page = (id) => PAGES.find((p) => p.id === id) || { name: id, icon: '✍️' };
    const add = (id, x, z, yaw = 0) => spots.push({ id, icon: page(id).icon, name: page(id).name, signed: book.has(id), go: () => goSomewhere(parkAt(x, z), () => teleport(x, z, yaw), `${page(id).icon} ${page(id).name} is right here!`) });
    const sharky = friends.list.find((friend) => friend.id === 'sharky');
    for (const friend of friends.list) {
      // In front of them, facing them (the captain is up on his ship: wait for him on the pier).
      const spec = friend.id === 'captain' && sharky ? sharky : friend;
      const x = spec.x + Math.sin(spec.turn || 0) * 2.2;
      const z = spec.z + Math.cos(spec.turn || 0) * 2.2;
      add(friend.id, x, z, (spec.turn || 0) + Math.PI);
    }
    add('rexy', dinoStop.x, dinoStop.z);
    add('cousin', CART_STOP.x, CART_STOP.z);
    add('pooh', honeyRide.pooh.x, honeyRide.pooh.z);
    add('mickey', steamboat.stop.x, steamboat.stop.z);
    add('minnie', steamboat.stop.x, steamboat.stop.z);
    add('pip', kitchenRide.pip.x, kitchenRide.pip.z);
    add('yeti', everestRide.yeti.x, everestRide.yeti.z);
    return spots;
  }
  createRideMap({ ui, hud, rides, parkOf: (ride) => RIDE_PARK.get(ride), here: herePark, go: goToRide, audio, friends: () => friendSpots() });
  // Places where a big button appears: each ride's gate, the cart, each friend, the photos, the monorail and the story's two.
  const stops = [
    { x: lagoonShow.stop.x, z: lagoonShow.stop.z, reach: 3.2, label: () => (lagoonShow.active() ? '✕ End the lagoon show' : '🌍 Watch the lagoon show'), go: () => (lagoonShow.active() ? endLagoonShow() : startLagoonShow()), ready: () => activeBounds === EPCOT.box },
    // Each monorail stop has two buttons, one toward each end of its platform: one for each of the other parks.
    ...Object.keys(MONORAIL).flatMap((from) =>
      Object.keys(MONORAIL)
        .filter((to) => to !== from)
        .map((to, i) => ({ x: MONORAIL[from].at.x + (i ? 3.4 : -3.4), z: MONORAIL[from].at.z, reach: 3, label: PARKS[to].label, go: () => travel(to) })),
    ),
    ...memories.stops(),
    ...story.stops(),
    ...finale.stops(),
    ...snowmen.stops(foundSnowman),
    { x: kitchenRide.pip.x, z: kitchenRide.pip.z, reach: 2.2, label: () => (book.has('pip') ? '🧀 Wave to Chef Pip' : '✍️ Meet Chef Pip'), go: () => meetStoryFriend('pip') },
    { x: everestRide.yeti.x, z: everestRide.yeti.z, reach: 3, label: () => (book.has('yeti') ? '🐾 Hug the yeti' : '✍️ Meet the Friendly Yeti'), go: () => meetStoryFriend('yeti') },
    { x: honeyRide.pooh.x, z: honeyRide.pooh.z, reach: 2.6, label: () => (book.has('pooh') ? '🍯 Hug Winnie-the-Pooh' : '✍️ Meet Winnie-the-Pooh'), go: () => meetStoryFriend('pooh') },
    { x: steamboat.stop.x, z: steamboat.stop.z, reach: 3.2, label: () => (!book.has('mickey') ? '✍️ Meet Steamboat Mickey' : !book.has('minnie') ? '✍️ Meet Steamboat Minnie' : '🎵 Wave to Mickey and Minnie'), go: () => meetStoryFriend(book.has('mickey') && !book.has('minnie') ? 'minnie' : 'mickey') },
    { x: FLY_HOME.x, z: FLY_HOME.z, reach: 3, label: '✈️ Fly home to see Anya and Peepaw', go: () => finale.begin(), ready: () => !finale.isOn() && activeBounds === BOUNDS },
    ...friends.list.map((friend) => ({ x: friend.x, z: friend.z, y: friend.y, reach: 3, label: () => friendLabel(friend), go: () => meetFriend(friend), ready: () => time >= (friend.rest || 0) })),
    ...rides.map((ride) => ({ x: ride.gate.x, z: ride.gate.z, y: ride.gate.y || 0, reach: 3, label: `${ride.icon} Ride!`, go: () => (ride.levels ? chooseLevel(ride) : startRide(ride)) })),
    { x: CART_STOP.x, z: CART_STOP.z, reach: 3, label: '🍦 Get a treat!', go: getTreat, ready: () => time >= treatReady },
  ];
  // ---- the T-Rex: hop on, hop off ----
  function smashNear(x, z, reach) {
    let broke = 0;
    for (const crate of play.crates) {
      if (!crate.gone && Math.hypot(crate.x - x, crate.z - z) < reach && play.smash(crate)) {
        broke += 1;
        burst(crate.x, 1, crate.z, 22, { speed: 4, size: 0.34, span: 0.9 });
      }
    }
    if (broke) {
      audio.smash();
      addCoins(broke * 5);
    }
    return broke;
  }
  // A splash of water where she lands in the lake.
  function splash(x, z, drops) {
    audio.splash(true);
    for (let i = 0; i < drops; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const out = 1 + Math.random() * 2.4;
      sparkles.emit(x + Math.cos(a) * 0.3, 0.15, z + Math.sin(a) * 0.3, {
        vx: Math.cos(a) * out,
        vy: 3 + Math.random() * 3.5,
        vz: Math.sin(a) * out,
        color: WATER_TONES[Math.floor(Math.random() * WATER_TONES.length)],
        span: 0.6 + Math.random() * 0.3,
        size: 0.24 + Math.random() * 0.16,
        drag: 0.4,
        gravity: 9,
      });
    }
  }
  // ---- treasure chests: reach one and it springs open in a fountain of coins ----
  const CHEST_COINS = 10;
  function openChest(chest) {
    chest.done = true;
    chest.pop = 1;
    chest.closed.visible = false;
    chest.open.visible = true;
    audio.treasure();
    addCoins(CHEST_COINS);
    questAdd('annie');
    for (let i = 0; i < 26; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const out = 0.6 + Math.random() * 2.2;
      sparkles.emit(chest.x, chest.y + 1, chest.z, {
        vx: Math.cos(a) * out,
        vy: 4.5 + Math.random() * 4,
        vz: Math.sin(a) * out,
        color: SPARK_TONES[1],
        span: 0.9 + Math.random() * 0.5,
        size: 0.34 + Math.random() * 0.2,
        drag: 0.3,
        gravity: 9,
      });
    }
    hero.cheer();
    toast(`Treasure!  +${CHEST_COINS} coins`, 2.2);
  }
  function mountDino() {
    if (!dino || rider.on || mode.name !== 'play') return;
    audio.unlock();
    rider.on = true;
    dinoBlock.r = 0;
    hero.root.position.x = dino.root.position.x;
    hero.root.position.z = dino.root.position.z;
    hero.heading = dino.root.rotation.y;
    hero.sit(true);
    air.y = 0;
    air.vy = 0;
    air.grounded = true;
    audio.roar();
    dino.roar();
    burst(hero.root.position.x, 3, hero.root.position.z, 40, { speed: 5, size: 0.4, span: 1 });
    setTimeout(() => autograph('rexy'), 1500);
    if (raptors) {
      raptors.show(true);
      for (let i = 1; i < people.length; i += 1) {
        people[i].sit(true);
        const fp = people[i].root.position;
        burst(fp.x, 1.2, fp.z, 18, { speed: 3, size: 0.32, span: 0.8 });
      }
    }
    toast('🦖 You are riding the T-Rex! Jump to stomp. Tap the wand to ROAR!', 6);
    riding.near = null;
  }
  function hopOff() {
    if (!rider.on) return;
    rider.on = false;
    hero.sit(false);
    if (raptors) {
      raptors.show(false);
      for (let i = 1; i < people.length; i += 1) {
        people[i].sit(false);
        const fp = people[i].root.position;
        burst(fp.x, 1.2, fp.z, 14, { speed: 3, size: 0.3, span: 0.7 });
      }
    }
    // She stays where she is left, and the hero steps down beside her.
    const hp = hero.root.position;
    Object.assign(dinoBlock, { x: hp.x, z: hp.z, r: 1.9 });
    dinoStop.x = hp.x - Math.cos(hero.heading) * 3.2;
    dinoStop.z = hp.z + Math.sin(hero.heading) * 3.2;
    hp.x = dinoStop.x;
    hp.z = dinoStop.z;
    air.y = 0;
    air.vy = 0;
    air.grounded = true;
    hopOffUntil = time + 1.5;
    riding.near = null;
    boardEl.classList.remove('show');
  }
  let hopOffUntil = 0;
  const dinoStop = { x: 0, z: 0, reach: 3.6, label: '🦖 Ride the T-Rex!', go: mountDino, ready: () => !rider.on && time > hopOffUntil };
  if (dino) {
    dinoStop.x = dino.root.position.x + Math.sin(dino.root.rotation.y) * 3.4;
    dinoStop.z = dino.root.position.z + Math.cos(dino.root.rotation.y) * 3.4;
    stops.push(dinoStop);
  }
  const offStop = { label: '⬇️ Hop off', go: hopOff };
  boardEl.addEventListener('click', () => {
    const near = riding.near;
    if (!near) return;
    near.go();
    // What the button says may have changed with the tap (a page signed, a snowman found).
    if (typeof near.label === 'function' && riding.near === near) boardEl.textContent = near.label();
  });
  const jumpEl = hud.querySelector('.jump');
  jumpEl.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    audio.unlock();
    input.pressJump();
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) jumpEl.addEventListener(type, () => input.releaseJump());

  // ---- input ----
  const input = createInput(canvas, ui);
  // A quick tap on the picture during a ride that aims (Space Ranger Spin) zaps what is under the finger.
  {
    let down = null;
    canvas.addEventListener('pointerdown', (event) => {
      down = { x: event.clientX, y: event.clientY, at: performance.now() };
    });
    canvas.addEventListener('pointerup', (event) => {
      if (!down || !riding.ride || !riding.ride.aim) return;
      const quick = performance.now() - down.at < 350 && Math.hypot(event.clientX - down.x, event.clientY - down.y) < 18;
      down = null;
      if (!quick) return;
      const rect = canvas.getBoundingClientRect();
      riding.ride.aim(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1, camera);
    });
  }
  const unlock = () => audio.unlock();
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  // ---- title screen ----
  const mode = { name: 'title', since: 0 };
  const title = document.createElement('div');
  title.className = 'title';
  title.innerHTML = `
    <div class="words">
      <div class="small">Our Magical</div>
      <div class="big">Family Trip</div>
    </div>
    <button class="play">Play</button>
    <button class="again">📖 Watch the story again</button>`;
  ui.appendChild(title);
  const introFrom = { position: new THREE.Vector3(), look: new THREE.Vector3() };
  // Always on the title screen, so the story can be found (and watched again) at any time.
  title.querySelector('.again').classList.add('show');
  title.querySelector('.again').textContent = story.seen() ? '📖 Watch the story again' : '📖 Start with the story';
  title.querySelector('.again').addEventListener('click', () => startPlaying(true));
  function startPlaying(withStory) {
    if (mode.name !== 'title') return;
    audio.unlock();
    audio.startMusic();
    if (withStory === true || !story.seen()) {
      // The first time (or when asked), the trip starts at home with the story.
      mode.name = 'play';
      mode.since = time;
      title.classList.add('gone');
      setTimeout(() => title.remove(), 900);
      hud.classList.remove('hidden');
      story.begin();
      return;
    }
    audio.fanfare();
    mode.name = 'intro';
    mode.since = time;
    introFrom.position.copy(camera.position);
    introFrom.look.copy(look);
    sky.target = 0; // morning comes as the trip begins
    showSky();
    title.classList.add('gone');
    setTimeout(() => title.remove(), 900);
    hud.classList.remove('hidden');
  }
  title.querySelector('.play').addEventListener('click', () => startPlaying(false));
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') startPlaying(false);
  });
  showSky();

  // ---- the loop ----
  const view = { yaw: Math.PI, distance: 10.5, height: 4.9, reach: 10.5 };
  const look = new THREE.Vector3(CASTLE.x, 15, CASTLE.z);
  const wantPosition = new THREE.Vector3();
  const wantLook = new THREE.Vector3();
  const debug = { shot: null, speed: 1 }; // speed is for tests only
  let greeted = false;
  let trailTimer = 0;
  const wade = { step: 0 };
  let chestTimer = 0;

  function pushOut(position, radius, feet = 0) {
    for (const c of world.colliders) {
      if (c.gone || (c.top !== undefined && feet >= c.top - 0.4)) continue; // high enough to stand on it
      const dx = position.x - c.x;
      const dz = position.z - c.z;
      const d = Math.hypot(dx, dz);
      const min = c.r + radius;
      if (d < min && d > 0.0001) {
        position.x = c.x + (dx / d) * min;
        position.z = c.z + (dz / d) * min;
      }
    }
    position.x = clamp(position.x, activeBounds.xMin, activeBounds.xMax);
    position.z = clamp(position.z, activeBounds.zMin, activeBounds.zMax);
  }

  function update(dt) {
    time += dt;
    const playing = mode.name === 'play';
    const pressed = input.read();
    const move = playing ? pressed : { x: 0, y: 0, action: false, jump: false, jumpHeld: false, gamepad: pressed.gamepad };
    if (mode.name === 'title' && pressed.gamepad && (pressed.action || pressed.jump)) startPlaying();
    const wet = air.grounded && air.y < -0.12; // wading in the lake
    const pace = (rider.on ? 7.8 : WALK_SPEED) * (wet ? 0.8 : 1);
    const strength = Math.min(1, Math.hypot(move.x, move.y));
    const forward = { x: Math.sin(view.yaw), z: Math.cos(view.yaw) };
    const right = { x: -Math.cos(view.yaw), z: Math.sin(view.yaw) };
    const vx = (right.x * move.x + forward.x * move.y) * pace;
    const vz = (right.z * move.x + forward.z * move.y) * pace;
    const speed = Math.hypot(vx, vz);

    const hp = hero.root.position;
    if (strength > 0.08) {
      hp.x += vx * dt;
      hp.z += vz * dt;
      pushOut(hp, rider.on ? 1.5 : 0.45, air.y);
      hero.heading = turnToward(hero.heading, Math.atan2(vx, vz), dt * (rider.on ? 6 : 12));
      // Pushing sideways swings the camera round, so she can steer anywhere.
      // Walking toward the camera does not turn it, so her face stays in view.
      view.yaw -= move.x * 1.25 * dt;
      const last = trail[0];
      if (Math.hypot(hp.x - last.x, hp.z - last.z) > 0.2) {
        trail.unshift({ x: hp.x, z: hp.z, y: air.y });
        trail.length = Math.min(trail.length, 80);
      }
      // A little trail of sparkles follows her feet.
      trailTimer -= dt;
      if (trailTimer <= 0 && wet) {
        // Wading: little splashes instead of sparkles.
        trailTimer = 0.09;
        for (let i = 0; i < 2; i += 1) {
          sparkles.emit(hp.x + (Math.random() - 0.5) * 0.7, 0.12, hp.z + (Math.random() - 0.5) * 0.7, {
            vx: (Math.random() - 0.5) * 1.6,
            vy: 1.6 + Math.random() * 1.4,
            vz: (Math.random() - 0.5) * 1.6,
            color: WATER_TONES[Math.floor(Math.random() * WATER_TONES.length)],
            span: 0.45 + Math.random() * 0.2,
            size: 0.2 + Math.random() * 0.12,
            drag: 0.5,
            gravity: 7,
          });
        }
        wade.step -= 1;
        if (wade.step <= 0) {
          wade.step = 4;
          audio.splash(false);
        }
      } else if (trailTimer <= 0) {
        trailTimer = 0.07;
        sparkles.emit(hp.x + (Math.random() - 0.5) * 0.5, 0.15 + Math.random() * 0.5, hp.z + (Math.random() - 0.5) * 0.5, {
          vy: 0.7 + Math.random() * 0.6,
          color: trailTones[Math.floor(Math.random() * trailTones.length)],
          span: 0.8 + Math.random() * 0.5,
          size: 0.22 + Math.random() * 0.14,
          drag: 1,
          gravity: 0.2,
        });
      }
    }
    // ---- jumping, landing, bouncing ----
    if (playing) {
      air.buffer = move.jump ? 0.14 : Math.max(0, air.buffer - dt);
      const before = air.y;
      if (air.grounded) {
        const ground = play.groundAt(hp.x, hp.z, air.y);
        if (ground < air.y - 0.05) {
          air.grounded = false; // walked off an edge: a moment's grace to still jump
          air.coyote = 0.12;
        } else {
          air.y = ground;
        }
      }
      if (air.buffer > 0 && (air.grounded || air.coyote > 0 || (air.jumps < 2 && !rider.on))) {
        const second = !(air.grounded || air.coyote > 0);
        air.vy = rider.on ? 13.5 : second ? 9.2 : 10.2;
        air.jumps = second ? 2 : 1;
        air.grounded = false;
        air.coyote = 0;
        air.buffer = 0;
        audio.jump(second);
        if (second) burst(hp.x, air.y + 0.4, hp.z, 10, { speed: 2, size: 0.26, span: 0.5, up: 0 });
      }
      if (!air.grounded) {
        air.coyote = Math.max(0, air.coyote - dt);
        // Letting go of the button early makes a shorter hop.
        air.vy -= (air.vy > 0 && !move.jumpHeld ? 62 : 30) * dt;
        air.y += air.vy * dt;
        const ground = play.groundAt(hp.x, hp.z, before);
        if (air.vy <= 0 && air.y <= ground) {
          air.y = ground;
          const on = play.under(hp.x, hp.z, ground);
          if (on && on.bounce) {
            air.vy = on.bounce * (rider.on ? 0.85 : 1);
            air.jumps = 1;
            on.squash = 1;
            audio.boing();
          } else if (on && on.crate) {
            air.vy = 7; // a little hop off the broken crate
            air.jumps = 1;
            smashNear(on.x, on.z, 0.5);
          } else {
            air.vy = 0;
            air.grounded = true;
            air.jumps = 0;
            air.squash = 1;
            if (rider.on && ground < -0.12) {
              splash(hp.x, hp.z, 34);
              audio.stomp();
            } else if (rider.on) {
              audio.stomp();
              smashNear(hp.x, hp.z, 3.2);
              burst(hp.x, 0.3, hp.z, 16, { speed: 3.5, size: 0.3, span: 0.6, up: 0.5 });
            } else if (ground < -0.12) {
              splash(hp.x, hp.z, 18);
            } else {
              audio.land();
            }
          }
        }
      }
      air.squash = Math.max(0, air.squash - dt * 5);
      // Stretch on the way up, squash on landing.
      hero.stretch(air.grounded ? -Math.sin(air.squash * Math.PI) * 0.16 : Math.max(-0.1, Math.min(0.16, air.vy * 0.012)));
    }
    hero.root.rotation.y = hero.heading;
    hero.root.position.y = air.y;
    if (dino) {
      if (rider.on) {
        dino.root.position.set(hp.x, air.y, hp.z);
        dino.root.rotation.y = hero.heading;
        if (dino.update(dt, strength > 0.08 ? speed : 0, !air.grounded)) {
          audio.stomp();
          smashNear(hp.x, hp.z, 2.4);
        }
        hero.root.position.y = dino.seat().y - 0.42 * (hero.height / 2.2);
      } else {
        dino.update(dt, 0, false);
      }
    }
    hero.update(dt, strength > 0.08 && !rider.on ? speed : 0, camera);

    // Coins
    if (playing) {
      coins.update(time, hp.x, air.y, hp.z, rider.on ? 2.6 : 1.2, (coin) => {
        addCoins(1);
        if (air.y < -0.12) questAdd('sharky'); // caught while wading
        if (activeBounds === EPCOT.box) questAdd('chef');
        if (activeBounds === ANIMAL.box) questAdd('professor');
        audio.coin();
        sparkles.emit(coin.x, coin.y, coin.z, { vy: 2.5, color: SPARK_TONES[1], span: 0.5, size: 0.4, drag: 1, gravity: 2 });
      });
    }
    play.update(dt);
    // Treasure chests
    if (playing) {
      chestTimer -= dt;
      const glint = chestTimer <= 0;
      if (glint) chestTimer = 0.28;
      for (const chest of world.chests) {
        if (chest.pop > 0) {
          chest.pop = Math.max(0, chest.pop - dt * 2.2);
          chest.open.scale.setScalar(1.35 * (1 + Math.sin(chest.pop * Math.PI) * 0.35));
        }
        if (chest.done) continue;
        const gap = Math.hypot(hp.x - chest.x, hp.z - chest.z);
        if (gap < (rider.on ? 3.2 : 1.9) && Math.abs(air.y - chest.y) < 1.7) openChest(chest);
        else if (glint && gap < 40) {
          // A glint now and then, so she spots it from across the square.
          sparkles.emit(chest.x + (Math.random() - 0.5) * 1.2, chest.y + 1.1 + Math.random() * 0.8, chest.z + (Math.random() - 0.5) * 1.2, { vy: 0.9, color: SPARK_TONES[1], span: 0.9, size: 0.3, drag: 1, gravity: 0 });
        }
      }
    }

    // The others follow in a line along her trail (not while on a ride).
    for (let i = 1; i < people.length && !riding.ride; i += 1) {
      const follower = people[i];
      // Two walk either side and one tucks in behind, so the hero is never hidden.
      // On raptors they spread out, so nobody is hidden behind the T-Rex.
      const [back, side] = (rider.on ? [[11, -3.3], [11, 3.3], [19, 0]] : [[5, -1.05], [5, 1.05], [9, 0]])[i - 1];
      const spot = trail[Math.min(trail.length - 1, back)];
      const fp = follower.root.position;
      const dx = spot.x + Math.cos(hero.heading) * side - fp.x;
      const dz = spot.z - Math.sin(hero.heading) * side - fp.z;
      const gap = Math.hypot(dx, dz);
      let followerSpeed = 0;
      if (gap > 0.25) {
        followerSpeed = Math.min(pace * 1.25, gap * 4);
        fp.x += (dx / gap) * followerSpeed * dt;
        fp.z += (dz / gap) * followerSpeed * dt;
        follower.heading = turnToward(follower.heading, Math.atan2(dx, dz), dt * 10);
      }
      follower.root.rotation.y = follower.heading;
      const ground = follower.ground === undefined ? fp.y : follower.ground;
      follower.ground = ground + ((spot.y || 0) - ground) * Math.min(1, dt * 14); // they hop where she hopped
      // While she is on the T-Rex, each of them rides a raptor.
      const seatY = raptors ? raptors.place(i - 1, dt, fp.x, follower.ground, fp.z, follower.heading, followerSpeed, Math.abs((spot.y || 0) - follower.ground) > 0.4) : follower.ground;
      fp.y = seatY > follower.ground + 0.05 ? Math.max(follower.ground, seatY - 0.42 * (follower.height / 2.2)) : follower.ground;
      follower.update(dt, rider.on ? 0 : followerSpeed, camera);
    }

    // Trixie trots along behind everyone, a little to one side.
    if (pet && pet.root.visible) {
      const spot = trail[Math.min(trail.length - 1, 15)];
      const pp = pet.root.position;
      const dx = spot.x + Math.cos(hero.heading) * 1.7 - pp.x;
      const dz = spot.z - Math.sin(hero.heading) * 1.7 - pp.z;
      const gap = Math.hypot(dx, dz);
      let petSpeed = 0;
      if (gap > 30) {
        pp.set(spot.x, spot.y || 0, spot.z); // left far behind (after a ride): catch up at once
      } else if (gap > 0.35 && !riding.ride) {
        petSpeed = Math.min(pace * 1.3, gap * 3.5);
        pp.x += (dx / gap) * petSpeed * dt;
        pp.z += (dz / gap) * petSpeed * dt;
        pet.heading = turnToward(pet.heading, Math.atan2(dx, dz), dt * 9);
      }
      const want = riding.ride ? 0 : spot.y || 0;
      const up = Math.abs(want - pp.y) > 0.3;
      pp.y += (want - pp.y) * Math.min(1, dt * 10);
      pet.root.rotation.y = pet.heading;
      pet.update(dt, petSpeed, up);
    }

    // Rides: a board button near a gate, and the ride itself.
    // Which park is she in? Only that one's rides are drawn and kept moving (none at the house or the hotel).
    const parkNow = activeBounds === BOUNDS ? 'park' : activeBounds === EPCOT.box ? 'epcot' : activeBounds === ANIMAL.box ? 'animal' : '';
    for (const [name, group] of Object.entries(parkGroups)) group.visible = name === parkNow;
    for (const ride of rides) if (RIDE_PARK.get(ride) === parkNow) ride.idle(time, riding.ride === ride, dt, rideContext);
    if (riding.ride) {
      const ride = riding.ride;
      const t = time - riding.since;
      rideContext.move.x = pressed.x;
      rideContext.move.y = pressed.y;
      rideContext.time = time;
      rideContext.tap = riding.tap || pressed.action || pressed.jump;
      riding.tap = false;
      if (rideContext.tap && (pressed.action || pressed.jump)) hero.cheer();
      ride.update(dt, t, rideContext);
      const shown = ride.score();
      if (shown !== riding.shown) {
        riding.shown = shown;
        scoreEl.textContent = shown;
        scoreEl.classList.remove('pop');
        void scoreEl.offsetWidth; // restart the little bounce
        scoreEl.classList.add('pop');
      }
      for (let i = 1; i < people.length; i += 1) people[i].update(dt, 0, camera);
      if (t >= ride.seconds || (ride.finished && ride.finished())) finishRide();
    } else if (playing) {
      const near = rider.on
        ? offStop
        : stops.find((stop) => Math.hypot(hp.x - stop.x, hp.z - stop.z) < stop.reach && Math.abs(air.y - (stop.y || 0)) < 1.5 && (!stop.ready || stop.ready())) || null;
      if (near !== riding.near) {
        riding.near = near;
        boardEl.classList.toggle('show', Boolean(near));
        boardEl.classList.toggle('small', near === offStop);
        if (near) boardEl.textContent = typeof near.label === 'function' ? near.label() : near.label;
      }
      if (near && move.action) {
        near.go();
        // What the button says may have changed with the press (a found snowman, a finished job).
        if (typeof near.label === 'function') boardEl.textContent = near.label();
      }
    }
    treatPopup.update(dt);
    friends.update(dt, hp.x, hp.z);
    // The parade: it sets off by itself now and then, never in the middle of a ride.
    story.update(dt);
    finale.update(dt);
    snowmen.update(dt, time, camera);
    steamboat.update(dt, time, camera);
    if (world.sets.marker && world.sets.marker.visible) {
      world.sets.marker.rotation.y = time * 2;
      world.sets.marker.position.y = (world.sets.marker.userData.y || 3.4) + Math.sin(time * 2.4) * 0.2;
    }
    if (playing && !riding.ride && !story.active()) {
      playClock += dt;
      if (!parade.isOn() && playClock >= nextParade && activeBounds === BOUNDS) {
        nextParade = playClock + 300;
        startParade(false);
      }
    }
    if (parade.isOn()) {
      const result = parade.update(dt, hp, playing && !riding.ride && wandTapped);
      if (result && result.toss && playing && !riding.ride) {
        // A star flies from the float to her: one coin each.
        const { x, y, z } = result.toss;
        for (let i = 0; i < 8; i += 1) {
          const k = i / 8;
          sparkles.emit(x + (hp.x - x) * k, y + (air.y + 1.2 - y) * k + Math.sin(k * Math.PI) * 1.6, z + (hp.z - z) * k, { vy: 0.4, color: SPARK_TONES[1], span: 0.5 + k * 0.3, size: 0.42 - k * 0.12, drag: 1, gravity: 0 });
        }
        addCoins(1);
        questAdd('minstrel');
        audio.chime(parade.caught() % 8);
      }
      if (result && result.ended) {
        audio.setParade(false);
        if (parade.caught() > 0) toast(`The parade waved goodbye. You caught ${parade.caught()} stars!`, 4);
      }
    }
    wandTapped = false;

    // The grandparents and Cousin turn to watch her and wave when she is close.
    for (const person of others) {
      const dx = hp.x - person.root.position.x;
      const dz = hp.z - person.root.position.z;
      const close = Math.hypot(dx, dz) < 9;
      person.root.rotation.y = turnToward(person.root.rotation.y, close ? Math.atan2(dx, dz) : person.home, dt * 4);
      // Their real voice says hello as she walks up (the story plays its own goodbye).
      if (close && !person.wasClose && playing && !story.active()) voices.play(person.id, { cooldown: 45 });
      person.wasClose = close;
      person.wave -= dt;
      if (close && person.wave <= 0) {
        person.wave = 3 + Math.random() * 2;
        person.cheer();
      }
      person.update(dt, 0, camera);
    }

    // Star Keys
    for (const key of keys) {
      if (!key.mesh.visible) continue;
      key.mesh.rotation.y = time * 2 + key.index;
      key.mesh.position.y = key.y + Math.sin(time * 2.4 + key.index) * 0.14;
      key.sparkle -= dt;
      if (key.sparkle <= 0) {
        key.sparkle = 0.35 + Math.random() * 0.4;
        sparkles.emit(key.x + (Math.random() - 0.5) * 0.9, key.y - 0.45 + Math.random() * 1.1, key.z + (Math.random() - 0.5) * 0.9, {
          vy: 0.5, color: SPARK_TONES[1], span: 0.9, size: 0.2, drag: 0.5, gravity: -0.2,
        });
      }
      if (key.pop > 0) {
        key.pop += dt * 3;
        key.mesh.scale.setScalar(1 + key.pop * 1.6);
        key.mesh.position.y += key.pop * 1.4;
        if (key.pop >= 1) key.mesh.visible = false;
      } else if (playing && Math.hypot(hp.x - key.x, hp.z - key.z) < (rider.on ? 2.8 : 1.5) && Math.abs(air.y + 1 - key.y) < (rider.on ? 4.5 : 1.9)) {
        key.pop = 0.001;
        found.add(key.index);
        localStorage.setItem('omft.keys', JSON.stringify([...found]));
        audio.chime(found.size - 1);
        showCount();
        keyGlow.size.setX(key.index, 0);
        keyGlow.size.needsUpdate = true;
        burst(key.x, key.y + 0.15, key.z, 40, { speed: 4.5, size: 0.4, span: 1.1 });
        people.forEach((person) => person.cheer());
        if (found.size === keys.length) {
          audio.fanfare();
          toast('You found every Star Key! Watch the sky!', 7);
          sky.target = 1;
          showSky();
          showArmed = true;
        } else {
          toast(`Star Key ${found.size} of ${keys.length}!`, 2);
        }
      }
    }

    // Day and night ease into each other.
    if (sky.level !== sky.target) {
      const step = dt * (mode.name === 'intro' ? 0.4 : 0.5);
      sky.level = sky.level < sky.target ? Math.min(sky.target, sky.level + step) : Math.max(sky.target, sky.level - step);
      applyNight(sky.level);
    }
    {
      const showing = time < showUntil && sky.level > 0.5 ? 1 : 0;
      castleShow.level += (showing - castleShow.level) * Math.min(1, dt * 1.5);
      const k = castleShow.level;
      const on = k > 0.01;
      castleShow.wash.setStrength(k * 0.5);
      if (on) {
        // The colours drift round the castle.
        const count = castleShow.wash.color.count;
        for (let i = 0; i < count; i += 1) {
          const at = (time * 0.35 + i * 0.21) % WASH.length;
          washTone.copy(WASH[Math.floor(at)]).lerp(WASH[(Math.floor(at) + 1) % WASH.length], at % 1);
          castleShow.wash.color.setXYZ(i, washTone.r, washTone.g, washTone.b);
        }
        castleShow.wash.color.needsUpdate = true;
      }
      for (const { beam, phase } of castleShow.beams) {
        beam.visible = on;
        beam.material.opacity = k * 0.09;
        beam.rotation.z = Math.sin(time * 0.5 + phase) * 0.55;
        beam.rotation.x = -0.25 + Math.sin(time * 0.37 + phase * 2) * 0.2;
      }
    }
    if (showRestore !== null && time > showUntil + 2) {
      sky.target = showRestore;
      showRestore = null;
    }
    if (showArmed && sky.level > 0.75) {
      showArmed = false;
      showUntil = time + 26;
      nextRocket = time;
    }

    // Fireworks: a big show after the last key, a gentle one now and then at night.
    const big = time < showUntil;
    if (time > nextRocket && (big || sky.level > 0.6)) {
      launchRocket(mode.name !== 'title');
      nextRocket = time + (big ? 0.35 + Math.random() * 0.5 : mode.name === 'title' ? 1.6 + Math.random() * 1.6 : 4 + Math.random() * 4);
    }
    for (let i = rockets.length - 1; i >= 0; i -= 1) {
      const rocket = rockets[i];
      rocket.y += rocket.speed * dt;
      rocket.speed = Math.max(20, rocket.speed - 24 * dt);
      fire.emit(rocket.x, rocket.y, rocket.z, { vy: -2, color: FIRE_TONES[1], span: 0.45, size: 1.1, drag: 0, gravity: 0 });
      if (rocket.y >= rocket.top) {
        explode(rocket);
        rockets.splice(i, 1);
      }
    }
    sparkles.update(dt);
    fire.update(dt);

    if (playing && !greeted && time - mode.since > 0.8) {
      greeted = true;
      toast(move.gamepad ? 'Stick to run, button to jump. Jump again in the air to go higher!' : 'Drag to run. Tap ⬆ to jump, and again in the air to go higher!', 7);
    }

    world.update(time, dt);
    lagoonShow.update(dt, time);
    if (lagoonShowOn && (!lagoonShow.active() || Math.hypot(hero.root.position.x - lagoonShow.stop.x, hero.root.position.z - lagoonShow.stop.z) > 8)) endLagoonShow(); // it finished, or she walked off
    styleUniforms.uTime.value = time;

    // ---- camera ----
    // Play: behind and above her, looking ahead and a little up so the castle shows.
    // If a building would be in the way, the camera moves in closer and a little higher.
    view.distance += ((rider.on ? 15 : 10.5) - view.distance) * Math.min(1, dt * 3);
    view.height += ((rider.on ? 7.4 : 4.9) - view.height) * Math.min(1, dt * 3);
    let reach = view.distance;
    for (; reach > 3.5; reach -= 0.5) {
      const cx = hp.x - forward.x * reach;
      const cz = hp.z - forward.z * reach;
      if (!world.colliders.some((c) => c.r >= 2.5 && c.top === undefined && Math.hypot(cx - c.x, cz - c.z) < c.r + 0.8)) break;
    }
    view.reach += (reach - view.reach) * Math.min(1, dt * 5);
    wantPosition.set(hp.x - forward.x * view.reach, view.height + (view.distance - view.reach) * 0.3 + air.y * 0.55, hp.z - forward.z * view.reach);
    wantLook.set(hp.x + forward.x * 4, 2.5 + air.y * 0.7 + (rider.on ? 1.5 : 0), hp.z + forward.z * 4);
    // Under the big silver ball at Epcot the camera keeps below it, never inside.
    const underBall = Math.hypot(wantPosition.x - EPCOT.plaza.x, wantPosition.z - EPCOT.plaza.z);
    if (underBall < BALL.r + 0.8) wantPosition.y = Math.min(wantPosition.y, BALL.y - Math.sqrt(Math.max(0, (BALL.r + 0.8) ** 2 - underBall * underBall)) - 0.5);
    if (debug.shot) {
      camera.position.fromArray(debug.shot.from);
      look.fromArray(debug.shot.to);
    } else if (riding.ride) {
      riding.ride.view(time - riding.since, rideContext, wantPosition, wantLook);
      const ease = riding.snap ? 1 : Math.min(1, dt * 3.5);
      riding.snap = false;
      camera.position.lerp(wantPosition, ease);
      look.lerp(wantLook, ease);
    } else if (mode.name === 'title') {
      // A slow drift in front of the castle.
      const a = Math.sin(time * 0.11) * 0.5;
      camera.position.set(Math.sin(a) * 30, 6.5 + Math.sin(time * 0.17) * 1.2, PLAZA.z + 30 + Math.cos(a) * 10);
      look.set(CASTLE.x, 17, CASTLE.z);
    } else if (mode.name === 'intro') {
      // Glide from the castle back to the family at the gate.
      const t = clamp((time - mode.since) / 4.2, 0, 1);
      const e = smooth(0, 1, t);
      camera.position.lerpVectors(introFrom.position, wantPosition, e);
      camera.position.y += Math.sin(e * Math.PI) * 9;
      look.lerpVectors(introFrom.look, wantLook, e);
      if (t >= 1) {
        mode.name = 'play';
        mode.since = time;
      }
    } else if (cameraSnap) {
      // After a jump to somewhere new the camera goes straight there.
      cameraSnap = false;
      camera.position.copy(wantPosition);
      look.copy(wantLook);
    } else {
      camera.position.x = lerp(camera.position.x, wantPosition.x, Math.min(1, dt * 6));
      camera.position.z = lerp(camera.position.z, wantPosition.z, Math.min(1, dt * 6));
      camera.position.y = lerp(camera.position.y, wantPosition.y, Math.min(1, dt * 6));
      look.lerp(wantLook, Math.min(1, dt * 8));
    }
    camera.lookAt(look);

    sun.target.position.set(hp.x, 0, hp.z);
    sun.position.copy(sun.target.position).add(sunOffset);
    lantern.position.set(hp.x, 2.6, hp.z);
  }

  let last = performance.now();
  let running = true;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000) * debug.speed;
    if (running) watchSpeed((now - last) / 1000);
    last = now;
    if (running) {
      update(dt);
      looks.render();
      postcards.afterRender();
    }
    requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => {
    running = document.visibilityState === 'visible';
    last = performance.now();
    if (running) audio.resume();
  });
  // The look is applied last, once everything in the park exists (see style.js).
  debug.styled = styleScene(scene);
  requestAnimationFrame(frame);

  return {
    usesRealCastle: world.usesRealCastle,
    usesRealHero: hero.isModel,
    isPlaying: () => mode.name !== 'title',
    // for tests
    debug: Object.assign(debug, {
      sky,
      quality,
      memories,
      quests,
      questAdd,
      voices,
      audio,
      scene,
      travel,
      snowmen,
      finale,
      story,
      teleport,
      raptors,
      parade,
      startParade,
      friends,
      book,
      shop,
      clock: () => ({ time, showUntil, showRestore }),
      pet,
      addCoins,
      hero, keys, found, view, people, others, renderer, cameraObject: camera, world, mode, scene, getTreat, air, play, dino, rider, mountDino, hopOff,
      start: startPlaying,
      setNight: (value) => {
        sky.target = value;
        sky.level = value;
        applyNight(value);
        showSky();
      },
      skipIntro: () => {
        localStorage.setItem('omft.story', '1'); // tests go straight to the park
        startPlaying();
        mode.name = 'play';
      },
      wand: () => hud.querySelector('.wand').click(),
      rides,
      riding,
      startRide,
      rocket: () => launchRocket(false),
    }),
  };
}
