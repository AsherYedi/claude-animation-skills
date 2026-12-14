// Episode: "Ke mana sebenarnya file yang sudah dihapus?"
// Beats follow narration segments: hook, surface, index, remains, hdd, trim, gc, secure, payoff.
// Visual logic: surface (desktop + bin) -> dive under the surface -> storage layer with a file table and blocks.
export async function build(x) {
  const { THREE, scene, camera, P, seg, ch, k, ease, easeOut, back, lerp, clamp, win, label, place, layerMeter, titleChip, signature, timing } = x;
  const COL = P.COL;
  const V = (a, b, c) => new THREE.Vector3(a, b, c);
  camera.setViewOffset(1080, 1920, 0, 170, 1080, 1920); // lift content above the subtitle zone

  // ---------- SURFACE LAYER (y = 0) ----------
  const surface = new THREE.Group(); scene.add(surface);
  const desk = P.box(8.4, 0.24, 6.2, COL.ink3); desk.position.y = -0.12; surface.add(desk);
  const deskEdge = P.edges(desk, COL.gray, 0.7);
  const card = P.fileCard(); card.position.set(-1.6, 1.55, 0.2); surface.add(card);
  const bin = P.bin(); bin.position.set(1.9, 1.0, -0.2); surface.add(bin);
  const ghost = P.ghostOf(card); ghost.scale.setScalar(0.5); ghost.visible = false; scene.add(ghost);
  const binTag = label('binTag', 'Recycle Bin · 1 item', 'lbl tag');
  const cardTag = label('cardTag', 'foto_liburan.jpg', 'lbl tag');

  // ---------- STORAGE LAYER (y = -12): HDD-style grid + file table ----------
  const SY = -12;
  const floor = P.floorGrid(60, 60); floor.position.y = SY - 0.62; scene.add(floor);
  const G1 = P.blockGrid(6, 5); G1.group.position.set(0, SY, 0.6); scene.add(G1.group);
  const PHOTO = [[1, 1], [2, 1], [3, 1], [1, 2], [2, 2], [4, 3]];
  const OTHER = [[0, 0], [1, 0], [4, 0], [5, 1], [0, 3], [1, 3], [5, 4], [3, 4], [2, 4]];
  const isIn = (L, b) => L.some(([c, r]) => c === b.userData.c && r === b.userData.r);
  const photo1 = G1.blocks.filter(b => isIn(PHOTO, b)), other1 = G1.blocks.filter(b => isIn(OTHER, b));
  G1.blocks.forEach(b => { b.userData.edge = P.edges(b, COL.orange, 0); });
  const OVER = [photo1[1], photo1[4]];                      // blocks that get overwritten on the HDD
  const arm = P.arm(); arm.position.set(-3.6, SY + 0.6, -2.4); scene.add(arm);

  const tbl = label('tbl', `<div class="hd">DAFTAR ISI</div>
    <div class="row hot" id="r1"><span>foto_liburan.jpg</span><span>6 blok</span><i class="strike"></i></div>
    <div class="row"><span>tugas.docx</span><span>5 blok</span></div>
    <div class="row"><span>lagu.mp3</span><span>4 blok</span></div>`, 'tbl');
  const row1 = tbl.querySelector('#r1'), strike = row1.querySelector('.strike');
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg'); svg.setAttribute('width', 1080); svg.setAttribute('height', 1920);
  svg.style.cssText = 'position:absolute;inset:0'; document.getElementById('labels').appendChild(svg);
  const links = photo1.map(() => { const p = document.createElementNS(svgNS, 'path'); p.setAttribute('stroke', '#E87824'); p.setAttribute('stroke-width', '3'); p.setAttribute('fill', 'none'); svg.appendChild(p); return p; });

  // ---------- SSD (x = 16) ----------
  const SX = 16;
  const pcb = P.box(7.2, 0.2, 7.4, COL.ink2); pcb.position.set(SX, SY - 0.45, -0.4); scene.add(pcb); P.edges(pcb, COL.gray, 0.5);
  const G2 = P.blockGrid(6, 5, 0.62, 0.14, COL.gray2); G2.group.position.set(SX, SY, 0.2); scene.add(G2.group);
  G2.base.visible = false;
  const photo2 = G2.blocks.filter(b => isIn(PHOTO, b)), other2 = G2.blocks.filter(b => isIn(OTHER, b));
  G2.blocks.forEach(b => { b.userData.edge = P.edges(b, COL.orange, 0); });
  const ctrl = P.box(1.8, 0.36, 0.9, COL.ivory2); ctrl.position.set(SX, SY - 0.1, -2.75); scene.add(ctrl);
  const osNode = P.box(1.4, 0.8, 0.9, COL.ivory); osNode.position.set(SX - 0.2, SY + 3.6, -3.2); scene.add(osNode);
  const tr = P.trace([osNode.position.clone().add(V(0, -0.4, 0)), V(SX - 0.2, SY + 1.4, -3.0), ctrl.position.clone().add(V(0, 0.2, 0))], COL.gray);
  scene.add(tr);
  const pulseA = P.pulse(0.2); scene.add(pulseA);
  const minis = photo2.map(() => { const p = P.pulse(0.11); scene.add(p); return p; });
  const lock = P.padlock(); lock.scale.setScalar(1.1); scene.add(lock);

  const tags = {
    present: label('present', 'data masih ada', 'lbl tag hot'),
    empty: label('empty', 'status: kosong', 'lbl tag'),
    newd: label('newd', 'data baru', 'lbl tag'),
    rec: label('rec', 'bisa dipulihkan', 'lbl tag hot'),
    os: label('os', 'sistem', 'lbl tag'),
    ctrl: label('ctrlT', 'pengontrol SSD', 'lbl tag'),
    trim: label('trimT', 'TRIM', 'lbl tag hot'),
    unused: label('unused', 'tak terpakai', 'lbl tag hot'),
    clean: label('clean', 'dibersihkan', 'lbl tag'),
    hard: label('hard', 'pemulihan: sulit', 'lbl tag'),
    sec1: label('sec1', 'hapus aman', 'lbl tag hot'),
    sec2: label('sec2', 'enkripsi', 'lbl tag hot'),
    step1: label('step1', '1 · alamat dihapus', 'lbl big'),
    step2: label('step2', '2 · isi hilang: ditimpa / dibersihkan', 'lbl'),
  };

  // ---------- camera keyframes (time, position, target) ----------
  const S = id => seg(id).start, E = id => seg(id).end;
  const keys = [
    [0, V(5.4, 6.6, 15.5), V(0.1, 1.3, 0)],
    [S('surface') + 1.0, V(4.2, 6.2, 13.2), V(0.4, 1.2, 0)],
    [S('index') - 0.3, V(3.6, 5.2, 12.2), V(0.3, 0.8, 0)],
    [S('index') + 1.0, V(4.6, SY + 8.8, 13.4), V(0, SY + 0.9, 0)],      // dive under the surface
    [S('remains') + 0.2, V(3.6, SY + 7.2, 11.0), V(0, SY + 0.2, 0.6)],
    [S('hdd') + 0.4, V(-3.2, SY + 7.6, 11.2), V(-0.2, SY + 0.2, 0.2)],
    [E('hdd') - 0.2, V(-2.0, SY + 6.8, 10.2), V(0, SY + 0.3, 0.4)],
    [S('trim') + 0.9, V(SX + 4.0, SY + 8.4, 12.4), V(SX, SY + 1.0, -0.2)],  // pan to SSD
    [E('gc'), V(SX + 3.0, SY + 7.6, 11.6), V(SX, SY + 0.8, -0.2)],
    [S('secure') + 0.6, V(SX + 4.4, SY + 6.8, 11.4), V(SX, SY + 1.2, 0.2)],
    [E('secure') + 0.1, V(SX + 3.8, SY + 6.6, 11.0), V(SX, SY + 1.2, 0.2)],
    [S('payoff') + 0.8, V(4.8, SY + 9.6, 13.4), V(0, SY + 1.6, 0)],       // back to the first grid + table
    [timing.duration, V(4.2, SY + 9.2, 12.8), V(0, SY + 1.5, 0)],
  ];
  const ZOOM = 1.62;
  function cam(t) {
    let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const [t0, p0, a0] = keys[i], [t1, p1, a1] = keys[i + 1];
    const f = ease((t - t0) / (t1 - t0));
    const tgt = new THREE.Vector3().lerpVectors(a0, a1, f);
    camera.position.lerpVectors(p0, p1, f).sub(tgt).multiplyScalar(ZOOM).add(tgt);
    camera.position.y += Math.sin(t * 0.6) * 0.05;               // slow breathing drift, not shake
    camera.lookAt(tgt);
    camera.updateMatrixWorld();
  }

  const cA = new THREE.Color(), cB = new THREE.Color();
  function paint(m, from, to, f, emissive = 0x000000, ei = 0) {
    cA.setHex(from); cB.setHex(to); m.material.color.lerpColors(cA, cB, clamp(f));
    m.material.emissive.setHex(emissive); m.material.emissiveIntensity = ei;
  }
  const rnd = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  return function update(t) {
    cam(t);
    const hook = seg('hook'), sur = seg('surface');

    // ---- title + layer meter ----
    titleChip('Ke mana file yang <em>dihapus?</em>', win(t, -1, S('surface') + 0.1, .01, .4));
    let lm = [1, 'permukaan', .12];
    if (t > S('index') - 0.2) lm = [2, 'daftar isi', .35];
    if (t > S('hdd') - 0.2) lm = [3, 'hard disk', .55];
    if (t > S('trim') - 0.2) lm = [4, 'SSD', .72];
    if (t > S('secure') - 0.2) lm = [5, 'hapus aman', .88];
    if (t > S('payoff') - 0.2) lm = [6, 'intinya', 1];
    layerMeter(lm[0], lm[1], lm[2] * k(t, S('surface'), S('surface') + 1), win(t, S('surface') + 0.1, E('payoff') + 0.2));

    // ---- HOOK: card appears, gets thrown in the bin; x-ray shows it is still there ----
    const pop = back(k(t, 0.0, 0.55, x => x));
    const throwF = k(t, ch('hook', 0).end - 0.35, ch('hook', 0).end + 0.55);
    const cp = V(lerp(-1.6, 1.9, throwF), 1.55 + Math.sin(throwF * Math.PI) * 2.2 - throwF * 0.4, lerp(0.2, -0.2, throwF));
    card.position.copy(cp);
    card.rotation.set(0, lerp(0.35, 0, throwF) + Math.sin(t * 1.3) * 0.04 * (1 - throwF), -throwF * 2.4);
    card.scale.setScalar(Math.max(0.001, pop * lerp(1, 0.5, throwF)));
    P.setOpacity(card, 1 - k(t, ch('hook', 0).end + 0.35, ch('hook', 0).end + 0.6, x => x));
    const lidOpen = Math.min(k(t, ch('hook', 0).end - 0.5, ch('hook', 0).end - 0.1), 1 - k(t, ch('hook', 0).end + 0.55, ch('hook', 0).end + 0.85));
    bin.userData.lid.rotation.x = -1.1 * lidOpen; bin.userData.lid.position.z = -0.5 * lidOpen;
    place(cardTag, card.position.clone().add(V(0, 2.0, 0)), win(t, 0.3, ch('hook', 0).end - 0.2, .25, .2));
    // x-ray: bin turns translucent, orange ghost of the card is visible inside
    const xray = Math.min(k(t, ch('hook', 1).start + 0.35, ch('hook', 1).start + 0.9), 1 - k(t, ch('surface', 0).start + 0.4, ch('surface', 1).start + 0.2));
    // emptying the bin: the ghost sinks through the desk (it is not destroyed, only out of sight)
    const sink = k(t, ch('surface', 0).start + 0.5, ch('surface', 1).end, easeOut);
    ghost.visible = xray > 0.01 || (sink > 0 && sink < 1);
    ghost.position.set(1.9, lerp(0.95, -4.5, sink), -0.2);
    ghost.rotation.set(0, t * 0.4, 0);
    ghost.material.opacity = Math.max(xray, 1 - sink) * (sink > 0 ? 1 - sink * 0.7 : 1);
    const emptied = t > ch('surface', 0).start + 0.5;
    const binTxt = emptied ? 'Recycle Bin · kosong' : 'Recycle Bin · 1 item';
    if (binTag.textContent !== binTxt) binTag.textContent = binTxt;
    binTag.className = emptied ? 'lbl tag hot' : 'lbl tag';
    place(binTag, bin.position.clone().add(V(0, 2.3, 0)), win(t, hook.end - 0.4, S('index') - 0.1, .3, .3));
    // desk fades as we dive below it
    const dive = k(t, S('index') - 0.3, S('index') + 0.9);
    const surfA = 1 - k(t, S('index') + 0.1, S('index') + 0.8, x => x);
    P.setOpacity(surface, surfA);
    bin.traverse(o => { if (o.material) { o.material.transparent = true; o.material.opacity = surfA * (1 - 0.75 * xray); o.material.depthWrite = xray < .5; } });
    card.visible = card.visible && throwF < 0.999;
    deskEdge.material.opacity = 0.7 * (1 - dive);

    // ---- STORAGE GRID 1 (index, remains, hdd, payoff) ----
    const linkOn = k(t, S('index') + 0.6, S('index') + 1.3);
    const unlink = k(t, ch('index', 0).end - 0.6, ch('index', 0).end + 0.1);
    const hddOn = t > S('hdd') - 0.1 && t < S('trim') + 0.5;
    const payOn = t > S('payoff') - 0.5;
    const vanish = k(t, ch('payoff', 2).start, ch('payoff', 3).end - 0.3);
    for (const b of G1.blocks) {
      b.position.copy(b.userData.base); b.rotation.set(0, 0, 0); b.scale.set(1, 1, 1);
      b.userData.edge.material.opacity = 0;
      if (isIn(OTHER, b)) paint(b, COL.ivory2, COL.ivory2, 1);
      else if (!isIn(PHOTO, b)) paint(b, COL.gray2, COL.gray2, 1);
    }
    photo1.forEach((b, i) => {
      // linked (orange) -> unlinked but present (ivory) -> marked free
      const hot = linkOn * (1 - unlink);
      paint(b, COL.ivory, COL.orange, hot, COL.orange, 0.35 * hot);
      const present = k(t, S('remains'), S('remains') + 0.4) * (1 - k(t, ch('remains', 1).start, ch('remains', 1).start + 0.4));
      b.userData.edge.material.opacity = present;
      if (t > ch('remains', 1).start) { b.position.y -= 0.08 * k(t, ch('remains', 1).start, ch('remains', 1).start + 0.4); b.userData.edge.material.color.setHex(COL.gray); b.userData.edge.material.opacity = Math.max(present, 0.9 * (1 - k(t, S('trim'), S('trim') + .3))); }
      else b.userData.edge.material.color.setHex(COL.orange);
      if (hddOn) {
        if (OVER.includes(b)) {
          const at = ch('hdd', 1).start + (b === OVER[0] ? 0.1 : 0.7);
          const f = k(t, at, at + 0.5);
          b.rotation.x = Math.PI * f; paint(b, COL.ivory, COL.gray, f);
          b.userData.edge.material.opacity *= 1 - f;
        } else {
          const lift = k(t, ch('hdd', 2).start + i * 0.08, ch('hdd', 2).start + 0.6 + i * 0.08) * (1 - k(t, E('hdd') + 0.1, S('trim') + 0.4));
          b.position.y += 0.7 * lift; paint(b, COL.ivory, COL.orange, lift, COL.orange, 0.4 * lift);
          if (lift > 0.01) { b.userData.edge.material.color.setHex(COL.orange); b.userData.edge.material.opacity = lift; }
        }
      }
      if (payOn) {
        paint(b, COL.ivory, COL.ink3, vanish, 0, 0);
        b.scale.y = Math.max(0.05, 1 - vanish * 0.95);
        b.userData.edge.material.color.setHex(COL.orange);
        b.userData.edge.material.opacity = 1 - vanish;
      }
    });
    // HDD arm sweeps, then writes over two blocks
    const armIn = win(t, S('hdd'), S('trim') + 0.3, .4, .4);
    P.setOpacity(arm, armIn);
    const w0 = k(t, ch('hdd', 1).start - 0.3, ch('hdd', 1).start + 0.3), w1 = k(t, ch('hdd', 1).start + 0.4, ch('hdd', 1).start + 0.9);
    arm.rotation.y = lerp(lerp(0.1 + Math.sin(t * 1.5) * 0.15, -0.38, w0), -0.58, w1);
    // table + links
    const tblO = Math.max(win(t, S('index') + 0.3, ch('remains', 0).start + 0.1, .4, .3), win(t, S('payoff') + 0.2, E('payoff') + 0.3, .4, .3));
    tbl.style.left = '540px'; tbl.style.top = '520px'; tbl.style.opacity = tblO;
    strike.style.width = (Math.max(k(t, ch('index', 0).end - 0.7, ch('index', 0).end), payOn ? 1 : 0) * 96) + '%';
    row1.style.opacity = 1 - 0.55 * k(t, ch('index', 1).start, ch('index', 1).start + 0.4) * (payOn ? 0 : 1);
    row1.className = t < ch('index', 0).end ? 'row hot' : 'row';
    const rr = row1.getBoundingClientRect();
    links.forEach((p, i) => {
      const v = photo1[i].getWorldPosition(new THREE.Vector3()).add(V(0, 0.18, 0)).project(camera);
      const x2 = (v.x + 1) / 2 * 1080, y2 = (1 - v.y) / 2 * 1920 - 170 * 0 ;
      const x1 = rr.right - 30, y1 = rr.top + rr.height / 2;
      const grow = linkOn * (1 - unlink);
      const xe = lerp(x1, x2, grow), ye = lerp(y1, y2, grow);
      p.setAttribute('d', `M${x1},${y1} C${x1 + 60},${y1} ${xe},${(y1 + ye) / 2} ${xe},${ye}`);
      p.setAttribute('opacity', grow > 0.02 && tblO > 0.1 ? 0.9 * tblO : 0);
    });
    const pc = V(-0.4, SY + 1.4, 0.2);
    place(tags.present, pc, win(t, S('remains') + 0.15, ch('remains', 1).start + 0.1, .3, .25), 0, -40);
    place(tags.empty, pc, win(t, ch('remains', 1).start + 0.15, E('remains') + 0.3, .3, .3), 0, -40);
    place(tags.newd, OVER[0].getWorldPosition(new THREE.Vector3()).add(V(0.4, 1.0, 0)), win(t, ch('hdd', 1).start + 0.6, ch('hdd', 2).start + 0.3));
    place(tags.rec, V(-0.4, SY + 2.2, 0.4), win(t, ch('hdd', 2).start + 0.6, E('hdd') + 0.3));

    // ---- SSD ----
    const ssdT = t > S('trim') - 1;
    const tStart = ch('trim', 1).start, tArrive = ch('trim', 2).end - 0.2;
    P.setDraw(tr, k(t, tStart - 0.2, tStart + 0.3, x => x));
    const osA = win(t, S('trim'), E('gc') + 0.2, .4, .5); P.setOpacity(osNode, osA); tr.material.opacity = osA;
    const along = k(t, tStart + 0.1, tArrive);
    const pts = [osNode.position.clone().add(V(0, -0.4, 0)), V(SX - 0.2, SY + 1.4, -3.0), ctrl.position.clone().add(V(0, 0.2, 0))];
    pulseA.visible = ssdT && along > 0 && along < 1;
    pulseA.position.copy(along < 0.6 ? pts[0].clone().lerp(pts[1], along / 0.6) : pts[1].clone().lerp(pts[2], (along - 0.6) / 0.4));
    const ctrlHot = k(t, tArrive, tArrive + 0.2) * (1 - k(t, E('gc') - 0.5, E('gc')));
    paint(ctrl, COL.ivory2, COL.orange, ctrlHot, COL.orange, 0.5 * ctrlHot);
    const sc = seg('secure');
    photo2.forEach((b, i) => {
      b.position.copy(b.userData.base); b.scale.set(1, 1, 1); b.rotation.set(0, 0, 0);
      const markAt = ch('trim', 3).start + i * 0.12;
      const mark = k(t, markAt, markAt + 0.3);
      const m = minis[i];
      const fly = k(t, markAt - 0.45, markAt);
      m.visible = fly > 0 && fly < 1;
      m.position.lerpVectors(ctrl.position, b.getWorldPosition(new THREE.Vector3()).add(V(0, 0.3, 0)), fly);
      m.position.y += Math.sin(fly * Math.PI) * 1.2;
      const wipeAt = ch('gc', 0).start + 0.1 + i * 0.16;
      const wipe = k(t, wipeAt, wipeAt + 0.35);
      paint(b, COL.ivory, COL.orange, mark * (1 - wipe), COL.orange, 0.45 * mark * (1 - wipe));
      if (wipe > 0) paint(b, wipe < 1 ? COL.orange : COL.ink3, COL.ink3, wipe);
      b.scale.y = Math.max(0.06, 1 - 0.94 * wipe);
      b.userData.edge.material.opacity = Math.max(mark * (1 - wipe), wipe * 0.35);
      b.userData.edge.material.color.setHex(wipe > 0.5 ? COL.gray : COL.orange);
    });
    other2.forEach(b => { b.position.copy(b.userData.base); b.scale.set(1, 1, 1); paint(b, COL.ivory2, COL.ivory2, 1); });
    G2.blocks.forEach(b => { if (!isIn(PHOTO, b) && !isIn(OTHER, b)) { b.position.copy(b.userData.base); b.scale.set(1, 1, 1); paint(b, COL.gray2, COL.gray2, 1); } });
    // secure erase / encryption: every block becomes unreadable noise, padlock closes
    const scr = k(t, ch('secure', 1).start, ch('secure', 1).start + 0.8);
    if (scr > 0) G2.blocks.forEach((b, i) => {
      const r = rnd(i + Math.floor(t * 6) * 0.0);
      b.scale.y = lerp(b.scale.y, 0.3 + r * 1.4, scr);
      paint(b, b.material.color.getHex(), r > 0.5 ? COL.gray : COL.gray2, scr);
      b.userData.edge.material.opacity = 0;
      b.rotation.y = scr * (r - 0.5) * 0.6;
    });
    const lockIn = k(t, sc.start + 0.1, sc.start + 0.8, easeOut);
    P.setOpacity(lock, win(t, sc.start, S('payoff') + 0.2, .3, .4));
    lock.position.set(SX, SY + lerp(6, 2.6, lockIn), 1.0);
    lock.rotation.y = 0.35;
    const shut = k(t, ch('secure', 1).start + 0.2, ch('secure', 1).start + 0.6);
    lock.userData.shackle.forEach(s => { s.position.y = 0.65 + 0.45 * (1 - shut) + (s.geometry.type === 'TorusGeometry' ? 0 : 0); });
    place(tags.os, osNode.position.clone().add(V(1.9, 0.1, 0)), win(t, ch('trim', 1).start - 0.3, E('gc')));
    place(tags.ctrl, ctrl.position.clone().add(V(2.3, 0.1, 0)), win(t, ch('trim', 1).start, E('gc')));
    place(tags.trim, pulseA.position.clone().add(V(0.9, 0.5, 0)), pulseA.visible ? 1 : 0);
    place(tags.unused, V(SX - 0.6, SY + 1.8, 0.2), win(t, ch('trim', 3).start + 0.4, ch('gc', 0).start + 0.2));
    place(tags.clean, V(SX - 0.6, SY + 1.8, 0.2), win(t, ch('gc', 0).start + 0.4, ch('gc', 1).start + 0.2));
    place(tags.hard, V(SX - 0.6, SY + 1.8, 0.2), win(t, ch('gc', 1).start + 0.2, E('gc') + 0.3));
    place(tags.sec1, V(SX - 0.9, SY + 1.0, 3.4), win(t, ch('secure', 1).start + 0.3, E('secure') + 0.3));
    place(tags.sec2, V(SX + 1.9, SY + 1.0, 3.4), win(t, ch('secure', 1).start + 0.9, E('secure') + 0.3));

    // ---- PAYOFF summary ----
    const s1 = win(t, ch('payoff', 1).start - 0.1, E('payoff') + 0.3), s2 = win(t, ch('payoff', 3).start - 0.1, E('payoff') + 0.3);
    Object.assign(tags.step1.style, { left: '540px', top: '1180px', opacity: s1 });
    Object.assign(tags.step2.style, { left: '540px', top: '1250px', opacity: s2 });
    tags.step2.className = 'lbl hot';

    signature(t, E('payoff') + 0.2, 'membuat yang tak terlihat, terlihat');
  };
}
