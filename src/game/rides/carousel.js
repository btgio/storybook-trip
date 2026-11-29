// The Starlight Carousel: the first ride.
//
// A ride is a plain object the game can run without knowing what it is:
//   id, name, icon     what it is called, and its picture on the board button
//   gate { x, z }      where the hero stands to get on
//   exit { x, z, yaw } where the hero steps off and which way she faces; pick a
//                      direction that leaves the camera (10 m behind her) in the open
//   seconds            how long the ride lasts
//   begin(ctx)         everyone gets on
//   update(dt, t, ctx) called every frame; t is seconds since begin. Puts each
//                      rider where they belong.
//   view(t, ctx, position, look)  where the camera should be and look
//   end(ctx)           everyone gets off; the game puts them back at the gate
// ctx = { people, hero, audio, burst(x, y, z, count, options) }

import * as THREE from 'three';

// Which horse each family member rides, in family order (hero, Mama, Papa,
// Nae Nae): four horses in a row, the two girls in the middle.
const HORSES = [0, 7, 2, 1];

export function createCarousel({ scene, world }) {
  const c = world.carousel;
  const gate = { x: c.x + 8.2, z: c.z + 0.6 };
  const at = new THREE.Vector3();

  // A golden ring on the ground and a floating sign show where to get on.
  const marker = new THREE.Group();
  marker.position.set(gate.x, 0, gate.z);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.6, 40), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  const sign = document.createElement('canvas');
  sign.width = 384;
  sign.height = 160;
  {
    const g = sign.getContext('2d');
    g.fillStyle = '#fffaf0';
    g.strokeStyle = '#e8607a';
    g.lineWidth = 12;
    g.beginPath();
    g.roundRect(8, 8, 368, 144, 60);
    g.fill();
    g.stroke();
    g.fillStyle = '#c8553d';
    g.font = '800 84px ui-rounded, system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('RIDE', 192, 86);
  }
  const signTexture = new THREE.CanvasTexture(sign);
  signTexture.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTexture, depthWrite: false }));
  board.scale.set(2.4, 1.0, 1);
  board.position.y = 3.1;
  marker.add(ring, board);
  scene.add(marker);

  return {
    id: 'carousel',
    name: 'Starlight Carousel',
    icon: '🎠',
    gate,
    exit: { x: gate.x + 1.5, z: gate.z, yaw: Math.PI },
    seconds: 30,

    // Called every frame, riding or not, so the marker can pulse.
    idle(time, riding) {
      marker.visible = !riding;
      ring.scale.setScalar(1 + Math.sin(time * 3) * 0.08);
      ringMat.opacity = 0.65 + Math.sin(time * 3) * 0.25;
      board.position.y = 3.1 + Math.sin(time * 2) * 0.15;
    },

    begin({ people }) {
      people.forEach((person, i) => {
        person.sit(true);
        c.seats[HORSES[i % HORSES.length]].userData.pole.visible = false;
      });
      c.setSpeed(1.1);
    },

    update(dt, t, { people }) {
      if (t > this.seconds - 5) c.setSpeed(0.25);
      people.forEach((person, i) => {
        const seat = c.seats[HORSES[i % HORSES.length]];
        seat.userData.horse.getWorldPosition(at);
        const s = person.height / 2.2; // the pack characters are 2.2 units tall
        person.root.position.set(at.x, at.y + 0.3 - 0.42 * s, at.z);
        person.heading = c.ring.rotation.y + seat.rotation.y + Math.PI; // nose along the way round
        person.root.rotation.y = person.heading;
      });
    },

    // The camera rides along just outside the carousel, so the park spins by behind the family.
    view(t, ctx, position, look) {
      // Aim at the middle of the four horses (half a horse-gap ahead of the hero).
      const middle = c.ring.rotation.y + c.seats[HORSES[0]].rotation.y + Math.PI / 8;
      position.set(c.x + Math.cos(middle) * 12, 3.6, c.z - Math.sin(middle) * 12);
      look.set(c.x + Math.cos(middle) * 2.6, 2.7, c.z - Math.sin(middle) * 2.6);
    },

    end({ people }) {
      people.forEach((person, i) => {
        person.sit(false);
        c.seats[HORSES[i % HORSES.length]].userData.pole.visible = true;
      });
      c.setSpeed(0.45);
    },
  };
}
