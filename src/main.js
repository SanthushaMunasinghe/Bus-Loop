import * as THREE from 'three';
import { Game } from './game.js';
import { UI } from './ui.js';
import { updateTweens } from './tween.js';
import { initFx } from './fx.js';

const app = document.getElementById('app');
const canvas = document.getElementById('scene');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x93d45a);

const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 200);
// Looking down at the board from the front, like the reference.
const CAM_DIR = new THREE.Vector3(0, 1, 0.75).normalize();

// Lights: bright, soft, sun from the top-left.
scene.add(new THREE.HemisphereLight(0xffffff, 0x7fb04f, 1.5));
const sun = new THREE.DirectionalLight(0xfff3da, 2.2);
sun.position.set(-9, 20, 7); // front-left, so building fronts and faces catch light
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 70 });
scene.add(sun);

initFx(scene);
const ui = new UI();
const game = new Game(scene, ui);
ui.bind(game);

// Fit the whole board into the space between the HUD and the upgrade panel.
const corners = [];
function fitCamera() {
  const w = app.clientWidth, h = app.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.clearViewOffset();
  camera.updateProjectionMatrix();

  const box = game.fitBox;
  const center = box.getCenter(new THREE.Vector3()).setY(0);
  corners.length = 0;
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    corners.push(new THREE.Vector3(x, y, z));
  }

  const { top, bottom } = ui.playArea();
  const regionH = Math.max(50, bottom - top);
  const v = new THREE.Vector3();
  const measure = (d) => {
    camera.position.copy(center).addScaledVector(CAM_DIR, d);
    camera.lookAt(center);
    camera.updateMatrixWorld();
    let xMax = 0, yMin = Infinity, yMax = -Infinity;
    for (const c of corners) {
      v.copy(c).project(camera);
      xMax = Math.max(xMax, Math.abs(v.x));
      yMin = Math.min(yMin, v.y);
      yMax = Math.max(yMax, v.y);
    }
    return { xMax, yMin, yMax };
  };
  let lo = 5, hi = 300;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const m = measure(mid);
    const fits = m.xMax <= 0.99 && ((m.yMax - m.yMin) / 2) * h <= regionH;
    if (fits) hi = mid; else lo = mid;
  }
  const m = measure(hi);
  const contentY = (1 - (m.yMax + m.yMin) / 2) / 2 * h;
  camera.setViewOffset(w, h, 0, contentY - (top + regionH / 2), w, h);
  camera.updateProjectionMatrix();
}
game.onLevelChanged = fitCamera; // new route, new zoom
new ResizeObserver(fitCamera).observe(app);
document.fonts?.ready.then(fitCamera);
fitCamera();

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const frame = Math.min(clock.getDelta(), 1 / 20);
  const dt = ui.paused ? 0 : frame;
  if (dt > 0) {
    updateTweens(dt);
    game.update(dt);
  }
  ui.update(dt, camera, app.clientWidth, app.clientHeight, frame);
  renderer.render(scene, camera);
});

// Handy for poking at the prototype from the console.
window.game = game;
window.camera = camera;
window.fitCamera = fitCamera;
// Fast-forward the simulation (used for economy balancing).
window.tick = (dt) => {
  updateTweens(dt);
  game.update(dt);
};
