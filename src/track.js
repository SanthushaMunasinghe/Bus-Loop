import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ROAD_WIDTH } from './config.js';

// The layout was traced from the reference image (980px wide). px() maps image
// pixels to world units on the ground plane: +x right, +z down the screen.
// Z is stretched so that, seen through the tilted camera, the loop keeps the
// reference's on-screen proportions.
const SCALE = 40;
const Z_STRETCH = 1.3;
export function px(x, y) {
  return new THREE.Vector3((x - 490) / SCALE, 0, ((y - 790) / SCALE) * Z_STRETCH);
}

// Road centerline, clockwise on screen (up the left side, right along the top).
const CENTERLINE = [
  [172, 980], [172, 760], [172, 610], [183, 538], [222, 498], [290, 487], [380, 487],
  [440, 492], [482, 515], [510, 555], [540, 593], [590, 610], [680, 612], [745, 625],
  [790, 665], [808, 730], [808, 850], [808, 990], [795, 1060], [750, 1100], [660, 1106],
  [520, 1106], [360, 1106], [250, 1100], [196, 1076], [175, 1035],
];

// Painted ">>" arrows, as in the reference.
const ARROWS = [[320, 487], [610, 611], [808, 960], [172, 840], [250, 1100]];

const _l = new THREE.Vector3();

export class Track {
  constructor() {
    this.curve = new THREE.CatmullRomCurve3(CENTERLINE.map(([x, y]) => px(x, y)), true, 'centripetal');
    this.length = this.curve.getLength();

    // Arc-length lookup table so buses can move at a constant speed.
    this.N = 1600;
    this.pts = [];
    this.tans = [];
    for (let i = 0; i < this.N; i++) {
      const u = i / this.N;
      this.pts.push(this.curve.getPointAt(u));
      this.tans.push(this.curve.getTangentAt(u).setY(0).normalize());
    }

    this.group = new THREE.Group();
    this.buildRoad();
    this.buildKerbs();
    this.buildArrows();
  }

  static left(tan, out) {
    return out.set(tan.z, 0, -tan.x);
  }

  wrap(s) {
    const L = this.length;
    return ((s % L) + L) % L;
  }

  // Distance travelling forward from a to b.
  dist(a, b) {
    return this.wrap(b - a);
  }

  sample(s, outPos, outTan) {
    const f = (this.wrap(s) / this.length) * this.N;
    const i = Math.floor(f) % this.N;
    const j = (i + 1) % this.N;
    const k = f - Math.floor(f);
    outPos.lerpVectors(this.pts[i], this.pts[j], k);
    if (outTan) outTan.lerpVectors(this.tans[i], this.tans[j], k).normalize();
    return outPos;
  }

  closestS(p) {
    let best = 0, bd = Infinity;
    for (let i = 0; i < this.N; i++) {
      const d = this.pts[i].distanceToSquared(p);
      if (d < bd) { bd = d; best = i; }
    }
    return (best / this.N) * this.length;
  }

  buildRoad() {
    const n = this.N;
    const half = ROAD_WIDTH / 2;
    const pos = new Float32Array((n + 1) * 6);
    const nor = new Float32Array((n + 1) * 6);
    const idx = [];
    for (let i = 0; i <= n; i++) {
      const p = this.pts[i % n];
      Track.left(this.tans[i % n], _l);
      pos.set([p.x + _l.x * half, 0.02, p.z + _l.z * half, p.x - _l.x * half, 0.02, p.z - _l.z * half], i * 6);
      nor.set([0, 1, 0, 0, 1, 0], i * 6);
      if (i < n) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setIndex(idx);
    const road = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x55585f, roughness: 0.95 }));
    road.receiveShadow = true;
    this.group.add(road);
  }

  // Rounded beige blocks along both road edges.
  buildKerbs() {
    const n = this.N;
    const half = ROAD_WIDTH / 2;
    const spacing = 0.47;
    const placements = [];
    for (const side of [1, -1]) {
      const off = side * (half + 0.17);
      const edge = this.pts.map((p, i) => {
        Track.left(this.tans[i], _l);
        return new THREE.Vector3(p.x + _l.x * off, 0, p.z + _l.z * off);
      });
      let acc = spacing;
      for (let i = 0; i < n; i++) {
        const a = edge[i], b = edge[(i + 1) % n];
        acc += a.distanceTo(b);
        if (acc >= spacing) {
          acc -= spacing;
          placements.push({ p: a, t: this.tans[i] });
        }
      }
    }
    const geo = new RoundedBoxGeometry(0.34, 0.22, 0.43, 2, 0.08);
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), placements.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const one = new THREE.Vector3(1, 1, 1);
    const c1 = new THREE.Color(0xf0d6b2), c2 = new THREE.Color(0xe2c29c);
    placements.forEach(({ p, t }, i) => {
      q.setFromAxisAngle(up, Math.atan2(t.x, t.z));
      m.compose(new THREE.Vector3(p.x, 0.1, p.z), q, one);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, i % 2 ? c1 : c2);
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  buildArrows() {
    const shape = new THREE.Shape();
    const pts = [[-0.3, -0.05], [0, 0.2], [0.3, -0.05], [0.3, -0.19], [0, 0.06], [-0.3, -0.19]];
    shape.moveTo(...pts[0]);
    pts.slice(1).forEach((p) => shape.lineTo(...p));
    const one = new THREE.ShapeGeometry(shape);
    one.rotateX(-Math.PI / 2);
    one.rotateY(Math.PI); // point +z (forward), face up
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
    const p = new THREE.Vector3(), t = new THREE.Vector3();
    for (const [x, y] of ARROWS) {
      const s = this.closestS(px(x, y));
      for (const off of [-0.2, 0.2]) {
        this.sample(s + off, p, t);
        const m = new THREE.Mesh(one, mat);
        m.position.set(p.x, 0.035, p.z);
        m.rotation.y = Math.atan2(t.x, t.z);
        this.group.add(m);
      }
    }
  }
}
