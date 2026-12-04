import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BUS, CAPACITY } from './config.js';
import { puff } from './fx.js';

const L = BUS.length;
const W = BUS.width;

// Bus-local space: +z forward, +x is the left side (outer platform, boarding),
// -x is the right side (inner platform, getting off).
// An open-top tub with three rows of two riders, no seats.
export const SEATS = [0.5, -0.05, -0.6].flatMap((z) => [
  new THREE.Vector3(-0.3, 0, z),
  new THREE.Vector3(0.3, 0, z),
]);
export const FRONT_DOOR = new THREE.Vector3(W / 2 + 0.35, 0, L / 2 - 0.45); // get in
export const BACK_DOOR = new THREE.Vector3(-(W / 2 + 0.35), 0, -L / 2 + 0.4); // get out (right side)
const EXHAUST = new THREE.Vector3(-0.4, 0.3, -L / 2 - 0.12);

const BODY_TOP = 1.16;   // top of the shell; the rim sits on it
const RIM = 0.12;        // rim height above the shell
export const PAX_Y = 0.95; // rider feet, bus-local

// Look per merge tier: yellow old → green → red new → blue luxury.
const STYLES = [
  { body: 0xf7b616, face: 0xf8d9a0, lights: 'round', lamp: 0xfff0b0 },
  { body: 0x4fd12e, skirt: 0xb9bec4, lights: 'wide', lamp: 0xfffbe6 },
  { body: 0xf2302b, lights: 'slim', lamp: 0xfffbe6 },
  { body: 0x1f7cf2, trim: 0xd9dee4, lights: 'slim', lamp: 0xeef6ff },
];

const GLASS = 0x234a72;
const INSIDE = 0x4b4542;

const matCache = new Map();
function M(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0, ...opts }));
  return matCache.get(key);
}
function rbox(w, h, d, r, color, opts) {
  r = Math.max(0.005, Math.min(r, Math.min(w, h, d) / 2 - 0.001));
  return new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), M(color, opts));
}
function at(mesh, x, y, z) {
  mesh.position.set(x, y, z);
  return mesh;
}

// Rounded rectangle in plan (x across, y along the bus).
function roundRect(w, d, r, shape = new THREE.Shape()) {
  const x = -w / 2, y = -d / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + d - r);
  shape.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  shape.lineTo(x + r, y + d);
  shape.quadraticCurveTo(x, y + d, x, y + d - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}
// Extrude a plan shape upwards between y0 and y1 with soft, rounded edges.
function slab(shape, y0, y1, bevel) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, y1 - y0 - 2 * bevel), curveSegments: 10,
    bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0 + bevel, 0);
  g.computeVertexNormals();
  return g;
}

const shared = {};
function sharedGeo() {
  if (shared.body) return shared;
  const B = 0.13;
  shared.body = slab(roundRect(W - 2 * B, L - 2 * B, 0.22), 0.28, BODY_TOP, B);
  // Raised lip round the open top.
  const lip = 0.045;
  const rim = roundRect(W - 2 * lip - 0.02, L - 2 * lip - 0.02, 0.3);
  rim.holes.push(roundRect(W - 0.32, L - 0.32, 0.2, new THREE.Path()));
  shared.rim = slab(rim, BODY_TOP - 0.06, BODY_TOP + RIM, lip);
  // Dark floor seen through the opening.
  shared.inside = new THREE.ShapeGeometry(roundRect(W - 0.3, L - 0.3, 0.2)).rotateX(-Math.PI / 2);
  shared.tire = new THREE.CylinderGeometry(0.27, 0.27, 0.24, 22).rotateZ(Math.PI / 2);
  shared.tireEdge = new THREE.TorusGeometry(0.22, 0.05, 8, 22).rotateY(Math.PI / 2);
  shared.hub = new THREE.CylinderGeometry(0.13, 0.13, 0.26, 16).rotateZ(Math.PI / 2);
  shared.lamp = new THREE.CylinderGeometry(0.075, 0.075, 0.04, 16).rotateX(Math.PI / 2);
  return shared;
}

function buildBusModel(tier) {
  const st = STYLES[tier];
  const G = sharedGeo();
  const g = new THREE.Group();
  const paint = M(st.body, { roughness: 0.42 });

  // Wheels (named so they can spin), tucked under the body.
  for (const z of [L / 2 - 0.58, -L / 2 + 0.55]) {
    for (const x of [-0.62, 0.62]) {
      const w = new THREE.Group();
      w.name = 'wheel';
      w.position.set(x, 0.27, z);
      w.add(new THREE.Mesh(G.tire, M(0x2b2b30, { roughness: 0.8 })));
      w.add(new THREE.Mesh(G.hub, M(0xb8bcc2, { roughness: 0.4 })));
      g.add(w);
    }
  }

  // The tub: body, rim and the dark inside.
  const body = new THREE.Mesh(G.body, paint);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  const rim = new THREE.Mesh(G.rim, paint);
  rim.castShadow = true;
  g.add(rim);
  g.add(at(new THREE.Mesh(G.inside, M(INSIDE, { roughness: 0.9 })), 0, BODY_TOP + 0.005, 0));

  // Windows: three a side and a big windscreen.
  const glass = M(GLASS, { roughness: 0.18, metalness: 0.15 });
  const winY = 0.86;
  for (const sx of [-1, 1]) {
    for (const z of [-0.74, -0.2, 0.34]) {
      g.add(at(new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.38, 0.44, 3, 0.08), glass), sx * (W / 2 + 0.003), winY, z));
    }
  }
  const fz = L / 2;
  g.add(at(new THREE.Mesh(new RoundedBoxGeometry(W - 0.42, 0.4, 0.06, 3, 0.09), glass), 0, winY + 0.02, fz + 0.005));
  // Small rear window.
  g.add(at(new THREE.Mesh(new RoundedBoxGeometry(W - 0.6, 0.26, 0.05, 3, 0.07), glass), 0, winY + 0.04, -fz - 0.003));

  // Front face per tier.
  const lampMat = M(st.lamp, { emissive: st.lamp, emissiveIntensity: 0.55, roughness: 0.3 });
  if (st.face) {
    // Old bus: a cream lower face with two round lamps.
    g.add(at(rbox(W - 0.5, 0.3, 0.06, 0.12, st.face, { roughness: 0.5 }), 0, 0.5, fz - 0.005));
    for (const sx of [-1, 1]) g.add(at(new THREE.Mesh(G.lamp, lampMat), sx * 0.42, 0.52, fz + 0.01));
  } else if (st.lights === 'wide') {
    for (const sx of [-1, 1]) g.add(at(rbox(0.2, 0.08, 0.05, 0.03, st.lamp, { emissive: st.lamp, emissiveIntensity: 0.55 }), sx * 0.42, 0.52, fz + 0.005));
  } else {
    for (const sx of [-1, 1]) g.add(at(rbox(0.16, 0.06, 0.05, 0.025, st.lamp, { emissive: st.lamp, emissiveIntensity: 0.55 }), sx * 0.44, 0.5, fz + 0.005));
  }
  if (st.skirt) {
    // Grey bumper skirt round the front.
    g.add(at(rbox(W - 0.1, 0.12, 0.3, 0.06, st.skirt, { roughness: 0.45 }), 0, 0.33, fz - 0.1));
  }
  if (st.trim) {
    // Silver band under the windscreen and along the sides.
    g.add(at(rbox(W - 0.3, 0.045, 0.05, 0.02, st.trim, { metalness: 0.6, roughness: 0.3 }), 0, 0.64, fz + 0.01));
    for (const sx of [-1, 1]) g.add(at(rbox(0.04, 0.045, L - 0.6, 0.02, st.trim, { metalness: 0.6, roughness: 0.3 }), sx * (W / 2 + 0.004), 0.64, -0.05));
  }
  // Tail lights.
  for (const sx of [-1, 1]) g.add(at(rbox(0.14, 0.08, 0.04, 0.03, 0xff3b30, { emissive: 0xb01a12, emissiveIntensity: 0.7 }), sx * 0.46, 0.55, -fz - 0.005));

  if (tier === 0) {
    // The old bus has an exhaust (it coughs smoke).
    g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 8).rotateX(Math.PI / 2), M(0x666666)), EXHAUST.x, EXHAUST.y, -L / 2 - 0.02));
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
    this.paxGroup.position.y = PAX_Y;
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

    this.wheelAngle += (this.v * dt) / 0.27;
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
