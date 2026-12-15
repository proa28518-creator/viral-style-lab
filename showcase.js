// Cinematic game/cartoon style showcase — CC0 KayKit assets (GitHub) + three.js r169.
// ?style=a  AAA stylised game (PBR, torch key, cold rim, fog)
// ?style=b  premium 3D cartoon (toon gradient + ink outline, soft light)
// ?style=c  painterly game art (flat shaded, teal/amber grade)
import * as THREE from './lib/three.module.js';
import { GLTFLoader } from './lib/jsm/GLTFLoader.js';

const params = new URLSearchParams(location.search);
const STYLE = params.get('style') || 'a';
const W = 540, H = 960;
const app = document.getElementById('app');

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = STYLE === 'b' ? 1.35 : STYLE === 'c' ? 1.25 : 1.15;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const FOG = STYLE === 'b' ? 0x1b1830 : STYLE === 'c' ? 0x0e1c22 : 0x120f16;
scene.background = new THREE.Color(FOG);
scene.fog = new THREE.FogExp2(FOG, STYLE === 'b' ? 0.045 : 0.075);

const camera = new THREE.PerspectiveCamera(34, W / H, 0.1, 80);
camera.position.set(0.35, 2.25, 6.4);
camera.lookAt(0, 1.35, 0);

// ---- lighting rig -------------------------------------------------------
const hemi = new THREE.HemisphereLight(
  STYLE === 'b' ? 0xdfe4ff : 0x8fb2d8,
  STYLE === 'c' ? 0x14262a : 0x2a1d14,
  STYLE === 'b' ? 1.25 : 0.65);
scene.add(hemi);
const key = new THREE.PointLight(0xffb45e, STYLE === 'b' ? 38 : 62, 22, 2);
key.position.set(-1.7, 2.9, 1.4); key.castShadow = true;
key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0015;
scene.add(key);
const rim = new THREE.DirectionalLight(STYLE === 'c' ? 0x66d8d0 : 0x9fc4ff, STYLE === 'b' ? 1.1 : 2.4);
rim.position.set(3.5, 4.2, -4); scene.add(rim);
const fill = new THREE.PointLight(STYLE === 'c' ? 0x2fd0c8 : 0xffc98a, 8, 12, 2);
fill.position.set(2.2, 1.0, 2.6); scene.add(fill);

// ---- gradient map for toon ---------------------------------------------
const gradTex = new THREE.DataTexture(new Uint8Array([60, 130, 200, 255]), 4, 1, THREE.RedFormat);
gradTex.minFilter = gradTex.magFilter = THREE.NearestFilter; gradTex.needsUpdate = true;

const outlineMat = new THREE.MeshBasicMaterial({ color: 0x140f16, side: THREE.BackSide });
function styleMesh(mesh) {
  mesh.castShadow = true; mesh.receiveShadow = true;
  const src = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  if (STYLE === 'b') {
    const base = src?.color ? src.color.clone() : new THREE.Color(0x9aa7c4);
    mesh.material = new THREE.MeshToonMaterial({ color: base, gradientMap: gradTex });
    const o = new THREE.Mesh(mesh.geometry, outlineMat);
    o.scale.setScalar(1.035); o.raycast = () => {}; o.userData.isOutline = true; mesh.add(o);
  } else if (STYLE === 'c') {
    const base = src?.color ? src.color.clone() : new THREE.Color(0x9aa7c4);
    mesh.material = new THREE.MeshStandardMaterial({ color: base, roughness: 0.92, metalness: 0.0, flatShading: true });
  }
}

// ---- ground ------------------------------------------------------------
const ground = new THREE.Mesh(
  new THREE.CircleGeometry(9, 48),
  new THREE.MeshStandardMaterial({ color: STYLE === 'b' ? 0x33304d : STYLE === 'c' ? 0x17282c : 0x2b241e, roughness: 0.95 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

// ---- dust --------------------------------------------------------------
const N = 140, dp = [], dph = [];
for (let i = 0; i < N; i++) { dp.push([(Math.random() - .5) * 8, Math.random() * 4.2, (Math.random() - .5) * 5]); dph.push(Math.random() * 6.28); }
const dgeo = new THREE.BufferGeometry();
dgeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
const dust = new THREE.Points(dgeo, new THREE.PointsMaterial({ color: 0xffd8a0, size: 0.025, transparent: true, opacity: 0.5, depthWrite: false }));
scene.add(dust);

// ---- load CC0 assets ---------------------------------------------------
const loader = new GLTFLoader();
async function load(url) { return (await loader.loadAsync(url)).scene; }
function normalize(obj, height) {
  const box = new THREE.Box3().setFromObject(obj);
  const s = height / Math.max(0.001, box.max.y - box.min.y);
  obj.scale.setScalar(s);
  const b2 = new THREE.Box3().setFromObject(obj);
  obj.position.y -= b2.min.y;
  const meshes = [];
  obj.traverse(o => { if (o.isMesh && !o.userData.isOutline) meshes.push(o); });
  for (const m of meshes) styleMesh(m);
  return obj;
}

const assets = {};
let ready = false;
Promise.all([
  load('./assets/Knight.glb'), load('./assets/Mage.glb'), load('./assets/Rogue.glb'),
  load('./assets/torch_lit.gltf.glb'), load('./assets/pillar.gltf.glb'),
  load('./assets/chest_gold.glb'), load('./assets/candle_lit.gltf.glb'),
]).then(([knight, mage, rogue, torch, pillar, chest, candle]) => {
  assets.knight = normalize(knight, 2.15); assets.knight.position.x = 0; scene.add(assets.knight);
  assets.mage = normalize(mage, 1.9); assets.mage.position.set(-1.9, 0, -1.7); assets.mage.rotation.y = 0.5; scene.add(assets.mage);
  assets.rogue = normalize(rogue, 1.95); assets.rogue.position.set(2.0, 0, -1.5); assets.rogue.rotation.y = -0.6; scene.add(assets.rogue);
  assets.torch = normalize(torch, 1.1); assets.torch.position.set(-2.3, 1.5, -0.4); scene.add(assets.torch);
  assets.pillar1 = normalize(pillar.clone(), 3.0); assets.pillar1.position.set(-3.0, 0, -2.2); scene.add(assets.pillar1);
  assets.pillar2 = normalize(pillar.clone(), 3.0); assets.pillar2.position.set(3.1, 0, -2.4); scene.add(assets.pillar2);
  assets.chest = normalize(chest, 0.65); assets.chest.position.set(1.15, 0, 0.55); assets.chest.rotation.y = -0.5; scene.add(assets.chest);
  assets.candle = normalize(candle, 0.35); assets.candle.position.set(-0.95, 0, 0.7); scene.add(assets.candle);
  ready = true; window.__ready = true; setFrame(0);
}).catch(e => { console.error('load failed', e); window.__ready = true; });

window.__setFrame = setFrame;
function setFrame(f) {
  if (!ready) return;
  const t = f * 0.07;
  key.intensity = (STYLE === 'b' ? 38 : 62) * (0.93 + 0.07 * Math.sin(t * 1.7));
  key.position.x = -1.7 + Math.sin(t * 0.6) * 0.08;
  const pa = dgeo.attributes.position;
  for (let i = 0; i < N; i++) {
    const p = dp[i], ph = dph[i];
    pa.setXYZ(i, p[0] + 0.1 * Math.sin(t * 0.5 + ph), p[1] + 0.07 * Math.cos(t * 0.4 + ph), p[2]);
  }
  pa.needsUpdate = true;
  renderer.render(scene, camera);
}
