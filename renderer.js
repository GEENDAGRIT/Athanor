import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' });
renderer.setPixelRatio(window.devicePixelRatio > 1 ? 1 : window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);

document.body.appendChild(renderer.domElement);

// Initialize scene and camera first
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x000000, 0.06);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 1.6, 0);

// --- TORCH SETUP ---
const torch = new THREE.PointLight(0xffaa55, 2, 15); // warm orange torchlight
torch.position.set(0, 0, 0);
camera.add(torch);
scene.add(camera);

// Torch handle mesh (glow near hand)
const torchGeometry = new THREE.SphereGeometry(0.07, 8, 8);
const torchMaterial = new THREE.MeshBasicMaterial({ color: 0xff8800 });
const torchMesh = new THREE.Mesh(torchGeometry, torchMaterial);
torchMesh.position.set(0.3, -0.3, -0.5);
camera.add(torchMesh);

// --- FLAME PARTICLE SYSTEM ---
const flameCount = 30;
const flameGeometry = new THREE.BufferGeometry();
const positions = new Float32Array(flameCount * 3);

for (let i = 0; i < flameCount; i++) {
  positions[i * 3] = 0;
  positions[i * 3 + 1] = 0;
  positions[i * 3 + 2] = 0;
}

flameGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

const flameMaterial = new THREE.PointsMaterial({
  color: 0xffaa33,
  size: 0.05,
  transparent: true,
  opacity: 0.9
});

const flameParticles = new THREE.Points(flameGeometry, flameMaterial);
torchMesh.add(flameParticles);

// track each particle's life
const flameVelocities = new Array(flameCount).fill(0).map(() => ({
  x: (Math.random() - 0.5) * 0.01,
  y: Math.random() * 0.02 + 0.01,
  z: (Math.random() - 0.5) * 0.01,
  life: Math.random() * 50
}));


const ambient = new THREE.HemisphereLight(0x888866, 0x222222, 0.6);
scene.add(ambient);


const flickerLight = new THREE.PointLight(0xffcc88, 0.8, 12, 2);
flickerLight.position.set(0, 2, 0);
scene.add(flickerLight);


const wallMat = new THREE.MeshLambertMaterial({ color: 0x3b322f });
const floorMat = new THREE.MeshLambertMaterial({ color: 0x2b241f });

const mazeSize = 9;
const cellSize = 4;
const grid = [];
for (let z = 0; z < mazeSize; z++) {
grid[z] = [];
for (let x = 0; x < mazeSize; x++) {
const center = Math.floor(mazeSize / 2);
const dist = Math.max(Math.abs(x - center), Math.abs(z - center));
if (dist === center || (x % 2 === 0 && z % 2 === 0 && Math.random() < 0.6)) grid[z][x] = 1; else grid[z][x] = 0;
}
}
grid[Math.floor(mazeSize / 2)][Math.floor(mazeSize / 2)] = 0;

const wallGeo = new THREE.BoxGeometry(cellSize, 3.2, cellSize);
const floorGeo = new THREE.PlaneGeometry(cellSize, cellSize);
const walls = new THREE.InstancedMesh(wallGeo, wallMat, mazeSize * mazeSize);
let wi = 0;
for (let z = 0; z < mazeSize; z++) {
for (let x = 0; x < mazeSize; x++) {
if (grid[z][x] === 1) {
const matrix = new THREE.Matrix4();
matrix.makeTranslation((x - Math.floor(mazeSize / 2)) * cellSize, 1.6, (z - Math.floor(mazeSize / 2)) * cellSize);
walls.setMatrixAt(wi++, matrix);
}
}
}
walls.count = wi;
walls.instanceMatrix.needsUpdate = true;
scene.add(walls);

for (let z = 0; z < mazeSize; z++) {
for (let x = 0; x < mazeSize; x++) {
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.set((x - Math.floor(mazeSize / 2)) * cellSize, 0, (z - Math.floor(mazeSize / 2)) * cellSize);
scene.add(floor);


if (grid[z][x] === 0) {
const slab = new THREE.Mesh(new THREE.BoxGeometry(cellSize, 0.8, cellSize), wallMat);
slab.position.set((x - Math.floor(mazeSize / 2)) * cellSize, 2.4, (z - Math.floor(mazeSize / 2)) * cellSize);
scene.add(slab);
}
}
}


const torchPositions = [];
for (let z = 1; z < mazeSize - 1; z++) {
for (let x = 1; x < mazeSize - 1; x++) {
if (grid[z][x] === 0 && Math.random() < 0.08)
torchPositions.push([(x - Math.floor(mazeSize / 2)) * cellSize, 1.4, (z - Math.floor(mazeSize / 2)) * cellSize]);
}
}
const torches = torchPositions.map(p => {
const l = new THREE.PointLight(0xffaa55, 0.9, 10, 2);
l.position.set(p[0], p[1], p[2]);
scene.add(l);
return l;
});

const controls = new PointerLockControls(camera, document.body);
const overlay = document.getElementById('overlay');
overlay.addEventListener('click', () => controls.lock());
controls.addEventListener('lock', () => (overlay.style.display = 'none'));
controls.addEventListener('unlock', () => (overlay.style.display = 'block'));


const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
let moveForward = false, moveBackward = false, moveLeft = false, moveRight = false, canJump = false;


let flashlightOn = true;
const spot = new THREE.SpotLight(0xffffff, 1.6, 15, Math.PI * 0.24, 0.4, 1);
spot.position.set(0, 1.6, 0);
spot.target.position.set(0, 1.6, -1);
camera.add(spot);
camera.add(spot.target);
scene.add(camera);

document.addEventListener('keydown', (event) => {
switch (event.code) {
case 'KeyW': moveForward = true; break;
case 'KeyS': moveBackward = true; break;
case 'KeyA': moveLeft = true; break;
case 'KeyD': moveRight = true; break;
case 'Space': if (canJump) { velocity.y += 6; canJump = false; } break;
case 'KeyF': flashlightOn = !flashlightOn; break;
}
});


document.addEventListener('keyup', (event) => {
switch (event.code) {
case 'KeyW': moveForward = false; break;
case 'KeyS': moveBackward = false; break;
case 'KeyA': moveLeft = false; break;
case 'KeyD': moveRight = false; break;
}
});

const wallBoxes = [];
for (let i = 0; i < wi; i++) {
const m = new THREE.Matrix4();
walls.getMatrixAt(i, m);
const pos = new THREE.Vector3();
pos.setFromMatrixPosition(m);
const half = cellSize * 0.5;
wallBoxes.push({ min: new THREE.Vector3(pos.x - half, 0, pos.z - half), max: new THREE.Vector3(pos.x + half, 3.2, pos.z + half) });
}


const clock = new THREE.Clock();
controls.getObject().position.set(0, 1.6, 0);


function collide(position) {
const radius = 0.35;
for (let i = 0; i < wallBoxes.length; i++) {
const b = wallBoxes[i];
const x = Math.max(b.min.x, Math.min(position.x, b.max.x));
const z = Math.max(b.min.z, Math.min(position.z, b.max.z));
const dx = x - position.x;
const dz = z - position.z;
if (dx * dx + dz * dz < radius * radius) return true;
}
return false;
}

function animate() {
const delta = Math.min(0.05, clock.getDelta());


const t = performance.now() * 0.002;
flickerLight.intensity = 0.6 + Math.sin(t * 5.7) * 0.2 + Math.random() * 0.2;
torches.forEach((l, i) => {
l.intensity = 0.6 + Math.sin(t * 7 + i) * 0.4 * Math.random();
});


velocity.x -= velocity.x * 10.0 * delta;
velocity.z -= velocity.z * 10.0 * delta;
velocity.y -= 9.8 * 1.5 * delta;


direction.z = Number(moveForward) - Number(moveBackward);
direction.x = Number(moveRight) - Number(moveLeft);
direction.normalize();


if (moveForward || moveBackward) velocity.z -= direction.z * 30.0 * delta;
if (moveLeft || moveRight) velocity.x -= direction.x * 30.0 * delta;


const oldPos = controls.getObject().position.clone();
controls.moveRight(-velocity.x * delta);
controls.moveForward(-velocity.z * delta);
controls.getObject().position.y += velocity.y * delta;


if (controls.getObject().position.y < 1.6) {
velocity.y = 0;
controls.getObject().position.y = 1.6;
canJump = true;
}
if (collide(controls.getObject().position)) {
controls.getObject().position.copy(oldPos);
velocity.x = 0; velocity.z = 0;
}


spot.position.copy(camera.position);
spot.target.position.copy(camera.position).add(new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion));
spot.intensity = flashlightOn ? 1.6 : 0.0;

// --- TORCH FLICKER ---
torch.intensity = Math.max(0, torch.intensity + (Math.random() - 0.5) * 0.1);

// --- TORCH DECAY ---
if (torch.intensity > 0.1) {
  torch.intensity -= 0.0015; // slow steady decay
} else {
  torch.intensity = 0;
}

// --- FLAME PARTICLES ANIMATION ---
const pos = flameGeometry.attributes.position;
for (let i = 0; i < flameCount; i++) {
  flameVelocities[i].life--;
  if (flameVelocities[i].life <= 0) {
    pos.array[i * 3] = 0;
    pos.array[i * 3 + 1] = 0;
    pos.array[i * 3 + 2] = 0;
    flameVelocities[i] = {
      x: (Math.random() - 0.5) * 0.01,
      y: Math.random() * 0.02 + 0.01,
      z: (Math.random() - 0.5) * 0.01,
      life: Math.random() * 50
    };
  } else {
    pos.array[i * 3] += flameVelocities[i].x;
    pos.array[i * 3 + 1] += flameVelocities[i].y;
    pos.array[i * 3 + 2] += flameVelocities[i].z;
  }
}
pos.needsUpdate = true;

renderer.render(scene, camera);
requestAnimationFrame(animate);
}


animate();
window.addEventListener('resize', () => {
camera.aspect = window.innerWidth / window.innerHeight;
camera.updateProjectionMatrix();
renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- after your torch and flame setup code ---
window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyR') {
    torch.intensity = 2; // relight the torch
    console.log("Torch refilled!");
  }
});
