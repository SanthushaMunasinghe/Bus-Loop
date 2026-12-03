import * as THREE from 'three';
import { tween, linear, easeOut } from './tween.js';

let scene = null;
const live = new Set(); // effect meshes still on screen

export function initFx(s) {
  scene = s;
}

function add(mesh) {
  scene.add(mesh);
  live.add(mesh);
}

function remove(mesh) {
  mesh.removeFromParent();
  mesh.material.dispose();
  live.delete(mesh);
}

// Remove every effect immediately (used when switching routes).
export function clearFx() {
  for (const m of [...live]) remove(m);
}

const puffGeo = new THREE.SphereGeometry(0.12, 10, 8);

// Exhaust / dust puff that grows, rises and fades.
export function puff(pos, { color = 0xc4c4c4, size = 1, rise = 0.9, life = 0.9 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 1, transparent: true, opacity: 0.75, depthWrite: false });
  const mesh = new THREE.Mesh(puffGeo, m);
  const start = pos.clone();
  const drift = new THREE.Vector3((Math.random() - 0.5) * 0.4, rise * (0.8 + Math.random() * 0.4), (Math.random() - 0.5) * 0.4);
  add(mesh);
  tween(life, (k) => {
    mesh.scale.setScalar(size * (0.6 + k * 2.4));
    mesh.position.copy(start).addScaledVector(drift, k);
    m.opacity = 0.75 * (1 - k);
  }, () => remove(mesh), easeOut);
}

export function dustRing(pos, count = 9) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const p = pos.clone().add(new THREE.Vector3(Math.cos(a) * 1.3, 0.15, Math.sin(a) * 1.3));
    puff(p, { color: 0xe9dcc6, size: 1.3, rise: 0.4, life: 0.7 });
  }
}

const starGeo = new THREE.OctahedronGeometry(0.13);

// Celebration burst for merges.
export function burst(pos, colors = [0xffd23f, 0xffffff], count = 22) {
  for (let i = 0; i < count; i++) {
    const m = new THREE.MeshStandardMaterial({
      color: colors[i % colors.length],
      emissive: colors[i % colors.length],
      emissiveIntensity: 0.6,
      transparent: true,
    });
    const mesh = new THREE.Mesh(starGeo, m);
    const a = Math.random() * Math.PI * 2;
    const sp = 2 + Math.random() * 3;
    const vel = new THREE.Vector3(Math.cos(a) * sp, 4 + Math.random() * 4, Math.sin(a) * sp);
    const start = pos.clone();
    add(mesh);
    tween(0.9 + Math.random() * 0.3, (k) => {
      const t = k * 0.9;
      mesh.position.set(start.x + vel.x * t, start.y + vel.y * t - 9 * t * t, start.z + vel.z * t);
      mesh.rotation.set(k * 8, k * 6, 0);
      mesh.scale.setScalar(1 - k * 0.8);
      m.opacity = 1 - Math.max(0, k - 0.6) / 0.4;
    }, () => remove(mesh), linear);
  }
}
