import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BUS, CAPACITY } from './config.js';
import { puff } from './fx.js';

const L = BUS.length;
const W = BUS.width;

// Bus-local space: +z forward, +x is the left side (outer platform, boarding),
// -x is the right side (inner platform, getting off).
// Three rows of two seats.
export const SEATS = [0.95, 0.25, -0.45].flatMap((z) => [
  new THREE.Vector3(-0.32, 0.11, z),
  new THREE.Vector3(0.32, 0.11, z),
]);
export const FRONT_DOOR = new THREE.Vector3(W / 2 + 0.35, 0, 1.0); // get in
export const BACK_DOOR = new THREE.Vector3(-(W / 2 + 0.35), 0, -1.05); // get out (right side)
const EXHAUST = new THREE.Vector3(-0.45, 0.22, -L / 2 - 0.15);

// Look per merge tier: old → green → red → blue luxury.
const STYLES = [
  { body: 0xe8b552, stripe: 0x9a6433, trim: 0x7a5530, rail: 0xd9a548, bumper: 0x4b4b4b, bumperMetal: 0,
    glass: 0x6f8d9a, glassOp: 0.6, seat: 0xb0703f, floor: 0xa8977f, radius: 0.04, hub: 0x8a8a8a,
    lights: 'round', rough: 0.9, old: true },
  { body: 0x3fb54a, stripe: 0xffffff, trim: 0x2a7f33, rail: 0x3fb54a, bumper: 0x9aa4ad, bumperMetal: 0.2,
    glass: 0x8fd3ff, glassOp: 0.45, seat: 0x2e6b33, floor: 0x6b6f73, radius: 0.11, hub: 0xd0d4d8,
    lights: 'rect', rough: 0.55, sign: true },
  { body: 0xe8413c, stripe: 0xffffff, trim: 0xb3201c, rail: 0xe8413c, bumper: 0xdfe4e8, bumperMetal: 0.6,
    glass: 0x9fe0ff, glassOp: 0.4, seat: 0x30343a, floor: 0x7a7f86, radius: 0.17, hub: 0xe6e9ec,
    lights: 'rect', rough: 0.4, sign: true, stripe2: true },
  { body: 0x1f7cf2, stripe: 0xf3c443, trim: 0xf3c443, rail: 0xf3c443, bumper: 0xe9edf1, bumperMetal: 0.7,
    glass: 0xbff0ff, glassOp: 0.35, seat: 0xf4e7c9, floor: 0xd8c7a2, radius: 0.24, hub: 0xf3c443,
    lights: 'led', rough: 0.25, metal: 0.25, sign: true, lux: true },
];

const matCache = new Map();
function M(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...opts }));
  return matCache.get(key);
}
function rbox(w, h, d, r, color, opts) {
  r = Math.max(0.005, Math.min(r, Math.min(w, h, d) / 2 - 0.001));
  return new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), M(color, opts));
}
function box(w, h, d, color, opts) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(color, opts));
}
function at(mesh, x, y, z) {
  mesh.position.set(x, y, z);
  return mesh;
}

function buildBusModel(tier) {
  const st = STYLES[tier];
  const g = new THREE.Group();
  const bodyOpts = { roughness: st.rough, metalness: st.metal || 0 };
  const shiny = { metalness: 0.8, roughness: 0.3 };

  // Wheels (named so they can spin).
  const tireGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 18).rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.24, 12).rotateZ(Math.PI / 2);
  for (const z of [1.02, -1.02]) {
    for (const x of [-0.66, 0.66]) {
      const w = new THREE.Group();
      w.name = 'wheel';
      w.position.set(x, 0.28, z);
      w.add(new THREE.Mesh(tireGeo, M(0x2a2a2e, { roughness: 0.9 })));
      w.add(new THREE.Mesh(hubGeo, M(st.hub, { metalness: tier >= 2 ? 0.6 : 0.1, roughness: 0.4 })));
      w.add(box(0.25, 0.2, 0.05, 0x555555));
      g.add(w);
    }
  }

  // Lower body, stripes, floor.
  const lower = at(rbox(W, 0.62, L, st.radius, st.body, bodyOpts), 0, 0.5, 0);
  lower.castShadow = true;
  g.add(lower);
  g.add(at(rbox(W + 0.02, 0.08, L + 0.02, Math.min(st.radius, 0.04), st.stripe, st.lux ? shiny : {}), 0, 0.62, 0));
  if (st.stripe2) g.add(at(rbox(W + 0.02, 0.05, L + 0.02, 0.025, st.trim), 0, 0.5, 0));
  g.add(at(box(W - 0.16, 0.04, L - 0.16, st.floor), 0, 0.8, 0));

  // Seats.
  for (const s of SEATS) {
    g.add(at(rbox(0.4, 0.1, 0.34, 0.04, st.seat), s.x, 0.86, s.z));
    g.add(at(rbox(0.4, 0.36, 0.08, 0.03, st.seat), s.x, 1.0, s.z - 0.2));
  }

  // Window band: glass, pillars and an open top so passengers show.
  const gl = { transparent: true, opacity: st.glassOp, roughness: 0.1, metalness: 0.1 };
  for (const sx of [-1, 1]) g.add(at(box(0.03, 0.36, L - 0.24, st.glass, gl), sx * (W / 2 - 0.04), 1.0, 0));
  g.add(at(box(W - 0.12, 0.4, 0.03, st.glass, gl), 0, 1.0, L / 2 - 0.05));
  g.add(at(box(W - 0.12, 0.36, 0.03, st.glass, gl), 0, 1.0, -L / 2 + 0.05));
  for (const sx of [-1, 1]) {
    for (const z of [L / 2 - 0.08, 0.12, -0.78, -L / 2 + 0.08]) {
      g.add(at(box(0.09, 0.42, 0.1, st.rail, bodyOpts), sx * (W / 2 - 0.045), 1.0, z));
    }
  }
  const railOpts = st.lux ? shiny : bodyOpts;
  for (const sx of [-1, 1]) g.add(at(rbox(0.1, 0.08, L, 0.03, st.rail, railOpts), sx * (W / 2 - 0.05), 1.23, 0));
  for (const sz of [-1, 1]) g.add(at(rbox(W, 0.08, 0.12, 0.03, st.rail, railOpts), 0, 1.23, sz * (L / 2 - 0.06)));

  // Front: grille and headlights.
  const fz = L / 2 + 0.005;
  g.add(at(box(W * 0.46, 0.16, 0.03, 0x2b2f36), 0, 0.38, fz));
  const lampOn = { emissive: 0xfff1b8, emissiveIntensity: 0.7 };
  if (st.lights === 'round') {
    const lamp = new THREE.CylinderGeometry(0.09, 0.09, 0.05, 14).rotateX(Math.PI / 2);
    for (const sx of [-1, 1]) {
      g.add(at(new THREE.Mesh(lamp, M(0xfff6d0, { emissive: 0xffd77a, emissiveIntensity: 0.4 })), sx * 0.5, 0.56, fz));
      g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 14).rotateX(Math.PI / 2), M(0x777777)), sx * 0.5, 0.56, fz - 0.01));
    }
  } else {
    for (const sx of [-1, 1]) g.add(at(box(0.26, 0.1, 0.03, 0xffffff, lampOn), sx * 0.46, 0.56, fz));
    if (st.lights === 'led') g.add(at(box(W - 0.3, 0.04, 0.03, 0x7ff3ff, { emissive: 0x4fe0ff, emissiveIntensity: 1 }), 0, 0.68, fz));
  }
  for (const sx of [-1, 1]) g.add(at(box(0.18, 0.1, 0.03, 0xff3b30, { emissive: 0x991a14, emissiveIntensity: 0.8 }), sx * 0.52, 0.6, -fz));

  // Bumpers.
  const bumperOpts = { metalness: st.bumperMetal, roughness: st.bumperMetal > 0.3 ? 0.3 : 0.7 };
  for (const sz of [-1, 1]) g.add(at(rbox(W + 0.04, 0.12, 0.12, 0.05, st.bumper, bumperOpts), 0, 0.25, sz * (L / 2 + 0.03)));

  // Front door on the left (get in), back door on the right (get out).
  for (const [sx, dz] of [[1, FRONT_DOOR.z], [-1, BACK_DOOR.z]]) {
    g.add(at(box(0.02, 0.5, 0.5, st.trim, st.lux ? shiny : {}), sx * (W / 2 + 0.008), 0.5, dz));
    g.add(at(box(0.02, 0.22, 0.36, st.glass, { roughness: 0.2 }), sx * (W / 2 + 0.02), 0.58, dz));
  }

  // Destination sign on newer buses.
  if (st.sign) {
    g.add(at(box(W * 0.62, 0.12, 0.04, 0x1d1f24), 0, 1.16, L / 2 - 0.02));
    g.add(at(box(W * 0.5, 0.05, 0.045, 0xffb020, { emissive: 0xff9a00, emissiveIntensity: 0.9 }), 0, 1.16, L / 2 - 0.02));
  }

  if (st.old) {
    // Rust patches, spare tyre and an exhaust pipe.
    const rust = M(0x8a4a1f, { roughness: 1 });
    const spots = [[1, 0.35, 0.3, 0.09], [1, 0.62, -0.45, 0.07], [-1, 0.4, 1.2, 0.08], [-1, 0.55, -1.1, 0.1], [-1, 0.32, 0.1, 0.06]];
    for (const [sx, y, z, r] of spots) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 10), rust);
      m.position.set(sx * (W / 2 + 0.004), y, z);
      m.rotation.y = sx * Math.PI / 2;
      g.add(m);
    }
    g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.07, 8, 18), M(0x2a2a2e, { roughness: 0.9 })), 0, 0.5, -L / 2 - 0.07));
    g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 8).rotateX(Math.PI / 2), M(0x555555)), EXHAUST.x, EXHAUST.y, -L / 2 - 0.03));
  }

  if (st.lux) {
    // LED side strips and an underglow.
    for (const sx of [-1, 1]) {
      g.add(at(box(0.02, 0.035, L - 0.5, 0x7ff3ff, { emissive: 0x4fe0ff, emissiveIntensity: 1.2 }), sx * (W / 2 + 0.012), 0.79, 0));
    }
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.5, L + 0.5).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x4fd8ff, transparent: true, opacity: 0.35, depthWrite: false })
    );
    glow.position.y = 0.04;
    g.add(glow);
  }

  return g;
}

const templates = [];
function busModel(tier) {
  if (!templates[tier]) templates[tier] = buildBusModel(tier);
  return templates[tier].clone(true);
}

const P = new THREE.Vector3(), F = new THREE.Vector3(), R = new THREE.Vector3(), T = new THREE.Vector3();

export class Bus {
  constructor(tier, s) {
    this.root = new THREE.Group();     // placed on the road
    this.pivot = new THREE.Group();    // pitches when braking / accelerating
    this.root.add(this.pivot);
    this.paxGroup = new THREE.Group();
    this.paxGroup.position.y = 0.8;
    this.pivot.add(this.paxGroup);

    this.seats = new Array(CAPACITY).fill(null);
    this.s = s;
    this.v = 0;
    this.acc = 0;
    this.accSm = 0;
    this.lean = 0;
    this.leanV = 0;
    this.wheelAngle = 0;
    this.yOffset = 0;
    this.smokeT = Math.random();
    this.state = 'driving'; // driving | dwell | spawning
    this.lastServed = null;
    this.odo = 0;          // total distance driven
    this.servedOdo = 0;    // odometer when it left lastServed
    this.merging = false;
    this.setTier(tier);
  }

  setTier(tier) {
    if (this.model) this.model.removeFromParent();
    this.tier = tier;
    this.model = busModel(tier);
    this.pivot.add(this.model);
    this.wheels = this.model.children.filter((c) => c.name === 'wheel');
  }

  freeSeat() {
    return this.seats.findIndex((p) => !p);
  }

  updatePose(track) {
    track.sample(this.s, P, T);
    track.sample(this.s + 0.9, F);
    track.sample(this.s - 0.9, R);
    this.root.position.set(P.x, P.y + this.yOffset, P.z);
    const dh = Math.hypot(F.x - R.x, F.z - R.z);
    this.root.rotation.set(-Math.atan2(F.y - R.y, dh), Math.atan2(F.x - R.x, F.z - R.z), 0, 'YXZ');
  }

  updateVisual(dt) {
    // Passengers lean forward when braking, back when accelerating, with a springy wobble.
    const a = THREE.MathUtils.clamp(this.acc, -16, 16);
    this.accSm += (a - this.accSm) * Math.min(1, dt * 10);
    const target = THREE.MathUtils.clamp(-this.accSm * 0.05, -0.45, 0.45);
    this.leanV += (target - this.lean) * 110 * dt;
    this.leanV *= Math.exp(-6 * dt);
    this.lean += this.leanV * dt;
    this.pivot.rotation.x = this.lean * 0.12;
    this.seats.forEach((p, i) => {
      if (p && p.seated) p.root.rotation.x = this.lean * (0.85 + 0.06 * i);
    });

    this.wheelAngle += (this.v * dt) / 0.28;
    for (const w of this.wheels) w.rotation.x = this.wheelAngle;

    // The old bus coughs smoke.
    if (this.tier === 0 && this.state === 'driving') {
      this.smokeT -= dt * (this.acc > 0.5 ? 3 : 1);
      if (this.smokeT <= 0) {
        this.smokeT = 0.45;
        puff(this.root.localToWorld(EXHAUST.clone()), { color: 0x8d8d8d, size: 0.9 });
      }
    }
  }

  dispose() {
    for (const p of this.seats) if (p) p.dispose();
    this.root.removeFromParent();
  }
}
