// MY OWN 3D shorts builder — original code written for this project.
// True-3D version of the style rules: egg heads with ink shells, snap faces,
// face-first/body-later acting, dead-still holds, one gliding camera, word captions.
// three.js is vendored in lib/ under the MIT licence (lib/LICENSE-three.txt);
// everything else here (characters, set, animation, camera) is new code.
// Open index.html in a browser to watch it loop (180 frames @30fps = 6s),
// or run capture.mjs to render frames -> PNG -> mp4 with ffmpeg.

import * as THREE from './lib/three.module.js';

const params = new URLSearchParams(location.search);
const W = parseInt(params.get('w') || '540', 10);
const H = parseInt(params.get('h') || '960', 10);
const FPS = 30, DUR = 180;
const HEAD_Y = 2.52;      // head centre height (D units, ground = 0)
const HIP_Y = 1.05;

// ------------------------------------------------------------------ small utils
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
function track(f, keys, ease = true) {
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [f0, v0] = keys[i], [f1, v1] = keys[i + 1];
    if (f <= f1) {
      const t0 = (f - f0) / Math.max(1, f1 - f0), t = ease ? smooth(t0) : t0;
      if (Array.isArray(v0)) return v0.map((a, k) => a + (v1[k] - a) * t);
      return v0 + (v1 - v0) * t;
    }
  }
  return keys[keys.length - 1][1];
}
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------------ renderer / scene
const app = document.getElementById('app');
const capEl = document.getElementById('cap');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2a1e13);
scene.fog = new THREE.Fog(0x33241a, 7, 20);

const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 60);

// lights: dim ambient base + warm lamp key + cool fill; a soft camera fill keeps faces readable
scene.add(new THREE.HemisphereLight(0xffe2b8, 0x2a3648, 0.55));
const lampLight = new THREE.PointLight(0xffbe78, 55, 0, 2);
lampLight.position.set(1.15, 3.12, -0.7);
scene.add(lampLight);
const coolFill = new THREE.DirectionalLight(0x8fb0d8, 0.5);
coolFill.position.set(-3, 2.5, 4);
scene.add(coolFill);
const camFill = new THREE.PointLight(0xffe9c4, 7, 14, 2);
scene.add(camFill);

// ------------------------------------------------------------------ canvas textures (generated in code)
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
const wallTex = canvasTex(1024, 512, (g, w, h) => {
  const rnd = mulberry32(77);
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#5d4630'); grad.addColorStop(0.6, '#4a3826'); grad.addColorStop(1, '#332619');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(24,16,9,0.85)'; g.lineWidth = 4;
  for (let x = 0; x <= w; x += 256) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y <= h; y += 170) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.fillStyle = '#8a6f47';
  for (let x = 24; x < w; x += 42) for (const y of [16, 154, 324, 496]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
  for (let i = 0; i < 260; i++) { // rust / grime blotches
    g.fillStyle = `rgba(${40 + rnd() * 60 | 0},${26 + rnd() * 30 | 0},14,${0.05 + rnd() * 0.13})`;
    g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 8 + rnd() * 46, 5 + rnd() * 20, rnd() * 3, 0, 7); g.fill();
  }
  for (let i = 0; i < 40; i++) { // streaks
    g.fillStyle = `rgba(20,12,6,${0.05 + rnd() * 0.1})`;
    const x = rnd() * w; g.fillRect(x, rnd() * h * 0.4, 3 + rnd() * 5, 60 + rnd() * 160);
  }
});
wallTex.repeat.set(2, 1);
const floorTex = canvasTex(1024, 1024, (g, w, h) => {
  const rnd = mulberry32(41);
  g.fillStyle = '#2c2015'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(12,8,4,0.9)'; g.lineWidth = 5;
  for (let y = 0; y <= h; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  for (let x = 0; x <= w; x += 256) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  g.fillStyle = '#6d5638';
  for (let x = 22; x < w; x += 44) for (let y = 22; y < h; y += 128) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
  for (let i = 0; i < 200; i++) {
    g.fillStyle = `rgba(${18 + rnd() * 30 | 0},${12 + rnd() * 20 | 0},8,${0.08 + rnd() * 0.16})`;
    g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 10 + rnd() * 60, 6 + rnd() * 26, rnd() * 3, 0, 7); g.fill();
  }
});
floorTex.repeat.set(2, 2);
const woodTex = canvasTex(512, 512, (g, w, h) => {
  const rnd = mulberry32(9);
  g.fillStyle = '#7a5c38'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) {
    g.strokeStyle = `rgba(52,36,18,${0.15 + rnd() * 0.25})`; g.lineWidth = 2 + rnd() * 3;
    const y = rnd() * h; g.beginPath(); g.moveTo(0, y);
    g.bezierCurveTo(w * 0.3, y + rnd() * 8 - 4, w * 0.7, y + rnd() * 8 - 4, w, y); g.stroke();
  }
});
woodTex.repeat.set(1, 1);

// ------------------------------------------------------------------ material helpers
const matCache = new Map();
function std(color, rough = 0.62, metal = 0.05) {
  const k = `${color}|${rough}|${metal}`;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
  return matCache.get(k);
}
const inkMat = new THREE.MeshBasicMaterial({ color: 0x18100e, side: THREE.BackSide });
function addOutline(mesh, s = 1.06) {
  const o = new THREE.Mesh(mesh.geometry, inkMat);
  o.scale.setScalar(s); o.raycast = () => {};
  mesh.add(o);
  return o;
}
function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function limbMesh(r, mat) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 10), mat);
  m.castShadow = true;
  return m;
}
const _up = V3(0, 1, 0), _dir = new THREE.Vector3();
function setLimb(mesh, a, b) {
  _dir.subVectors(b, a);
  const len = Math.max(0.001, _dir.length());
  mesh.position.copy(a).addScaledVector(_dir, 0.5);
  mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(_up, _dir.normalize());
}

// ------------------------------------------------------------------ the set (submarine torpedo room)
function buildSet() {
  const S = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.82, metalness: 0.08 });
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.7, metalness: 0.18 });

  const back = new THREE.Mesh(new THREE.PlaneGeometry(17, 7.5), wallMat);
  back.position.set(0, 3.1, -2.7); back.receiveShadow = true; S.add(back);
  const leftW = new THREE.Mesh(new THREE.PlaneGeometry(13, 7.5), wallMat);
  leftW.position.set(-5.2, 3.1, 0.8); leftW.rotation.y = Math.PI / 2.4; leftW.receiveShadow = true; S.add(leftW);
  const rightW = new THREE.Mesh(new THREE.PlaneGeometry(13, 7.5), wallMat);
  rightW.position.set(5.4, 3.1, 0.8); rightW.rotation.y = -Math.PI / 2.4; rightW.receiveShadow = true; S.add(rightW);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(17, 13), std(0x3a2b1c, 0.9));
  ceil.position.set(0, 4.75, 1); ceil.rotation.x = Math.PI / 2; S.add(ceil);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(17, 14), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 1.2); floor.receiveShadow = true; S.add(floor);

  // pipes: back wall verticals + ceiling run + a near foreground pipe at the left edge
  const copper = std(0x8a5a34, 0.42, 0.72), darkIron = std(0x3d3a36, 0.55, 0.6);
  function pipe(x, z, r, h = 7.5) {
    const g = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 18), copper);
    tube.position.set(x, h / 2 - 0.4, z); tube.castShadow = true; tube.receiveShadow = true; g.add(tube);
    for (const y of [0.9, 2.1, 3.3]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(r * 1.02, r * 0.22, 8, 20), darkIron);
      band.position.set(x, y, z); band.rotation.x = Math.PI / 2; g.add(band);
    }
    return g;
  }
  S.add(pipe(-3.4, -2.35, 0.17)); S.add(pipe(3.3, -2.3, 0.15)); S.add(pipe(-2.55, 1.9, 0.24));
  const ceilPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 13, 18), copper);
  ceilPipe.rotation.z = Math.PI / 2; ceilPipe.position.set(0, 4.15, -1.9); ceilPipe.castShadow = true; S.add(ceilPipe);

  // valve wheels on the back wall
  function valve(x, y, r) {
    const g = new THREE.Group();
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.13, 10, 32), std(0x7a3a2c, 0.5, 0.5));
    wheel.castShadow = true; g.add(wheel);
    for (let i = 0; i < 3; i++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.09, r * 0.09, r * 2, 8), wheel.material);
      spoke.rotation.z = i * Math.PI / 3; g.add(spoke);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.22, r * 0.5, 12), darkIron);
    hub.rotation.x = Math.PI / 2; g.add(hub);
    g.position.set(x, y, -2.45);
    return g;
  }
  S.add(valve(-2.7, 2.75, 0.42)); S.add(valve(3.0, 3.0, 0.34));

  // pressure gauge
  const gauge = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 24), darkIron);
  rim.rotation.x = Math.PI / 2; gauge.add(rim);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.19, 24), std(0xe8e2cc, 0.4));
  face.position.z = 0.05; gauge.add(face);
  const needle = box(0.03, 0.15, 0.01, std(0x8a2a20, 0.5), 0.03, 0.04, 0.06);
  needle.rotation.z = -0.7; gauge.add(needle);
  gauge.position.set(2.15, 2.55, -2.42); S.add(gauge);

  // hanging caged lamp (the practical key light)
  const lampG = new THREE.Group();
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.35, 6), std(0x141210, 0.8));
  cord.position.set(1.15, 4.05, -0.7); lampG.add(cord);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.46, 0.36, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x22362c, roughness: 0.45, metalness: 0.6, side: THREE.DoubleSide }));
  shade.position.set(1.15, 3.28, -0.7); lampG.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xffe0a8, emissive: 0xffc06a, emissiveIntensity: 3.2, roughness: 0.4 }));
  bulb.position.set(1.15, 3.14, -0.7); lampG.add(bulb);
  for (let i = 0; i < 4; i++) { // cage bars
    const a = i * Math.PI / 2 + 0.4;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 6), darkIron);
    bar.position.set(1.15 + Math.cos(a) * 0.30, 3.12, -0.7 + Math.sin(a) * 0.30); lampG.add(bar);
  }
  S.add(lampG);

  // crates + barrel dressing
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.8 });
  const crate1 = box(1.15, 0.55, 0.85, woodMat, -0.9, 0.275, 0.05); S.add(crate1);
  const crate2 = box(0.85, 0.5, 0.7, woodMat, 2.7, 0.25, -1.7); crate2.rotation.y = 0.4; S.add(crate2);
  const crate3 = box(0.7, 0.45, 0.6, woodMat, 2.75, 0.72, -1.75); crate3.rotation.y = -0.2; S.add(crate3);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.95, 20), std(0x5d6a72, 0.5, 0.55));
  barrel.position.set(3.35, 0.48, -0.9); barrel.castShadow = true; barrel.receiveShadow = true; S.add(barrel);
  for (const y of [0.25, 0.7]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.025, 8, 24), darkIron);
    band.rotation.x = Math.PI / 2; band.position.set(3.35, y, -0.9); S.add(band);
  }
  return S;
}

// dust motes (seeded; drift is a pure function of the frame)
const dustRnd = mulberry32(2026);
const DUST_N = 90;
const dustBase = [], dustPhase = [];
for (let i = 0; i < DUST_N; i++) {
  dustBase.push([(dustRnd() - 0.5) * 7, 0.3 + dustRnd() * 3.4, -2 + dustRnd() * 3.5]);
  dustPhase.push(dustRnd() * 6.28);
}
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(DUST_N * 3), 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xffd9a0, size: 0.022, transparent: true, opacity: 0.55, depthWrite: false }));

// knock impact FX (rings + star), drawn at the struck pipe
function makeKnockFx() {
  const g = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xfff6da, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const ring1 = new THREE.Mesh(new THREE.RingGeometry(0.84, 1.0, 40), ringMat);
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(0.88, 1.0, 40), ringMat.clone());
  const star = new THREE.Group();
  const spikeMat = new THREE.MeshBasicMaterial({ color: 0xfff6da, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  for (let i = 0; i < 9; i++) {
    const a = i * (Math.PI * 2 / 9) + 0.3;
    const len = i % 2 ? 1.0 : 0.78;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.07, len, 4), spikeMat);
    spike.position.set(Math.cos(a) * len * 0.55, Math.sin(a) * len * 0.55, 0);
    spike.rotation.z = a - Math.PI / 2;
    star.add(spike);
  }
  g.add(ring1, ring2, star);
  g.position.set(-2.05, 2.75, -2.15);
  g.userData = { ring1, ring2, star, ringMat, spikeMat };
  return g;
}
const knockFx = makeKnockFx();

// ------------------------------------------------------------------ characters (original builder)
function surfZ(x, y) { // front surface z of the scaled head sphere at local (x,y)
  const a = Math.max(0.02, 1 - (x / (0.52 * 0.95)) ** 2 - (y / (0.52 * 1.08)) ** 2);
  return 0.62 * 0.52 * Math.sqrt(a);
}

function buildCharacter(spec) {
  const root = new THREE.Group();
  const skin = std(spec.skin, 0.48);
  const limbMat = std(0x1c1410, 0.7);
  const bw = 0.72 + spec.buildW * 0.45;          // torso width factor
  const torsoR = 0.40 * bw;

  // legs (fixed stance, feet planted)
  for (const s of [-1, 1]) {
    const hip = V3(s * 0.14, 1.06, 0), foot = V3(s * 0.21, 0.05, 0.06);
    const leg = limbMesh(0.055, std(spec.trousers, 0.75));
    setLimb(leg, hip, foot); root.add(leg);
    const shoe = box(0.20, 0.07, 0.30, limbMat, foot.x, 0.035, foot.z + 0.05);
    root.add(shoe);
  }

  // upper body (pivots at the hips for lean)
  const upper = new THREE.Group();
  upper.position.y = HIP_Y;
  root.add(upper);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(torsoR, 0.52, 6, 20), std(spec.torso, 0.62));
  torso.scale.set(1, 1, 0.62);
  torso.position.y = 0.52;
  torso.castShadow = true; torso.receiveShadow = true;
  upper.add(torso); addOutline(torso, 1.045);

  const frontZ = torsoR * 0.62;
  const kind = spec.kind;
  if (kind === 'kid') {
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(torsoR * 0.82, 0.075, 10, 24), std(spec.accent, 0.7));
    scarf.rotation.x = Math.PI / 2; scarf.scale.set(1, 0.72, 1); scarf.position.y = 0.94; upper.add(scarf);
    const tail = box(0.13, 0.5, 0.04, std(spec.accent, 0.7), -torsoR * 0.55, 0.66, frontZ + 0.01);
    tail.rotation.z = 0.08; upper.add(tail);
    const pocket = box(0.24, 0.20, 0.02, std(spec.detail, 0.7), torsoR * 0.42, 0.62, frontZ + 0.005);
    upper.add(pocket);
  } else if (kind === 'chief') {
    for (const s of [-1, 1]) {
      const st = box(0.08, 0.72, 0.025, std(spec.detail, 0.7), s * torsoR * 0.55, 0.55, frontZ + 0.005);
      upper.add(st);
    }
    const belt = new THREE.Mesh(new THREE.TorusGeometry(torsoR * 0.98, 0.045, 8, 24), std(0x2f2620, 0.6));
    belt.rotation.x = Math.PI / 2; belt.scale.set(1, 0.62, 1); belt.position.y = 0.12; upper.add(belt);
    upper.add(box(0.16, 0.12, 0.03, std(spec.accent, 0.35, 0.7), 0, 0.12, frontZ + 0.02));
  } else if (kind === 'cook') {
    const apron = box(torsoR * 1.35, 0.72, 0.03, std(spec.accent, 0.8), 0, 0.45, frontZ + 0.005);
    upper.add(apron);
    upper.add(box(torsoR * 1.35, 0.10, 0.035, std(spec.detail, 0.8), 0, 0.82, frontZ + 0.01));
  } else if (kind === 'skipper') {
    const shape = new THREE.Shape();
    shape.moveTo(-0.22, 0); shape.lineTo(0.22, 0); shape.lineTo(0, -0.52); shape.closePath();
    const shirt = new THREE.Mesh(new THREE.ShapeGeometry(shape), std(spec.detail, 0.7));
    shirt.position.set(0, 0.92, frontZ + 0.008); upper.add(shirt);
    for (const y of [0.72, 0.48, 0.24]) for (const s of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), std(spec.accent, 0.3, 0.75));
      b.position.set(s * torsoR * 0.52, y, frontZ * 0.92); upper.add(b);
    }
  }

  // head group
  const head = new THREE.Group();
  head.position.y = HEAD_Y - HIP_Y;
  upper.add(head);
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.52, 36, 28), skin);
  headMesh.scale.set(0.95, 1.08, 0.62);
  headMesh.castShadow = true;
  head.add(headMesh); addOutline(headMesh, 1.055);

  // --- face parts (created once; visibility snapped per state) ---
  const faceParts = {};
  function eyeGroup(kind) {
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      const ex = s * 0.20, ey = 0.02, ez = surfZ(ex, ey) + 0.012;
      if (kind === 'ring') {
        const disc = new THREE.Mesh(new THREE.CircleGeometry(0.125, 24), std(0xffffff, 0.35));
        disc.position.set(ex, ey, ez - 0.006); g.add(disc);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.030, 8, 24), std(0x18100e, 0.5));
        ring.position.set(ex, ey, ez); g.add(ring);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), std(0x18100e, 0.4));
        pupil.scale.set(1, 1, 0.4); pupil.position.set(ex, ey, ez + 0.012); g.add(pupil);
        (g.userData.pupils ||= []).push(pupil);
      } else if (kind === 'solid') {
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), std(0x18100e, 0.4));
        e.scale.set(0.85, 1.25, 0.35); e.position.set(ex, ey, ez); g.add(e);
      } else if (kind === 'blink') {
        const e = box(0.19, 0.035, 0.02, std(0x18100e, 0.5), ex, ey, ez); g.add(e);
      } else if (kind === 'smug') {
        const lid = box(0.20, 0.04, 0.02, std(0x18100e, 0.5), ex, ey + 0.055, ez); g.add(lid);
        const egg = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), std(0x18100e, 0.4));
        egg.scale.set(1, 0.8, 0.35); egg.position.set(ex, ey - 0.03, ez); g.add(egg);
      }
    }
    head.add(g);
    return g;
  }
  faceParts.ring = eyeGroup('ring');
  faceParts.solid = eyeGroup('solid');
  faceParts.blink = eyeGroup('blink');
  faceParts.smug = eyeGroup('smug');

  // brows (one pair, snapped between poses)
  faceParts.browL = limbMesh(0.038, std(0x241812, 0.6));
  faceParts.browR = limbMesh(0.038, std(0x241812, 0.6));
  head.add(faceParts.browL, faceParts.browR);
  faceParts.mouths = {};
  {
    const dash = box(0.15, 0.035, 0.02, std(0x241812, 0.5), 0, -0.30, surfZ(0, -0.30) + 0.015);
    const frown = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.026, 8, 20, Math.PI * 0.85), std(0x241812, 0.5));
    frown.rotation.z = Math.PI * 1.08; frown.position.set(0, -0.26, surfZ(0, -0.30) + 0.015);
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.026, 8, 20, Math.PI * 0.85), std(0x241812, 0.5));
    smile.rotation.z = Math.PI * 1.08 + Math.PI; smile.position.set(0, -0.36, surfZ(0, -0.30) + 0.015);
    const grid = new THREE.Group();
    const plate = box(0.27, 0.14, 0.02, std(0xf8f8f2, 0.35), 0, 0, 0); grid.add(plate);
    for (const dx of [-0.045, 0.045]) grid.add(box(0.018, 0.14, 0.025, std(0x241812, 0.5), dx, 0, 0.002));
    grid.add(box(0.27, 0.018, 0.025, std(0x241812, 0.5), 0, 0, 0.002));
    grid.position.set(0, -0.31, surfZ(0, -0.31) + 0.015);
    const oDisc = new THREE.Mesh(new THREE.CircleGeometry(0.055, 16), std(0x55202f, 0.5));
    oDisc.position.set(0, -0.31, surfZ(0, -0.31) + 0.012);
    const oRing = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.022, 8, 16), std(0x241812, 0.5));
    oRing.position.set(0, -0.31, surfZ(0, -0.31) + 0.016);
    const tight = box(0.17, 0.045, 0.02, std(0x241812, 0.5), 0, -0.30, surfZ(0, -0.30) + 0.015);
    Object.assign(faceParts.mouths, { dash, frown, smile, grid, o: new THREE.Group(), tight });
    faceParts.mouths.o.add(oDisc, oRing);
    for (const m of Object.values(faceParts.mouths)) head.add(m);
  }

  // --- hair / hats / facial hair ---
  if (spec.hat === 'none' && spec.hair) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.545, 28, 18, 0, Math.PI * 2, 0, 1.12), std(spec.hair, 0.72));
    cap.scale.set(0.95, 1.08, 0.62); cap.position.y = 0.045; cap.castShadow = true; head.add(cap);
    for (let i = 0; i < 5; i++) { // fringe spikes along the forehead
      const a = (-0.85 + i * 0.42);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.20, 6), cap.material);
      cone.position.set(Math.sin(a) * 0.44, 0.30 - Math.abs(i - 2) * 0.012, Math.cos(a) * 0.30);
      cone.rotation.x = Math.PI + 0.35; cone.rotation.z = -a * 0.5;
      head.add(cone);
    }
    for (const tx of [-0.16, 0.10]) { // tufts
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 6), cap.material);
      tuft.position.set(tx, 0.58, 0.02); tuft.rotation.z = tx > 0 ? -0.5 : 0.3;
      head.add(tuft);
    }
  }
  if (spec.hat === 'beanie') {
    const col = std(spec.hatColor, 0.8);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.545, 28, 18, 0, Math.PI * 2, 0, 1.25), col);
    dome.scale.set(0.98, 1.10, 0.66); dome.position.y = 0.04; head.add(dome);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.52, 0.20, 28, 1, true), col);
    band.scale.set(0.97, 1, 0.64); band.position.y = 0.30; head.add(band);
  } else if (spec.hat === 'flatcap') {
    const col = std(spec.hatColor, 0.8);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 14), col);
    top.scale.set(1.02, 0.34, 0.72); top.position.y = 0.44; head.add(top);
    const brim = new THREE.Mesh(new THREE.SphereGeometry(0.30, 18, 10), col);
    brim.scale.set(1.25, 0.16, 0.85); brim.position.set(0.05, 0.34, 0.36); brim.rotation.x = 0.25; head.add(brim);
  } else if (spec.hat === 'peaked') {
    const col = std(spec.hatColor, 0.55);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.51, 0.26, 28), col);
    crown.scale.set(0.97, 1, 0.70); crown.position.y = 0.46; crown.rotation.x = -0.07; head.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.515, 0.525, 0.09, 28, 1, true), std(0x141a29, 0.6));
    band.scale.set(0.97, 1, 0.70); band.position.y = 0.36; head.add(band);
    const brim = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), std(0x141a29, 0.3, 0.4));
    brim.scale.set(1.0, 0.55, 0.72); brim.position.set(0, 0.42, 0.10); brim.rotation.x = -0.5; head.add(brim);
    const badge = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), std(spec.accent, 0.3, 0.75));
    badge.position.set(0, 0.36, surfZ(0, 0.36) + 0.03); head.add(badge);
  }
  if (spec.beard === 'full') {
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.40, 24, 18), std(spec.hair, 0.85));
    beard.scale.set(0.92, 0.82, 0.50); beard.position.set(0, -0.34, 0.13); head.add(beard);
  }
  if (spec.mustache) {
    for (const s of [-1, 1]) {
      const mo = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.042, 8, 16, Math.PI * 0.9), std(0x2c2622, 0.7));
      mo.position.set(s * 0.11, -0.20, surfZ(s * 0.11, -0.20) + 0.02);
      mo.rotation.z = s < 0 ? Math.PI * 1.05 : -0.25;
      head.add(mo);
    }
  }

  // arms + hands (re-aimed every frame, in upper-group space)
  const armMat = limbMat;
  const arms = {};
  for (const side of ['R', 'L']) {
    arms['upper' + side] = limbMesh(0.052, armMat);
    arms['fore' + side] = limbMesh(0.048, armMat);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), armMat);
    hand.castShadow = true;
    arms['hand' + side] = hand;
    upper.add(arms['upper' + side], arms['fore' + side], hand);
  }
  // hammer (in the viewer-left hand)
  const hammer = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.72, 8), std(0x7a5230, 0.7));
  handle.position.y = 0.36; hammer.add(handle);
  const hhead = box(0.36, 0.18, 0.18, std(0x9a9da4, 0.35, 0.7), 0, 0.72, 0);
  hammer.add(hhead);
  upper.add(hammer);

  return { root, upper, head, arms, hammer, faceParts, spec, torsoR };
}

const BROW_POSES = {
  // [yOff, rotZ] per side sign handled by caller
  worried: { y: 0.235, tilt: 0.55 },
  down: { y: 0.185, tilt: 0.12 },
  up: { y: 0.27, tilt: 0.30 },
  on: { y: 0.21, tilt: 0.08 },
};
function applyFace(ch, face) {
  const fp = ch.faceParts;
  fp.ring.visible = face.eyes === 'ring';
  fp.solid.visible = face.eyes === 'solid';
  fp.blink.visible = face.eyes === 'blink';
  fp.smug.visible = face.eyes === 'smug';
  if (fp.ring.visible && fp.ring.userData.pupils) {
    for (const p of fp.ring.userData.pupils) {
      const s = p.position.x < 0 ? -1 : 1;
      p.position.x = s * 0.20 + (face.look ? face.look[0] * 0.035 : 0);
      p.position.y = 0.02 + (face.look ? face.look[1] * 0.03 : 0);
    }
  }
  const bp = BROW_POSES[face.brow] || BROW_POSES.on;
  for (const [mesh, s] of [[fp.browL, 1], [fp.browR, -1]]) {
    const ex = s * 0.20, ez = surfZ(ex, bp.y) + 0.02;
    mesh.visible = face.brow !== 'off';
    // inner end raised for worried: rotate each brow toward the centre
    setLimb(mesh, V3(ex - s * 0.11, bp.y + (face.brow === 'worried' ? 0.045 : 0), ez),
      V3(ex + s * 0.11, bp.y - (face.brow === 'worried' ? 0.045 : 0), ez));
  }
  for (const [k, m] of Object.entries(fp.mouths)) m.visible = (k === face.mouth);
}

function applyPose(ch, pose) {
  ch.upper.rotation.x = pose.lean || 0;
  ch.head.rotation.y = pose.headTurn || 0;
  ch.head.rotation.z = pose.headTilt || 0;
  ch.head.position.y = HEAD_Y - HIP_Y + (pose.headDy || 0);
  const shoulderX = ch.torsoR * 0.95;
  const H = pose.hands; // {R:[x,y,z], L:[...]} in root-space D, converted to upper space
  for (const side of ['R', 'L']) {
    const s = side === 'R' ? -1 : 1; // R hand = viewer-left when facing camera
    const shoulder = V3(s * shoulderX, 0.80, 0);
    const handU = V3(H[side][0], H[side][1] - HIP_Y, H[side][2]);
    const elbow = shoulder.clone().lerp(handU, 0.5); elbow.x += s * 0.16; elbow.y -= 0.10;
    setLimb(ch.arms['upper' + side], shoulder, elbow);
    setLimb(ch.arms['fore' + side], elbow, handU);
    ch.arms['hand' + side].position.copy(handU);
    if (side === 'R') {
      ch.hammer.position.copy(handU);
      ch.hammer.rotation.set(0, 0, pose.hammerAngle || 0);
      ch.hammer.visible = !!pose.hammer;
    }
  }
  applyFace(ch, pose.face);
}

// ------------------------------------------------------------------ animation (pure functions of the frame)
// RULES: face snaps on its beat and holds >= 8f (blink = 2f). Body answers 1 frame
// after the face. Actions move in 2-4 frames, then a dead-still hold. No idle sway.
const BLINKS = (f) => (f === 9 || f === 10 || f === 63 || f === 64 || f === 128 || f === 129);
const STRIKES = [18, 30, 42];

function kidFace(f) {
  if (BLINKS(f)) return { eyes: 'blink', brow: f < 18 ? 'worried' : 'down', mouth: 'dash', look: [0, 0] };
  const striking = STRIKES.some((s) => f >= s && f < s + 6);
  if (striking) return { eyes: 'solid', brow: 'down', mouth: 'tight', look: [-0.7, -0.1] };
  if (f < 18) return { eyes: 'ring', brow: 'worried', mouth: 'dash', look: [-0.3, 0.1] };
  if (f < 54) return { eyes: 'solid', brow: 'down', mouth: 'frown', look: [-0.45, 0] };
  return { eyes: 'solid', brow: 'up', mouth: 'tight', look: [0.25, 0.15] };
}
function kidPose(f) {
  const rest = [-0.52, 1.30, 0.20], raised = [-0.66, 2.34, 0.24], strike = [-1.04, 2.06, 0.34];
  const keys = [[0, rest], [14, rest], [17, raised]];
  for (const s of STRIKES) keys.push([s - 2, raised], [s, strike], [s + 4, strike], [s + 9, raised]);
  keys.push([58, raised], [68, rest], [9999, rest]);
  const handR = track(f, keys, false);
  const hammerAngle = track(f, [[0, 0.5], [14, 0.5], [17, -0.55], [20, -0.05], [24, -0.05], [29, -0.55], [32, -0.05], [36, -0.05], [41, -0.55], [44, -0.05], [48, -0.05], [53, -0.55], [68, 0.5], [9999, 0.5]], false);
  const headTurn = track(f, [[0, -0.10], [17, -0.10], [20, -0.38], [44, -0.38], [54, -0.10], [9999, -0.05]], false);
  return {
    hands: { R: handR, L: [0.52, 1.22, 0.16] },
    hammer: true, hammerAngle, headTurn,
    face: kidFace(f),
  };
}
function chiefPose(f) {
  const reacting = f >= 70; // face snaps at 70 ...
  const lean = track(f, [[0, 0], [70, 0], [71, 0.005], [82, 0.055], [9999, 0.055]], false); // ... body follows from 71
  return {
    hands: { R: [-0.55, 1.22, 0.14], L: [0.55, 1.22, 0.14] },
    lean, headTurn: -0.12,
    face: { eyes: 'solid', brow: reacting ? 'up' : 'down', mouth: 'frown', look: [-0.4, 0.05] },
  };
}
function cookPose(f) {
  const headTurn = track(f, [[0, 0.15], [80, 0.15], [92, -0.3], [9999, -0.3]], false);
  return {
    hands: { R: [-0.5, 1.18, 0.14], L: [0.5, 1.18, 0.14] },
    headTurn,
    face: { eyes: 'solid', brow: 'worried', mouth: 'frown', look: [-0.5, 0] },
  };
}

// ------------------------------------------------------------------ camera (one gliding path)
function camAt(f) {
  const pos = track(f, [[0, [-1.95, 2.95, 5.3]], [45, [-1.75, 2.82, 4.65]], [54, [-1.7, 2.78, 4.55]], [92, [0.35, 2.55, 9.8]], [180, [0.5, 2.5, 9.3]]]);
  const tgt = track(f, [[0, [-0.95, 2.5, 0]], [54, [-0.95, 2.45, 0]], [92, [0.35, 2.0, 0]], [180, [0.35, 2.0, 0]]]);
  const fov = track(f, [[0, 30], [54, 31], [92, 37], [180, 37]]);
  const roll = THREE.MathUtils.degToRad(track(f, [[0, 2.2], [54, 1.6], [92, 0], [180, 0]]));
  return { pos, tgt, fov, roll };
}

// ------------------------------------------------------------------ build world + cast, then setFrame
let SPEC = null, CAPTIONS = [], cast = null;
async function init() {
  try {
    const r = await fetch('./style.json');
    SPEC = await r.json();
  } catch (e) {
    SPEC = { characters: {}, captions: [] };
  }
  CAPTIONS = SPEC.captions || [];
  scene.add(buildSet());
  scene.add(dust);
  scene.add(knockFx);
  cast = {};
  const placement = {
    kid: { at: [-0.9, 0.55, 0.15], ry: 0.12 },
    chief: { at: [0.85, 0.12, -0.55], ry: -0.08 },
    cook: { at: [2.15, 0.0, -0.25], ry: -0.18 },
    skipper: { at: [0.35, 1.55, -1.2], ry: 0 },
  };
  for (const [id, spec] of Object.entries(SPEC.characters)) {
    const ch = buildCharacter({ kind: id, ...spec });
    const p = placement[id] || { at: [0, 0, 0], ry: 0 };
    ch.root.position.set(...p.at);
    ch.root.rotation.y = p.ry;
    // skipper belongs to the (future) deck segment: keep him out of this interior shot
    ch.root.visible = id !== 'skipper';
    scene.add(ch.root);
    cast[id] = ch;
  }
  window.__setFrame = setFrame;
  setFrame(initFrame);
  window.__ready = true;
  if (!params.has('frame')) { // live preview loop
    const t0 = performance.now();
    const loop = () => {
      const f = Math.floor(((performance.now() - t0) / 1000) * FPS) % DUR;
      setFrame(f);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

function setFrame(f) {
  if (cast) {
    applyPose(cast.kid, kidPose(f));
    applyPose(cast.chief, chiefPose(f));
    applyPose(cast.cook, cookPose(f));
  }
  // camera
  const c = camAt(f);
  camera.position.set(...c.pos);
  camera.up.set(Math.sin(c.roll), Math.cos(c.roll), 0);
  camera.lookAt(...c.tgt);
  camera.fov = c.fov;
  camera.updateProjectionMatrix();
  // soft fill rides the camera so faces never go muddy
  const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd);
  camFill.position.copy(camera.position).addScaledVector(fwd, 1.2);
  // dust drift (pure function of f)
  const posAttr = dustGeo.attributes.position;
  for (let i = 0; i < DUST_N; i++) {
    const b = dustBase[i], ph = dustPhase[i];
    posAttr.setXYZ(i, b[0] + 0.08 * Math.sin(f * 0.02 + ph), b[1] + 0.06 * Math.cos(f * 0.016 + ph * 1.7), b[2]);
  }
  posAttr.needsUpdate = true;
  // knock FX at each strike
  let active = null;
  for (const s of STRIKES) { const age = f - s; if (age >= 0 && age < 11) active = age; }
  const u = knockFx.userData;
  if (active === null) {
    u.ringMat.opacity = 0; u.ring2.material.opacity = 0; u.spikeMat.opacity = 0;
    knockFx.visible = false;
  } else {
    knockFx.visible = true;
    knockFx.lookAt(camera.position);
    const k = active / 10;
    const sc = 0.22 + 1.05 * Math.pow(k, 0.55);
    u.ring1.scale.setScalar(sc);
    u.ringMat.opacity = Math.pow(1 - k, 1.3) * 0.95;
    u.ring2.scale.setScalar(sc * 0.62);
    u.ring2.material.opacity = Math.pow(1 - k, 2) * 0.8;
    u.star.visible = active < 4;
    u.star.scale.setScalar(0.4 + 0.3 * active / 3);
    u.spikeMat.opacity = 1;
  }
  // caption beat (one word, like the latest references)
  let txt = '';
  for (const [f0, f1, t] of CAPTIONS) if (f >= f0 && f < f1) { txt = t; break; }
  if (capEl.textContent !== txt) capEl.textContent = txt;
  renderer.render(scene, camera);
}

const initFrame = parseInt(params.get('frame') || '0', 10);
init().catch((e) => { console.error(e); window.__ready = true; });
