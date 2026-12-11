// The story before the park. Four beats:
//   1. home: she walks up to Anya and Peepaw and hugs them goodbye;
//   2. the flight: a minute of peekaboo to keep her little sister happy;
//   3. the hotel: she walks to her room and opens the door;
//   4. the video: her own "best day" video plays, chosen on this iPad by a
//      grown-up and kept only here.
// Then morning comes and the park begins. Nothing here can be failed, and
// the whole story can be skipped or watched again.
//
// The 3D sets are built by sets.js. This file runs the beats and owns the
// flight game and the video player, which are ordinary page elements.

import { HOME, HOTEL } from './layout.js';

const FLIGHT_SECONDS = 60;

export function createPrologue(game) {
  const { ui, audio, names } = game;
  const state = { active: false, step: 'off', clock: 0, mood: 0.7, taps: 0, timers: [], videoUrl: null };
  const later = (fn, ms) => state.timers.push(setTimeout(fn, ms));
  const clearTimers = () => {
    state.timers.forEach(clearTimeout);
    state.timers.length = 0;
  };

  // ---- page furniture: a fade, a caption, a skip button ----
  const fade = document.createElement('div');
  fade.className = 'story-fade';
  const caption = document.createElement('div');
  caption.className = 'story-caption';
  const skip = document.createElement('button');
  skip.className = 'story-skip';
  skip.textContent = 'Skip the story ⏭';
  ui.append(fade, caption, skip);
  const say = (text) => {
    caption.textContent = text;
    caption.classList.toggle('show', Boolean(text));
  };
  // Fade to cream, run `then` while the screen is covered, fade back.
  const cut = (then) => {
    fade.classList.add('on');
    later(() => {
      then();
      later(() => fade.classList.remove('on'), 350);
    }, 650);
  };

  // ---- the flight ----
  const flight = document.createElement('div');
  flight.className = 'flight';
  flight.innerHTML = `
    <div class="bins"></div>
    <div class="route"><span>🏠</span><div class="line"><b></b><i class="plane">✈️</i></div><span>🌴</span></div>
    <div class="row">
      <div class="pane">
        <div class="sky">
          <div class="sun"></div>
          <div class="clouds"><i></i><i></i><i></i><i></i><i></i></div>
          <div class="shore"><span>🌴</span><span>🏰</span><span>🌴</span></div>
          <div class="wing"></div>
        </div>
        <div class="blind"></div>
      </div>
      <div class="side">
        <div class="cabin">
          <div class="headrest"></div>
          <div class="window"><div class="baby"><div class="photo"></div><div class="emoji">👶</div><div class="tear">💧</div><div class="zzz">💤</div></div></div>
          <div class="belt"></div>
          <div class="who"></div>
          <div class="mood"><i></i></div>
          <div class="hint"></div>
        </div>
        <button class="peek">🙈 Peekaboo!</button>
      </div>
    </div>
    <div class="hearts"></div>`;
  ui.appendChild(flight);
  const baby = flight.querySelector('.baby');
  const moodBar = flight.querySelector('.mood i');
  const hint = flight.querySelector('.hint');
  const peek = flight.querySelector('.peek');
  const plane = flight.querySelector('.plane');
  const flown = flight.querySelector('.line b');
  const hearts = flight.querySelector('.hearts');
  flight.querySelector('.who').textContent = names.sister;
  const PEEKS = ['🙈 Peekaboo!', '🙉 Boo!', '🧸 Teddy dance!', '🎵 Sing a song!', '😜 Silly face!'];
  peek.addEventListener('click', () => {
    if (state.step !== 'flight') return;
    audio.unlock();
    state.mood = Math.min(1, state.mood + 0.15);
    state.taps += 1;
    audio.chime(state.taps % 8);
    baby.classList.remove('giggle');
    void baby.offsetWidth;
    baby.classList.add('giggle');
    const heart = document.createElement('span');
    heart.textContent = ['💗', '💖', '⭐', '💕'][state.taps % 4];
    heart.style.left = `${54 + Math.random() * 24}%`;
    hearts.appendChild(heart);
    setTimeout(() => heart.remove(), 1400);
    if (state.taps % 4 === 0) peek.textContent = PEEKS[(state.taps / 4) % PEEKS.length];
    if (state.taps % 3 === 1) game.giggle(); // her real giggle, if one has been recorded
  });
  async function openFlight() {
    Object.assign(state, { step: 'flight', clock: 0, mood: 0.7, taps: 0 });
    peek.textContent = PEEKS[0];
    peek.disabled = false;
    flight.classList.remove('asleep');
    flight.classList.add('open');
    say('');
    // Her real face, if a photo has been chosen for her.
    const photo = flight.querySelector('.photo');
    photo.style.backgroundImage = '';
    baby.classList.remove('real');
    try {
      const saved = await game.getFace('naenae');
      const face = saved && typeof saved === 'string' && saved.startsWith('{') ? JSON.parse(saved) : null;
      if (face && face.photo) {
        photo.style.backgroundImage = `url(${face.photo})`;
        if (face.cut) {
          photo.style.webkitMaskImage = `url(${face.cut})`;
          photo.style.maskImage = `url(${face.cut})`;
        }
        baby.classList.add('real');
      }
    } catch {
      // the drawn baby is fine
    }
  }

  // ---- the video ----
  const theatre = document.createElement('div');
  theatre.className = 'theatre';
  theatre.innerHTML = '<video playsinline></video><div class="card"><div class="big">🌟</div><h2>The best day ever!</h2><p></p></div><button class="wide start">▶ Play</button><button class="wide next">On to the park! ➜</button>';
  ui.appendChild(theatre);
  const video = theatre.querySelector('video');
  const startButton = theatre.querySelector('.start');
  theatre.querySelector('.next').addEventListener('click', () => finish());
  startButton.addEventListener('click', () => {
    startButton.classList.remove('show');
    video.play().catch(() => startButton.classList.add('show'));
  });
  video.addEventListener('ended', () => later(() => finish(), 1200));
  function closeTheatre() {
    video.pause();
    video.removeAttribute('src');
    video.load();
    if (state.videoUrl) URL.revokeObjectURL(state.videoUrl);
    state.videoUrl = null;
    theatre.classList.remove('open', 'has-video');
    audio.resume();
  }
  async function openDoor() {
    if (state.step !== 'hotel') return;
    state.step = 'video';
    audio.unlock();
    audio.treasure();
    game.marker(false);
    say('');
    const blob = await game.getVideo();
    cut(() => {
      theatre.classList.add('open');
      startButton.classList.remove('show');
      if (blob) {
        theatre.classList.add('has-video');
        state.videoUrl = URL.createObjectURL(blob);
        video.src = state.videoUrl;
        audio.pause(); // the park music waits while her video plays
        video.play().catch(() => startButton.classList.add('show')); // some iPads want one more tap
      } else {
        theatre.querySelector('.card p').textContent = `${names.hero} said it was the best day of her whole life. (A grown-up can add her video in the ⚙ panel.)`;
      }
    });
  }

  // ---- the beats ----
  function toHome() {
    state.step = 'home';
    game.setBounds(HOME.box);
    game.placeFolks(true);
    game.teleport(HOME.start.x, HOME.start.z, Math.PI);
    game.setSky(0);
    say(`Today is the day! Walk up to ${names.grandma} and ${names.grandpa} to say goodbye.`);
  }
  function hug() {
    if (state.step !== 'home') return;
    state.step = 'hug';
    audio.unlock();
    audio.treasure();
    game.hearts(HOME.folks.x, HOME.folks.z);
    game.cheer();
    game.voice(['anya', 'peepaw']); // their real voices, if a grown-up has recorded them
    say(`"Bye-bye, ${names.hero}! Have the best trip ever. We love you!"`);
    later(() => cut(() => openFlight()), 3200);
  }
  function land() {
    state.step = 'landed';
    peek.disabled = true;
    flight.classList.add('asleep');
    hint.textContent = `${names.sister} fell fast asleep. You are the best big sister!`;
    audio.fanfare();
    later(() => cut(() => toHotel()), 3600);
  }
  function toHotel() {
    flight.classList.remove('open');
    state.step = 'hotel';
    game.setBounds(HOTEL.box);
    game.teleport(HOTEL.start.x, HOTEL.start.z, Math.PI);
    game.setSky(1);
    game.marker(true);
    say('We made it! This is our hotel. Find the gold star and open the door to your room.');
  }
  function finish() {
    if (!state.active) return;
    clearTimers();
    cut(() => {
      closeTheatre();
      flight.classList.remove('open');
      game.marker(false);
      game.placeFolks(false);
      game.setBounds(null);
      game.setSky(0);
      state.active = false;
      state.step = 'off';
      say('');
      skip.classList.remove('show');
      localStorage.setItem('omft.story', '1');
      game.onFinish();
    });
  }
  skip.addEventListener('click', finish);

  return {
    active: () => state.active,
    step: () => state.step,
    seen: () => localStorage.getItem('omft.story') === '1',
    begin() {
      if (state.active) return;
      state.active = true;
      skip.classList.add('show');
      fade.classList.add('on', 'instant');
      toHome();
      later(() => fade.classList.remove('on', 'instant'), 500);
    },
    finish,
    // The big buttons that appear on the sets.
    stops: () => [
      { x: HOME.folks.x, z: HOME.folks.z + 1.6, reach: 3.4, label: '🤗 Hug goodbye', go: hug, ready: () => state.step === 'home' },
      { x: HOTEL.door.x, z: HOTEL.door.z, reach: 3, label: '🚪 Open the door', go: openDoor, ready: () => state.step === 'hotel' },
    ],
    // Tests only: jump the flight forward.
    advance(seconds) {
      state.clock += seconds;
    },
    update(dt) {
      if (state.step !== 'flight') return;
      state.clock += dt;
      // She gets fussier as the flight goes on; peekaboo cheers her up.
      state.mood = Math.max(0, state.mood - dt * (0.085 + 0.05 * (state.clock / FLIGHT_SECONDS)));
      moodBar.style.width = `${Math.round(state.mood * 100)}%`;
      const fussy = state.mood < 0.3;
      flight.classList.toggle('fussy', fussy);
      hint.textContent = fussy ? `Uh-oh, ${names.sister} is getting fussy. Tap, tap, tap!` : state.mood > 0.75 ? `${names.sister} is giggling!` : `Keep ${names.sister} smiling until we land.`;
      const k = Math.min(1, state.clock / FLIGHT_SECONDS);
      flight.classList.toggle('near', k > 0.8); // Florida comes into view in the window
      plane.style.left = `${k * 100}%`;
      flown.style.width = `${k * 100}%`;
      if (state.clock >= FLIGHT_SECONDS) land();
    },
  };
}
