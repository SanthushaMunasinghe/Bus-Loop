import * as THREE from 'three';
import { tween, linear, lerpAngle } from './tween.js';

const SKIN = [0xf3cba5, 0xe2a97c, 0xc78752, 0x8f5b3a, 0xf7dcc0, 0x6b4128];
const SHIRT = [0xff5fa2, 0x3d8bff, 0x34c759, 0xa36bff, 0xff9f1c, 0xff4d4d, 0xffd23f, 0x2ec4b6, 0x5ac8fa];
const HAIR = [0x2b1d14, 0x4a2f1d, 0x151515, 0x7a4b26, 0xe0b85e, 0x3a2418];

const geo = {
  body: new THREE.CapsuleGeometry(0.15, 0.18, 4, 12),
  head: new THREE.SphereGeometry(0.15, 16, 12),
  hair: new THREE.SphereGeometry(0.158, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
  eye: new THREE.SphereGeometry(0.022, 8, 6),
};

const mats = new Map();
function mat(color) {
  if (!mats.has(color)) mats.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.65 }));
  return mats.get(color);
}
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// Every live person, so the game can animate them each frame.
export const people = new Set();

export class Person {
  constructor() {
    this.root = new THREE.Group();
    this.bob = new THREE.Group();
    this.bob.scale.setScalar(1.15);
    this.root.add(this.bob);

    const body = new THREE.Mesh(geo.body, mat(pick(SHIRT)));
    body.position.y = 0.24;
    body.castShadow = true;
    const head = new THREE.Mesh(geo.head, mat(pick(SKIN)));
    head.position.y = 0.6;
    head.castShadow = true;
    const hair = new THREE.Mesh(geo.hair, mat(pick(HAIR)));
    hair.position.y = 0.62;
    hair.rotation.x = -0.35;
    const eyeMat = mat(0x1a1a1a);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(geo.eye, eyeMat);
      eye.position.set(sx * 0.055, 0.6, 0.137);
      this.bob.add(eye);
    }
    this.bob.add(body, head, hair);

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
