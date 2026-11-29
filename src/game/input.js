// Movement input: one answer for touch, keyboard and gamepad.
//
// read() returns { x, y } from -1 to 1, where y is "forward" and x is "right",
// plus `action` (true once per press of the main button).
// Touch: press anywhere and drag, like a thumb stick that appears under the
// finger. Keyboard: arrows or WASD. Gamepad: left stick or D-pad.

const RADIUS = 64;
const DEAD_ZONE = 0.22;

export function createInput(surface, ui) {
  const stick = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
  const keys = new Set();
  let gamepadSeen = false;
  let actionHeld = false;
  let actionQueued = false;

  const base = document.createElement('div');
  base.className = 'stick-base';
  const knob = document.createElement('div');
  knob.className = 'stick-knob';
  base.appendChild(knob);
  ui.appendChild(base);

  const show = () => {
    base.style.display = stick.active ? 'block' : 'none';
    base.style.left = `${stick.ox - RADIUS}px`;
    base.style.top = `${stick.oy - RADIUS}px`;
    knob.style.transform = `translate(${stick.x * RADIUS}px, ${-stick.y * RADIUS}px)`;
  };

  surface.addEventListener('pointerdown', (event) => {
    if (stick.active) return;
    stick.active = true;
    stick.id = event.pointerId;
    stick.ox = event.clientX;
    stick.oy = event.clientY;
    stick.x = 0;
    stick.y = 0;
    surface.setPointerCapture?.(event.pointerId);
    show();
  });
  surface.addEventListener('pointermove', (event) => {
    if (!stick.active || event.pointerId !== stick.id) return;
    let dx = (event.clientX - stick.ox) / RADIUS;
    let dy = (event.clientY - stick.oy) / RADIUS;
    const length = Math.hypot(dx, dy);
    if (length > 1) {
      dx /= length;
      dy /= length;
    }
    stick.x = dx;
    stick.y = -dy;
    show();
  });
  const release = (event) => {
    if (event.pointerId !== stick.id) return;
    stick.active = false;
    stick.x = 0;
    stick.y = 0;
    show();
  };
  surface.addEventListener('pointerup', release);
  surface.addEventListener('pointercancel', release);

  window.addEventListener('keydown', (event) => {
    keys.add(event.code);
    if ((event.code === 'Enter' || event.code === 'Space') && !event.repeat) actionQueued = true;
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  function read() {
    let x = stick.x;
    let y = stick.y;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) y += 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) y -= 1;

    let padAction = false;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      gamepadSeen = true;
      const ax = pad.axes[0] || 0;
      const ay = pad.axes[1] || 0;
      if (Math.hypot(ax, ay) > DEAD_ZONE) {
        x += ax;
        y -= ay;
      }
      const b = pad.buttons;
      padAction = padAction || Boolean(b[0]?.pressed || b[1]?.pressed);
      if (b[14]?.pressed) x -= 1;
      if (b[15]?.pressed) x += 1;
      if (b[12]?.pressed) y += 1;
      if (b[13]?.pressed) y -= 1;
    }

    const length = Math.hypot(x, y);
    if (length > 1) {
      x /= length;
      y /= length;
    }
    // `action` is true once per press of Enter, Space or a main gamepad button.
    const action = actionQueued || (padAction && !actionHeld);
    actionQueued = false;
    actionHeld = padAction;
    return { x, y, action, gamepad: gamepadSeen };
  }

  return { read };
}
