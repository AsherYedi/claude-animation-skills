// Car-following simulation (optimal velocity model, Bando et al. 1995): every car steers its speed
// toward one that suits the gap ahead, with a lag. Dense traffic is then unstable and jams grow on
// their own. Units: gap 2 = dense free flow. Precomputed once, sampled at any time (deterministic).
const V = h => Math.tanh(h - 2) + Math.tanh(2);
export function simulate({ n, ring = 0, gap = 2, T, dt = 0.02, a = 1, kick = null, control = null, safe = true }) {
  // x[0] leads on an open road; on a ring car i follows car i-1 and car 0 follows car n-1
  let x = Array.from({ length: n }, (_, i) => -i * gap), v = Array(n).fill(V(gap));
  const frames = [];
  for (let s = 0; s * dt <= T; s++) {
    const t = s * dt;
    const h = x.map((xi, i) => i ? x[i - 1] - xi : (ring ? x[n - 1] + ring - xi : Infinity));
    const acc = x.map((_, i) => {
      if (control && i === control.car && t > control.t) return Math.min(control.k * (control.v - v[i]), 2 * (V(h[i] + 0.4) - v[i]));
      if (i === 0 && !ring) return 0;
      return a * (V(h[i]) - v[i]);
    });
    frames.push({ x: x.slice(), v: v.slice(), acc });
    // safety rule: never drive into the car ahead (0.8 = one car length plus a little)
    v = v.map((vi, i) => Math.max(0, Math.min(vi + acc[i] * dt, safe ? Math.max(0, (h[i] - 0.8) / 0.6) : Infinity)));
    if (kick) { const q = kick(t); if (q != null) v[kick.car ?? 0] = q; }
    x = x.map((xi, i) => xi + v[i] * dt);
  }
  return { n, at(t) {
    const f = Math.min(frames.length - 1.001, Math.max(0, t / dt)), i = Math.floor(f), u = f - i, A = frames[i], B = frames[i + 1];
    return { x: A.x.map((p, j) => p + (B.x[j] - p) * u), v: A.v, acc: A.acc };
  } };
}
