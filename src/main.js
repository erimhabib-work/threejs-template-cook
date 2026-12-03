// Starter scene: replace freely.
import * as THREE from 'three';
import { SHOTS } from './shots.js';
import { registerCook, isCookFrozen } from './cook-harness.js';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0d12');

const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
camera.position.set(0, 2, 8);
camera.lookAt(0, 0.6, 0);

const sun = new THREE.DirectionalLight('#ffffff', 3);
sun.position.set(-4, 6, 3);
sun.castShadow = true;
scene.add(sun, new THREE.HemisphereLight('#9fb4ff', '#2a1d14', 0.6));

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(6, 64).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#1c2230', roughness: 0.85 }),
);
ground.receiveShadow = true;

const sphere = new THREE.Mesh(
  new THREE.SphereGeometry(0.6, 64, 32),
  new THREE.MeshStandardMaterial({ color: '#0084ff', roughness: 0.25 }),
);
sphere.position.y = 0.6;
sphere.castShadow = true;
scene.add(ground, sphere);

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// All motion is a function of t (seconds), so any moment can be rendered exactly.
function renderFrame(t) {
  sphere.position.y = 0.6 + Math.sin(t / 0.6) * 0.05;
  renderer.render(scene, camera);
}

renderer.setAnimationLoop((time) => {
  if (isCookFrozen()) return;
  renderFrame(time / 1000);
});

// Lets scripts/cook-stills.mjs render each shot in SHOTS repeatably (docs/cook.md).
registerCook({ renderer, camera, shots: SHOTS, renderFrame });
