// The character rig: a small tree of sprite parts with transforms.
//
// A person is a head, a torso, two arms and two legs, hinged at the neck,
// shoulders and hips. Walking is a hop with squash and stretch; cheering
// throws both arms up. Everything is driven by a `pose`:
//   phase   walk cycle angle, radians
//   walk    0..1, how much of the walk cycle shows (0 = standing)
//   cheer   0..1, arms up and a "wow" face
//   push    true to hold one arm forward (pushing the stroller)
//   time    seconds, for little idle wiggles

import { FAMILY, STROLLER, personArt, strollerBackArt, strollerFrontArt } from './parts.js';
import { wheelArt } from '../design/props.js';

const RIG_SCALE = 0.9;
const GROUND_SHADOW = 'rgba(46, 32, 28, 0.20)';

export async function loadFamily(assets) {
  const family = {};
  for (const [id, config] of Object.entries(FAMILY)) {
    const parts = personArt(config);
    const sprites = {};
    for (const [name, artwork] of Object.entries(parts)) {
      sprites[name] = await assets.sprite(`${id}.${name}`, artwork, { shadow: 'low' });
    }
    family[id] = { id, ...config, sprites };
  }
  const stroller = {
    back: await assets.sprite('stroller.back', strollerBackArt(), { shadow: 'low' }),
    front: await assets.sprite('stroller.front', strollerFrontArt(), { shadow: 'low' }),
    wheel: await assets.sprite('stroller.wheel', wheelArt(14), { shadow: 'low' }),
  };
  return { family, stroller };
}

function groundShadow(g, x, y, rx, ry) {
  g.fillStyle = GROUND_SHADOW;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}

const mix = (a, b, t) => a + (b - a) * t;

export function drawPerson(g, assets, person, x, y, pose = {}) {
  const { phase = 0, walk = 0, cheer = 0, push = false, time = 0 } = pose;
  const k = person.k * RIG_SCALE;
  const headK = person.headK * RIG_SCALE;
  const s = Math.sin(phase);
  const hop = Math.abs(s) * 10 * k * walk + Math.max(0, Math.sin(time * 9)) * 5 * k * cheer;
  const squash = 1 + 0.05 * Math.cos(phase * 2) * walk;
  const S = person.sprites;

  groundShadow(g, x, y + 3, 34 * k * (1 - hop / 90), 8 * k);

  g.save();
  g.translate(x, y - hop);
  g.scale(2 - squash, squash);

  const hipY = -62 * k;
  const neckY = -130 * k;
  const shoulderX = (person.dress ? 21 : 27) * k;
  const shoulderY = neckY + 17 * k;
  const part = (sprite, px, py, rotate, scale = k) =>
    assets.draw(g, sprite, px, py, { rotate, scaleX: scale, scaleY: scale });

  // legs
  part(S.leg, -10 * k, hipY, 0.5 * s * walk);
  part(S.leg, 10 * k, hipY, -0.5 * s * walk);

  // torso, with a little sway
  part(S.torso, 0, neckY, 0.04 * s * walk);

  // arms: swing opposite the legs, or fly up to cheer
  const wave = Math.sin(time * 11) * 0.18 * cheer;
  const left = mix(0.14 - 0.55 * s * walk, 2.55 + wave, cheer);
  const right = push ? -1.12 : mix(-0.14 + 0.55 * s * walk, -2.55 - wave, cheer);
  const arms = () => {
    part(S.arm, -shoulderX, shoulderY, left);
    part(S.arm, shoulderX, shoulderY, right);
  };
  // Raised arms go in front of the hair; swinging arms stay behind the head.
  const armsUp = cheer > 0.5;
  if (!armsUp) arms();

  // head, bobbing a beat behind the body
  const tilt = 0.07 * Math.sin(phase + 0.6) * walk - 0.1 * cheer + 0.02 * Math.sin(time * 2.1);
  part(armsUp ? S.headWow : S.head, 0, neckY + 7 * k, tilt, headK);
  if (armsUp) arms();

  g.restore();
}

// The stroller, with Nae Nae riding in it and waving.
export function drawStroller(g, assets, rig, x, y, pose = {}) {
  const { phase = 0, walk = 0, cheer = 0, time = 0, distance = 0 } = pose;
  const k = RIG_SCALE;
  const baby = rig.family.naenae;
  const bob = Math.abs(Math.sin(phase * 2)) * 2 * walk;
  const at = (p) => ({ x: x + (p.x - STROLLER.ax) * k, y: y - bob + (p.y - STROLLER.ay) * k });

  groundShadow(g, x, y + 3, 58 * k, 8 * k);
  assets.draw(g, rig.stroller.back, x, y - bob, { scaleX: k, scaleY: k });

  // Nae Nae: a head and one waving arm, tucked behind the basket rim.
  const seat = at(STROLLER.seat);
  const bounce = Math.abs(Math.sin(time * 5.2)) * 4 * k;
  const armK = baby.k * k * 1.5;
  const waveAngle = mix(2.3 + Math.sin(time * 8) * 0.35, 2.6 + Math.sin(time * 12) * 0.3, cheer);
  assets.draw(g, baby.sprites.arm, seat.x - 14 * k, seat.y - 6 * k - bounce, { rotate: waveAngle, scaleX: armK, scaleY: armK });
  assets.draw(g, baby.sprites.arm, seat.x + 14 * k, seat.y - 6 * k - bounce, { rotate: -2.5 * cheer - 0.3, scaleX: armK, scaleY: armK });
  const headK = baby.headK * k;
  assets.draw(g, cheer > 0.5 ? baby.sprites.headWow : baby.sprites.head, seat.x, seat.y - bounce, {
    rotate: Math.sin(time * 5.2) * 0.08,
    scaleX: headK,
    scaleY: headK,
  });

  assets.draw(g, rig.stroller.front, x, y - bob, { scaleX: k, scaleY: k });
  for (const w of STROLLER.wheels) {
    const p = at(w);
    assets.draw(g, rig.stroller.wheel, p.x, p.y + bob, { rotate: distance / (14 * k), scaleX: k, scaleY: k });
  }
  return at(STROLLER.handle);
}
