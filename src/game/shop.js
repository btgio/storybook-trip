// The prize shop: what her coins buy. Everything here changes the game she
// is playing: a new gown, a different sparkle trail, a pet, a fireworks show.
// Nothing costs real money and nothing is ever taken away.

export const GOWNS = [
  { id: 'ice', name: 'Ice blue', price: 0, swatch: '#8fd6f2', cloth: { h: 197, s: 0.78, base: 0.5, gain: 0.5 }, skirt: { top: '#8fd6f2', hem: '#ffffff', pattern: 'snow' } },
  { id: 'pink', name: 'Rose pink', price: 40, swatch: '#ff9ecb', cloth: { h: 332, s: 0.8, base: 0.52, gain: 0.42 }, skirt: { top: '#ff9ecb', hem: '#ffffff', pattern: 'dots' } },
  { id: 'purple', name: 'Royal purple', price: 40, swatch: '#b48cf0', cloth: { h: 270, s: 0.62, base: 0.44, gain: 0.48 }, skirt: { top: '#b48cf0', hem: '#ffe9a8', pattern: 'snow' } },
  { id: 'gold', name: 'Sunshine gold', price: 60, swatch: '#ffd24a', cloth: { h: 44, s: 0.9, base: 0.5, gain: 0.42 }, skirt: { top: '#ffd24a', hem: '#ffffff', pattern: 'dots' } },
  { id: 'mint', name: 'Mint green', price: 40, swatch: '#8fe3bf', cloth: { h: 156, s: 0.6, base: 0.48, gain: 0.45 }, skirt: { top: '#8fe3bf', hem: '#ffffff', pattern: 'snow' } },
];

export const TRAILS = [
  { id: 'rainbow', name: 'Rainbow', price: 0, tones: ['#ff5fa2', '#ffb300', '#35c4e8', '#b05cff', '#ff7a3d'] },
  { id: 'gold', name: 'Gold dust', price: 25, tones: ['#ffd24a', '#fff3c4', '#ffb300'] },
  { id: 'pink', name: 'Pink sugar', price: 25, tones: ['#ff5fa2', '#ffc1dc', '#ff8fb8'] },
  { id: 'snow', name: 'Snowflakes', price: 25, tones: ['#ffffff', '#cfeeff', '#9fdcff'] },
];

export const PET = { id: 'trixie', name: 'Trixie the baby dinosaur', price: 80 };
export const SHOW = { id: 'show', name: 'Fireworks show', price: 20 };
export const PARADE = { id: 'parade', name: 'Parade', price: 15 };

// Builds the shop panel. `game` gives it what it needs:
//   coins() -> number, spend(n), apply(kind, item), launchShow(), hasPet
// Returns { open(), close(), refresh() }.
export function createShop(ui, game) {
  const read = (key, fallback) => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  };
  const owned = new Set(read('omft.owned', []));
  const wearing = { gown: localStorage.getItem('omft.gown') || 'ice', trail: localStorage.getItem('omft.trail') || 'rainbow', pet: localStorage.getItem('omft.pet') === '1' };
  const has = (item) => item.price === 0 || owned.has(item.id);

  const panel = document.createElement('div');
  panel.className = 'panel shop';
  panel.innerHTML = `
    <div class="sheet">
      <div class="shophead"><h2>Prize shop</h2><div class="purse"><span class="coin"></span><span class="n"></span></div><button class="round close" aria-label="Back to the park">✕</button></div>
      <div class="note"></div>
      <h3>Gowns</h3><div class="tiles gowns"></div>
      <h3>Sparkles</h3><div class="tiles trails"></div>
      <h3>Friends and fun</h3><div class="tiles fun"></div>
    </div>`;
  ui.appendChild(panel);
  const note = panel.querySelector('.note');
  const say = (text) => {
    note.textContent = text;
  };

  function tile(holder, { art, name, item, active, onPick }) {
    const button = document.createElement('button');
    button.className = 'tile';
    const mine = has(item);
    const enough = game.coins() >= item.price;
    button.classList.toggle('on', Boolean(active));
    button.classList.toggle('short', !mine && !enough);
    button.innerHTML = `<span class="art">${art}</span><span class="name">${name}</span><span class="tag">${active ? '✓ On' : mine ? 'Tap to use' : `<span class="coin"></span>${item.price}`}</span>`;
    button.addEventListener('click', () => {
      const bought = !has(item);
      if (bought) {
        if (game.coins() < item.price) {
          // Never a "no": just how many more to find.
          const more = item.price - game.coins();
          say(`${more} more coin${more === 1 ? '' : 's'} to go for ${name}. Chests and crates are full of them!`);
          button.classList.remove('wiggle');
          void button.offsetWidth;
          button.classList.add('wiggle');
          return;
        }
        game.spend(item.price);
        owned.add(item.id);
        localStorage.setItem('omft.owned', JSON.stringify([...owned]));
        game.celebrate();
      }
      onPick(bought);
      refresh();
    });
    holder.appendChild(button);
  }

  function refresh() {
    panel.querySelector('.purse .n').textContent = String(game.coins());
    const gowns = panel.querySelector('.gowns');
    const trails = panel.querySelector('.trails');
    const fun = panel.querySelector('.fun');
    gowns.textContent = '';
    trails.textContent = '';
    fun.textContent = '';
    for (const gown of GOWNS) {
      tile(gowns, {
        art: `<span class="swatch" style="background:${gown.swatch}"></span>`,
        name: gown.name,
        item: gown,
        active: wearing.gown === gown.id,
        onPick: () => {
          wearing.gown = gown.id;
          localStorage.setItem('omft.gown', gown.id);
          game.apply('gown', gown);
          say(`${gown.name}: lovely!`);
        },
      });
    }
    for (const trail of TRAILS) {
      tile(trails, {
        art: `<span class="dots">${trail.tones.slice(0, 3).map((tone) => `<i style="background:${tone}"></i>`).join('')}</span>`,
        name: trail.name,
        item: trail,
        active: wearing.trail === trail.id,
        onPick: () => {
          wearing.trail = trail.id;
          localStorage.setItem('omft.trail', trail.id);
          game.apply('trail', trail);
          say(`${trail.name} will follow your feet.`);
        },
      });
    }
    if (game.hasPet) {
      tile(fun, {
        art: '🦕',
        name: PET.name,
        item: PET,
        active: wearing.pet,
        onPick: (bought) => {
          // Tapping again sends her home for a nap, and brings her back.
          wearing.pet = bought ? true : !wearing.pet;
          localStorage.setItem('omft.pet', wearing.pet ? '1' : '');
          game.apply('pet', wearing.pet);
          say(wearing.pet ? 'Trixie is coming with you!' : 'Trixie is having a nap. Tap to wake her.');
        },
      });
    }
    // The fireworks show and the parade are bought fresh each time.
    const treats = [
      { item: SHOW, art: '🎆', go: () => game.launchShow(), busy: () => false },
      { item: PARADE, art: '🎺', go: () => game.startParade(), busy: () => game.paradeOn() },
    ];
    for (const { item, art, go, busy } of treats) {
      const button = document.createElement('button');
      button.className = 'tile';
      button.classList.toggle('short', game.coins() < item.price);
      button.innerHTML = `<span class="art">${art}</span><span class="name">${item.name}</span><span class="tag"><span class="coin"></span>${item.price}</span>`;
      button.addEventListener('click', () => {
        if (busy()) {
          say(`The ${item.name.toLowerCase()} is already out. Go and find it!`);
          return;
        }
        if (game.coins() < item.price) {
          const more = item.price - game.coins();
          say(`${more} more coin${more === 1 ? '' : 's'} to go for the ${item.name.toLowerCase()}.`);
          return;
        }
        game.spend(item.price);
        close();
        go();
      });
      fun.appendChild(button);
    }
  }

  function open() {
    say('Spend your coins on anything you like. It is yours to keep.');
    refresh();
    panel.classList.add('open');
  }
  function close() {
    panel.classList.remove('open');
  }
  panel.querySelector('.close').addEventListener('click', close);
  panel.addEventListener('click', (event) => {
    if (event.target === panel) close(); // a tap outside the sheet
  });

  return {
    open,
    close,
    refresh,
    isOpen: () => panel.classList.contains('open'),
    // What she had on last time, to put back when the game starts.
    saved: () => ({
      gown: GOWNS.find((g) => g.id === wearing.gown && has(g)) || GOWNS[0],
      trail: TRAILS.find((t) => t.id === wearing.trail && has(t)) || TRAILS[0],
      pet: wearing.pet && owned.has(PET.id),
    }),
  };
}
