// Small shared shapes.

import * as THREE from 'three';

// A chunky five-pointed star, about 0.84 across.
export function starGeometry() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? 0.42 : 0.18;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) shape.moveTo(Math.cos(a) * r, -Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, -Math.sin(a) * r);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
  geometry.center();
  return geometry;
}

// A board on two posts with a name on it, spanning a path. Plain text only.
export function nameArch(text, { width = 7, height = 4.6, color = '#c8553d' } = {}) {
  const group = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: '#8a5a3a' });
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, height + 0.9, 8), wood);
    post.position.set((side * width) / 2, (height + 0.9) / 2, 0);
    post.castShadow = true;
    group.add(post);
  }
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const g = canvas.getContext('2d');
  g.fillStyle = '#fffaf0';
  g.strokeStyle = color;
  g.lineWidth = 14;
  g.beginPath();
  g.roundRect(8, 8, 1008, 176, 44);
  g.fill();
  g.stroke();
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 104;
  do {
    g.font = `800 ${size}px ui-rounded, system-ui, sans-serif`;
    size -= 4;
  } while (g.measureText(text).width > 920 && size > 40);
  g.fillText(text, 512, 100);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const face = new THREE.MeshBasicMaterial({ map: texture });
  const boardHeight = (width + 0.6) * (192 / 1024);
  // Readable from both sides: two faces back to back.
  for (const side of [1, -1]) {
    const board = new THREE.Mesh(new THREE.PlaneGeometry(width + 0.6, boardHeight), face);
    board.position.set(0, height + boardHeight / 2 - 0.2, side * 0.06);
    board.rotation.y = side > 0 ? 0 : Math.PI;
    group.add(board);
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, boardHeight, 0.1), wood);
  back.position.set(0, height + boardHeight / 2 - 0.2, 0);
  back.castShadow = true;
  group.add(back);
  return group;
}

function textBoard(lines, { width = 512, height = 192, color = '#c8553d', fill = '#fffaf0' } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  g.fillStyle = fill;
  g.strokeStyle = color;
  g.lineWidth = 12;
  g.beginPath();
  g.roundRect(8, 8, width - 16, height - 16, 40);
  g.fill();
  g.stroke();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach(([text, size, tone], i) => {
    let px = size;
    do {
      g.font = `800 ${px}px ui-rounded, system-ui, sans-serif`;
      px -= 3;
    } while (g.measureText(text).width > width - 70 && px > 24);
    g.fillStyle = tone || color;
    g.fillText(text, width / 2, (height * (i + 0.5)) / lines.length + (lines.length > 1 ? (i === 0 ? 10 : -8) : 4));
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// The golden ring on the ground and floating RIDE sign that show where to
// get on a ride. Returns { group, idle(time, riding) }.
export function rideMarker(scene, gate) {
  const group = new THREE.Group();
  group.position.set(gate.x, 0, gate.z);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.6, 40), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  const board = new THREE.Sprite(new THREE.SpriteMaterial({ map: textBoard([['RIDE', 92]], { width: 384, height: 160, color: '#e8607a' }), depthWrite: false }));
  board.scale.set(2.4, 1.0, 1);
  board.position.y = 3.1;
  group.add(ring, board);
  scene.add(group);
  return {
    group,
    idle(time, riding) {
      group.visible = !riding;
      ring.scale.setScalar(1 + Math.sin(time * 3) * 0.08);
      ringMat.opacity = 0.65 + Math.sin(time * 3) * 0.25;
      board.position.y = 3.1 + Math.sin(time * 2) * 0.15;
    },
  };
}

// A signpost for a ride that is not built yet: its name and "Opening soon".
export function soonSign(name) {
  const group = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 2.6, 8), new THREE.MeshLambertMaterial({ color: '#8a5a3a' }));
  post.position.y = 1.3;
  post.castShadow = true;
  const board = new THREE.Sprite(new THREE.SpriteMaterial({ map: textBoard([[name, 60, '#3b2f2a'], ['Opening soon', 40, '#c8553d']], { width: 512, height: 208, color: '#f2a81d' }) }));
  board.scale.set(3.4, 1.38, 1);
  board.position.y = 3.2;
  group.add(post, board);
  return group;
}
