// Fly Home: the end of the trip. From a signpost by the Magic Kingdom's gate
// the family flies home through a sunset (tap the clouds to turn them into
// hearts and stars), lands at Anya and Peepaw's house, tells them about the
// trip from a little scrapbook of what she did, poses for a family photo, and
// can fly back to the parks whenever she likes. Nothing here can go wrong.
//
// The flight is ordinary page elements (it reuses the story's cabin look);
// the house is the same set the story begins at.

import { HOME } from './layout.js';

const SHAPES = ['❤️', '⭐', '💖', '🌟', '🏰', '🌈'];

export function createFinale(game) {
  const { ui, audio, names } = game;
  const state = { step: 'off', clock: 0, popped: 0, photo: 0 };

  // ---- the flight ----
  const flight = document.createElement('div');
  flight.className = 'flight homeward';
  flight.innerHTML = `
    <div class="bins"></div>
    <div class="row">
      <div class="pane">
        <div class="sky">
          <div class="sun"></div>
          <div class="tapclouds"></div>
          <div class="wing"></div>
        </div>
        <div class="blind"></div>
      </div>
      <div class="side">
        <div class="cabin">
          <div class="who">Flying home!</div>
          <div class="hint">Tap the clouds to turn them into hearts and stars for ${names.grandma} and ${names.grandpa}.</div>
          <div class="tally">☁️ 0</div>
        </div>
        <button class="peek land">🛬 Land the plane</button>
      </div>
    </div>`;
  ui.appendChild(flight);
  const tapclouds = flight.querySelector('.tapclouds');
  const tally = flight.querySelector('.tally');
  let spawn = 0;
  function addCloud() {
    const cloud = document.createElement('button');
    cloud.className = 'tapcloud';
    cloud.style.top = `${8 + Math.random() * 62}%`;
    cloud.style.animationDuration = `${7 + Math.random() * 5}s`;
    cloud.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (cloud.classList.contains('done')) return;
      cloud.classList.add('done');
      cloud.textContent = SHAPES[Math.floor(Math.random() * SHAPES.length)];
      state.popped += 1;
      tally.textContent = `💖 ${state.popped}`;
      audio.unlock();
      audio.chime(state.popped - 1);
    });
    cloud.addEventListener('animationend', () => cloud.remove());
    tapclouds.appendChild(cloud);
  }
  flight.querySelector('.land').addEventListener('click', () => {
    if (state.step === 'flight') land();
  });

  // ---- the scrapbook she tells them about the trip from ----
  const book = document.createElement('div');
  book.className = 'panel tripbook';
  book.innerHTML = `
    <div class="sheet">
      <button class="close" aria-label="Close">✕</button>
      <h2>📖 Our trip</h2>
      <p class="tb-telling">Tap anything to tell ${names.grandma} and ${names.grandpa} about it!</p>
      <div class="tb-pages"></div>
    </div>`;
  ui.appendChild(book);
  book.querySelector('.close').addEventListener('click', () => {
    book.classList.remove('open');
  });
  function openBook() {
    const pages = book.querySelector('.tb-pages');
    pages.innerHTML = '';
    const telling = book.querySelector('.tb-telling');
    const add = (icon, title, note, line) => {
      const row = document.createElement('button');
      row.className = 'tb-page';
      row.innerHTML = `<span class="tb-icon"></span><span class="tb-what"></span><span class="tb-how"></span>`;
      row.querySelector('.tb-icon').textContent = icon;
      row.querySelector('.tb-what').textContent = title;
      row.querySelector('.tb-how').textContent = note;
      row.addEventListener('click', () => {
        telling.textContent = `“${line}”`;
        telling.classList.remove('said');
        void telling.offsetWidth;
        telling.classList.add('said');
        audio.chime(Math.floor(Math.random() * 6));
        game.cheer();
      });
      pages.appendChild(row);
    };
    for (const page of game.trip()) add(page.icon, page.title, page.note, page.line);
    book.classList.add('open');
  }

  const flash = document.createElement('div');
  flash.className = 'photo-flash';
  ui.appendChild(flash);

  function begin() {
    if (state.step !== 'off') return;
    state.step = 'flight';
    state.clock = 0;
    state.popped = 0;
    spawn = 0;
    tapclouds.innerHTML = '';
    tally.textContent = '☁️ 0';
    flight.classList.add('open', 'near');
    audio.whoosh();
  }
  function land() {
    state.step = 'home';
    flight.classList.remove('open');
    audio.fanfare();
    game.setBounds(HOME.box);
    game.placeFolks(true);
    game.teleport(HOME.start.x, HOME.start.z, Math.PI);
    game.setSky(0.42); // early evening
    game.banner(true);
    game.hearts(HOME.folks.x, HOME.folks.z);
    game.cheer();
    game.voice(['anya', 'peepaw']);
    game.say(`Welcome home! "Tell us all about your trip!" say ${names.grandma} and ${names.grandpa}.`, 7);
  }
  function photo() {
    if (state.step !== 'home' || state.photo > 0) return;
    // Everyone in a row in front of the house, looking at the camera.
    game.teleport(HOME.folks.x, HOME.folks.z + 2.2, 0);
    game.placeFolks(true, 3.9, 1.6); // the grandparents step out to either side, so nobody is hidden
    game.lineUp(HOME.folks.x, HOME.folks.z + 2.2);
    game.look([HOME.folks.x, 2.1, HOME.folks.z + 10.5], [HOME.folks.x, 1.35, HOME.folks.z + 1]);
    game.say('Say cheese!', 2);
    state.photo = 4.2;
  }
  function back() {
    if (state.step !== 'home') return;
    state.step = 'off';
    book.classList.remove('open');
    game.look(null);
    game.banner(false);
    game.placeFolks(false);
    game.setBounds(null);
    game.setSky(0);
    game.onFinish();
  }

  return {
    begin,
    land,
    back,
    openBook,
    photo,
    isOn: () => state.step !== 'off',
    get step() {
      return state.step;
    },
    // The buttons that appear at the house.
    stops() {
      return [
        { x: HOME.folks.x, z: HOME.folks.z + 1.6, reach: 3.2, label: '📖 Tell them about the trip', go: openBook, ready: () => state.step === 'home' && state.photo <= 0 },
        { x: HOME.folks.x + 5.5, z: HOME.folks.z + 4.5, reach: 2.8, label: '📸 Family photo', go: photo, ready: () => state.step === 'home' && state.photo <= 0 },
        { x: HOME.start.x, z: HOME.start.z + 1.5, reach: 2.8, label: '✈️ Fly back to the parks!', go: back, ready: () => state.step === 'home' && state.photo <= 0 },
      ];
    },
    update(dt) {
      if (state.step === 'flight') {
        state.clock += dt;
        spawn -= dt;
        if (spawn <= 0 && tapclouds.childElementCount < 7) {
          spawn = 0.9;
          addCloud();
        }
      }
      if (state.photo > 0) {
        game.lineUp(HOME.folks.x, HOME.folks.z + 2.2); // held in place until the flash has gone off
        const before = state.photo;
        state.photo -= dt;
        // The flash goes off a second and a half in; then the pose holds a moment longer.
        if (before > 2.7 && state.photo <= 2.7) {
          flash.classList.remove('go');
          void flash.offsetWidth;
          flash.classList.add('go');
          audio.sparkle();
          game.cheer();
          game.hearts(HOME.folks.x, HOME.folks.z + 1);
        }
        if (state.photo <= 0) {
          game.look(null);
          game.placeFolks(true);
          game.say('What a lovely photo of everyone!', 4);
        }
      }
    },
  };
}
