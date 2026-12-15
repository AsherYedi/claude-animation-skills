// Episode: "Bagaimana noise cancellation menghilangkan suara?"
// Beats follow narration segments: hook, surface, mic, wave, anti, cancel, limits, passive, payoff.
// Visual logic: headphone on the surface -> cutaway of the right cup (mic, chip, driver) -> dive to the
// wave layer, where noise, its inverted twin and their sum are shown as bead waves.
export async function build(x) {
  const { THREE, scene, camera, P, seg, ch, k, ease, easeOut, back, lerp, clamp, win, label, place, layerMeter, titleChip, timing } = x;
  const COL = P.COL;
  const V = (a, b, c) => new THREE.Vector3(a, b, c);
  camera.setViewOffset(1080, 1920, 0, 170, 1080, 1920); // lift content above the subtitle zone
  const S = id => seg(id).start, E = id => seg(id).end;
  const TAU = Math.PI * 2;

  // ---------- SURFACE (y = 0): headphone ----------
  const surface = new THREE.Group(); scene.add(surface);
  const stage = P.box(9.0, 0.2, 5.6, COL.ink3); stage.position.set(1.2, -0.62, 0); surface.add(stage);
  const stageEdge = P.edges(stage, COL.gray, 0.6);
  const hp = P.headphone(); surface.add(hp);
  const U = hp.userData;
  const noiseS = P.beadWave(40, COL.gray, 0.085); scene.add(noiseS);      // outside noise, travelling to the cup
  const earG = P.beadWave(22, COL.gray, 0.085); scene.add(earG);          // what reaches the ear (between the cups)
  const earO = P.beadWave(22, COL.orange, 0.085, { emissive: COL.orange, ei: .5 }); scene.add(earO);

  // ---------- WAVE LAYER (y = SY) ----------
  const SY = -12;
  const floor = P.floorGrid(60, 60); floor.position.y = SY - 1.4; scene.add(floor);
  const N = 46, X0 = -2.9, X1 = 2.9;
  const wG = P.beadWave(N, COL.gray, 0.11); scene.add(wG);                                   // noise
  const wO = P.beadWave(N, COL.orange, 0.11, { emissive: COL.orange, ei: .55 }); scene.add(wO); // anti-noise
  const wS = P.beadWave(N, COL.ivory, 0.1); scene.add(wS);                                    // sum
  const mG = P.pulse(0.2); mG.material = P.mat(COL.ivory, { emissive: COL.ivory, ei: .25 }); scene.add(mG); // markers at x = 0
  const mO = P.pulse(0.2); scene.add(mO);
  const chipW = P.box(0.5, 0.5, 0.5, COL.ivory2); chipW.position.set(-3.45, SY + 0.3, 0); scene.add(chipW);
  P.edges(chipW, COL.orange, 0.9);
  const cushionW = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.32, 6, 14), P.mat(COL.ivory2)); cushionW.rotation.y = Math.PI / 2;
  cushionW.position.set(0.2, SY + 1.2, 0); scene.add(cushionW);
  const link = P.trace([V(0, SY + 2, 0.02), V(0, SY + 0.3, 0.02)], COL.gray); scene.add(link);

  const tags = {
    noise: label('noise', 'bising', 'lbl tag'),
    quiet: label('quiet', 'di telinga: senyap', 'lbl tag hot'),
    mic: label('micT', 'mikrofon', 'lbl tag hot'),
    driver: label('drvT', 'speaker', 'lbl tag'),
    chip: label('chipT', 'chip', 'lbl tag'),
    chipW: label('chipW', 'chip', 'lbl tag hot'),
    up: label('up', 'naik', 'lbl tag'),
    down: label('down', 'turun', 'lbl tag'),
    twin: label('twin', 'kembaran terbalik', 'lbl tag hot'),
    gB: label('gB', 'bising', 'lbl tag'),
    cancel: label('cancelT', 'saling meniadakan', 'lbl tag hot'),
    ear: label('earT', 'ke telinga: jauh lebih senyap', 'lbl tag'),
    low: label('low', 'dengung rendah & stabil', 'lbl tag'),
    ok: label('ok', 'efektif', 'lbl tag hot'),
    ex1: label('ex1', 'mesin pesawat', 'lbl tag'),
    ex2: label('ex2', 'AC', 'lbl tag'),
    high: label('high', 'suara tinggi / mendadak', 'lbl tag'),
    pad: label('padT', 'bantalan', 'lbl tag hot'),
    passive: label('passT', 'diredam pasif', 'lbl tag'),
    step1: label('step1', 'bising + kebalikannya', 'lbl big'),
    step2: label('step2', '= jauh lebih senyap', 'lbl hot'),
  };

  // ---------- camera keyframes (time, position, target) ----------
  const keys = [
    [0, V(5.0, 4.4, 16.0), V(0.9, 1.3, 0)],
    [S('surface') + 0.9, V(6.6, 3.8, 13.6), V(1.2, 1.2, 0)],
    [ch('surface', 1).start + 0.2, V(6.8, 3.6, 12.8), V(1.4, 1.2, 0)],
    [S('mic') + 0.3, V(7.6, 3.4, 8.6), V(3.0, 1.3, 0)],                  // cutaway of the right cup
    [E('mic') - 0.1, V(7.2, 3.6, 7.8), V(3.3, 1.4, 0)],
    [S('wave') + 0.8, V(0.2, SY + 2.6, 15.0), V(-0.2, SY + 1.2, 0)],     // dive to the wave layer
    [E('cancel'), V(0.6, SY + 2.8, 14.6), V(-0.2, SY + 1.2, 0)],
    [E('limits'), V(-0.2, SY + 2.6, 15.0), V(-0.2, SY + 1.2, 0)],
    [S('passive') + 0.7, V(5.4, SY + 3.4, 13.4), V(0.0, SY + 1.2, 0)],   // angle on the cushion
    [E('passive') - 0.1, V(5.0, SY + 3.2, 13.0), V(0.0, SY + 1.2, 0)],
    [S('payoff') + 0.9, V(5.8, 4.6, 15.0), V(1.2, 1.3, 0)],              // back to the headphone
    [timing.duration, V(5.4, 4.4, 14.4), V(1.2, 1.3, 0)],
  ];
  const ZOOM = 1.62;
  function cam(t) {
    let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const [t0, p0, a0] = keys[i], [t1, p1, a1] = keys[i + 1];
    const f = ease((t - t0) / (t1 - t0));
    const tgt = new THREE.Vector3().lerpVectors(a0, a1, f);
    camera.position.lerpVectors(p0, p1, f).sub(tgt).multiplyScalar(ZOOM).add(tgt);
    camera.position.y += Math.sin(t * 0.6) * 0.05;
    camera.lookAt(tgt);
    camera.updateMatrixWorld();
  }
  const cA = new THREE.Color(), cB = new THREE.Color();
  const tint = (m, from, to, f) => { cA.setHex(from); cB.setHex(to); m.material.color.lerpColors(cA, cB, clamp(f)); };
  const rnd = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  return function update(t) {
    cam(t);

    // ---- title + layer meter ----
    titleChip('Kok headphone bisa <em>senyap?</em>', win(t, -1, S('surface') + 0.1, .01, .4));
    let lm = [1, 'permukaan', .12];
    if (t > ch('surface', 1).start) lm = [2, 'di dalam', .3];
    if (t > S('wave') - 0.2) lm = [3, 'gelombang', .48];
    if (t > S('anti') - 0.2) lm = [4, 'anti-bising', .66];
    if (t > S('limits') - 0.2) lm = [5, 'batasnya', .84];
    if (t > S('payoff') - 0.2) lm = [6, 'intinya', 1];
    layerMeter(lm[0], lm[1], lm[2] * k(t, S('surface'), S('surface') + 1), win(t, S('surface') + 0.1, E('payoff') + 0.2));

    // ---- SURFACE: headphone, outside noise, the ear zone ----
    const pop = back(k(t, 0.0, 0.6, x => x));
    hp.scale.setScalar(Math.max(0.001, pop));
    hp.rotation.y = Math.sin(t * 0.35) * 0.06;
    const ex = k(t, ch('surface', 1).start + 0.1, ch('surface', 1).end) * (1 - k(t, S('payoff'), S('payoff') + 0.8)); // explode right cup
    U.capR.position.x = 1.5 * ex;
    U.capR.rotation.x = 0.25 * ex;
    const micHot = win(t, S('mic') - 0.1, E('mic') + 0.2, .2, .3) * (0.6 + 0.4 * Math.sin(t * 9));
    U.mic.material.emissiveIntensity = 0.3 + 1.2 * micHot;
    U.mic.scale.setScalar(1 + 0.6 * win(t, S('mic') - 0.1, E('mic') + 0.2));
    U.cone.position.x = -0.1 + 0.03 * Math.sin(t * 24) * win(t, S('mic'), E('mic'));
    const dive = k(t, S('wave') - 0.3, S('wave') + 0.6), rise = k(t, S('payoff') - 0.1, S('payoff') + 0.8);
    const surfA = Math.max(1 - k(t, S('wave') - 0.1, S('wave') + 0.4, x => x), k(t, S('payoff') + 0.2, S('payoff') + 0.8, x => x));
    P.setOpacity(surface, surfA);
    stageEdge.material.opacity = 0.6 * surfA;
    // focus on the right cup while it is open
    const dim = 1 - 0.7 * ex;
    [U.L, ...hp.children.filter(c => c !== U.R && c !== U.L)].forEach(o => P.setOpacity(o, surfA * dim));

    // outside noise travels toward the cup (to the mic once the cup is open)
    const A0 = 0.42, K0 = 2.6, W0 = 6.0;
    const micW = U.mic.getWorldPosition(new THREE.Vector3());
    const nx0 = lerp(2.85, micW.x + 0.25, ex), ny = lerp(1.1, micW.y, ex);
    const grow = k(t, 0.2, 1.2);
    const nx1 = lerp(nx0 + 0.3, 8.5, grow);
    noiseS.userData.set(x => [ny + A0 * Math.sin(K0 * x + W0 * t) * clamp((x - nx0) * 1.6), 0.15], nx0, nx1, surfA * grow);
    // ear zone: noise reaches the ear, then the twin (orange) is added and they cancel
    const cancelH = k(t, ch('hook', 1).start + 0.2, ch('hook', 1).end - 0.2);
    const payQ = k(t, ch('payoff', 1).start - 0.1, ch('payoff', 1).start + 0.7);
    const c = Math.max(cancelH, payQ);
    const earOn = surfA * (1 - ex) * Math.max(win(t, 0.6, S('surface') + 0.5), win(t, S('payoff') + 0.5, timing.duration + 1));
    const ampE = A0 * (1 - 0.95 * c);
    earG.userData.set(x => [1.1 + ampE * Math.sin(K0 * x + W0 * t), 0.15], -1.05, 1.05, earOn);
    tint(earG, COL.gray, COL.ivory, k(c, 0.6, 1));
    const ampO = A0 * (1 - 0.95 * c) ;
    earO.userData.set(x => [1.1 - ampO * Math.sin(K0 * x + W0 * t), 0.2], -1.05, 1.05, earOn * Math.min(1, 4 * c) * (1 - k(c, 0.75, 1)));
    place(tags.noise, V(4.2, 1.85, 0.15), win(t, 0.9, ch('hook', 1).end, .3, .3));
    place(tags.quiet, V(0, 2.1, 0.2), win(t, ch('hook', 1).end - 0.5, S('surface') + 0.6, .3, .3));

    // cutaway labels
    place(tags.mic, micW.clone().add(V(0.3, 0.55, 0)), win(t, S('mic') - 0.1, E('mic') + 0.1));
    place(tags.driver, U.driver.getWorldPosition(new THREE.Vector3()).add(V(-0.1, -1.0, 0.3)), win(t, ch('surface', 1).end - 0.2, E('mic') + 0.1));
    place(tags.chip, U.chip.getWorldPosition(new THREE.Vector3()).add(V(0.05, 0.55, 0)), win(t, ch('surface', 1).end - 0.1, E('mic') + 0.1));

    // ---- WAVE LAYER ----
    const layerA = win(t, S('wave') - 0.2, S('payoff') + 0.3, .6, .6);
    P.setOpacity(floor, layerA * 0.9);
    const Y_G = SY + 2.0, Y_O = SY + 0.3, Y_M = SY + 1.2;
    // which wave are we showing
    const lowF = k(t, S('limits') - 0.1, S('limits') + 0.5);           // morph to a low, steady hum
    const hiF = k(t, S('passive') - 0.15, S('passive') + 0.35);          // then to a high, bursty sound
    const A = lerp(lerp(0.62, 0.7, lowF), 0.55, hiF);
    const Kw = lerp(lerp(2.4, 1.15, lowF), 5.2, hiF), Ww = lerp(lerp(4.2, 2.2, lowF), 13, hiF);
    const burst = x => 1 + hiF * (0.6 * Math.sin(2.3 * x + 3.1 * t) + 0.5 * Math.sin(9.7 * x - 7 * t));
    const noise = x => A * Math.sin(Kw * x + Ww * t) * burst(x);
    // merge (cancel) twice: in "cancel" and in "limits"
    const merge = Math.max(k(t, S('cancel') - 0.1, ch('cancel', 1).start + 0.3) * (1 - k(t, E('cancel'), S('limits') + 0.2)),
      k(t, ch('limits', 1).start, ch('limits', 1).end - 0.2) * (1 - k(t, E('limits') - 0.2, S('passive'))));
    const kill = Math.max(k(t, ch('cancel', 1).start + 0.1, ch('cancel', 1).end) * (1 - k(t, E('cancel'), S('limits') + 0.2)),
      k(t, ch('limits', 1).end - 0.6, ch('limits', 1).end + 0.3) * (1 - k(t, E('limits') - 0.2, S('passive'))));
    const yG = lerp(Y_G, Y_M, merge), yO = lerp(Y_O, Y_M, merge);
    // the passive beat: beads past the cushion lose most of their amplitude
    const padA = (x) => 1 - 0.72 * hiF * clamp((0.2 - x) * 2.5);
    const gOn = layerA * (1 - kill * 0.92);
    wG.userData.set(x => [yG + noise(x) * padA(x), 0], X0, X1, gOn);
    // the twin grows out of the chip during "anti"
    const reveal = k(t, S('anti') + 0.1, ch('anti', 0).end + 0.2, x => x);
    const oOn = layerA * (t > S('anti') ? 1 : 0) * (1 - kill * 0.92) * (1 - hiF);
    const oX1 = lerp(X0 + 0.01, X1, Math.max(reveal, t > S('limits') - 0.2 ? 1 : 0));
    wO.userData.set(x => [yO - noise(x), 0], X0, oX1, oOn);
    // their sum: flat line (a small residual: "jauh lebih senyap", not perfect silence)
    const sumA = layerA * kill * (1 - hiF);
    wS.userData.set(x => [Y_M + 0.06 * noise(x), 0.05], X0, X1, sumA);
    // markers at x = 0 show "naik, turun"
    const mk = win(t, ch('wave', 1).start - 0.1, E('anti') + 0.1, .3, .3) * layerA;
    mG.position.set(0, yG + noise(0), 0.12); mG.scale.setScalar(Math.max(0.001, mk));
    mO.position.set(0, yO - noise(0), 0.12); mO.scale.setScalar(Math.max(0.001, mk * k(t, ch('anti', 2).start - 0.2, ch('anti', 2).start + 0.2)));
    const pairOn = win(t, ch('anti', 2).start - 0.1, E('anti') + 0.1) * layerA;
    link.geometry.setFromPoints([mG.position, mO.position]); link.material.opacity = 0.9 * pairOn; link.visible = pairOn > 0.01;
    const upG = noise(0) > 0;
    place(tags.up, mG.position.clone().add(V(0.75, 0.15, 0)), mk * (upG ? 1 : 0.25));
    tags.up.textContent = upG ? 'naik' : 'turun';
    place(tags.down, mO.position.clone().add(V(0.75, -0.15, 0)), pairOn * (upG ? 1 : 0.25));
    tags.down.textContent = upG ? 'turun' : 'naik';
    tags.down.className = 'lbl tag hot';
    P.setOpacity(chipW, layerA * win(t, S('anti') - 0.2, E('cancel') + 0.2));
    chipW.material.emissive.setHex(COL.orange); chipW.material.emissiveIntensity = 0.5 * win(t, S('anti'), ch('anti', 0).end + 0.3) * (0.6 + 0.4 * Math.sin(t * 10));
    place(tags.chipW, chipW.position.clone().add(V(0, -0.75, 0)), win(t, S('anti') - 0.1, ch('anti', 1).end));
    place(tags.gB, V(X1 - 0.7, Y_G + 1.0, 0), win(t, S('wave') + 0.4, ch('anti', 1).end));
    place(tags.twin, V(-1.0, Y_O - 1.0, 0), win(t, ch('anti', 1).start - 0.1, E('anti')));
    place(tags.cancel, V(0, Y_M + 1.0, 0), win(t, ch('cancel', 1).start + 0.1, ch('cancel', 2).start + 0.1));
    place(tags.ear, V(0, Y_M + 1.0, 0), win(t, ch('cancel', 2).start + 0.1, E('cancel') + 0.1));
    place(tags.low, V(X1 - 1.7, Y_G + 1.05, 0), win(t, ch('limits', 1).start - 0.1, E('limits')));
    place(tags.ok, V(0, Y_M + 0.75, 0), win(t, ch('limits', 1).end - 0.2, E('limits')));
    place(tags.ex1, V(-1.7, Y_M - 0.9, 0), win(t, ch('limits', 2).start, E('limits') + 0.1));
    place(tags.ex2, V(1.4, Y_M - 0.9, 0), win(t, ch('limits', 2).start + 0.35, E('limits') + 0.1));
    // passive: the cushion
    const padIn = win(t, ch('passive', 2).start - 0.5, E('passive') + 0.2, .5, .3) * layerA;
    P.setOpacity(cushionW, padIn);
    cushionW.scale.setScalar(Math.max(0.001, back(k(t, ch('passive', 2).start - 0.5, ch('passive', 2).start + 0.2, x => x))));
    place(tags.high, V(1.3, Y_G + 0.3, 0), win(t, S('passive') + 0.2, ch('passive', 2).start + 0.2));
    place(tags.pad, V(0.2, Y_M + 1.75, 0), win(t, ch('passive', 2).start, E('passive') + 0.2));
    place(tags.passive, V(-1.9, Y_M - 0.9, 0), win(t, ch('passive', 2).start + 0.6, E('passive') + 0.2));
    // after the passive beat the noise beads sit on the middle line
    if (hiF > 0) wG.userData.set(x => [lerp(yG, Y_M, hiF) + noise(x) * padA(x), 0], X0, X1, layerA);

    // ---- PAYOFF summary ----
    U.cushionR.material.emissive.setHex(COL.orange);
    U.cushionR.material.emissiveIntensity = 0.35 * win(t, ch('payoff', 0).start + 0.4, ch('payoff', 1).start + 0.1);
    U.cushionL.material.emissive.setHex(COL.orange);
    U.cushionL.material.emissiveIntensity = U.cushionR.material.emissiveIntensity;
    const s1 = win(t, ch('payoff', 1).start - 0.1, timing.duration + 1), s2 = win(t, ch('payoff', 1).start + 0.5, timing.duration + 1);
    Object.assign(tags.step1.style, { left: '540px', top: '1180px', opacity: s1 });
    Object.assign(tags.step2.style, { left: '540px', top: '1250px', opacity: s2 });
  };
}
