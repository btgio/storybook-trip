// The camera: a button that snaps the picture on screen as a postcard, with a
// white border, a sticker saying where she is, a click and a flash. Postcards
// go into her album (the 🖼️ button under the camera), newest first, and are
// kept only in this iPad's private storage, like the faces. The album keeps
// the newest 40.

import { postcardStore } from './faces.js';

const KEEP = 40;
const WIDTH = 720; // pixels across the photo part of a postcard

export function createPostcards({ ui, hud, renderer, audio, where, toast }) {
  const camera = document.createElement('button');
  camera.className = 'round snap';
  camera.setAttribute('aria-label', 'Take a picture');
  camera.textContent = '📷';
  const albumButton = document.createElement('button');
  albumButton.className = 'pill album';
  albumButton.setAttribute('aria-label', 'Postcard album');
  albumButton.innerHTML = '<span class="ticket">🖼️</span><span class="n"></span>';
  hud.append(camera, albumButton);
  const flash = document.createElement('div');
  flash.className = 'snap-flash';
  ui.appendChild(flash);

  const panel = document.createElement('div');
  panel.className = 'panel postcards';
  panel.innerHTML = '<div class="sheet"><h2>🖼️ My postcards</h2><div class="pc-grid"></div><div class="pc-big"><img alt=""><button class="wide pc-back">Back to all</button></div><div class="foot"><button class="wide close">Back to the park</button></div></div>';
  ui.appendChild(panel);
  const grid = panel.querySelector('.pc-grid');
  const big = panel.querySelector('.pc-big');
  panel.querySelector('.close').addEventListener('click', () => panel.classList.remove('open'));
  panel.querySelector('.pc-back').addEventListener('click', () => big.classList.remove('show'));

  let cards = [];
  const showCount = () => {
    albumButton.querySelector('.n').textContent = String(cards.length);
    albumButton.classList.toggle('show', cards.length > 0);
  };
  postcardStore.get().then((list) => {
    cards = list;
    showCount();
  });

  function openAlbum() {
    audio.unlock();
    grid.textContent = '';
    big.classList.remove('show');
    [...cards].reverse().forEach((card) => {
      const button = document.createElement('button');
      button.className = 'pc-card';
      const img = document.createElement('img');
      img.src = card;
      img.alt = 'A postcard';
      button.appendChild(img);
      button.addEventListener('click', () => {
        big.querySelector('img').src = card;
        big.classList.add('show');
        audio.sparkle();
      });
      grid.appendChild(button);
    });
    panel.classList.add('open');
  }
  albumButton.addEventListener('click', openAlbum);

  // The picture is taken just after the next frame is drawn, while it is still on the canvas.
  let wanted = false;
  let busy = false;
  camera.addEventListener('click', () => {
    if (busy) return;
    audio.unlock();
    wanted = true;
  });

  function compose(source) {
    const ratio = source.height / source.width;
    const w = WIDTH;
    const h = Math.round(WIDTH * ratio);
    const border = 26;
    const foot = 74;
    const canvas = document.createElement('canvas');
    canvas.width = w + border * 2;
    canvas.height = h + border + foot;
    const g = canvas.getContext('2d');
    g.fillStyle = '#fffdf6';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.drawImage(source, border, border, w, h);
    // A soft inner edge on the photo.
    g.strokeStyle = 'rgba(59, 47, 42, 0.18)';
    g.lineWidth = 2;
    g.strokeRect(border, border, w, h);
    // The place, written underneath, and a little stamp in the corner.
    g.fillStyle = '#5c4a40';
    g.font = '700 34px ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
    g.textBaseline = 'middle';
    g.fillText(where(), border + 6, h + border + foot / 2);
    g.save();
    g.translate(canvas.width - border - 58, border + 58);
    g.rotate(0.18);
    g.fillStyle = '#ffd978';
    g.strokeStyle = '#e8607a';
    g.lineWidth = 6;
    g.setLineDash([10, 6]);
    g.beginPath();
    g.arc(0, 0, 46, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.setLineDash([]);
    g.font = '44px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('⭐', 0, 2);
    g.restore();
    return canvas.toDataURL('image/jpeg', 0.84);
  }

  return {
    openAlbum,
    // Called by the game right after each frame is drawn.
    afterRender() {
      if (!wanted) return;
      wanted = false;
      busy = true;
      let card = null;
      try {
        card = compose(renderer.domElement);
      } catch {
        card = null;
      }
      audio.clack();
      setTimeout(() => audio.clack(), 70);
      flash.classList.remove('go');
      void flash.offsetWidth;
      flash.classList.add('go');
      if (!card) {
        busy = false;
        return;
      }
      cards.push(card);
      while (cards.length > KEEP) cards.shift();
      showCount();
      albumButton.classList.remove('pop');
      void albumButton.offsetWidth;
      albumButton.classList.add('pop');
      postcardStore.set(cards).catch(() => toast('That postcard could not be kept on this iPad.', 3));
      setTimeout(() => {
        busy = false;
      }, 600);
      toast('📷 Snap! Your postcard is in the album 🖼️', 2.5);
    },
    count: () => cards.length,
  };
}
