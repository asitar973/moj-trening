/* Rozbor tréningu: výpočty z priebehu a stránka „Pre nerdov“. Výpočty (LabM) nezávisia od stránky, dajú sa skúšať aj samostatne. */
const LabM = (() => {
  const ok = v => v != null && isFinite(v), cl = (v, a, b) => Math.max(a, Math.min(b, v)), at = (T, t) => { let a = 0, b = T.length - 1; while (a < b) { const m = a + b >> 1; if (T[m] < t) a = m + 1; else b = m; } return a; };
  /* kĺzavý priemer s oknom v sekundách, váhou je čas */
  function smooth(D, y, w) {
    if (!(w > 0)) return y; const n = y.length, o = new Array(n); let a = 0, b = 0, s = 0, k = 0;
    for (let i = 0; i < n; i++) { while (b < n && D.t[b] <= D.t[i] + w / 2) { if (ok(y[b])) { s += y[b] * D.dt[b]; k += D.dt[b]; } b++; } while (D.t[a] < D.t[i] - w / 2) { if (ok(y[a])) { s -= y[a] * D.dt[a]; k -= D.dt[a]; } a++; } o[i] = ok(y[i]) || k > w * .3 ? k > 1e-6 ? s / k : null : null; }
    return o;
  }
  /* cena behu do kopca podľa Minettiho, pomer k rovine */
  const mine = g => { g = cl(g, -.45, .45); return (((((155.4 * g - 30.4) * g - 43.3) * g + 46.3) * g + 19.5) * g + 3.6) / 3.6; };
  /* o: { k: šport, ftp, wp: W′ v J, kg, hr0: pokojový tep, hrm: najvyšší tep, fix: oprava vzdialenosti } */
  function prep(s, o = {}) {
    const t0 = s.t[0] || 0, n = s.t.length, D = { n, k: o.k, o, t: s.t.map(v => v - t0), y: {} }, Y = D.y, fix = o.fix || 1;
    D.dt = D.t.map((v, i) => i < n - 1 ? cl(D.t[i + 1] - v, 0, 30) : 0); D.dt[n - 1] = n > 1 ? cl(D.t[n - 1] - D.t[n - 2], 0, 5) : 1; D.T = D.t[n - 1] + D.dt[n - 1];
    const has = k => Array.isArray(s[k]) && s[k].some(ok), med = (y, w) => y.map((_, i) => { const q = y.slice(Math.max(0, i - w), i + w + 1).filter(ok).sort((a, b) => a - b); return q.length ? q[q.length >> 1] : null; });
    if (has('m')) { let l = 0; const m0 = s.m.find(ok) || 0; D.m = s.m.map(v => l = Math.max(l, ok(v) ? (v - m0) * fix : l)); if (D.m[n - 1] < 50) D.m = null; }
    for (const k of ['hr', 'p', 'ct', 'sk', 'hsi', 'g', 'vo', 'vr', 'sl', 'rr', 'sa', 'so', 'pc', 'tc', 'il', 'ss', 'bl', 'e']) if (has(k)) Y[k] = s[k].map(v => ok(v) ? v : null);
    if (Y.hr) Y.hr = Y.hr.map(v => v > 30 ? v : null);
    if (has('c')) Y.c = s.c.map(v => v > (o.k === 'Run' ? 40 : 15) ? v : null);
    if (has('v') && o.k !== 'Strength') Y.v = med(s.v, 1).map(v => ok(v) ? v * fix > .3 ? v * fix : o.k === 'Run' ? null : 0 : null);
    if (Y.e) { const a = Math.min(...Y.e.filter(ok)), b = Math.max(...Y.e.filter(ok)); if (b - a < 3) delete Y.e; }
    if (Y.e && D.m) { const e = smooth(D, Y.e, o.k === 'Run' ? 20 : 12); let a = 0, b = 0; const w = o.k === 'Run' ? 40 : 60; Y.gr = D.m.map((m, i) => { while (b < n - 1 && D.m[b] < m + w) b++; while (a < i && D.m[a] < m - w) a++; const d = D.m[b] - D.m[a]; return d > w * .8 && ok(e[a]) && ok(e[b]) ? cl((e[b] - e[a]) / d * 100, -35, 35) : null; }); if (!Y.gr.some(ok)) delete Y.gr; }
    if (o.k === 'Run' && Y.v && (has('gv') || Y.gr)) Y.gv = has('gv') ? med(s.gv, 2).map(v => ok(v) ? v * fix : null) : Y.v.map((v, i) => ok(v) ? v * mine((Y.gr[i] || 0) / 100) : null);
    if (Y.p) {
      if (o.kg) Y.wk = Y.p.map(v => ok(v) ? v / o.kg : null);
      if (o.k === 'Bike' && Y.c) Y.tq = Y.p.map((v, i) => ok(v) && v > 0 && Y.c[i] > 25 ? v / (Y.c[i] * Math.PI / 30) : null);
      let kj = 0; Y.kj = Y.p.map((v, i) => { const x = kj; kj += (v || 0) * D.dt[i] / 1000; return x; });
      if (o.k === 'Bike' && o.ftp) { /* zásoba nad prahom, Skibov model v tvare podľa Froncioniho */ const W = o.wp || 20000; let w = W; Y.wb = Y.p.map((v, i) => { const p = v || 0, d = D.dt[i]; w = p > o.ftp ? w - (p - o.ftp) * d : W - (W - w) * Math.exp(-(o.ftp - p) / W * d); return w / 1000; }); }
    }
    if (Y.hr && (Y.p || Y.v)) { const a = smooth(D, o.k === 'Run' ? Y.gv || Y.v : Y.p || Y.v, 60), h = smooth(D, Y.hr, 60); Y.ef = a.map((v, i) => ok(v) && v > 0 && h[i] > 60 ? (o.k === 'Run' ? v * 60 : v) / h[i] : null); }
    return D;
  }
  const mean = (D, y, a, b, z) => { let s = 0, k = 0; for (let i = a; i < b; i++) if (ok(y[i]) && (!z || y[i] > 0)) { s += y[i] * D.dt[i]; k += D.dt[i]; } return k > 0 ? s / k : null; };
  const ext = (y, a, b, f) => { let r = null; for (let i = a; i < b; i++) if (ok(y[i])) r = r == null ? y[i] : f(r, y[i]); return r; };
  /* normalizovaný výkon: 30 s priemer, štvrtá mocnina */
  function np(D, a = 0, b = D.n, y = D.y.p) { if (!y) return null; D.r30 ||= new Map(); let q = D.r30.get(y); if (!q) { const n = D.n; q = new Array(n); let j = 0, s = 0, k = 0; for (let i = 0; i < n; i++) { s += (y[i] || 0) * D.dt[i]; k += D.dt[i]; while (j < i && D.t[i] + D.dt[i] - D.t[j] - D.dt[j] >= 30) { s -= (y[j] || 0) * D.dt[j]; k -= D.dt[j]; j++; } q[i] = k ? s / k : 0; } D.r30.set(y, q); } let s = 0, k = 0; for (let i = a; i < b; i++) { if (D.t[i] - D.t[a] < 25 && b - a < D.n && D.t[b - 1] - D.t[a] > 60) continue; s += q[i] ** 4 * D.dt[i]; k += D.dt[i]; } return k ? (s / k) ** .25 : null; }
  /* všetko o výreze od vzorky a po vzorku b (bez nej) */
  function stats(D, a = 0, b = D.n) {
    const Y = D.y, o = D.o, dur = D.t[b - 1] + D.dt[b - 1] - D.t[a], r = { a, b, dur, t0: D.t[a], t1: D.t[a] + dur, av: {}, mx: {}, mn: {} }; if (!(dur > 0)) return r;
    for (const k in Y) { r.av[k] = mean(D, Y[k], a, b, k === 'c'); r.mx[k] = ext(Y[k], a, b, Math.max); r.mn[k] = ext(Y[k], a, b, Math.min); }
    if (D.m) { r.m = D.m[Math.min(D.n - 1, b)] - D.m[a]; r.v = r.m / dur; r.av.v = r.v; }
    if (Y.e) { const e = D.es ||= smooth(D, Y.e, 15); let u = 0, d = 0, l = null; for (let i = a; i < b; i++) { if (!ok(e[i])) continue; if (l == null) l = e[i]; const q = e[i] - l; if (q >= 1.5) { u += q; l = e[i]; } else if (q <= -1.5) { d -= q; l = e[i]; } } r.up = u; r.dn = d; const e0 = e.slice(a, b).find(ok), e1 = e.slice(a, b).reverse().find(ok); if (r.m > 80 && ok(e0) && ok(e1)) r.gr = (e1 - e0) / r.m * 100; if (u > 8) r.vam = (ok(e0) && e1 - e0 > 8 ? e1 - e0 : u) / dur * 3600; }
    if (Y.p) { r.p0 = mean(D, Y.p.map(v => v || 0), a, b); r.kj = r.p0 * dur / 1000; if (dur >= 60) r.np = np(D, a, b); if (r.np && r.p0) r.vi = r.np / r.p0; if (o.kg) r.wk = r.p0 / o.kg; if (o.ftp && D.k === 'Bike') { const q = r.np || r.p0; r.if = q / o.ftp; r.tss = dur * r.if ** 2 / 36; let ov = 0, z0 = 0; for (let i = a; i < b; i++) { if (Y.p[i] > o.ftp) ov += D.dt[i]; if (!(Y.p[i] > 5)) z0 += D.dt[i]; } r.ov = ov; r.z0 = z0; } }
    if (Y.hr) { const h = D.hs ||= smooth(D, Y.hr, 6); r.h0 = h[a]; r.h1 = h[b - 1]; if (o.hrm && o.hr0 && r.av.hr) { let q = 0; for (let i = a; i < b; i++) if (Y.hr[i]) { const x = cl((Y.hr[i] - o.hr0) / (o.hrm - o.hr0), 0, 1); q += D.dt[i] / 60 * x * .64 * Math.exp(1.92 * x); } r.trimp = q; } }
    const E = D.k === 'Run' ? Y.gv || Y.v : Y.p || Y.v; if (E && r.av.hr) { const e = D.k === 'Run' ? mean(D, E, a, b) * 60 : r.np || mean(D, E, a, b); r.ef = e / r.av.hr; if (dur > 600) { const m = at(D.t, (r.t0 + r.t1) / 2), f = (i, j) => { let s = 0, h = 0, k = 0; for (; i < j; i++) if (E[i] > 0 && Y.hr[i]) { s += E[i] * D.dt[i]; h += Y.hr[i] * D.dt[i]; k++; } return k > 20 ? s / h : null; }, x = f(a, m), y = f(m, b); if (x && y) r.dec = (x / y - 1) * 100; } }
    if (D.k === 'Run' && Y.wk && r.v) r.re = r.v / r.av.wk;
    return r;
  }
  /* najlepšie priemery pre každú dĺžku: [{ s, v, a: začiatok v s }] */
  const DUR = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 300, 420, 600, 900, 1200, 1800, 2700, 3600, 5400, 7200, 10800, 14400];
  function mmp(D, y, L = DUR) {
    if (!y) return []; const n = D.n, C = new Float64Array(n + 1); for (let i = 0; i < n; i++) C[i + 1] = C[i] + (y[i] || 0) * D.dt[i]; const T = D.t.concat(D.T), I = (t, j) => { while (j < n && T[j] < t) j++; if (T[j] <= t || !j) return [C[j], j]; const d = T[j] - T[j - 1]; return [C[j - 1] + (C[j] - C[j - 1]) * (d > 0 ? (t - T[j - 1]) / d : 0), j]; }, step = D.T / n;
    return L.filter(s => s <= D.T + .5 && s >= step * 1.6).map(s => { let b = -1, w = 0, j = 0; for (let i = 0; i < n; i++) { if (T[i] + s > D.T + .5) break; const q = I(Math.min(D.T, T[i] + s), j); j = Math.max(0, q[1] - 1); const v = (q[0] - C[i]) / s; if (v > b) { b = v; w = T[i]; } } return { s, v: b, a: w }; }).filter(q => q.v > 0);
  }
  const DIS = [200, 400, 800, 1000, 1609.344, 3000, 5000, 10000, 15000, 21097.5, 42195];
  function bestD(D, L = DIS) { if (!D.m) return []; const n = D.n, M = D.m; return L.filter(d => d <= M[n - 1] * 1.0005).map(d => { let b = 1e9, w = 0, j = 0; for (let i = 0; i < n; i++) { while (j < n && M[j] - M[i] < d) j++; if (j >= n) { if (M[n - 1] - M[i] < d * .9995) break; j = n - 1; } const q = M[j] - M[j - 1], e = M[j] - M[i] - d, s = D.t[j] - D.t[i] - (q > 0 && e > 0 ? e / q * (D.t[j] - D.t[j - 1]) : 0); if (s > 0 && s < b) { b = s; w = D.t[i]; } } return { d, s: b, a: w }; }).filter(q => q.s < 1e9 && q.d / q.s < 9); }
  /* kritický výkon a W′: priamka práce cez čas, 2 až 20 minút */
  function cpm(L) { const q = L.filter(x => x.s >= 120 && x.s <= 1200); if (q.length < 4) return null; const n = q.length, X = q.map(x => x.s), W = q.map(x => x.v * x.s), mx = X.reduce((a, b) => a + b) / n, my = W.reduce((a, b) => a + b) / n; let sxy = 0, sxx = 0, syy = 0; q.forEach((_, i) => { sxy += (X[i] - mx) * (W[i] - my); sxx += (X[i] - mx) ** 2; syy += (W[i] - my) ** 2; }); const cp = sxy / sxx, wp = my - cp * mx; return wp > 3000 && wp < 60000 && cp > 80 ? { cp, wp, r2: sxy * sxy / sxx / syy } : null; }
  function hist(D, y, st, a = 0, b = D.n) { const H = new Map(); let T = 0; for (let i = a; i < b; i++) if (ok(y[i])) { const k = Math.floor(y[i] / st) * st; H.set(k, (H.get(k) || 0) + D.dt[i]); T += D.dt[i]; } const K = [...H.keys()].sort((p, q) => p - q); if (!K.length) return { B: [], T }; const B = []; for (let k = K[0]; k <= K.at(-1) + 1e-6; k += st) { const q = K.find(z => Math.abs(z - k) < st / 3); B.push([+k.toFixed(4), q == null ? 0 : H.get(q)]); } return { B, T }; }
  const inZ = (D, y, Z, a = 0, b = D.n) => { const o = Z.map(() => 0); for (let i = a; i < b; i++) if (ok(y[i])) { let j = 0; while (j < Z.length - 1 && y[i] >= Z[j + 1]) j++; o[j] += D.dt[i]; } return o; };
  /* stúpania: od údolia po vrchol, klesnúť sa smie najviac o 12 m alebo pätinu nastúpaného */
  function climbs(D) {
    if (!D.y.e || !D.m) return []; const run = D.k === 'Run', e = smooth(D, D.y.e, run ? 20 : 14), M = D.m, n = D.n, L = []; let lo = 0, hi = 0; const end = () => { const h = e[hi] - e[lo]; let a = lo; const m0 = M[hi] - M[a]; while (a < hi && (e[Math.min(n - 1, a + 8)] - e[a]) / Math.max(1, M[Math.min(n - 1, a + 8)] - M[a]) < .012) a++; const m = M[hi] - M[a], q = e[hi] - e[a]; if (m0 > 0 && m >= (run ? 150 : 400) && q / m >= .025 && h >= (run ? 8 : 20)) L.push({ a, b: hi + 1, m, h: q, g: q / m * 100 }); };
    for (let i = 1; i < n; i++) { if (!ok(e[i])) continue; if (!ok(e[lo]) || e[i] < e[lo] && hi === lo) { lo = hi = i; continue; } if (e[i] >= e[hi]) hi = i; else if (e[hi] - e[i] > Math.max(run ? 4 : 10, (e[hi] - e[lo]) * .2)) { end(); lo = hi = i; } } if (hi > lo) end(); return L.sort((p, q) => q.h - p.h).slice(0, 12).sort((p, q) => p.a - q.a);
  }
  /* o koľko klesne tep za minútu po najťažšom mieste */
  function hrr(D) { const h = D.y.hr && smooth(D, D.y.hr, 6); if (!h) return null; let b = 0, w = 0; for (let i = D.T > 1200 ? at(D.t, 300) : 0; i < D.n; i++) { if (!ok(h[i])) continue; const j = at(D.t, D.t[i] + 60); if (D.t[j] - D.t[i] < 55 || !ok(h[j])) continue; const d = h[i] - h[j]; if (d > b) { b = d; w = i; } } return b > 8 ? { d: b, a: w } : null; }
  function reg(P) { const n = P.length; if (n < 20) return null; let x = 0, y = 0; for (const p of P) { x += p[0]; y += p[1]; } x /= n; y /= n; let a = 0, b = 0, c = 0; for (const p of P) { a += (p[0] - x) * (p[1] - y); b += (p[0] - x) ** 2; c += (p[1] - y) ** 2; } return b && c ? { k: a / b, q: y - a / b * x, r: a / Math.sqrt(b * c) } : null; }
  return { ok, cl, at, smooth, mine, prep, mean, np, stats, mmp, bestD, cpm, hist, inZ, climbs, hrr, reg, DUR, DIS };
})();
if (typeof module !== 'undefined') module.exports = LabM;
