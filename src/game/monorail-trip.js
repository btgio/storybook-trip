// The monorail between parks: a short, happy picture-book scene instead of a
// plain fade. A blue-and-white train glides along its beam past palm trees
// and clouds, with the whole family looking out of the windows (their own
// photo faces when they have them, a coloured circle with a letter if not),
// and a sign says where it is going. About two and a half seconds; the family
// is moved to the new park while the train is on screen.

const HOLD = 2600; // how long the scene is on screen, in milliseconds

export function createMonorailTrip({ ui, family, getFace }) {
  const scene = document.createElement('div');
  scene.className = 'mono-trip';
  scene.setAttribute('aria-hidden', 'true');
  scene.innerHTML = `
    <div class="mt-sun"></div>
    <div class="mt-clouds"><span></span><span></span><span></span><span></span></div>
    <div class="mt-hills"></div>
    <div class="mt-palms">${'<i></i>'.repeat(14)}</div>
    <div class="mt-beam"><div class="mt-posts">${'<b></b>'.repeat(12)}</div></div>
    <div class="mt-train">
      <div class="mt-car mt-front"><div class="mt-nose"></div><div class="mt-windows"></div><div class="mt-stripe"></div></div>
      <div class="mt-car mt-back"><div class="mt-windows"></div><div class="mt-stripe"></div></div>
    </div>
    <div class="mt-sign"></div>`;
  ui.appendChild(scene);
  const front = scene.querySelector('.mt-front .mt-windows');
  const back = scene.querySelector('.mt-back .mt-windows');
  const sign = scene.querySelector('.mt-sign');

  // The windows: the two girls in the front car, Mama and Papa behind.
  async function fillWindows() {
    const members = family();
    const make = async (member) => {
      const pane = document.createElement('div');
      pane.className = 'mt-window';
      const face = document.createElement('div');
      face.className = 'mt-face';
      face.style.setProperty('--tone', member.color);
      face.textContent = member.name.slice(0, 1);
      try {
        const saved = await getFace(member.id);
        const data = saved && typeof saved === 'string' && saved.startsWith('{') ? JSON.parse(saved) : saved && typeof saved === 'string' ? { photo: saved } : null;
        if (data && data.photo) {
          face.textContent = '';
          face.classList.add('real');
          face.style.backgroundImage = `url(${data.photo})`;
          if (data.cut) {
            face.style.webkitMaskImage = `url(${data.cut})`;
            face.style.maskImage = `url(${data.cut})`;
          }
        }
      } catch {
        // the letter will do
      }
      pane.appendChild(face);
      if (member.small) pane.classList.add('small');
      return pane;
    };
    const byId = Object.fromEntries(members.map((m) => [m.id, m]));
    const frontRow = [byId.marella, byId.naenae].filter(Boolean);
    const backRow = [byId.mama, byId.papa].filter(Boolean);
    front.replaceChildren(...(await Promise.all(frontRow.map(make))));
    back.replaceChildren(...(await Promise.all(backRow.map(make))));
  }

  let playing = false;
  return {
    // Shows the trip; calls `swap` (move the family) halfway, and resolves when it is gone.
    play(label, swap) {
      if (playing) return Promise.resolve();
      playing = true;
      sign.textContent = label;
      return fillWindows()
        .catch(() => {})
        .then(
          () =>
            new Promise((resolve) => {
              scene.classList.remove('go');
              void scene.offsetWidth; // restart the animations
              scene.classList.add('open', 'go');
              setTimeout(() => swap(), HOLD / 2);
              setTimeout(() => {
                scene.classList.add('leaving');
                setTimeout(() => {
                  scene.classList.remove('open', 'go', 'leaving');
                  playing = false;
                  resolve();
                }, 400);
              }, HOLD);
            }),
        );
    },
  };
}
