import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ROAD_WIDTH } from './config.js';
import { makePx } from './levels.js';

const _l = new THREE.Vector3();
const KERB_COLORS = [new THREE.Color(0xf0d6b2), new THREE.Color(0xe2c29c)];
const wallMat = new THREE.MeshStandardMaterial({ color: 0xe6c9a3, roughness: 0.85, side: THREE.DoubleSide });
const roadMat = new THREE.MeshStandardMaterial({ color: 0x55585f, roughness: 0.95 });
const kerbMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
const pierMat = new THREE.MeshStandardMaterial({ color: 0xe9d3b4, roughness: 0.8 });

export class Track {
  constructor(level) {
    this.level = level;
    this.px = makePx(level);
    this.curve = new THREE.CatmullRomCurve3(level.centerline.map(([x, y]) => this.px(x, y)), true, 'centripetal');
    this.length = this.curve.getLength();

    // Arc-length lookup table so buses can move at a constant speed.
    this.N = 2000;
    this.pts = [];
    this.tans = [];
    for (let i = 0; i < this.N; i++) {
      const u = i / this.N;
      this.pts.push(this.curve.getPointAt(u));
      this.tans.push(this.curve.getTangentAt(u).setY(0).normalize());
    }
    this.elev = new Float32Array(this.N);
    if (level.bridge) this.setupBridge(level.bridge);
    this.pts.forEach((p, i) => (p.y = this.elev[i]));

    this.group = new THREE.Group();
    this.buildRoad();
    this.buildKerbs();
    this.buildArrows();
    if (level.bridge) this.buildBridge();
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
      const d = (this.pts[i].x - p.x) ** 2 + (this.pts[i].z - p.z) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    return (best / this.N) * this.length;
  }

  // ------------------------------------------------------------------ bridge

  setupBridge(b) {
    const at = this.px(...b.at);
    const dir = new THREE.Vector3(b.overDir[0], 0, b.overDir[1]).normalize();
    // Of the two road passes through the crossing, the one heading along
    // overDir goes over; the other goes under.
    let over = -1, under = -1, bo = Infinity, bu = Infinity;
    this.pts.forEach((p, i) => {
      const d = (p.x - at.x) ** 2 + (p.z - at.z) ** 2;
      if (d > 4) return;
      if (Math.abs(this.tans[i].dot(dir)) > 0.7) { if (d < bo) { bo = d; over = i; } }
      else if (d < bu) { bu = d; under = i; }
    });
    const step = this.length / this.N;
    this.bridge = { ...b, over, under, sOver: over * step };
    for (let i = 0; i < this.N; i++) {
      const d = Math.min(this.dist(i * step, this.bridge.sOver), this.dist(this.bridge.sOver, i * step));
      let h = 0;
      if (d < b.flat) h = 1;
      else if (d < b.flat + b.ramp) h = 0.5 * (1 + Math.cos((Math.PI * (d - b.flat)) / b.ramp));
      this.elev[i] = h * b.height;
    }
  }

  buildBridge() {
    const b = this.bridge;
    const p = this.pts[b.under];
    const tu = this.tans[b.under];
    const lu = Track.left(tu, new THREE.Vector3());
    const h = b.height - 0.28;
    const geo = new RoundedBoxGeometry(0.55, h, ROAD_WIDTH + 0.9, 2, 0.08);
    for (const side of [-1, 1]) {
      const pier = new THREE.Mesh(geo, pierMat);
      pier.position.set(p.x + lu.x * side * (ROAD_WIDTH / 2 + 0.5), h / 2, p.z + lu.z * side * (ROAD_WIDTH / 2 + 0.5));
      pier.rotation.y = Math.atan2(tu.x, tu.z); // runs alongside the road underneath
      pier.castShadow = pier.receiveShadow = true;
      this.group.add(pier);
    }
  }

  // ------------------------------------------------------------------ meshes

  buildRoad() {
    const n = this.N;
    const half = ROAD_WIDTH / 2;
    const pos = new Float32Array((n + 1) * 6);
    const nor = new Float32Array((n + 1) * 6);
    const idx = [];
    for (let i = 0; i <= n; i++) {
      const p = this.pts[i % n];
      Track.left(this.tans[i % n], _l);
      const y = p.y + 0.02;
      pos.set([p.x + _l.x * half, y, p.z + _l.z * half, p.x - _l.x * half, y, p.z - _l.z * half], i * 6);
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
    const road = new THREE.Mesh(geo, roadMat);
    road.receiveShadow = true;
    road.castShadow = !!this.bridge;
    this.group.add(road);

    if (this.bridge) this.buildSideWalls();
  }

  // Solid sides under raised road: full height on the ramps, a thin deck over
  // the gap where the other road passes underneath.
  buildSideWalls() {
    const b = this.bridge;
    const step = this.length / this.N;
    const off = ROAD_WIDTH / 2 + 0.34;
    const pos = [];
    const idx = [];
    for (const side of [1, -1]) {
      let prev = -1;
      for (let i = 0; i <= this.N; i++) {
        const k = i % this.N;
        const p = this.pts[k];
        if (p.y < 0.005) { prev = -1; continue; }
        const d = Math.min(this.dist(k * step, b.sOver), this.dist(b.sOver, k * step));
        const bottom = d < b.flat ? p.y - 0.3 : 0;
        Track.left(this.tans[k], _l);
        const x = p.x + _l.x * off * side, z = p.z + _l.z * off * side;
        const v = pos.length / 3;
        pos.push(x, p.y + 0.02, z, x, bottom, z);
        if (prev >= 0) idx.push(prev, prev + 1, v, prev + 1, v + 1, v);
        prev = v;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const walls = new THREE.Mesh(geo, wallMat);
    walls.castShadow = walls.receiveShadow = true;
    this.group.add(walls);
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
        return new THREE.Vector3(p.x + _l.x * off, p.y, p.z + _l.z * off);
      });
      let acc = spacing;
      for (let i = 0; i < n; i++) {
        const a = edge[i], b = edge[(i + 1) % n];
        acc += a.distanceTo(b);
        if (acc >= spacing) {
          acc -= spacing;
          const slope = (b.y - a.y) / Math.max(1e-4, Math.hypot(b.x - a.x, b.z - a.z));
          placements.push({ p: a, t: this.tans[i], slope });
        }
      }
    }
    const geo = new RoundedBoxGeometry(0.34, 0.22, 0.43, 2, 0.08);
    const mesh = new THREE.InstancedMesh(geo, kerbMat, placements.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler(0, 0, 0, 'YXZ');
    const one = new THREE.Vector3(1, 1, 1);
    placements.forEach(({ p, t, slope }, i) => {
      e.set(-Math.atan(slope), Math.atan2(t.x, t.z), 0);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(p.x, p.y + 0.1, p.z), q, one);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, KERB_COLORS[i % 2]);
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
    const p = new THREE.Vector3(), t = new THREE.Vector3();
    for (const [x, y] of this.level.arrows) {
      const s = this.closestS(this.px(x, y));
      for (const off of [-0.2, 0.2]) {
        this.sample(s + off, p, t);
        const m = new THREE.Mesh(one, arrowMat);
        m.position.set(p.x, p.y + 0.035, p.z);
        m.rotation.y = Math.atan2(t.x, t.z);
        this.group.add(m);
      }
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => o.geometry && o.geometry.dispose());
  }
}
