import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const mats = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...opts }));
  return mats.get(key);
}

const sphere = new THREE.SphereGeometry(1, 20, 14);

function blob(parent, color, x, y, z, r, shadow = true) {
  const m = new THREE.Mesh(sphere, mat(color));
  m.position.set(x, y, z);
  m.scale.setScalar(r);
  m.castShadow = shadow;
  parent.add(m);
  return m;
}

function mesh(geo, color, x, y, z, opts) {
  const m = new THREE.Mesh(geo, mat(color, opts));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// ------------------------------------------------------------------ nature

function tree(scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.1, 10), mat(0x9b6a3c));
  trunk.position.y = 0.55;
  trunk.castShadow = true;
  g.add(trunk);
  blob(g, 0x86cc48, 0, 1.75, 0, 0.95);
  blob(g, 0x7cc243, -0.62, 1.45, 0.15, 0.68);
  blob(g, 0x7cc243, 0.62, 1.5, 0.1, 0.66);
  blob(g, 0x93d553, 0.05, 2.3, -0.05, 0.62);
  blob(g, 0x8acf4c, 0.0, 1.4, 0.55, 0.6);
  g.scale.setScalar(scale);
  g.rotation.y = Math.random() * Math.PI;
  return g;
}

function bush(scale = 1) {
  const g = new THREE.Group();
  blob(g, 0x4fae3a, 0, 0.22, 0, 0.32);
  blob(g, 0x5cbb44, 0.3, 0.18, 0.08, 0.26);
  blob(g, 0x5cbb44, -0.3, 0.18, 0.05, 0.27);
  blob(g, 0x67c24c, 0.05, 0.2, 0.28, 0.25);
  blob(g, 0x76cc56, 0.02, 0.4, 0.02, 0.2);
  g.scale.setScalar(scale);
  return g;
}

const tuftGeo = new THREE.ConeGeometry(0.06, 0.34, 5);
function tuft() {
  const g = new THREE.Group();
  [-0.45, 0, 0.45].forEach((a, i) => {
    const m = new THREE.Mesh(tuftGeo, mat(0x5fb944));
    m.position.set(i * 0.08 - 0.08, 0.14, 0);
    m.rotation.z = a;
    g.add(m);
  });
  g.rotation.y = Math.random() * Math.PI;
  return g;
}

// ------------------------------------------------------------------ town

// Terraced town blocks: two-tone units under a flat dark roof, a chimney,
// framed windows, and the odd shop front with a striped awning. Each sits on
// its own paved plot.
const C = {
  terracotta: 0xd9774f, cream: 0xf3dfb4, sage: 0x9db58b, slate: 0x8fa5b3,
  brick: 0xc9623f, peach: 0xeea06e, green: 0x7f9d6c,
};
const PAVE = 0xead6c0, ROOF = 0x6c7079, LEDGE = 0xe6ddd0, WIN = 0x3c4956, FRAME = 0xf6efe4;

const tgeo = {
  win: new RoundedBoxGeometry(0.28, 0.34, 0.06, 2, 0.04),
  frame: new RoundedBoxGeometry(0.36, 0.42, 0.04, 2, 0.04),
  door: new RoundedBoxGeometry(0.32, 0.58, 0.06, 2, 0.04),
  shop: new RoundedBoxGeometry(0.66, 0.42, 0.06, 2, 0.05),
  stripe: new THREE.BoxGeometry(0.15, 0.04, 0.34),
  chimney: new RoundedBoxGeometry(0.24, 0.36, 0.24, 2, 0.04),
  chimneyCap: new RoundedBoxGeometry(0.3, 0.07, 0.3, 2, 0.03),
};
const darker = (c, k = 0.72) => new THREE.Color(c).multiplyScalar(k).getHex();

// units: [{ c: wall colour, ground?: ground-floor colour, shop?: awning colour }]
function terrace(units, { chimney = 0, scale = 1 } = {}) {
  const g = new THREE.Group();
  const UW = 1.25, D = 0.95, H = 2.0, BASE = 0.12;
  const W = UW * units.length;
  const add = (geo, color, x, y, z, opts) => {
    const m = mesh(geo, color, x, y, z, opts);
    g.add(m);
    return m;
  };

  // Paved plot.
  add(new RoundedBoxGeometry(W + 0.9, BASE, D + 1.0, 2, 0.06), PAVE, 0, BASE / 2, 0.15);

  units.forEach((u, i) => {
    const x = -W / 2 + UW * (i + 0.5);
    add(new RoundedBoxGeometry(UW + 0.01, H, D, 2, 0.04), u.c, x, BASE + H / 2, 0);
    if (u.ground) add(new RoundedBoxGeometry(UW + 0.03, H * 0.42, D + 0.03, 2, 0.04), u.ground, x, BASE + H * 0.21, 0);
    const fz = D / 2 + 0.02;
    // Upper windows.
    for (const dx of [-0.26, 0.26]) {
      add(tgeo.frame, FRAME, x + dx, BASE + H * 0.72, fz);
      add(tgeo.win, WIN, x + dx, BASE + H * 0.72, fz + 0.015, { roughness: 0.25 });
    }
    // Ground floor: a shop front with an awning, or a window and a door.
    const gy = BASE + 0.36;
    if (u.shop) {
      add(tgeo.shop, WIN, x - 0.18, gy + 0.03, fz + 0.01, { roughness: 0.25 });
      add(tgeo.door, darker(u.ground || u.c, 0.6), x + 0.38, BASE + 0.29, fz, {});
      for (let k = 0; k < 6; k++) {
        const st = add(tgeo.stripe, k % 2 ? 0xffffff : u.shop, x - 0.555 + k * 0.15, gy + 0.33, fz + 0.14);
        st.rotation.x = 0.5;
      }
    } else {
      add(tgeo.door, darker(u.ground || u.c, 0.6), x + 0.26, BASE + 0.29, fz);
      add(tgeo.frame, FRAME, x - 0.26, gy + 0.06, fz);
      add(tgeo.win, WIN, x - 0.26, gy + 0.06, fz + 0.015, { roughness: 0.25 });
    }
  });

  // Ledge, flat roof and a chimney.
  add(new RoundedBoxGeometry(W + 0.1, 0.07, D + 0.1, 2, 0.03), LEDGE, 0, BASE + H + 0.02, 0);
  add(new RoundedBoxGeometry(W + 0.14, 0.12, D + 0.14, 2, 0.05), ROOF, 0, BASE + H + 0.1, 0);
  const cx = -W / 2 + UW * (chimney + 0.5) + 0.2;
  add(tgeo.chimney, C.brick, cx, BASE + H + 0.36, -0.2);
  add(tgeo.chimneyCap, darker(C.brick), cx, BASE + H + 0.56, -0.2);

  g.scale.setScalar(scale);
  return g;
}

// A puffy round tree, like the town reference.
function roundTree(scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.0, 10), mat(0x8a5a32));
  trunk.position.y = 0.5;
  trunk.castShadow = true;
  g.add(trunk);
  blob(g, 0x7ccf3c, 0, 1.55, 0, 0.85);
  blob(g, 0x8ad94a, -0.4, 1.45, 0.3, 0.55);
  blob(g, 0x8ad94a, 0.42, 1.5, 0.25, 0.52);
  blob(g, 0x95e055, 0.05, 1.95, 0.15, 0.5);
  g.scale.setScalar(scale);
  return g;
}

// A long strip of pavement.
function sidewalk(len, width = 1.4) {
  return mesh(new RoundedBoxGeometry(len, 0.1, width, 2, 0.05), PAVE, 0, 0.05, 0);
}

// ------------------------------------------------------------------ layouts

function groundTexture(base = '#93d45a') {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);
  // Soft sunlight glow, top-left like the reference.
  const glow = g.createRadialGradient(150, 130, 10, 180, 180, 330);
  glow.addColorStop(0, 'rgba(232,255,170,0.55)');
  glow.addColorStop(1, 'rgba(232,255,170,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 512, 512);
  const edge = g.createRadialGradient(256, 256, 120, 256, 256, 360);
  edge.addColorStop(0, 'rgba(60,120,30,0)');
  edge.addColorStop(1, 'rgba(60,120,30,0.25)');
  g.fillStyle = edge;
  g.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const LAYOUTS = {
  park: {
    trees: [[812, 545, 1.1], [405, 830, 1.2], [622, 955, 0.8], [112, 1245, 0.95], [862, 1262, 0.95]],
    bushes: [[92, 410, 1.1], [828, 335, 1], [50, 1090, 0.9], [742, 1268, 0.9]],
    tufts: [[180, 262], [310, 920], [205, 1292], [785, 1295], [540, 760], [925, 900]],
  },
  town: {
    ground: '#a6dc5c',
    // [x, y, units, scale, chimney unit]
    terraces: [
      [210, 320, [{ c: C.terracotta, shop: 0xf0703a }, { c: C.cream }], 1.2, 0],
      [860, 175, [{ c: C.peach }, { c: C.cream, ground: C.green }], 1.15, 1],
      [522, 378, [{ c: C.terracotta, shop: 0xf0703a }, { c: C.cream }], 0.78, 0],
      [292, 738, [{ c: C.slate }, { c: C.brick }], 1.15, 0],
      [592, 836, [{ c: C.cream, shop: 0xf2c230 }], 1.05, 0],
      [130, 1072, [{ c: C.cream, ground: C.green }, { c: C.brick }], 1.15, 0],
      [812, 1076, [{ c: C.terracotta }, { c: C.sage }], 1.15, 1],
    ],
    sidewalks: [[470, 1122, 26]],
    roundTrees: [[60, 140, 0.8], [905, 590, 0.8], [905, 990, 0.85], [470, 1060, 0.7], [370, 160, 0.7]],
    bushes: [[45, 330, 1], [890, 345, 1], [55, 940, 0.9], [330, 590, 0.6]],
    tufts: [[200, 880], [700, 870], [300, 640], [600, 150], [880, 650], [40, 700]],
  },
};

export function buildScenery(level, px) {
  const group = new THREE.Group();
  const place = (obj, [x, y]) => {
    obj.position.copy(px(x, y));
    group.add(obj);
  };

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshStandardMaterial({ map: groundTexture(LAYOUTS[level.theme].ground), roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  const L = LAYOUTS[level.theme];
  (L.terraces || []).forEach(([x, y, units, s, chimney]) => place(terrace(units, { scale: s, chimney }), [x, y]));
  (L.sidewalks || []).forEach(([x, y, len]) => place(sidewalk(len), [x, y]));
  (L.roundTrees || []).forEach(([x, y, s]) => place(roundTree(s), [x, y]));
  (L.trees || []).forEach(([x, y, s]) => place(tree(s), [x, y]));
  (L.bushes || []).forEach(([x, y, s]) => place(bush(s), [x, y]));
  (L.tufts || []).forEach(([x, y]) => place(tuft(), [x, y]));
  return group;
}
