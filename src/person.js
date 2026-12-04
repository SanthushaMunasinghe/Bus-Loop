import * as THREE from 'three';
import { tween, linear, lerpAngle } from './tween.js';

// Passenger look from the concept sheet: one shared gumdrop body, a big round
// head, a simple smiley face, a few hair styles and bright shirt colours.
const SKIN = [0xf7c9a0, 0xf2b98a, 0xc7814f, 0x9a5a35, 0xf8d4b4];
const SHIRT = [0xffc814, 0x14d4ec, 0xff5a55, 0x58cc1e, 0x1f6ff2, 0x9b3cf0, 0xff7a12, 0xff4f97];
const HAIR = [0x7a4424, 0x2e2420, 0x9a5a34, 0x3a2a24, 0xf2c23a, 0x5a3426];

const HEAD_R = 0.2;
const HEAD_Y = 0.5;

const geo = {
  body: new THREE.LatheGeometry([
    [0, 0], [0.17, 0.005], [0.215, 0.05], [0.225, 0.13], [0.205, 0.23], [0.15, 0.31], [0.07, 0.345], [0, 0.35],
  ].map(([x, y]) => new THREE.Vector2(x, y)), 20),
  head: new THREE.SphereGeometry(HEAD_R, 22, 16),
  eye: new THREE.SphereGeometry(0.024, 10, 8),
  smile: new THREE.TorusGeometry(0.04, 0.009, 6, 14, Math.PI).rotateZ(Math.PI),
  // Hair pieces.
  cap: new THREE.SphereGeometry(HEAD_R * 1.07, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.42),
  bob: new THREE.SphereGeometry(HEAD_R * 1.12, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.68),
  curl: new THREE.SphereGeometry(0.07, 10, 8),
  bun: new THREE.SphereGeometry(0.085, 12, 10),
};

const mats = new Map();
function mat(color, rough = 0.6) {
  const key = color + ':' + rough;
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: rough }));
  return mats.get(key);
}
const pick = (a) => a[Math.floor(Math.random() * a.length)];

function addHair(parent, color) {
  const m = mat(color, 0.75);
  const style = Math.floor(Math.random() * 4);
  const add = (g, x, y, z, rx = 0) => {
    const h = new THREE.Mesh(g, m);
    h.position.set(x, y, z);
    h.rotation.x = rx;
    parent.add(h);
    return h;
  };
  if (style === 0) {
    // Short: a cap pushed back with a side-swept fringe.
    add(geo.cap, 0, HEAD_Y + 0.01, -0.015, -0.42);
    const f = add(geo.curl, 0.07, HEAD_Y + 0.14, 0.12);
    f.scale.set(1.3, 0.6, 0.6);
    f.rotation.z = -0.4;
  } else if (style === 1) {
    // Curly: a ring of little puffs.
    add(geo.cap, 0, HEAD_Y + 0.02, -0.02, -0.3);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      add(geo.curl, Math.cos(a) * 0.15, HEAD_Y + 0.12 + (Math.sin(a) > 0 ? -0.02 : 0.02), Math.sin(a) * 0.15 - 0.02);
    }
  } else if (style === 2) {
    // Bob: hair down to the chin, face left open.
    add(geo.bob, 0, HEAD_Y + 0.01, -0.03, -0.62);
  } else {
    // Swept back with a bun.
    add(geo.cap, 0, HEAD_Y + 0.01, -0.015, -0.42);
    add(geo.bun, 0, HEAD_Y + 0.02, -0.21);
  }
}

// Every live person, so the game can animate them each frame.
export const people = new Set();

export class Person {
  constructor() {
    this.root = new THREE.Group();
    this.bob = new THREE.Group();
    this.bob.scale.setScalar(1.05);
    this.root.add(this.bob);

    const body = new THREE.Mesh(geo.body, mat(pick(SHIRT), 0.55));
    body.castShadow = true;
    const head = new THREE.Mesh(geo.head, mat(pick(SKIN), 0.55));
    head.position.y = HEAD_Y;
    head.castShadow = true;
    this.bob.add(body, head);
    addHair(this.bob, pick(HAIR));

    const ink = mat(0x2a1a14, 0.4);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(geo.eye, ink);
      eye.position.set(sx * 0.072, HEAD_Y + 0.015, HEAD_R * 0.93);
      eye.scale.set(0.9, 1.15, 0.6);
      this.bob.add(eye);
    }
    const smile = new THREE.Mesh(geo.smile, ink);
    smile.position.set(0, HEAD_Y - 0.035, HEAD_R * 0.96);
    smile.rotation.x = 0.25;
    this.bob.add(smile);

    this.walking = false;
    this.seated = false;
    this.phase = Math.random() * 10;
    this.walkT = 0;
    people.add(this);
  }

  update(dt) {
    this.phase += dt;
    if (this.walking) {
      this.walkT += dt * 15;
      this.bob.position.y = Math.abs(Math.sin(this.walkT)) * 0.07;
      this.bob.rotation.z = Math.sin(this.walkT) * 0.12;
    } else if (this.seated) {
      this.bob.position.y = 0;
      this.bob.rotation.z = Math.sin(this.phase * 2.2) * 0.03;
    } else {
      // Idle: a little fidget while waiting.
      this.bob.position.y *= 0.8;
      this.bob.rotation.z = Math.sin(this.phase * 1.7) * 0.05;
    }
  }

  // Walk in world space (root must be parented to the scene).
  walkTo(target, speed, done) {
    const from = this.root.position.clone();
    const to = target.clone();
    const dx = to.x - from.x, dz = to.z - from.z;
    const dist = Math.hypot(dx, dz);
    const yaw0 = this.root.rotation.y;
    const yaw1 = dist > 0.01 ? Math.atan2(dx, dz) : yaw0;
    this.walking = true;
    tween(Math.max(0.15, dist / speed), (k) => {
      this.root.position.lerpVectors(from, to, k);
      this.root.rotation.y = lerpAngle(yaw0, yaw1, Math.min(1, k * 4));
    }, () => {
      this.walking = false;
      done && done();
    }, linear);
  }

  dispose() {
    this.root.removeFromParent();
    people.delete(this);
  }
}
