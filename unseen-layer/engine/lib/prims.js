// Reusable low-poly building blocks in the Unseen Layer palette.
// Flat shading + few segments = the retro low-poly look, and it renders fast on CPU (SwiftShader).
import * as THREE from 'three';

export const COL = { ink: 0x101010, ink2: 0x1c1b19, ink3: 0x2a2826, ivory: 0xf5e9d4, ivory2: 0xd9cdb8, orange: 0xe87824, gray: 0x777777, gray2: 0x4a4744 };

export function mat(color, o = {}) {
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: o.rough ?? .82, metalness: 0,
    emissive: o.emissive ?? 0x000000, emissiveIntensity: o.ei ?? 1, transparent: o.transparent ?? false, opacity: o.opacity ?? 1 });
}
export function box(w, h, d, color, o) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, o)); }
export function edges(mesh, color = COL.orange, opacity = 1) {
  const l = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 20), new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
  mesh.add(l); return l;
}
// set opacity on a whole group (materials must be per-mesh; prims below create their own)
export function setOpacity(obj, a) {
  obj.traverse(o => { if (o.material) { o.material.transparent = a < 1; o.material.opacity = a; o.material.depthWrite = a > .5; } });
  obj.visible = a > 0.003;
}

// A document card with a folded corner: the recurring "file" object
export function fileCard(accent = COL.orange) {
  const g = new THREE.Group();
  const w = 2.2, h = 2.8, f = 0.6;
  const s = new THREE.Shape();
  s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2 - f); s.lineTo(w / 2 - f, h / 2); s.lineTo(-w / 2, h / 2); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false }); geo.translate(0, 0, -0.08);
  const body = new THREE.Mesh(geo, mat(COL.ivory)); g.add(body);
  const fold = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(w / 2 - f, h / 2, 0.09), new THREE.Vector3(w / 2, h / 2 - f, 0.09), new THREE.Vector3(w / 2 - f, h / 2 - f, 0.09)]), mat(COL.ivory2));
  fold.geometry.computeVertexNormals(); fold.material.side = THREE.DoubleSide; g.add(fold);
  // "image" area + text lines
  const img = box(1.6, 1.05, 0.04, accent); img.position.set(-0.05, 0.25, 0.1); g.add(img);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(0.17, 7), mat(COL.ivory)); sun.position.set(0.38, 0.5, 0.13); g.add(sun);
  const hill = new THREE.Mesh(new THREE.CircleGeometry(0.6, 3), mat(COL.ink3)); hill.position.set(-0.3, -0.05, 0.125); hill.rotation.z = Math.PI / 2; hill.scale.y = 0.6; g.add(hill);
  for (let i = 0; i < 3; i++) { const l = box(i === 2 ? 0.9 : 1.6, 0.1, 0.03, COL.gray); l.position.set(i === 2 ? -0.4 : -0.05, -0.62 - i * 0.24, 0.1); g.add(l); }
  g.userData.body = body;
  return g;
}
export function ghostOf(cardGroup, color = COL.orange) {
  const geo = cardGroup.userData.body.geometry;
  return new THREE.LineSegments(new THREE.EdgesGeometry(geo, 10), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1 }));
}

// low-poly bin (8 sides) with a lid
export function bin() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.8, 2.0, 8, 1, true), mat(COL.gray2)); b.material.side = THREE.DoubleSide; g.add(b);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.8, 8), mat(COL.ink3)); bottom.rotation.x = -Math.PI / 2; bottom.position.y = -0.99; g.add(bottom);
  for (let i = 0; i < 8; i++) { const r = box(0.06, 1.7, 0.06, COL.ivory2); const a = i / 8 * Math.PI * 2 + Math.PI / 8; r.position.set(Math.sin(a) * 0.94, 0, Math.cos(a) * 0.94); r.rotation.z = 0; r.lookAt(0, 0, 0); r.rotation.x = 0.12; g.add(r); }
  const lid = new THREE.Group();
  const lp = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.14, 8), mat(COL.ivory)); lid.add(lp);
  const h = box(0.6, 0.14, 0.18, COL.ivory2); h.position.y = 0.14; lid.add(h);
  lid.position.y = 1.08; g.add(lid);
  g.userData.lid = lid;
  return g;
}

// grid of storage blocks; returns {group, blocks[], at(c,r)}
export function blockGrid(cols, rows, size = 0.62, gap = 0.14, color = COL.gray2) {
  const group = new THREE.Group(), blocks = [];
  const stepX = size + gap, ox = -(cols - 1) * stepX / 2, oz = -(rows - 1) * stepX / 2;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const m = box(size, size * 0.5, size, color);
    m.position.set(ox + c * stepX, 0, oz + r * stepX);
    m.userData = { c, r, base: m.position.clone() };
    group.add(m); blocks.push(m);
  }
  const base = box(cols * stepX + 0.5, 0.18, rows * stepX + 0.5, COL.ink3); base.position.y = -size * 0.25 - 0.1; group.add(base);
  return { group, blocks, at: (c, r) => blocks[r * cols + c], base };
}

export function floorGrid(size = 40, div = 40) {
  const g = new THREE.GridHelper(size, div, 0x2e2c29, 0x211f1d); g.material.transparent = true; g.material.opacity = .9; return g;
}

export function padlock() {
  const g = new THREE.Group();
  const body = box(1.6, 1.3, 0.6, COL.ivory); g.add(body);
  const hole = box(0.22, 0.42, 0.62, COL.ink); hole.position.y = -0.05; g.add(hole);
  const sh = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.13, 5, 9, Math.PI), mat(COL.orange, { emissive: COL.orange, ei: .25 }));
  sh.position.y = 0.65; g.add(sh);
  const legL = box(0.26, 0.3, 0.26, COL.orange); legL.position.set(-0.55, 0.65, 0); g.add(legL);
  const legR = legL.clone(); legR.position.x = 0.55; g.add(legR);
  g.userData.shackle = [sh, legL, legR];
  return g;
}

// a glowing travelling pulse (signals, commands)
export function pulse(r = 0.16) { return new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat(COL.orange, { emissive: COL.orange, ei: 1 })); }

// polyline "trace" with a draw-on progress
export function trace(points, color = COL.gray) {
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true }));
  line.userData.n = points.length;
  return line;
}
export function setDraw(line, x) { line.geometry.setDrawRange(0, Math.max(0, Math.ceil(line.userData.n * Math.min(1, x)))); }

// drive arm for the hard-disk beat
export function arm() {
  const g = new THREE.Group();
  const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.5, 8), mat(COL.ivory2)); g.add(pivot);
  const a = box(3.4, 0.12, 0.32, COL.ivory); a.position.set(1.7, 0.18, 0); g.add(a);
  const head = box(0.34, 0.3, 0.34, COL.orange, { emissive: COL.orange, ei: .4 }); head.position.set(3.4, 0.02, 0); g.add(head);
  g.userData.head = head;
  return g;
}
