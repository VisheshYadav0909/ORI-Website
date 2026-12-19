import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

document.getElementById('year').textContent = new Date().getFullYear();

// ---------- Text scramble ----------
const GLYPHS = '!<>-_\\/[]{}=+*^?#ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
function scramble(el, duration = 900) {
  const final = el.dataset.text ?? (el.dataset.text = el.textContent);
  const start = performance.now();
  return new Promise(res => {
    (function frame(now) {
      const p = Math.min(1, (now - start) / duration);
      const reveal = Math.floor(p * final.length);
      el.textContent = final.split('').map((c, i) =>
        i < reveal || c === ' ' ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0]).join('');
      p < 1 ? requestAnimationFrame(frame) : res();
    })(start);
  });
}

// ---------- Scene ----------
const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.85;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.45;

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
const key = new THREE.DirectionalLight(0xffffff, 0.6); key.position.set(-3, 4, 5); scene.add(key);
const rim = new THREE.DirectionalLight(0x40e6ff, 2.2); rim.position.set(4, 2, -3); scene.add(rim);

// Soft round glow used for the eyes (no full-screen bloom, so edges stay smooth)
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(180,245,255,1)'); grd.addColorStop(0.25, 'rgba(64,230,255,0.55)'); grd.addColorStop(1, 'rgba(64,230,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const GLOW = glowTexture();
let eyeSprites = [];

const rig = new THREE.Group(); scene.add(rig);
let parts = {}, glowMats = [], eyeGlows = [];

function layout() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // desktop only: the robot sits centred in the hero, as in the V3 Cinematic design
  camera.position.set(0, 0.55, 6.6);
  camera.lookAt(0, 0.55, 0);
  camera.updateProjectionMatrix();
  rig.position.x = 0;
  rig.position.y = 0.2; // keep the whole head and shoulders inside the first screen
}
addEventListener('resize', layout);

// ---------- Pointer ----------
const pointer = { x: 0, y: 0, lastMove: performance.now() };
addEventListener('pointermove', e => {
  pointer.x = (e.clientX / innerWidth) * 2 - 1;
  pointer.y = -((e.clientY / innerHeight) * 2 - 1);
  pointer.lastMove = performance.now();
});

// Look target in model space: offset by where the robot sits on screen
function lookTarget(t) {
  const idle = t - pointer.lastMove > 6000;
  if (idle) return { x: Math.sin(t * 0.0006) * 0.6, y: Math.sin(t * 0.0011) * 0.25, idle };
  return { x: THREE.MathUtils.clamp(pointer.x, -1.2, 1.2), y: pointer.y, idle };
}

// ---------- Interactions ----------
let excite = 0, nod = 0, blink = 0, nextBlink = 2000;
const cta = document.getElementById('cta');
cta.addEventListener('pointerenter', () => { excite = 1; setStatus('Curious'); });
cta.addEventListener('pointerleave', () => { excite = 0; setStatus('Focused'); });
const raycaster = new THREE.Raycaster();
addEventListener('pointerdown', e => {
  raycaster.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera);
  if (raycaster.intersectObject(rig, true).length) { nod = 1; setStatus('Hello'); setTimeout(() => setStatus('Focused'), 1500); }
});
// hover: scramble the link word, then settle back to the real one
document.querySelectorAll('.sw').forEach(el => {
  let busy = false;
  el.closest('a').addEventListener('pointerenter', async () => {
    if (busy) return; busy = true;
    await scramble(el, 450);
    busy = false;
  });
});
const statusEl = document.getElementById('status'), focusEl = document.getElementById('focus');
function setStatus(s) { statusEl.textContent = s; }

// ---------- Load model ----------
new GLTFLoader().load('assets/ori-rebuilt.glb', gltf => {
  const root = gltf.scene;
  root.traverse(o => {
    if (['Body', 'Neck', 'Head', 'Eye_L', 'Eye_R'].includes(o.name)) parts[o.name] = o;
    if (o.isMesh && /^(eyes|heart_light)(\.\d+)?$/.test(o.material?.name || '')) {
      o.material = o.material.clone();
      o.material.emissive = new THREE.Color(0x40e6ff);
      o.material.emissiveIntensity = 3;
      glowMats.push(o.material);
    }
    if (o.isMesh) o.frustumCulled = false;
    if (o.isMesh && /^ORI_skin_eyes/.test(o.name)) { // eye patch overlaps the head slightly: always draw it on top so no dark flicker
      o.material = o.material.clone(); o.material.polygonOffset = true; o.material.polygonOffsetFactor = -0.5; o.material.polygonOffsetUnits = -1;
    }
    if (o.isMesh && o.material?.transmission > 0) {
      o.visible = false; // clear eye-glass covers: invisible by design, and they showed as pale panels
    }
  });
  for (const k in parts) parts[k].userData.base = parts[k].quaternion.clone();
  eyeGlows = [parts.Eye_L, parts.Eye_R].filter(Boolean);
  eyeSprites = eyeGlows.map(eye => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 }));
    s.position.set(0, 0, 0.8); s.scale.setScalar(3); eye.add(s); return s;
  });
  const S = 0.07;
  root.scale.setScalar(S);
  root.position.set(0, -121 * S, -4 * S);
  root.userData.baseY = root.position.y;
  rig.add(root);
  layout();
  intro();
}, undefined, err => { console.error(err); document.getElementById('loader').textContent = 'Model failed to load'; });

async function intro() {
  const loader = document.getElementById('loader');
  await scramble(loader.querySelector('[data-scramble]'), 700);
  loader.classList.add('done');
  document.querySelectorAll('.hero [data-scramble]').forEach((el, i) => setTimeout(() => scramble(el, 900), i * 180));
  requestAnimationFrame(tick);
  greet();
}

// Voice: the browser's built-in speech. Browsers only allow sound after the visitor's first click or key press,
// so if the hello is blocked it plays on that first interaction instead.
let spoken = false;
function pickVoice() {
  const vs = speechSynthesis.getVoices();
  return vs.find(v => /Google UK English Female|Microsoft (Aria|Jenny|Sonia|Libby)/i.test(v.name)) || vs.find(v => /^en(-|_)/i.test(v.lang)) || null;
}
function sayNow(text) {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  const v = pickVoice(); if (v) u.voice = v;
  u.rate = 0.95; u.pitch = 0.85; u.volume = 0.9;
  u.onstart = () => { spoken = true; };
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
function speak(text) {
  sayNow(text);
  const retry = () => { if (!spoken) sayNow(text); };
  setTimeout(() => { if (!spoken) ['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, retry, { once: true })); }, 600);
}
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => {};

// Menu: hovering a section makes ORI say what it is, in the bubble and out loud
let greeting = true, sayTimer = 0;
document.querySelectorAll('[data-say]').forEach(a => a.addEventListener('pointerenter', () => {
  if (greeting) return;
  const box = document.getElementById('greet'), line = document.getElementById('greetText');
  line.textContent = a.dataset.say; box.classList.add('show'); nod = 0.6;
  sayNow(a.dataset.say);
  clearTimeout(sayTimer); sayTimer = setTimeout(() => box.classList.remove('show'), 3200);
}));

// Arrival: ORI nods and says hello in a small typed bubble, then steps back
async function greet() {
  const box = document.getElementById('greet'), line = document.getElementById('greetText');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const type = async text => { line.textContent = ''; for (const ch of text) { line.textContent += ch; await wait(45); } };
  await wait(900);
  nod = 1; setStatus('Hello'); excite = 0.6;
  box.classList.add('show');
  // speak('Hi, I\u2019m ORI.');
  // await type('Hi, I\u2019m ORI.');
  let hello = 'Hi, I\u2019m ORI.';
  try{
        // const res = await fetch('/hello/ali');
    const person = prompt("whats ur name") || "friend";
    const res = await fetch("/hello/" + encodeURIComponent(person));
    if (res.ok) hello = await res.text();
  }catch (e) {}
  speak(hello);
  await type(hello);
  await wait(1300);
  await type('I notice things.');
  await wait(1300);
  await type('Move your cursor. I\u2019ll follow.');
  await wait(2200);
  box.classList.remove('show'); excite = 0; setStatus('Focused'); greeting = false;
}

// ---------- Animate ----------
const cur = { bx: 0, nx: 0, hx: 0, hy: 0, ex: 0, ey: 0 };
const lerp = THREE.MathUtils.lerp;
let last = performance.now();
function tick(t) {
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  const k = s => 1 - Math.pow(1 - s, dt * 60); // frame-rate independent easing
  const tgt = lookTarget(t);

  cur.bx = lerp(cur.bx, tgt.x * 0.15, k(0.03));
  cur.nx = lerp(cur.nx, tgt.x * 0.2, k(0.05));
  cur.hx = lerp(cur.hx, tgt.x * 0.55, k(0.07));
  cur.hy = lerp(cur.hy, tgt.y * 0.3, k(0.07));
  cur.ex = lerp(cur.ex, tgt.x * 0.35, k(0.2));
  cur.ey = lerp(cur.ey, tgt.y * 0.25, k(0.2));
  nod = Math.max(0, nod - dt * 1.6);
  const nodAngle = Math.sin(nod * Math.PI * 2) * 0.18 * nod;

  const tmpE = new THREE.Euler(), tmpQ = new THREE.Quaternion();
  const set = (name, x, y) => { const p = parts[name]; if (!p) return; tmpQ.setFromEuler(tmpE.set(x, y, 0, 'YXZ')); p.quaternion.copy(p.userData.base).premultiply(tmpQ); };
  set('Body', 0, cur.bx);
  set('Neck', 0, cur.nx);
  set('Head', Math.max(-0.12, (-cur.hy + nodAngle) * 0.8), cur.hx * 0.75); // small upward tilt so the neck never digs into the back collar
  set('Eye_L', -cur.ey * 0.5, cur.ex * 0.5);
  set('Eye_R', -cur.ey * 0.5, cur.ex * 0.5);

  // breathing and float
  const r0 = rig.children[0]; if (r0) r0.position.y = (r0.userData.baseY || 0) + Math.sin(t * 0.0015) * 0.04;

  // blinking
  if (t > nextBlink) { blink = 1; nextBlink = t + 2500 + Math.random() * 3000; }
  blink = Math.max(0, blink - dt * 7);
  const lid = 1 - Math.sin(blink * Math.PI) * 0.9;
  const happy = 1 + excite * 0.25;
  eyeGlows.forEach(e => e.scale.set(1.15, 1.15 * lid * (1 - excite * 0.3), 1)); // a touch larger than the socket so no dark gap shows when the eyes move
  glowMats.forEach(m => m.emissiveIntensity = lerp(m.emissiveIntensity, 3 + excite * 5, k(0.1)));

  focusEl.textContent = 'X ' + tgt.x.toFixed(2) + '\u00a0\u00a0\u00a0Y ' + tgt.y.toFixed(2);
  eyeSprites.forEach(s => { s.material.opacity = 0.7 + excite * 0.3; s.scale.setScalar((3 + excite * 1) * lid); });
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

// shared scroll progress: 0 = radar waiting up beside the headline, 1 = settled in the Gaze card
let sigP = 0;
// ---------- 3D radar in the Gaze card (modelled in Blender, finished live) ----------
(function radar() {
  const cv = document.getElementById('radar'); if (!cv) return;
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
  const sc = new THREE.Scene();
  sc.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  sc.environmentIntensity = 0.4;
  const cam = new THREE.PerspectiveCamera(2 * Math.atan(Math.tan(15 * Math.PI / 180) * 560 / 290) * 180 / Math.PI, 1, 0.1, 50); // canvas padded round the dish so a tilted dish never hits its edge
  cam.position.set(0, 2.55, 3.75); cam.lookAt(0, -0.15, 0);
  const redL = new THREE.PointLight(0xff2a1f, 1.8, 5); redL.position.set(1.5, 0.7, -0.4); sc.add(redL);
  const key = new THREE.DirectionalLight(0xffffff, 0.9); key.position.set(-2, 4, 3); sc.add(key);
  const group = new THREE.Group(); sc.add(group);
  const R = 1.3 * 0.97, RED = new THREE.Color(0xff2a1f);
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

  // soft red pool of light under the dish, so it floats over the card
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    map: canvasTex(256, 256, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,42,31,0.35)'); gr.addColorStop(0.45, 'rgba(255,42,31,0.08)'); gr.addColorStop(1, 'rgba(255,42,31,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }) }));
  pool.rotation.x = -Math.PI / 2; pool.position.y = -0.16; group.add(pool);

  // dish face: dot grid, degree labels and a faint phosphor vignette, printed onto the glass floor
  const face = new THREE.Mesh(new THREE.CircleGeometry(R, 128), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false,
    map: canvasTex(1024, 1024, (g, w) => {
      const c = w / 2, rr = w / 2 - 4;
      const vg = g.createRadialGradient(c, c, 0, c, c, rr); vg.addColorStop(0, 'rgba(255,42,31,0.10)'); vg.addColorStop(0.7, 'rgba(255,42,31,0.03)'); vg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = vg; g.beginPath(); g.arc(c, c, rr, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(241,238,232,0.16)';
      for (let x = 0; x < w; x += 22) for (let y = 0; y < w; y += 22) { const d = Math.hypot(x - c, y - c); if (d < rr * 0.93) { g.beginPath(); g.arc(x, y, 1.3, 0, 7); g.fill(); } }
      g.font = '500 22px "JetBrains Mono", ui-monospace, Consolas, monospace'; g.fillStyle = 'rgba(241,238,232,0.55)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      [['000', 0], ['090', 90], ['180', 180], ['270', 270]].forEach(([t, a]) => { const rad = (a - 90) * Math.PI / 180; g.fillText(t, c + Math.cos(rad) * rr * 0.82, c + Math.sin(rad) * rr * 0.82); });
      g.font = '500 16px "JetBrains Mono", ui-monospace, Consolas, monospace'; g.fillStyle = 'rgba(255,42,31,0.8)';
      ['1.0', '0.7', '0.4'].forEach((t, i) => g.fillText(t, c + 10 + [0.97, 0.68, 0.4][i] * rr * 0.72, c - [0.97, 0.68, 0.4][i] * rr * 0.72 + 4));
    }) }));
  face.rotation.x = -Math.PI / 2; face.position.y = 0.0105; group.add(face);

  // sweep: phosphor trail plus a bright leading edge
  const sweepMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: RED } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uColor; varying vec2 vUv; void main(){ float trail = pow(vUv.x, 1.5) * 0.85; float edge = smoothstep(0.93, 1.0, vUv.x) * 0.9; float a = (trail + edge) * smoothstep(0.0, 0.12, vUv.y); vec3 col = mix(uColor, vec3(1.0, 0.75, 0.7), edge * 0.5); gl_FragColor = vec4(col * a, a); }' });

  // blip glow, ripple ring and a second faint contact
  const halo = (size, op) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: op,
    map: canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,120,100,1)'); gr.addColorStop(0.25, 'rgba(255,42,31,0.6)'); gr.addColorStop(1, 'rgba(255,42,31,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }) })); s.scale.setScalar(size); return s; };
  const ripple = new THREE.Mesh(new THREE.RingGeometry(0.98, 1, 96), new THREE.MeshBasicMaterial({ color: RED, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  ripple.rotation.x = -Math.PI / 2;
  let sweep = null, blip = null, blipAng = 0, glow = null, blip2 = null, blip2Ang = 2.6;

  new GLTFLoader().load('assets/radar.glb', g => {
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      const n = o.name;
      if (n === 'sweep') { o.material = sweepMat; sweep = o; return; }
      if (n === 'glass') { o.visible = false; return; } // the glass dome read as haze; a fresnel rim stands in for it
      if (n === 'dish') { o.material = new THREE.MeshPhysicalMaterial({ color: 0x050405, roughness: 0.35, metalness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.35, envMapIntensity: 0.25 }); }
      if (n === 'rim' || n === 'hub') { o.material = new THREE.MeshPhysicalMaterial({ color: 0x8a8a90, roughness: 0.28, metalness: 1, envMapIntensity: 1.1 }); }
      if (/^ring_/.test(n)) { o.material = new THREE.MeshBasicMaterial({ color: 0xf1eee8, transparent: true, opacity: n === 'ring_0' ? 0.45 : 0.22 }); }
      if (/^cross_|^tick_/.test(n)) { o.material = new THREE.MeshBasicMaterial({ color: 0xf1eee8, transparent: true, opacity: /^cross_/.test(n) ? 0.12 : 0.35 }); }
      if (n === 'blip') {
        o.material = new THREE.MeshStandardMaterial({ color: RED, emissive: RED, emissiveIntensity: 1.2 }); blip = o; blipAng = Math.atan2(-o.position.z, o.position.x);
        glow = halo(0.42, 0.7); glow.position.copy(o.position); group.add(glow);
        ripple.position.set(o.position.x, 0.015, o.position.z); group.add(ripple);
        blip2 = o.clone(); blip2.material = o.material.clone(); blip2.scale.setScalar(0.6);
        blip2.position.set(Math.cos(blip2Ang) * 0.5, o.position.y, -Math.sin(blip2Ang) * 0.5); group.add(blip2);
      }
    });
    group.add(g.scene);
    // thin red light line just inside the chrome rim
    const inner = new THREE.Mesh(new THREE.TorusGeometry(1.33, 0.004, 8, 200), new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.55 }));
    inner.rotation.x = Math.PI / 2; inner.position.y = 0.012; group.add(inner);
  });

  function size() { const w = cv.clientWidth, h = cv.clientHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  addEventListener('resize', size); size();
  const since = (a, b) => ((a - b) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  let last = performance.now(), ang = 0, tx = 0, ty = 0;
  (function loop(t) {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    ang += dt * 1.1;
    if (sweep) sweep.rotation.y = ang;
    if (blip) {
      const d = since(ang, blipAng), hit = Math.exp(-d * 1.4);
      blip.material.emissiveIntensity = 0.6 + hit * 2.4; blip.scale.setScalar(1 + hit * 0.45);
      glow.material.opacity = 0.25 + hit * 0.75; glow.scale.setScalar(0.3 + hit * 0.35);
      const rp = Math.min(1, d / 1.6); ripple.scale.setScalar(0.04 + rp * 0.32); ripple.material.opacity = (1 - rp) * 0.7;
      const d2 = since(ang, blip2Ang), hit2 = Math.exp(-d2 * 2.2);
      blip2.material.emissiveIntensity = 0.15 + hit2 * 1.6; blip2.visible = hit2 > 0.04;
    }
    group.position.y = Math.sin(t * 0.0012) * 0.025; // slow float
    tx += ((pointer.y * 0.12) - tx) * 0.05; ty += ((pointer.x * 0.25) - ty) * 0.05;
    const fall = 1 - sigP, ease = fall * fall * (3 - 2 * fall);
    group.rotation.x = -tx + ease * 0.85; group.rotation.z = -ty * 0.4 + ease * 0.35; group.rotation.y = ty * 0.3 + ease * 2.6; // tumbles in, settles flat
    r.render(sc, cam);
    requestAnimationFrame(loop);
  })(last);
})();

// ---------- 3D padlock at the centre of the privacy rings (modelled in Blender) ----------
(function lock() {
  const cv = document.getElementById('lock3d'); if (!cv) return;
  const sec = document.getElementById('privacy');
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  const sc = new THREE.Scene();
  sc.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  sc.environmentIntensity = 0.55;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  cam.position.set(0, 0.5, 9); cam.lookAt(0, 0.5, 0);
  const rim = new THREE.PointLight(0xff2a1f, 14, 8); rim.position.set(1.8, 1.2, -1.6); sc.add(rim);
  const fill = new THREE.PointLight(0xff2a1f, 4, 6); fill.position.set(0, 0.6, -1.4); // behind the lock, so it rims the edges instead of leaving a hot spot on the face sc.add(fill);
  const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(-3, 4, 4); sc.add(key);
  const group = new THREE.Group(); sc.add(group);
  const RED = new THREE.Color(0xff2a1f);
  let shackle = null, keyhole = null;
  const pivot = new THREE.Group(); pivot.position.set(-0.6, 0, 0); group.add(pivot); // the shackle swings round its left leg
  new GLTFLoader().load('assets/lock.glb', g => {
    const parts = [];
    g.scene.traverse(o => { if (o.isMesh) parts.push(o); });
    parts.forEach(o => {
      const n = o.name;
      if (n === 'body' || n === 'recess') o.material = new THREE.MeshPhysicalMaterial({ color: 0x070607, roughness: 0.3, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.6 });
      if (n === 'shackle' || n === 'bezel') o.material = new THREE.MeshPhysicalMaterial({ color: 0xb8b8be, roughness: 0.14, metalness: 1, envMapIntensity: 1.3 });
      if (n === 'keyhole') { o.material = new THREE.MeshBasicMaterial({ color: RED.clone() }); keyhole = o; }
      if (n === 'shackle') { shackle = o; pivot.add(o); o.position.x += 0.6; } else group.add(o);
    });
  });
  function size() { const w = cv.clientWidth, h = cv.clientHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  addEventListener('resize', size); size();
  // shockwave rings out of the lock when it snaps shut
  const waves = document.getElementById('privWaves');
  function shock() { for (let i = 0; i < 3; i++) setTimeout(() => { const w = document.createElement('i'); w.className = 'wave'; waves.appendChild(w); setTimeout(() => w.remove(), 1900); }, i * 220); }
  // dotted links from each pill to the inner red ring
  const links = document.getElementById('privLinks');
  function wire() {
    const sr = sec.getBoundingClientRect(), u = innerWidth / 1440, cx = 720 * u, cy = 430 * u, R = 142 * u;
    links.setAttribute('viewBox', '0 0 ' + sr.width + ' ' + sr.height);
    ['k1', 'k2', 'k3'].forEach((k, i) => {
      const b = sec.querySelector('.' + k).getBoundingClientRect();
      const px = (b.left + b.right) / 2 - sr.left < cx ? b.right - sr.left : b.left - sr.left, py = (b.top + b.bottom) / 2 - sr.top;
      const dx = px - cx, dy = py - cy, L = Math.hypot(dx, dy), ex = cx + dx / L * R, ey = cy + dy / L * R;
      const mx = (px + ex) / 2, my = (py + ey) / 2 - 30 * u;
      links.children[i].setAttribute('d', 'M' + px.toFixed(1) + ' ' + py.toFixed(1) + ' Q' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1));
    });
  }
  addEventListener('resize', wire); wire(); document.fonts && document.fonts.ready.then(wire);
  let tx = 0, ty = 0, close = 0, locked = false, flash = 0, jolt = 0;
  (function loop(t) {
    const rc = sec.getBoundingClientRect(), vh = innerHeight;
    if (rc.bottom > -50 && rc.top < vh + 50) {
      // 0 while the section enters, 1 once the rings sit in the middle of the screen
      const lc = rc.top + 430 * innerWidth / 1440; // the lock's centre on screen
      const target = Math.min(1, Math.max(0, (vh * 1.0 - lc) / (vh * 0.45))); // 0 as it enters at the bottom, 1 once it reaches 55 % of the screen
      close += (target - close) * 0.1;
      if (close > 0.9 && !locked) { locked = true; flash = 1; jolt = 1; sec.classList.add('locked'); shock(); }
      if (close < 0.6 && locked) { locked = false; sec.classList.remove('locked'); }
      const open = locked ? 0 : 1 - close;
      if (shackle) { pivot.position.y = open * 0.42; pivot.rotation.y = open * 1.1; }
      flash *= 0.94; jolt *= 0.88;
      if (keyhole) { const k = 0.55 + flash * 1.6 + (locked ? 0.25 + 0.15 * Math.sin(t * 0.003) : 0); keyhole.material.color.setRGB(RED.r * k, RED.g * k, RED.b * k); }
      fill.intensity = 3 + flash * 14;
      tx += ((pointer.y * 0.25) - tx) * 0.06; ty += ((pointer.x * 0.6) - ty) * 0.06;
      group.rotation.y = ty + Math.sin(t * 0.0006) * 0.18; group.rotation.x = tx;
      group.position.y = Math.sin(t * 0.0013) * 0.05 - jolt * 0.06 * Math.sin(t * 0.06);
      r.render(sc, cam);
    }
    requestAnimationFrame(loop);
  })(performance.now());
})();

// ---------- Signal: a pulse travels from beside the headline down into the Gaze card ----------
(function signal() {
  const path = document.getElementById('sigPath'), glowP = document.getElementById('sigGlow'), dot = document.getElementById('sigDot'),
        start = document.getElementById('sigStart'), card = document.querySelector('.cards .card');
  if (!path) return;
  const L = path.getTotalLength(), SEG = 160;
  glowP.style.strokeDasharray = SEG + ' ' + (L + SEG);
  // scroll-driven: the pulse travels as the page moves, like a product page that reacts to every scroll
  glowP.setAttribute('stroke-dasharray', SEG + ' ' + (L + SEG)); glowP.style.strokeDasharray = '';
  const sec = document.getElementById('senses');
  let cur = 0, target = 0, arrived = false;
  function measure() {
    const rTop = sec.getBoundingClientRect().top, vh = innerHeight, u = innerWidth / 1440;
    // 0 when the headline reaches the middle of the screen, 1 when the cards' top reaches 60 % of the screen
    const a = vh * 0.55 - 214 * u, b = vh * 0.6 - 418 * u;
    target = Math.min(1, Math.max(0, (a - rTop) / (a - b)));
  }
  addEventListener('scroll', measure, { passive: true }); addEventListener('resize', measure); measure();
  (function f() {
    cur += (target - cur) * 0.12; // eased follow so it glides rather than jumps
    const d = cur * L, pt = path.getPointAtLength(d);
    dot.setAttribute('cx', pt.x); dot.setAttribute('cy', pt.y);
    const vis = cur > 0.005 ? 1 : 0; dot.style.opacity = vis; glowP.style.opacity = 0; // red trail removed: the radar alone travels the line
    glowP.setAttribute('stroke-dashoffset', SEG - d);
    sigP = cur;
    // the radar itself rides the line down and lands in the card
    const rc = document.getElementById('radar');
    if (rc) {
      const end = { x: 264, y: 599 }, k = cur * cur * (3 - 2 * cur);
      const cx = pt.x + (end.x - 264) * k, cy = pt.y + (end.y - 418) * k;
      const u = innerWidth / 1440, s = 0.45 + 0.55 * k;
      const lead = cur < 0.005 ? { x: 1000, y: 214 } : { x: cx, y: cy };
      rc.style.transform = 'translate(' + ((lead.x - end.x) * u).toFixed(1) + 'px,' + ((lead.y - end.y) * u).toFixed(1) + 'px) scale(' + s.toFixed(3) + ')';
    }
    start.classList.toggle('fire', cur > 0.005 && cur < 0.08);
    if (cur > 0.985 && !arrived) { arrived = true; card.classList.add('ping'); }
    if (cur < 0.95 && arrived) { arrived = false; card.classList.remove('ping'); }
    requestAnimationFrame(f);
  })();
})();

// ---------- Cards: real 3D tilt and light that follow the cursor ----------
document.querySelectorAll('.cards .card').forEach(c => {
  let rx = 0, ry = 0, tx = 0, ty = 0, raf = 0, mx = 50, my = 50;
  const step = () => { rx += (tx - rx) * 0.12; ry += (ty - ry) * 0.12;
    c.style.transform = 'perspective(1200px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) translateZ(0)';
    c.style.setProperty('--mx', mx + '%'); c.style.setProperty('--my', my + '%');
    if (Math.abs(tx - rx) + Math.abs(ty - ry) > 0.01) raf = requestAnimationFrame(step); else raf = 0; };
  c.addEventListener('pointermove', e => { const b = c.getBoundingClientRect(); const x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
    tx = (0.5 - y) * 8; ty = (x - 0.5) * 10; mx = x * 100; my = y * 100; c.classList.add('lit'); if (!raf) raf = requestAnimationFrame(step); });
  c.addEventListener('pointerleave', () => { tx = 0; ty = 0; c.classList.remove('lit'); if (!raf) raf = requestAnimationFrame(step); });
});
