// Coaster track: a closed loop of rails through a list of points, with ties
// and supports, plus a way to ask "where is the track s metres along?".
// Used by every ride that runs on rails.

import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

// points: [[x, y, z], ...] round the loop. Returns
//   { length, frame(s, out), group }
// frame fills out = { position, forward, right } for a spot s metres along.
export function buildTrack(scene, points, { rail = '#e8475c', tie = '#8a5a3a', post = '#fff3dc', gauge = 0.5, ground = 0, posts: withPosts = true } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'catmullrom', 0.5);
  curve.arcLengthDivisions = 600;
  const length = curve.getLength();
  const group = new THREE.Group();

  const frame = (s, out) => {
    const u = (((s % length) + length) % length) / length;
    curve.getPointAt(u, out.position);
    curve.getTangentAt(u, out.forward);
    out.right.crossVectors(out.forward, UP).normalize();
    return out;
  };

  // Rails: two tubes either side of the centre line.
  const f = { position: new THREE.Vector3(), forward: new THREE.Vector3(), right: new THREE.Vector3() };
  const railMat = new THREE.MeshPhongMaterial({ color: rail, shininess: 60 });
  const samples = Math.ceil(length / 0.6);
  for (const side of [-1, 1]) {
    const line = [];
    for (let i = 0; i < samples; i += 1) {
      frame((i / samples) * length, f);
      line.push(f.position.clone().addScaledVector(f.right, side * gauge));
    }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line, true), samples * 2, 0.07, 6, true), railMat);
    tube.castShadow = true;
    group.add(tube);
  }

  // Ties across the rails and posts down to the ground.
  const dummy = new THREE.Object3D();
  const tieUp = new THREE.Vector3();
  const tieSide = new THREE.Vector3();
  const tieBasis = new THREE.Matrix4();
  const tieCount = Math.floor(length / 0.9);
  const ties = new THREE.InstancedMesh(new THREE.BoxGeometry(gauge * 2 + 0.36, 0.08, 0.18), new THREE.MeshLambertMaterial({ color: tie }), tieCount);
  for (let i = 0; i < tieCount; i += 1) {
    frame((i / tieCount) * length, f);
    dummy.position.copy(f.position).addScaledVector(UP, -0.09);
    tieUp.crossVectors(f.right, f.forward);
    dummy.quaternion.setFromRotationMatrix(tieBasis.makeBasis(tieSide.crossVectors(tieUp, f.forward), tieUp, f.forward));
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    ties.setMatrixAt(i, dummy.matrix);
  }
  ties.castShadow = true;
  group.add(ties);

  const postSpots = [];
  for (let s = 0; s < length; s += 3.2) {
    frame(s, f);
    if (withPosts && f.position.y > ground + 0.7) postSpots.push(f.position.clone());
  }
  const postGeo = new THREE.CylinderGeometry(0.11, 0.14, 1, 8);
  postGeo.translate(0, 0.5, 0);
  const posts = new THREE.InstancedMesh(postGeo, new THREE.MeshLambertMaterial({ color: post }), Math.max(1, postSpots.length));
  dummy.quaternion.identity();
  postSpots.forEach((spot, i) => {
    dummy.position.set(spot.x, ground, spot.z);
    dummy.scale.set(1, spot.y - ground - 0.14, 1);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
  });
  posts.castShadow = true;
  group.add(posts);

  scene.add(group);
  return { length, frame, group, curve };
}

// Turns a track frame into a rotation for something riding it: nose along the
// track, rolled by `lean` radians.
const basis = new THREE.Matrix4();
const top = new THREE.Vector3();
const left = new THREE.Vector3();
const forwardAxis = new THREE.Vector3(0, 0, 1);
const roll = new THREE.Quaternion();
export function aimAlong(object, f, lean = 0) {
  top.crossVectors(f.right, f.forward); // up, tilted with the slope
  basis.makeBasis(left.crossVectors(top, f.forward), top, f.forward);
  object.quaternion.setFromRotationMatrix(basis);
  if (lean) object.quaternion.multiply(roll.setFromAxisAngle(forwardAxis, lean));
  object.position.copy(f.position);
}
