// Unseen Layer engine core: renderer, brand overlays, timing, subtitles.
// An episode lives in /unseen-layer/episodes/<slug>/scene.js and exports build(ctx) -> update(t).
// Everything is computed from t, so any frame can be rendered on its own (deterministic, CPU friendly).
import * as THREE from 'three';
import * as P from './prims.js';

const q = new URLSearchParams(location.search);
const EP = q.get('ep'), PROD = q.get('prod');
const W = 1080, H = 1920;

export const C = { ink: 0x101010, ivory: 0xf5e9d4, orange: 0xe87824, gray: 0x777777, ink2: 0x1c1b19, gray2: 0x3a3836 };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = x => (x = clamp(x), x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const easeOut = x => 1 - Math.pow(1 - clamp(x), 3);
export const back = x => { x = clamp(x); const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
export const k = (t, a, b, f = ease) => f(clamp((t - a) / Math.max(1e-6, b - a)));   // 0..1 progress between a and b
export const lerp = (a, b, x) => a + (b - a) * x;
export const win = (t, a, b, fin = .35, fout = .35) => Math.min(k(t, a, a + fin), 1 - k(t, b - fout, b)); // fade in/out window

const timing = await (await fetch(`/${PROD}/timing.json`)).json();
const segMap = Object.fromEntries(timing.segments.map(s => [s.id, s]));
export const seg = id => segMap[id];
export const ch = (id, i) => segMap[id].chunks[i];

// renderer
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.setClearColor(C.ink, 1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(C.ink, 30, 70);
const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 200);
// controlled lighting: warm key, cool-ish fill kept neutral, faint rim
const hemi = new THREE.HemisphereLight(0xfff4e6, 0x141210, 0.9); scene.add(hemi);
const key = new THREE.DirectionalLight(0xfff1dc, 2.0); key.position.set(6, 12, 8); scene.add(key);
const rim = new THREE.DirectionalLight(0xe87824, 0.35); rim.position.set(-8, 4, -10); scene.add(rim);

// 'day' theme (from 2026-12-26): ivory background, charcoal objects, larger type. Call once in build().
// Same brand palette as the night look, inverted, so the video is not a dark rectangle in the feed.
export function setTheme(name) {
  if (name !== 'day') return;
  document.body.classList.add('day');
  renderer.setClearColor(C.ivory, 1);
  scene.fog = new THREE.Fog(C.ivory, 140, 320);
  hemi.color.setHex(0xffffff); hemi.groundColor.setHex(0xb9ac96); hemi.intensity = 2.0;
  key.intensity = 2.4; rim.intensity = 0;
}

// DOM labels anchored to 3D points
const labelRoot = document.getElementById('labels');
const labels = {};
export function label(id, html, cls = 'lbl') {
  if (!labels[id]) { const el = document.createElement('div'); el.className = cls; el.innerHTML = html; labelRoot.appendChild(el); labels[id] = el; }
  return labels[id];
}
const v = new THREE.Vector3();
export function place(el, pos, opacity = 1, dx = 0, dy = 0) {
  v.copy(pos).project(camera);
  el.style.left = ((v.x + 1) / 2 * W + dx) + 'px';
  el.style.top = ((1 - v.y) / 2 * H + dy) + 'px';
  el.style.opacity = v.z < 1 ? clamp(opacity) : 0;
}

// subtitles from audio-derived timings; *word* -> burnt orange emphasis
const subs = document.getElementById('subs');
const fmt = s => s.replace(/\*(.+?)\*/g, '<b>$1</b>');
let lastSub = null;
function updateSubs(t) {
  let cur = null;
  for (const s of timing.segments) for (const c of s.chunks) if (t >= c.start - 0.05 && t < c.end + 0.12) cur = c;
  if (cur !== lastSub) { subs.innerHTML = cur ? `<span class="line">${fmt(cur.show)}</span>` : ''; lastSub = cur; }
  if (cur) { const a = k(t, cur.start - 0.05, cur.start + 0.12, x => x); subs.firstChild.style.opacity = a; subs.firstChild.style.transform = `translateY(${(1 - a) * 10}px)`; }
}

// layer meter (recurring brand element) and title
const lm = document.getElementById('layer-meter');
export function layerMeter(n, name, depth, opacity = 1) {
  lm.querySelector('.lm-num').textContent = `LAPISAN ${String(n).padStart(2, '0')}`;
  lm.querySelector('.lm-name').textContent = name;
  lm.querySelector('.lm-bar i').style.width = (clamp(depth) * 100) + '%';
  lm.style.opacity = opacity;
}
const title = document.getElementById('title-chip');
export function titleChip(html, opacity) { if (title.innerHTML !== html) title.innerHTML = html; title.style.opacity = opacity; title.style.transform = `translateY(${(1 - opacity) * -16}px)`; }
const sig = document.getElementById('signature'), fade = document.getElementById('fade');
export function signature(t, a, sub) {
  const o = k(t, a, a + .5);
  fade.style.opacity = o * 0.96;
  sig.style.opacity = o;
  sig.querySelector('.sig-line').style.width = (k(t, a + .1, a + .9) * 420) + 'px';
  sig.querySelector('.sig-sub').textContent = sub;
}

const ctx = { THREE, scene, camera, renderer, C, P, timing, seg, ch, k, ease, easeOut, back, lerp, clamp, win, label, place, layerMeter, titleChip, signature, setTheme };
const mod = await import(`/unseen-layer/episodes/${EP}/scene.js`);
const update = await mod.build(ctx);
window.__scene = scene;
await document.fonts.ready;

window.DURATION = timing.duration;
window.renderAt = t => {
  update(t);
  updateSubs(t);
  renderer.render(scene, camera);
};
window.renderAt(0);
window.ready = true;
