// Episode: "Kenapa jalan macet padahal di depan nggak ada apa-apa?"  First episode in the 'day' look.
// Beats: hook, cause, brake, wave, ring, fix, payoff. All traffic after the hook is simulated
// (engine/lib/traffic.js), so the backward wave and the car that damps it are real model output.
import { simulate } from '/unseen-layer/engine/lib/traffic.js';
export async function build(x) {
  const { THREE, scene, camera, P, seg, ch, k, ease, back, lerp, clamp, win, label, place, layerMeter, titleChip, setTheme, timing } = x;
  setTheme('day');
  const COL = P.COL, V = (a, b, c) => new THREE.Vector3(a, b, c), S = id => seg(id).start, E = id => seg(id).end;
  camera.setViewOffset(1080, 1920, 0, 120, 1080, 1920);
  const U = 2.1;                                   // world units per simulation unit
  const ROAD = 0x2b2927, GROUND = 0xe6d8bd;

  // ---------- straight road ----------
  const road = new THREE.Group(); scene.add(road);
  const ground = P.box(260, 0.2, 420, GROUND); ground.position.y = -0.24; road.add(ground);
  const asphalt = P.box(6.4, 0.2, 420, ROAD); asphalt.position.y = -0.1; road.add(asphalt);
  for (const s of [-1, 1]) { const e = P.box(0.14, 0.02, 420, COL.ivory); e.position.set(s * 2.85, 0.015, 0); road.add(e); const c = P.box(0.5, 0.24, 420, 0xbdae94); c.position.set(s * 3.45, 0, 0); road.add(c); }
  const dash = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.02, 1.7), P.mat(COL.ivory), 100), d = new THREE.Object3D();
  for (let i = 0; i < 100; i++) { d.position.set(0, 0.015, -200 + i * 4); d.updateMatrix(); dash.setMatrixAt(i, d.matrix); } road.add(dash);
  const rnd = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  for (let i = 0; i < 70; i++) for (const s of [-1, 1]) {                                // houses and trees
    const q = i * 2 + (s > 0), z = -200 + i * 5.8 + rnd(q) * 2;
    if (rnd(q + 9) > .45) { const h = 1.2 + rnd(q + 3) * 2.2, w = 2.2 + rnd(q + 5) * 1.2, b = P.box(w, h, 2.6, [0xf7eedd, 0xcfc0a6, 0x8a8178][Math.floor(rnd(q + 1) * 3)]); b.position.set(s * (6.6 + rnd(q + 7) * 1.4), h / 2 - .14, z); road.add(b);
      const r = P.box(w + .3, .22, 2.9, rnd(q + 2) > .6 ? COL.orange : 0x5b544d); r.position.set(b.position.x, h - .03, z); road.add(r);
    } else { const c = new THREE.Mesh(new THREE.ConeGeometry(.75, 1.9, 6), P.mat(0x6f7d5c)); c.position.set(s * (5.2 + rnd(q + 7)), 1.15, z); road.add(c); const tr = P.box(.2, .5, .2, 0x5b544d); tr.position.set(c.position.x, .1, z); road.add(tr); }
  }
  const paint = i => [COL.ivory, 0xb9b1a5, 0x8d9aa0, 0xd9cdb8, 0xffffff][Math.floor(rnd(i + 40) * 5)];
  const pool = Array.from({ length: 52 }, (_, i) => { const c = P.car(paint(i)); road.add(c); return c; });
  const put = (i, px, z, brake, color) => { const c = pool[i]; c.visible = true; c.position.set(px, 0, z); c.userData.brake(brake); c.userData.paint(color ?? paint(i)); };

  // hook props: things that are NOT the cause, crossed out
  const cross = () => { const g = new THREE.Group(); for (const s of [-1, 1]) { const b = P.box(3.1, .42, .2, 0xe0301e, { emissive: 0xe0301e, ei: .5 }); b.rotation.z = s * Math.PI / 4; g.add(b); } return g; };
  const crash = new THREE.Group(); { const a = P.car(0x8d9aa0), b = P.car(COL.orange); a.position.set(-.75, 0, 0); a.rotation.y = .7; b.position.set(.75, .1, -.3); b.rotation.set(0, -1.0, .16); crash.add(a, b); crash.scale.setScalar(1.35); road.add(crash); }
  const light = new THREE.Group(); { const p = P.box(.2, 3, .2, 0x3a3836), h = P.box(.95, 2.3, .6, COL.ink); p.position.y = 1.5; h.position.y = 3.5; light.add(p, h); [0xff3b2a, 0x5a4210, 0x1d4a26].forEach((c, i) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(.29, .29, .1, 10), P.mat(c, { emissive: c, ei: i ? .1 : 1 })); l.rotation.x = Math.PI / 2; l.position.set(0, 4.2 - i * .7, .32); light.add(l); }); road.add(light); }
  const X1 = cross(), X2 = cross(); road.add(X1, X2);
  const jamPlate = P.box(6.1, .03, 1, 0xff2a1a, { transparent: true, opacity: .35, emissive: 0xff2a1a, ei: .5 }); jamPlate.position.y = .03; road.add(jamPlate);
  const gapBar = P.box(.5, .06, 1, COL.orange, { emissive: COL.orange, ei: .6 }); gapBar.position.y = .06; road.add(gapBar);
  const arrow = (color) => { const g = new THREE.Group(), b = P.box(.55, .12, 3.2, color), h = new THREE.Mesh(new THREE.CylinderGeometry(0, 1.0, 1.5, 3), P.mat(color)); h.scale.z = .15; h.rotation.x = -Math.PI / 2; h.position.z = -2.2; g.add(b, h); return g; };
  const aUp = arrow(COL.ink), aDn = arrow(COL.orange); aDn.rotation.y = Math.PI; road.add(aUp, aDn);

  // ---------- ring road (its own place, x = 400) ----------
  const RX = 400, ringG = new THREE.Group(); ringG.position.x = RX; scene.add(ringG);
  const N = 22, L = 44, R = L * U / (2 * Math.PI);
  const rGround = P.box(200, .2, 260, GROUND); rGround.position.y = -.3; ringG.add(rGround);
  const annulus = new THREE.Mesh(new THREE.RingGeometry(R - 2, R + 2, 72), P.mat(ROAD)); annulus.rotation.x = -Math.PI / 2; annulus.position.y = -.05; ringG.add(annulus);
  for (const r of [R - 1.75, R + 1.75]) { const m = new THREE.Mesh(new THREE.RingGeometry(r - .1, r + .1, 72), P.mat(COL.ivory)); m.rotation.x = -Math.PI / 2; m.position.y = -.03; ringG.add(m); }
  const rCars = Array.from({ length: N }, (_, i) => { const c = P.car(paint(i + 3)); c.scale.set(2.1, 1.7, 1.15); ringG.add(c); return c; });

  // ---------- simulations ----------
  const v0 = Math.tanh(2);
  const openRoad = simulate({ n: 50, T: 75, a: .5, kick: t => t < 2.4 ? v0 * (1 - .5 * Math.sin(Math.PI * t / 2.4)) : v0 });
  const ringSim = simulate({ n: N, ring: L, T: 170, a: 1.2, kick: t => t < .6 ? v0 * .6 : null, control: { car: 0, t: 88, k: .6, v: .7 } });
  const stopGo = t => .62 + .62 * Math.sin(t * .8 + .4);           // the lead cars drive stop-and-go
  const HERO = 5, calm = simulate({ n: 14, T: 40, a: 1.6, gap: 1.7, kick: t => Math.max(0, stopGo(t)), control: { car: HERO, t: 0, k: 1.2, v: .62 } });

  const T_ = { empty: label('empty', 'kosong', 'lbl tag hot'), b0: label('b0', 'ngerem dikit', 'lbl tag hot'), b1: label('b1', 'lebih dalam', 'lbl tag hot'), b2: label('b2', 'berhenti', 'lbl tag hot'),
    up: label('up', 'mobil', 'lbl tag'), dn: label('dn', 'macet', 'lbl tag hot'), exp: label('exp', 'tanpa hambatan', 'lbl tag'), jam: label('jam', 'macet!', 'lbl tag hot'),
    st: label('st', 'laju stabil', 'lbl tag hot'), ok: label('ok', 'lancar lagi', 'lbl tag'), gap: label('gap', 'jarak', 'lbl tag hot'), q: label('q', '?', 'lbl big') };
  T_.q.style.fontSize = '260px'; T_.q.style.color = '#E87824';
  const cam = (p, a) => { camera.position.copy(p); camera.lookAt(a); camera.updateMatrixWorld(); };
  const W = new THREE.Vector3(), LEAD = -34;                         // z of the front of the hook queue

  return function update(t) {
    Object.values(T_).forEach(e => e.style.opacity = 0);
    pool.forEach(c => c.visible = false);
    [crash, light, X1, X2, jamPlate, gapBar, aUp, aDn].forEach(o => o.visible = false);
    titleChip('<span>Macet parah,<br>depannya <em>kosong?</em></span>', win(t, -1, E('hook') + .15, .01, .2));
    const onRing = t >= S('ring') - .1 && t < S('payoff') - .1; road.visible = !onRing; ringG.visible = onRing;
    const lm = t < S('brake') - .1 ? [1, 'permukaan', .16] : t < S('wave') - .1 ? [2, 'satu rem', .36] : t < S('ring') - .1 ? [3, 'gelombang', .55] : t < S('fix') - .1 ? [4, 'percobaan', .74] : t < S('payoff') - .1 ? [5, 'peredam', .9] : [6, 'intinya', 1];
    layerMeter(...lm, win(t, S('cause'), timing.duration + 1, .2));

    if (t < S('brake') - .1) {
      // two packed lanes; the camera flies over the queue to its front, where the road is empty
      const creep = t * .9;
      for (let i = 0; i < 40; i++) { const lane = i % 2, r = Math.floor(i / 2); put(i, lane ? 1.45 : -1.45, LEAD + r * 2.35 + (lane ? .7 : 0) - creep - (r === 0 ? 0 : .12 * Math.sin(t * 5 + r)), .55 + .45 * Math.sin(t * 7 + i * 1.7), i === 28 ? COL.orange : null); }
      const f = k(t, ch('hook', 1).start + .1, ch('hook', 2).start + .1), z = lerp(-8, LEAD - 11, f) - creep * .9;
      const h = k(t, S('cause') - .1, S('cause') + .5);
      cam(V(lerp(5.5, 3.5, f) , lerp(11, 13, f), z + lerp(17, 21, f)), V(0, .5, z - 2 - h * 1.5));
      place(T_.empty, V(0, .3, LEAD - 14 - creep), win(t, ch('hook', 2).start, E('hook') + .1, .15, .15));
      const pz = z - 3, pop = (o, a, b) => { const s = back(k(t, a, a + .3, q => q)) * (1 - k(t, b - .15, b)); o.visible = s > .01; o.scale.setScalar(Math.max(.001, s * (o === crash ? 1.6 : 1.25))); o.position.set(0, 0, pz); };
      const c0 = ch('cause', 0), c1 = ch('cause', 1), c2 = ch('cause', 2);
      pop(crash, c0.start, c1.start); pop(light, c1.start, c2.start); light.position.y = -.1;
      pop(X1, c0.start + .5, c1.start); X1.position.set(0, 1.7, pz + 2); pop(X2, c1.start + .5, c2.start); X2.position.set(0, 3.4, pz + 1.5);
      place(T_.q, V(0, 2, pz), win(t, c2.start, E('cause') + .1, .15, .1));
    } else if (t < S('ring') - .1) {
      // one tap on the brake grows into a standing jam that moves backwards
      const wv = t >= S('wave') - .1, a = S('brake') - .1, b = E('brake'), c = S('wave') - .1;
      const ts = wv ? 44 + (t - c) * 5.6 : lerp(0, 43, Math.pow(clamp((t - a) / (b - a)), 1.25));
      const s = openRoad.at(ts);
      let j = 0, best = 9; for (let i = 0; i < 46; i++) if (s.v[i] < best) { best = s.v[i]; j = i; }
      s.x.forEach((p, i) => put(i, 0, -p * U, clamp(Math.max(-s.acc[i] * 7, (.35 - s.v[i]) * 3)), i === 0 ? COL.orange : null));
      if (!wv) {
        // follow the slowest car, smoothly: average over a short window
        let zz = 0; for (let q = -4; q <= 4; q++) { const u = openRoad.at(Math.max(0, ts + q * .7)); let m = 9, n = 0; for (let i = 0; i < 46; i++) if (u.v[i] < m) { m = u.v[i]; n = i; } zz += -u.x[n] * U / 9; }
        cam(V(8, 13.5, zz + 19), V(0, .4, zz + .5));
        const c = [ch('brake', 0), ch('brake', 1), ch('brake', 2)], i = t < c[1].start ? 0 : t < c[2].start ? 1 : 2;
        place([T_.b0, T_.b1, T_.b2][i], pool[i ? j : 0].position.clone().add(V(0, 2.3, 0)), win(t, c[i].start + (i ? .1 : .3), c[i].end, .12, .12));
      } else {
        const m = openRoad.at(44 + (S('ring') - c) * 2.8); let mj = 0, mb = 9; for (let i = 0; i < 46; i++) if (m.v[i] < mb) { mb = m.v[i]; mj = i; }
        const zc = -m.x[mj] * U; cam(V(3.5, 29, zc + 24), V(0, 0, zc));              // camera fixed to the road
        let lo_ = j, hi_ = j; while (lo_ > 0 && s.v[lo_ - 1] < .5) lo_--; while (hi_ < 45 && s.v[hi_ + 1] < .5) hi_++;   // the cluster around the slowest car
        const slow = s.x.slice(lo_, hi_ + 1).map(p => -p * U);
        if (slow.length) { const lo = Math.min(...slow), hi = Math.max(...slow); jamPlate.visible = true; jamPlate.position.z = (lo + hi) / 2; jamPlate.scale.z = hi - lo + 2.4;
          aDn.visible = t > ch('wave', 1).start; aDn.position.set(4.3, 2.6, (lo + hi) / 2); aDn.scale.setScalar(1.25 * back(k(t, ch('wave', 1).start, ch('wave', 1).start + .3)) + .001);
          place(T_.dn, W.set(3.9, 2.6, (lo + hi) / 2 - 3.8), win(t, ch('wave', 1).start + .15, E('wave') + .1, .15, .1)); }
        aUp.visible = true; const ay = zc + 5 - (t - c) * 2.4; aUp.position.set(-3.7, 2.6, ay); aUp.scale.setScalar(1.25 * back(k(t, S('wave'), S('wave') + .3)) + .001);
        place(T_.up, W.set(-2.9, 2.6, ay + 3.8), win(t, S('wave') + .1, E('wave') + .1, .15, .1));
      }
    } else if (onRing) {
      const fx = t >= S('fix') - .1;
      const ts = fx ? lerp(86, 150, clamp((t - S('fix') + .1) / (E('fix') - S('fix')))) : lerp(38, 86, (t - S('ring') + .1) / (S('fix') - S('ring')));
      const s = ringSim.at(ts); let j = 0; s.v.forEach((v, i) => { if (v < s.v[j]) j = i; });
      rCars.forEach((c, i) => { const a = s.x[i] / L * Math.PI * 2; c.position.set(Math.cos(a) * R, 0, -Math.sin(a) * R); c.rotation.y = a; c.userData.brake(clamp(Math.max(-s.acc[i] * 4, (.45 - s.v[i]) * 3))); c.userData.paint(i === 0 && fx ? COL.orange : paint(i + 3)); });
      const p = k(t, S('ring') - .1, E('fix')), dist = lerp(1.2, 1.1, p);
      cam(V(RX, 98 * dist, 50 * dist), V(RX, 0, 1));
      place(T_.exp, V(RX, 0, 0), win(t, S('ring') + .1, ch('ring', 2).start, .2, .15));
      place(T_.jam, V(RX, 0, 0).lerp(rCars[j].getWorldPosition(W), .55), win(t, ch('ring', 2).start, E('ring') + .1, .15, .1));
      place(T_.st, V(RX, 0, 0).lerp(rCars[0].getWorldPosition(W), .5), win(t, ch('fix', 1).start, ch('fix', 2).start, .15, .15));
      place(T_.ok, V(RX, 0, 0), win(t, ch('fix', 2).start + .5, E('fix') + .1, .2, .1));
    } else {
      // the hero car leaves a gap: the lead cars stop and go, the gap absorbs it
      const s = calm.at(6 + (t - S('payoff')) * 2.6);
      s.x.forEach((p, i) => put(i, 0, -p * U, i === HERO ? 0 : clamp(Math.max(-s.acc[i] * 3, (.3 - s.v[i]) * 3)), i === HERO ? COL.orange : null));
      const zh = -s.x[HERO] * U, zl = -s.x[HERO - 1] * U, L0 = zh - zl - 1.9;
      cam(V(8.5, 15, zh + 18), V(0, .3, zh - 2.2));
      const g = win(t, ch('payoff', 0).start + .5, timing.duration + 1, .3); gapBar.visible = g > .02; gapBar.position.set(0, .06, (zh + zl) / 2); gapBar.scale.set(1, 1, Math.max(.05, L0) * g);
      place(T_.gap, V(1.7, .6, (zh + zl) / 2), g);
    }
  };
}
