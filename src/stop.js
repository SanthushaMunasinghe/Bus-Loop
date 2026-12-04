import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Track } from './track.js';
import { Person } from './person.js';
import { tween, delay, easeOutBack } from './tween.js';
import { ROAD_WIDTH, WAITING } from './config.js';

const platformGeo = new RoundedBoxGeometry(1.45, 0.2, 2.7, 3, 0.09);
const platformTopGeo = new RoundedBoxGeometry(1.3, 0.06, 2.55, 2, 0.03);
const boardGeo = new RoundedBoxGeometry(0.66, 0.56, 0.18, 3, 0.08);
const mats = {
  platform: new THREE.MeshStandardMaterial({ color: 0xe2d6c8, roughness: 0.85 }),
  top: new THREE.MeshStandardMaterial({ color: 0xf1e9df, roughness: 0.85 }),
  pole: new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.5, metalness: 0.3 }),
  board: new THREE.MeshStandardMaterial({ color: 0x2b8de9, roughness: 0.45 }),
  plate: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
};

// Where waiting people stand (stop-local; -x faces the road, +z is the bus's
// forward). Front rows first: they board first.
const SLOTS = [0.4, -0.25, -0.9].flatMap((z) => [
  new THREE.Vector3(-0.28, 0.2, z),
  new THREE.Vector3(0.22, 0.2, z),
]);

const P = new THREE.Vector3(), T = new THREE.Vector3(), Lf = new THREE.Vector3();

export class BusStop {
  constructor(track, s) {
    this.s = s;               // where the bus stops (its center)
    this.active = false;
    this.busAt = null;
    this.waiting = new Array(WAITING).fill(null);

    track.sample(s + 0.25, P, T);
    Track.left(T, Lf);
    this.group = new THREE.Group();
    this.group.position.copy(P).addScaledVector(Lf, ROAD_WIDTH / 2 + 1.15);
    this.group.rotation.y = Math.atan2(T.x, T.z);
    this.group.visible = false;

    this.inner = new THREE.Group();
    this.group.add(this.inner);

    const plat = new THREE.Mesh(platformGeo, mats.platform);
    plat.position.y = 0.1;
    plat.castShadow = plat.receiveShadow = true;
    const top = new THREE.Mesh(platformTopGeo, mats.top);
    top.position.y = 0.19;
    top.receiveShadow = true;
    this.inner.add(plat, top);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.55, 10), mats.pole);
    pole.position.set(0.42, 0.95, 1.05);
    pole.castShadow = true;
    this.inner.add(pole);

    // Blue sign, always turned to face the camera like in the reference.
    const sign = new THREE.Group();
    sign.position.set(0.42, 1.85, 1.05);
    sign.rotation.y = -this.group.rotation.y;
    const board = new THREE.Mesh(boardGeo, mats.board);
    board.castShadow = true;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.02), mats.plate);
    plate.position.z = 0.09;
    const glyph = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.02), mats.board);
    glyph.position.set(0, 0.01, 0.1);
    sign.add(board, plate, glyph);
    this.inner.add(sign);

    // Plain platform across the road (no sign): riders get off onto it.
    this.exitSide = new THREE.Group();
    this.exitSide.position.x = -2 * (ROAD_WIDTH / 2 + 1.15);
    const plat2 = new THREE.Mesh(platformGeo, mats.platform);
    plat2.position.y = 0.1;
    plat2.castShadow = plat2.receiveShadow = true;
    const top2 = new THREE.Mesh(platformTopGeo, mats.top);
    top2.position.y = 0.19;
    top2.receiveShadow = true;
    this.exitSide.add(plat2, top2);
    this.group.add(this.exitSide);
  }

  activate(animated) {
    this.active = true;
    this.group.visible = true;
    if (animated) {
      const pop = (k) => {
        this.inner.scale.setScalar(Math.max(0.001, k));
        this.exitSide.scale.setScalar(Math.max(0.001, k));
      };
      pop(0);
      tween(0.5, pop, () => this.refill(true), easeOutBack);
    } else {
      this.refill(false);
    }
  }

  // Top the queue back up.
  refill(animated = true) {
    let n = 0;
    this.waiting.forEach((p, i) => {
      if (p) return;
      const person = new Person();
      person.root.position.copy(SLOTS[i]);
      person.root.rotation.y = -Math.PI / 2 + (Math.random() - 0.5) * 0.6;
      this.inner.add(person.root);
      this.waiting[i] = person;
      if (animated) {
        person.root.scale.setScalar(0.001);
        delay(n++ * 0.12, () => tween(0.35, (k) => person.root.scale.setScalar(Math.max(0.001, k)), null, easeOutBack));
      }
    });
  }

  // Hand over the next waiting person (front row first), moved into world space.
  take() {
    for (let i = 0; i < this.waiting.length; i++) {
      const p = this.waiting[i];
      if (!p) continue;
      this.waiting[i] = null;
      p.root.scale.setScalar(1);
      this.group.parent.attach(p.root);
      return p;
    }
    return null;
  }

  dispose() {
    for (const p of this.waiting) if (p) p.dispose();
    this.waiting.fill(null);
    this.group.removeFromParent();
  }
}
