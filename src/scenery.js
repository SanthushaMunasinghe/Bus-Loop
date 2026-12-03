import * as THREE from 'three';
import { px } from './track.js';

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

function tree(scene, [x, y], scale = 1) {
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
  g.position.copy(px(x, y));
  g.scale.setScalar(scale);
  g.rotation.y = Math.random() * Math.PI;
  scene.add(g);
}

function bush(scene, [x, y], scale = 1) {
  const g = new THREE.Group();
  blob(g, 0x4fae3a, 0, 0.22, 0, 0.32);
  blob(g, 0x5cbb44, 0.3, 0.18, 0.08, 0.26);
  blob(g, 0x5cbb44, -0.3, 0.18, 0.05, 0.27);
  blob(g, 0x67c24c, 0.05, 0.2, 0.28, 0.25);
  blob(g, 0x76cc56, 0.02, 0.4, 0.02, 0.2);
  g.position.copy(px(x, y));
  g.scale.setScalar(scale);
  scene.add(g);
}

const tuftGeo = new THREE.ConeGeometry(0.06, 0.34, 5);
function tuft(scene, [x, y]) {
  const g = new THREE.Group();
  [-0.45, 0, 0.45].forEach((a, i) => {
    const m = new THREE.Mesh(tuftGeo, mat(0x5fb944));
    m.position.set(i * 0.08 - 0.08, 0.14, 0);
    m.rotation.z = a;
    g.add(m);
  });
  g.position.copy(px(x, y));
  g.rotation.y = Math.random() * Math.PI;
  scene.add(g);
}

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

export function buildScenery(scene) {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  tree(scene, [812, 545], 1.1);
  tree(scene, [405, 830], 1.2);
  tree(scene, [622, 955], 0.8);
  tree(scene, [112, 1245], 0.95);
  tree(scene, [862, 1262], 0.95);

  bush(scene, [92, 410], 1.1);
  bush(scene, [828, 335], 1.0);
  bush(scene, [50, 1090], 0.9);
  bush(scene, [742, 1268], 0.9);

  tuft(scene, [180, 262]);
  tuft(scene, [310, 920]);
  tuft(scene, [205, 1292]);
  tuft(scene, [785, 1295]);
  tuft(scene, [540, 760]);
  tuft(scene, [925, 900]);
}
