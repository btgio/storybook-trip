// Movement input: one answer for touch, keyboard and gamepad.
//
// read() returns { x, y } from -1 to 1, where y is "forward" and x is "right",
// plus `jump` and `action` (each true once per press) and `jumpHeld`.
// Touch: press anywhere and drag, like a thumb stick that appears under the
// finger; the on-screen buttons call pressJump() and holdJump().
// Keyboard: arrows or WASD, Space to jump, Enter or E for action.
// Gamepad: left stick or D-pad, the lower two face buttons jump, the upper two act.

const RADIUS = 64;
const DEAD_ZONE = 0.22;

export function createInput(surface, ui) {
  const stick = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
  const keys = new Set();
  let gamepadSeen = false;
  let actionHeld = false;
  let actionQueued = false;
  let jumpQueued = false;
  let padJumpHeld = false;
  let touchJumpHeld = false;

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
    if ((event.code === 'Enter' || event.code === 'KeyE') && !event.repeat) actionQueued = true;
    if (event.code === 'Space') {
      event.preventDefault(); // or Space would also press whichever button was tapped last
      if (!event.repeat) jumpQueued = true;
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    if (event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('blur', () => keys.clear());

  function read() {
    let x = stick.x;
    let y = stick.y;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) y += 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) y -= 1;

    let padAction = false;
    let padJump = false;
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
      padJump = padJump || Boolean(b[0]?.pressed || b[1]?.pressed);
      padAction = padAction || Boolean(b[2]?.pressed || b[3]?.pressed);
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
    const action = actionQueued || (padAction && !actionHeld);
    actionQueued = false;
    actionHeld = padAction;
    const jump = jumpQueued || (padJump && !padJumpHeld);
    jumpQueued = false;
    padJumpHeld = padJump;
    return { x, y, action, jump, jumpHeld: padJump || touchJumpHeld || keys.has('Space'), gamepad: gamepadSeen };
  }

  return {
    read,
    // For the on-screen jump button.
    pressJump() {
      jumpQueued = true;
      touchJumpHeld = true;
    },
    releaseJump() {
      touchJumpHeld = false;
    },
  };
}
