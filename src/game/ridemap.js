// The ride map: a 🗺️ button that opens a picture grid of every ride, one tab
// for each park, with the medals she has won on each. Tapping a ride takes the
// family straight to its entrance (by monorail first if it is in another park).

const PARK_TABS = [
  ['park', '🏰 Magic Kingdom'],
  ['epcot', '🌐 Epcot'],
  ['animal', '🌳 Animal Kingdom'],
  ['friends', '✍️ Friends'],
];
const MEDALS = ['☆', '🥉', '🥈', '🥇'];

export function createRideMap({ ui, hud, rides, parkOf, here, go, audio, friends = () => [] }) {
  const button = document.createElement('button');
  button.className = 'round ridemap-open';
  button.setAttribute('aria-label', 'Ride map');
  button.textContent = '🗺️';
  hud.appendChild(button);

  const panel = document.createElement('div');
  panel.className = 'panel ridemap';
  panel.innerHTML = `<div class="sheet"><h2>🗺️ Where shall we go?</h2><div class="rm-tabs">${PARK_TABS.map(([id, label]) => `<button class="rm-tab" data-park="${id}">${label}</button>`).join('')}</div><div class="rm-tiles"></div><div class="foot"><button class="wide close">Back to the park</button></div></div>`;
  ui.appendChild(panel);
  const tiles = panel.querySelector('.rm-tiles');
  panel.querySelector('.close').addEventListener('click', () => panel.classList.remove('open'));

  let showing = 'park';
  function fill() {
    panel.querySelectorAll('.rm-tab').forEach((tab) => tab.classList.toggle('on', tab.dataset.park === showing));
    tiles.textContent = '';
    if (showing === 'friends') {
      // Everyone who signs the autograph book: a tick once they have, and a tap to go and find them.
      for (const friend of friends()) {
        const tile = document.createElement('button');
        tile.className = 'rm-tile';
        tile.innerHTML = `<span class="art">${friend.icon}</span><span class="name"></span><span class="tag">${friend.signed ? '✅' : '✍️'}</span>`;
        tile.querySelector('.name').textContent = friend.name;
        tile.addEventListener('click', () => {
          panel.classList.remove('open');
          audio.sparkle();
          friend.go();
        });
        tiles.appendChild(tile);
      }
      return;
    }
    for (const ride of rides) {
      if (parkOf(ride) !== showing) continue;
      const tile = document.createElement('button');
      tile.className = 'rm-tile';
      const medals = ride.levels ? ride.levels().map((level) => MEDALS[level.medal || 0]).join('') : '';
      tile.innerHTML = `<span class="art">${ride.icon}</span><span class="name"></span><span class="tag">${medals}</span>`;
      tile.querySelector('.name').textContent = ride.name;
      tile.addEventListener('click', () => {
        panel.classList.remove('open');
        audio.sparkle();
        go(ride);
      });
      tiles.appendChild(tile);
    }
  }
  panel.querySelectorAll('.rm-tab').forEach((tab) =>
    tab.addEventListener('click', () => {
      showing = tab.dataset.park;
      audio.sparkle();
      fill();
    }),
  );
  button.addEventListener('click', () => {
    audio.unlock();
    showing = here() || 'park';
    fill();
    panel.classList.add('open');
  });
  return { open: () => button.click() };
}
