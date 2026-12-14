// Park friends: original characters who stand around the park, wave when
// she comes near, and sign her autograph book. The models are from
// Quaternius's public-domain Pirate Kit, with their swords and axes taken
// away; the names and notes are this game's own.

import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ANIMAL, EPCOT, PIER, SHIP, onShip, roundLagoon } from './layout.js';

const deck = onShip(1.1, -0.4);
// `turn` is the way each one faces when nobody is near. `where` is the hint
// shown in the book before they have signed.
export const FRIENDS = [
  { id: 'captain', file: 'Captain', name: 'Captain Rusty', icon: '🦜', x: deck.x, z: deck.z, y: 1.0 * SHIP.scale, turn: Math.PI / 2, height: 2.0, where: 'On the pirate ship', note: 'Fair winds, {name}! You are part of my crew now.' },
  { id: 'sharky', file: 'Sharky', name: 'Sharky', icon: '🦈', x: PIER.from + 6.4, z: PIER.z + 2.2, y: 0, turn: 1.2, height: 2.05, where: 'By the pier at the lake', note: 'Chomp chomp, {name}! Best splash I ever saw.' },
  { id: 'annie', file: 'Annie', name: 'Explorer Annie', icon: '🧭', x: -52.5, z: -10.5, y: 0, turn: 0.9, height: 1.85, where: 'In Adventureland', note: 'Keep exploring, {name}. The best treasure is round the next corner.' },
  // Epcot: a chef by France and a Viking by Norway (each stands a little to one side of the country's sign).
  { id: 'chef', file: 'Chef', name: 'Chef Margot', icon: '🥐', x: roundLagoon(270, 38.5).x, z: EPCOT.z + 2.6, y: 0, turn: Math.PI / 2, height: 1.85, where: 'By France in Epcot', note: 'Bon appétit, {name}! You are my favourite taster.' },
  { id: 'viking', file: 'Viking', name: 'Ingrid the Viking', icon: '🛡️', x: roundLagoon(60, 38.5).x + 1.3, z: roundLagoon(60, 38.5).z + 2.2, y: 0, turn: -1.05, height: 1.95, where: 'By Norway in Epcot', note: 'Skål, {name}! You are as brave as a Viking.' },
  // Animal Kingdom: a ranger in Africa and a fossil-digger in DinoLand.
  { id: 'ranger', file: 'Ranger', name: 'Ranger Josie', icon: '🔭', x: ANIMAL.lands.africa.x - 5.5, z: ANIMAL.lands.africa.z + 3, y: 0, turn: 0.97, height: 1.85, where: 'In Africa at Animal Kingdom', note: 'Keep your eyes open, {name}. The animals love you!' },
  { id: 'professor', file: 'Professor', name: 'Professor Bones', icon: '🦴', x: ANIMAL.lands.dino.x - 3, z: ANIMAL.lands.dino.z - 6, y: 0, turn: -2.04, height: 1.9, where: 'In DinoLand at Animal Kingdom', note: 'Dig, dig, dig, {name}! You are a true explorer.' },
  { id: 'minstrel', file: 'Minstrel', name: 'Max the Minstrel', icon: '🎵', x: -7.6, z: -19.6, y: 0, turn: 2.5, height: 1.9, where: 'On the square by the castle', note: 'A song for {name}: la la la, what a magical day!' },
];
// Each friend has one job for her. `goal` is how many of the thing it takes;
// the game counts them (see `questAdd` in game.js). Finishing a job and going
// back to the friend earns `coins`.
export const QUESTS = {
  captain: { goal: 1, coins: 25, ask: 'Can you win a medal on my star cannon? It is on the deck beside me.', short: 'Win a medal on the star cannon' },
  sharky: { goal: 8, coins: 20, ask: 'Splash into the lake and catch 8 coins while you wade!', short: 'Catch coins while wading' },
  annie: { goal: 3, coins: 20, ask: 'There are treasure chests hidden round the park. Can you open 3?', short: 'Open treasure chests' },
  chef: { goal: 12, coins: 25, ask: 'Could you gather 12 coins from round the lagoon? I need them for my recipe!', short: 'Collect coins in Epcot' },
  viking: { goal: 1, coins: 25, ask: 'Sail the ice boats, out past my hall, and win a medal!', short: 'Win a medal on the ice boats' },
  ranger: { goal: 1, coins: 25, ask: 'Take the safari truck and win a medal. Photograph everyone you can!', short: 'Win a medal on the safari' },
  professor: { goal: 10, coins: 25, ask: "Collect 10 coins in Animal Kingdom. Some are under my dinosaur's ribs!", short: 'Collect coins in Animal Kingdom' },
  minstrel: { goal: 10, coins: 20, ask: 'Catch 10 stars from the parade on Main Street. (The prize shop can start one.)', short: 'Catch stars at the parade' },
};

// Two more pages are signed by friends who are already in the park.
export const EXTRA_PAGES = [
  { id: 'rexy', name: 'Rexy the T-Rex', icon: '🦖', where: 'Ride the T-Rex in Frontierland', note: 'ROAR! (That means: {name} is my favourite rider.)', paw: true },
  { id: 'cousin', name: 'Cousin', icon: '🍦', where: "Get a treat at Cousin's Cart", note: 'Merry Christmas, {name}! Love from your Cousin.' },
  // From the public domain (see D-049): Pooh as in the 1926 book, Mickey and Minnie as in the 1928 film.
  { id: 'pooh', name: 'Winnie-the-Pooh', icon: '🍯', where: 'By the Honey Pot Ride', note: 'Hello, {name}! Is it time for a little something?' },
  { id: 'mickey', name: 'Steamboat Mickey', icon: '🎵', where: 'On the steamboat by the lake', note: 'Toot toot, {name}! Welcome aboard!' },
  { id: 'minnie', name: 'Steamboat Minnie', icon: '🌼', where: 'On the steamboat by the lake', note: 'Hello, {name}! Come and sing along with us!' },
  { id: 'pip', name: 'Chef Pip', icon: '🧀', where: 'By the Little Chef Kitchen in Epcot', note: 'Bonjour, {name}! You are the best little chef I know.', paw: true },
  { id: 'yeti', name: 'The Friendly Yeti', icon: '🐾', where: 'By Expedition Everest in Animal Kingdom', note: 'HELLO, {name}! (That is a yeti hug.)', paw: true },
];
export const PAGES = [...FRIENDS, ...EXTRA_PAGES];

export async function createFriends(scene, loader, base, solid) {
  const list = [];
  for (const spec of FRIENDS) {
    let gltf = null;
    try {
      gltf = await loader.loadAsync(`${base}/kit/friends/${spec.file}.glb`);
    } catch {
      continue; // the park works without them
    }
    const model = SkeletonUtils.clone(gltf.scene);
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.frustumCulled = false;
    });
    const box = new THREE.Box3().setFromObject(model);
    model.scale.setScalar(spec.height / (box.max.y - box.min.y));
    const root = new THREE.Group();
    root.add(model);
    root.position.set(spec.x, spec.y, spec.z);
    root.rotation.y = spec.turn;
    scene.add(root);
    if (solid) solid(spec.x, spec.z, 0.55);

    const mixer = new THREE.AnimationMixer(model);
    const clip = (name) => gltf.animations.find((c) => c.name === name || c.name.endsWith(`|${name}`));
    const actions = {};
    for (const name of ['Idle', 'Wave', 'Yes']) {
      const found = clip(name);
      if (!found) continue;
      actions[name] = mixer.clipAction(found);
      actions[name].play();
      actions[name].setEffectiveWeight(name === 'Idle' ? 1 : 0);
    }
    list.push({ ...spec, root, mixer, actions, heading: spec.turn, wave: 0, yes: 0, hop: 0 });
  }

  return {
    list,
    // A happy nod and a hop when she collects the autograph.
    greet(friend) {
      friend.yes = 1.6;
      friend.hop = 1;
    },
    update(dt, hx, hz) {
      for (const friend of list) {
        const dx = hx - friend.x;
        const dz = hz - friend.z;
        const gap = Math.hypot(dx, dz);
        friend.root.visible = gap < 90; // not drawn from another park
        const near = gap < 11;
        // Turn to face her when she is near; back to the usual pose otherwise.
        const want = near ? Math.atan2(dx, dz) : friend.turn;
        let diff = want - friend.heading;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        friend.heading += diff * Math.min(1, dt * 5);
        friend.root.rotation.y = friend.heading;
        friend.yes = Math.max(0, friend.yes - dt);
        friend.wave += ((near && friend.yes <= 0 ? 1 : 0) - friend.wave) * Math.min(1, dt * 6);
        const yes = friend.yes > 0 ? 1 : 0;
        if (friend.actions.Yes) friend.actions.Yes.setEffectiveWeight(yes);
        if (friend.actions.Wave) friend.actions.Wave.setEffectiveWeight(friend.wave * (1 - yes));
        if (friend.actions.Idle) friend.actions.Idle.setEffectiveWeight((1 - friend.wave) * (1 - yes));
        friend.hop = Math.max(0, friend.hop - dt * 1.5);
        friend.root.position.y = friend.y + Math.abs(Math.sin(friend.hop * Math.PI * 2)) * 0.4 * friend.hop;
        if (gap < 60) friend.mixer.update(dt); // no need to animate them from across the park
      }
    },
  };
}

// ---- the autograph book ----
// `game` gives it: name (who the book belongs to), onComplete().
// Returns { sign(id) -> true if it is a new page, open(), count() }.
export function createBook(ui, pill, game) {
  const signed = new Set();
  try {
    for (const id of JSON.parse(localStorage.getItem('omft.autographs')) || []) signed.add(id);
  } catch {
    // start with an empty book
  }
  const text = (page) => page.note.replace('{name}', game.name);
  const panel = document.createElement('div');
  panel.className = 'panel book';
  panel.innerHTML = '<div class="sheet"><div class="shophead"><h2>📖 Autograph book</h2><button class="round close" aria-label="Back to the park">✕</button></div><div class="pages"></div></div>';
  ui.appendChild(panel);
  const card = document.createElement('div');
  card.className = 'panel autograph';
  card.innerHTML = '<div class="sheet"><div class="who"></div><div class="note"></div><div class="sig"></div><div class="job"></div><div class="foot"><button class="wide close">Thank you!</button></div></div>';
  ui.appendChild(card);
  const close = (el) => el.classList.remove('open');
  panel.querySelector('.close').addEventListener('click', () => close(panel));
  card.querySelector('.close').addEventListener('click', () => close(card));
  panel.addEventListener('click', (event) => {
    if (event.target === panel) close(panel);
  });

  const signature = (page) => (page.paw ? '<span class="paw">🐾</span>' : page.name);
  function refresh() {
    pill.querySelector('.n').textContent = `${signed.size} / ${PAGES.length}`;
    const pages = panel.querySelector('.pages');
    pages.textContent = '';
    for (const page of PAGES) {
      const el = document.createElement('div');
      const has = signed.has(page.id);
      el.className = `page${has ? ' signed' : ''}`;
      el.innerHTML = has
        ? `<span class="icon">${page.icon}</span><span class="note">${text(page)}</span><span class="sig">${signature(page)}</span>${game.questDone(page.id) ? '<span class="star">⭐ Job done</span>' : ''}`
        : `<span class="icon unknown">?</span><span class="note">${page.where}</span><span class="sig blank">not signed yet</span>`;
      pages.appendChild(el);
    }
  }
  refresh();
  pill.addEventListener('click', () => {
    refresh();
    panel.classList.add('open');
  });

  return {
    count: () => signed.size,
    refresh,
    has: (id) => signed.has(id),
    sign(id) {
      const page = PAGES.find((p) => p.id === id);
      if (!page || signed.has(id)) return false;
      signed.add(id);
      localStorage.setItem('omft.autographs', JSON.stringify([...signed]));
      refresh();
      card.querySelector('.who').textContent = `${page.icon} ${page.name} signed your book!`;
      card.querySelector('.note').textContent = text(page);
      card.querySelector('.job').textContent = QUESTS[id] ? `🎯 A job for you: ${QUESTS[id].ask}` : '';
      card.querySelector('.sig').innerHTML = signature(page);
      card.classList.add('open');
      // It closes by itself after a while, so it never holds up the game.
      clearTimeout(card.timer);
      card.timer = setTimeout(() => close(card), QUESTS[id] ? 11000 : 7000);
      if (signed.size === PAGES.length) game.onComplete();
      return true;
    },
  };
}
