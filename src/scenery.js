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

const geo = {
  tile: new RoundedBoxGeometry(2.1, 0.14, 2.0, 2, 0.06),
  body: new RoundedBoxGeometry(1.3, 0.95, 1.1, 2, 0.05),
  shopBody: new RoundedBoxGeometry(1.45, 0.95, 1.15, 2, 0.05),
  door: new THREE.BoxGeometry(0.3, 0.48, 0.05),
  window: new THREE.BoxGeometry(0.27, 0.27, 0.05),
  frame: new THREE.BoxGeometry(0.33, 0.33, 0.04),
  chimney: new THREE.BoxGeometry(0.17, 0.4, 0.17),
  flatRoof: new RoundedBoxGeometry(1.6, 0.14, 1.3, 2, 0.05),
  stripe: new THREE.BoxGeometry(0.27, 0.05, 0.42),
  shopWindow: new THREE.BoxGeometry(0.6, 0.38, 0.05),
};

const roofGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.82, 0);
  s.lineTo(0.82, 0);
  s.lineTo(0, 0.62);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.3, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
  g.translate(0, 0, -0.65);
  return g;
})();

const WALL = 0xf8ecd9, TILE = 0xeadfcd, DOOR = 0x9a5f32, GLASS = 0x8fd3ff;

function house(roof, scale = 1) {
  const g = new THREE.Group();
  g.add(mesh(geo.tile, TILE, 0, 0.07, 0));
  g.add(mesh(geo.body, WALL, 0, 0.62, -0.1));
  g.add(mesh(roofGeo, roof, 0, 1.08, -0.1));
  g.add(mesh(geo.chimney, roof === 0xe8503f ? 0xc23d2f : 0x2f62b8, 0.38, 1.45, -0.3));
  g.add(mesh(geo.door, DOOR, 0.22, 0.38, 0.47));
  g.add(mesh(geo.frame, 0xffffff, -0.3, 0.68, 0.46));
  g.add(mesh(geo.window, GLASS, -0.3, 0.68, 0.475, { roughness: 0.2 }));
  g.scale.setScalar(scale);
  return g;
}

function shop(scale = 1) {
  const g = new THREE.Group();
  g.add(mesh(geo.tile, TILE, 0, 0.07, 0));
  g.add(mesh(geo.shopBody, WALL, 0, 0.62, -0.1));
  g.add(mesh(geo.flatRoof, 0xf2c79a, 0, 1.13, -0.1));
  g.add(mesh(geo.door, DOOR, 0.38, 0.38, 0.5));
  g.add(mesh(geo.shopWindow, GLASS, -0.25, 0.55, 0.5, { roughness: 0.2 }));
  // Red and white striped awning.
  for (let i = 0; i < 6; i++) {
    const s = mesh(geo.stripe, i % 2 ? 0xffffff : 0xe8473c, -0.675 + i * 0.27, 0.95, 0.62);
    s.rotation.x = 0.55;
    g.add(s);
  }
  g.scale.setScalar(scale);
  return g;
}

// ------------------------------------------------------------------ layouts

function groundTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#93d45a';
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
    houses: [[110, 215, 0x3d7fe0], [850, 215, 0xe8503f], [560, 392, 0xe8503f, 0.85], [280, 770, 0x3d7fe0], [770, 1062, 0x3d7fe0]],
    shops: [[620, 820], [110, 1052]],
    trees: [[45, 120, 0.8], [890, 1010, 0.85], [230, 620, 0.7], [470, 860, 0.7]],
    bushes: [[45, 330, 1], [890, 345, 1], [55, 940, 0.9], [895, 900, 0.9], [560, 600, 0.8], [330, 1060, 0.8]],
    tufts: [[200, 880], [700, 870], [300, 620], [600, 150], [880, 650], [40, 700]],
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
    new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  const L = LAYOUTS[level.theme];
  (L.houses || []).forEach(([x, y, roof, s]) => place(house(roof, s), [x, y]));
  (L.shops || []).forEach(([x, y, s]) => place(shop(s), [x, y]));
  L.trees.forEach(([x, y, s]) => place(tree(s), [x, y]));
  L.bushes.forEach(([x, y, s]) => place(bush(s), [x, y]));
  L.tufts.forEach(([x, y]) => place(tuft(), [x, y]));
  return group;
}
