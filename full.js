// Style A with FULL-PROPORTION CC0 characters (Quaternius, CC0 1.0).
import * as THREE from './lib/three.module.js';
import { GLTFLoader } from './lib/jsm/GLTFLoader.js';

const W = 540, H = 960;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x120f16);
scene.fog = new THREE.FogExp2(0x120f16, 0.062);
const camera = new THREE.PerspectiveCamera(32, W / H, 0.1, 80);
camera.position.set(0.5, 2.35, 5.4); camera.lookAt(0, 1.6, 0);

scene.add(new THREE.HemisphereLight(0x9fc0e0, 0x3a2c20, 1.0));
const key = new THREE.PointLight(0xffc07a, 70, 22, 2);
key.position.set(-2.2, 3.3, 3.2); key.castShadow = true;
key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0015; scene.add(key);
const rim = new THREE.DirectionalLight(0x9fc4ff, 2.0); rim.position.set(3.5, 4.2, -4); scene.add(rim);
const fill = new THREE.PointLight(0xffe0b0, 16, 14, 2); fill.position.set(1.5, 2.0, 4.2); scene.add(fill);
const camFill = new THREE.PointLight(0xfff0dd, 10, 12, 2); scene.add(camFill);

const ground = new THREE.Mesh(new THREE.CircleGeometry(9, 48),
  new THREE.MeshStandardMaterial({ color: 0x2b241e, roughness: 0.95 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

const N = 140, dp = [], dph = [];
for (let i = 0; i < N; i++) { dp.push([(Math.random() - .5) * 8, Math.random() * 4.4, (Math.random() - .5) * 5]); dph.push(Math.random() * 6.28); }
const dgeo = new THREE.BufferGeometry();
dgeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
scene.add(new THREE.Points(dgeo, new THREE.PointsMaterial({ color: 0xffd8a0, size: 0.025, transparent: true, opacity: 0.5, depthWrite: false })));

const loader = new GLTFLoader();
async function load(url) { return await loader.loadAsync(url); }
function prep(gltf, height) {
  const obj = gltf.scene;
  const box = new THREE.Box3().setFromObject(obj);
  obj.scale.setScalar(height / Math.max(0.001, box.max.y - box.min.y));
  const b2 = new THREE.Box3().setFromObject(obj); obj.position.y -= b2.min.y;
  obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return obj;
}

const mixers = [];
let ready = false;
Promise.all([
  load('./assets/Q_Casual_Male.glb'), load('./assets/Q_Worker_Female.glb'), load('./assets/Q_Doctor_Male_Young.glb'),
  load('./assets/torch_lit.gltf.glb'), load('./assets/pillar.gltf.glb'),
  load('./assets/chest_gold.glb'), load('./assets/candle_lit.gltf.glb'),
]).then(([a, b, c, torch, pillar, chest, candle]) => {
  const place = (gltf, x, z, ry) => {
    const o = prep(gltf, 3.15); o.position.x = x; o.position.z = z; o.rotation.y = ry; scene.add(o);
    if (gltf.animations?.length) { const m = new THREE.AnimationMixer(o); m.clipAction(gltf.animations[0]).play(); mixers.push(m); }
    return o;
  };
  place(a, 0, 0, 0.15); place(b, -2.0, -1.5, 0.55); place(c, 2.1, -1.7, -0.6);
  const t = prep(torch, 1.2); t.position.set(-2.4, 1.6, -0.4); scene.add(t);
  const p1 = prep(pillar, 3.4); p1.position.set(-3.2, 0, -2.4); scene.add(p1);
  const p2 = prep(pillar, 3.4); p2.position.set(3.3, 0, -2.6); scene.add(p2);
  const ch = prep(chest, 0.7); ch.position.set(1.25, 0, 0.7); ch.rotation.y = -0.5; scene.add(ch);
  const cd = prep(candle, 0.4); cd.position.set(-1.0, 0, 0.8); scene.add(cd);
  ready = true; window.__ready = true; setFrame(0);
}).catch(e => { console.error('load failed', e); window.__ready = true; });

window.__setFrame = setFrame;
function setFrame(f) {
  if (!ready) return;
  const dt = 0.033;
  mixers.forEach(m => m.update(dt));
  const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd);
  camFill.position.copy(camera.position).addScaledVector(fwd, 1.5);
  key.intensity = 70 * (0.93 + 0.07 * Math.sin(f * 0.12));
  const pa = dgeo.attributes.position;
  for (let i = 0; i < N; i++) {
    const p = dp[i], ph = dph[i], t = f * 0.07;
    pa.setXYZ(i, p[0] + 0.1 * Math.sin(t * 0.5 + ph), p[1] + 0.07 * Math.cos(t * 0.4 + ph), p[2]);
  }
  pa.needsUpdate = true;
  renderer.render(scene, camera);
}
