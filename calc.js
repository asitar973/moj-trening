/* Výpočty appky. Bez DOM, aby sa dali testovať. */
const Calc = (() => {
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, D = s => new Date(s + 'T12:00'), plus = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); }, diff = (a, b) => Math.round((D(b) - D(a)) / 864e5), mon = s => plus(s, -((D(s).getDay() + 6) % 7));
  const mean = a => a.length ? a.reduce((p, q) => p + q, 0) / a.length : null, sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); }, cl = (x, a = 0, b = 100) => Math.max(a, Math.min(b, x));
  const base = (H, i, k, n = 28) => { const a = H.slice(Math.max(0, i - n), i).map(r => r[k]).filter(v => v != null); return a.length > 9 ? { m: mean(a), s: sd(a), n: a.length } : null; };
  /* Pripravenosť 0 až 100, bežný stav je 75. Vlastný odhad, nie hodnota z Garminu. */
  function ready(X, d) {
    const H = X.health, i = H.findIndex(r => r.d === d); if (i < 0) return null; const h = H[i], f = [], b1 = base(H, i, 'hrv'), b2 = base(H, i, 'rhr');
    if (h.hrv && b1) { const l = H.slice(Math.max(0, i - 28), i).map(r => r.hrv).filter(Boolean).map(Math.log), m = mean(l), z = (Math.log(h.hrv) - m) / Math.max(.05, sd(l)); f.push({ k: 'HRV', v: `${h.hrv} ms`, b: `bežne ${Math.round(Math.exp(m))}`, p: cl(75 + 15 * z), w: .35 }); }
    if (h.rhr && b2) f.push({ k: 'Pokojový tep', v: `${h.rhr}`, b: `bežne ${Math.round(b2.m)}`, p: cl(75 - 15 * (h.rhr - b2.m) / Math.max(1, b2.s)), w: .2 });
    if (h.s) { const n = (h.need || 480) * 60, q = cl(h.s / n * 100); f.push({ k: 'Spánok', v: dur(h.s / 3600), b: `potreba ${dur(n / 3600)}`, p: h.score ? (q + h.score) / 2 : q, w: .25 }); }
    const at = n => X.load.find(r => r.d === plus(d, -n)), L = at(1), L2 = at(2); if (L && L2) { const c = Math.max(1, L.ctl), a = (L.atl / c + (L.tss + L2.tss) / 2 / c) / 2; f.push({ k: 'Záťaž za 2 dni', v: `${Math.round(L.tss + L2.tss)} TSS`, b: `kondícia ${Math.round(L.ctl)}`, p: cl(75 + (1 - a) * 110, 10, 95), w: .2 }); }
    if (f.length < 3) return null; const W = f.reduce((s, x) => s + x.w, 0); return { p: Math.round(f.reduce((s, x) => s + x.p * x.w, 0) / W), f, g: h.gr };
  }
  const dur = h => { if (h == null || !isFinite(h)) return '–'; const m = Math.round(h * 60); return m < 60 ? m + ' min' : m % 60 ? `${m / 60 | 0} h ${String(m % 60).padStart(2, '0')}` : `${m / 60} h`; };
  const mmss = q => { if (q == null || !isFinite(q)) return '–'; const s = Math.round(q), h = s / 3600 | 0, m = (s % 3600) / 60 | 0, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
  /* Predpoveď CTL a ATL z naplánovaného TSS, rovnaký vzorec ako TrainingPeaks (42 a 7 dní). Skutočné dni berie z TP. */
  function forecast(X, today, to) {
    const past = X.load.filter(r => r.d < today), l = past.at(-1); if (!l) return []; let c = l.ctl, a = l.atl; const o = [];
    for (let d = plus(l.d, 1); d <= to; d = plus(d, 1)) { const t = X.workouts.filter(w => w.d === d).reduce((s, w) => s + (w.done ? w.at || 0 : d < today ? 0 : w.pt || 0), 0), tsb = c - a; c += (t - c) / 42; a += (t - a) / 7; o.push({ d, tss: t, ctl: c, atl: a, tsb }); } return o;
  }
  const debt = (X, n = 14) => X.health.slice(-n).reduce((s, r) => r.s ? s + ((r.need || 480) / 60 - r.s / 3600) : s, 0);
  const week = (X, a) => { const W = X.workouts.filter(w => w.d >= a && w.d <= plus(a, 6)), S = f => W.reduce((s, w) => s + (f(w) || 0), 0); return { W, dh: S(w => w.done && w.ad), ph: S(w => w.pd), dt: S(w => w.done && w.at), pt: S(w => w.pt) }; };
  const KT = { Run: /running|trail/, Bike: /ride|cycling|biking/, Swim: /swim/, Strength: /strength/ };
  /* aktivita z hodiniek k tréningu z TP: rovnaký deň a šport, najbližšie trvanie */
  const actOf = (X, w) => w.done && KT[w.sp] ? X.acts.filter(a => a.d === w.d && KT[w.sp].test(a.k)).sort((a, b) => Math.abs(a.s - (w.ad || 0) * 3600) - Math.abs(b.s - (w.ad || 0) * 3600))[0] || null : null;
  /* zhoda s plánom podľa TSS, inak podľa času: zelená 80 až 120 %, žltá 50 až 150 % */
  const comp = (w, today) => { if (w.sp === 'DayOff') return 'off'; if (!w.done) return w.d < today ? 'miss' : 'plan'; const r = w.pt > 1 && w.at ? w.at / w.pt : w.pd && w.ad ? w.ad / w.pd : null; return r == null ? 'extra' : r >= .8 && r <= 1.2 ? 'ok' : r >= .5 && r <= 1.5 ? 'near' : 'off2'; };
  /* postrehy z pravidiel, žiadna umelá inteligencia */
  function notes(X, t) {
    const H = X.health, i = H.findIndex(r => r.d === t), o = [], h = H[i]; const add = (c, a, b) => o.push({ c, a, b });
    if (h) { const b = base(H, i, 'hrv'), r = base(H, i, 'rhr');
      if (b && h.hrv) { const p = (h.hrv / b.m - 1) * 100; if (h.hrv < b.m - b.s) add('bad', `HRV je ${Math.abs(Math.round(p))} % pod tvojím priemerom`, 'Ak sa necítiš dobre, skráť dnešok alebo uber intenzitu.'); else if (h.hrv > b.m + b.s) add('ok', `HRV je ${Math.round(p)} % nad tvojím priemerom`, 'Zotavenie vyzerá dobre.'); }
      if (r && h.rhr >= r.m + 3) add('bad', `Pokojový tep je o ${Math.round(h.rhr - r.m)} vyšší ako bežne`, 'Môže to byť únava, teplo, alkohol alebo začínajúca choroba.');
      if (h.skin != null && Math.abs(h.skin) >= .6) add(h.skin > 0 ? 'bad' : 'info', `Teplota kože v noci ${h.skin > 0 ? '+' : ''}${h.skin.toFixed(1).replace('.', ',')} °C oproti bežnej`, 'Sleduj, či sa to zopakuje.'); }
    const s3 = H.slice(-3).filter(r => r.s); if (s3.length === 3 && s3.every(r => r.s / 60 < (r.need || 480) - 30)) add('warn', 'Tri noci po sebe spíš menej, než potrebuješ', `Dlh za 14 dní je ${dur(Math.max(0, debt(X)))}.`);
    const L = X.load.filter(r => r.d <= t), n = L.at(-1), w = L.at(-8); if (n && w) { const ramp = n.ctl - w.ctl; if (ramp > 6) add('warn', `Kondícia stúpla o ${ramp.toFixed(1).replace('.', ',')} za týždeň`, 'Nad 6 bodov za týždeň rastie riziko zranenia.'); if (n.tsb < -25) add('warn', `Forma je ${Math.round(n.tsb)}`, 'Si hlboko v únave, naplánuj ľahšie dni.'); }
    const m = X.workouts.filter(q => q.d < t && q.d >= plus(t, -7) && !q.done && q.sp !== 'DayOff'); if (m.length) add('info', `Za 7 dní chýba ${m.length} ${m.length === 1 ? 'tréning' : m.length < 5 ? 'tréningy' : 'tréningov'}`, m.map(q => q.t).slice(0, 2).join(', '));
    if (i > 6) { const N7 = H.slice(i - 6, i + 1).filter(r => r.s), rem = mean(N7.map(r => r.rem / r.s * 100)), dp = mean(N7.map(r => r.deep / r.s * 100)), db = debt({ health: H.slice(0, i + 1) }); if (db > 7 && !o.some(q => /Tri noci/.test(q.a))) add('warn', `Spánkový dlh za 14 dní je ${dur(db)}`, `V priemere ti chýba ${dur(db / 14)} za noc oproti potrebe od Garminu.`); if (rem < 19) add('info', `REM spánok je za týždeň v priemere ${Math.round(rem)} %`, 'Garmin odporúča 21 až 31 %. Pomáha dlhší a pravidelnejší spánok.'); if (dp > 0 && dp < 15) add('info', `Hlboký spánok je za týždeň v priemere ${Math.round(dp)} %`, 'Garmin odporúča 16 až 33 %.'); }
    const hb = X.status?.bal?.find(q => q[0] === 'high'), lb = X.status?.bal?.find(q => q[0] === 'low'); if (hb && hb[1] > hb[3] * 1.1) add('warn', `Tvrdej aeróbnej záťaže je za 4 týždne o ${Math.round((hb[1] / hb[3] - 1) * 100)} % nad cieľom`, 'Podľa Garminu. Ľahké dni drž naozaj ľahké.'); else if (lb && lb[1] < lb[2]) add('info', 'Chýba ti ľahký aeróbny objem', 'Podľa rozloženia záťaže z Garminu.');
    const ht = heat(X, t); if (ht.a > 30 && ht.E.length && diff(ht.E.at(-1).d, t) > 4) add('load', `Tepelná adaptácia klesá, je na ${Math.round(ht.a)} %`, 'Jeden až dva tréningy v teple za týždeň ju pribrzdia.');
    const zt = X.workouts.filter(q => q.d === plus(t, 1) && !q.done && q.sp !== 'DayOff'); if (zt.length) add('info', `Zajtra: ${zt.map(q => q.t).join(', ')}`, `${dur(zt.reduce((s, q) => s + (q.pd || 0), 0))}, ${Math.round(zt.reduce((s, q) => s + (q.pt || 0), 0))} TSS`);
    const e = (X.events || []).find(q => q.d >= t); if (e && diff(t, e.d) <= 14) add('info', `${e.n} je o ${diff(t, e.d)} dní`, 'Drž sa plánu a nič nové neskúšaj.');
    return o;
  }
  /* ---- Intervaly ----
     Poradie zdrojov: úseky z hodiniek spárované s plánom z TrainingPeaks, plán rozrezaný na priebehu, inak rovnaké diely. */
  const ARR = ['t', 'm', 'hr', 'v', 'p', 'c', 'e', 'la', 'lo', 'ct', 'sk', 'hsi', 'g', 'vo', 'vr', 'sl', 'gv', 'rr', 'sa', 'so', 'pc', 'tc', 'il', 'ss', 'bl'];
  /* priebeh vždy v poriadku: čo nie je pole, sa zahodí, a chýbajúca rýchlosť sa dopočíta zo vzdialenosti */
  function tidy(s) {
    if (!s || typeof s !== 'object') return {}; const o = { ...s }; for (const k of ARR) if (k in o && !Array.isArray(o[k])) delete o[k]; o.laps = Array.isArray(o.laps) ? o.laps : [];
    if (!o.v && o.m && o.t) { const n = o.t.length, w = Math.max(1, Math.round(5 / Math.max(1, (o.t[n - 1] - o.t[0]) / n))); o.v = o.t.map((_, i) => { const a = Math.max(0, i - w), b = Math.min(n - 1, i + w), d = o.t[b] - o.t[a], m = o.m[b] - o.m[a]; return o.m[a] == null || o.m[b] == null || !(d > 0) || m < 0 ? null : m / d; }); } return o;
  }
  const mid = a => { const b = a.filter(v => v != null && isFinite(v)).sort((p, q) => p - q); return b.length ? b[b.length >> 1] : null; }, add = a => a.reduce((s, v) => s + (v || 0), 0), wavg = (R, k) => { const q = R.filter(r => r[k] != null && r[k] > 0), s = add(q.map(r => r.s)); return s ? add(q.map(r => r[k] * r.s)) / s : null; };
  const at = (T, t) => { let a = 0, b = T.length - 1; while (a < b) { const m = a + b >> 1; if (T[m] < t) a = m + 1; else b = m; } return a; };
  const dAt = (s, t) => { const i = at(s.t, t), j = Math.max(0, i - 1), x = s.t[i] - s.t[j]; return s.m[i] == null ? null : s.m[j] == null || !(x > 0) ? s.m[i] : s.m[j] + (s.m[i] - s.m[j]) * cl((t - s.t[j]) / x, 0, 1); };
  /* hodnoty z priebehu medzi dvomi časmi */
  function cut(s, a, b, fix = 1) {
    const i = at(s.t, a), j = Math.max(i + 1, at(s.t, b)), g = k => (s[k] || []).slice(i, j).filter(v => v != null), av = k => { const q = g(k); return q.length ? mean(q) : null; }, hr = g('hr'), m = s.m ? dAt(s, b) - dAt(s, a) : null, c = g('c').filter(v => v > 20);
    return { a, s: b - a, m: m == null ? null : m * fix, hr: hr.length ? Math.round(mean(hr)) : null, mx: hr.length ? Math.round(Math.max(...hr)) : null, p: s.p ? Math.round(av('p') || 0) : null, mp: s.p && g('p').length ? Math.round(Math.max(...g('p'))) : null, c: c.length ? Math.round(mean(c)) : null };
  }
  const edge = (s, t) => { if (!s?.hr || !s.t) return null; const i = at(s.t, t); for (let d = 0; d < 6; d++) for (const j of [i - d, i + d]) if (s.hr[j] > 30) return Math.round(s.hr[j]); return null; };
  /* cieľ kroku v jednotkách, v ktorých sa dá porovnať so skutočnosťou */
  function tgt(st, unit, sp, Z = {}) {
    if (!st || !(st.hi > 0)) return null; const f = (x, u) => ({ lo: st.lo * x / 100, hi: st.hi * x / 100, u }), U = String(unit || '');
    if (/ftp/i.test(U) && sp === 'Bike' && Z.ftp) return f(Z.ftp, 'W'); if (/pace|speed/i.test(U)) { if (sp === 'Run' && Z.rpace) return f(Z.rpace, 'v'); if (sp === 'Swim' && Z.css) return f(Z.css, 'v'); } if (/thresholdH/i.test(U)) { const l = sp === 'Run' ? Z.rlt : Z.blt; if (l) return f(l, 'hr'); }
    return /rpe/i.test(U) ? { lo: st.lo, hi: st.hi, u: 'rpe' } : { lo: st.lo, hi: st.hi, u: '%' };
  }
  const EN = { active: 'Úsek', hard: 'Rýchlo', easy: 'Voľne', recovery: 'Zotavenie', rest: 'Pauza', 'warm up': 'Rozohriatie', warmup: 'Rozohriatie', 'cool down': 'Na záver voľne', cooldown: 'Na záver voľne', work: 'Interval', interval: 'Interval' };
  const zone = (r, sp, Z = {}) => { const q = sp === 'Bike' ? r.p && Z.ftp ? r.p / Z.ftp : null : sp === 'Run' ? r.v && Z.rpace ? r.v / Z.rpace : null : sp === 'Swim' ? r.v && Z.css ? r.v / Z.css : null : null; if (q == null) return 0; const L = sp === 'Bike' ? [.56, .76, .91, 1.06] : sp === 'Run' ? [.8, .9, .955, 1.03] : [.87, .945, .985, 1.045]; return 1 + L.filter(x => q >= x).length; };
  const ZN = ['', 'Veľmi voľne', 'Vytrvalosť', 'Tempo', 'Prah', 'Nad prahom'];
  function stepKind(p, sp) { if (p.c === 'warmUp') return 'warm'; if (p.c === 'coolDown') return 'cool'; if (p.c === 'rest') return 'rest'; const m = (p.lo + p.hi) / 2; return m && m < (sp === 'Bike' ? 85 : 88) ? 'easy' : 'work'; }
  /* spárovanie úsekov s krokmi plánu podľa trvania a vzdialenosti; vynechaný alebo pridaný úsek nevadí */
  function align(R, P) {
    const n = R.length, m = P.length, G = .5, C = (r, p) => { const x = p.s ? r.s / p.s : p.m && r.m ? r.m / p.m : null, a = /REST|RECOV/.test(r.i || ''), b = /ACTIVE/.test(r.i || ''); return (x ? Math.min(2, Math.abs(Math.log(x))) : .6) + (p.c === 'rest' && b || p.c !== 'rest' && a ? .4 : 0); }, F = [...Array(n + 1)].map((_, i) => [...Array(m + 1)].map((_, j) => i ? j ? 0 : i * G : j * G));
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) F[i][j] = Math.min(F[i - 1][j - 1] + C(R[i - 1], P[j - 1]), F[i - 1][j] + G, F[i][j - 1] + G);
    const o = Array(n).fill(null); let i = n, j = m, ok = 0; while (i && j) { const c = C(R[i - 1], P[j - 1]); if (Math.abs(F[i][j] - F[i - 1][j - 1] - c) < 1e-9) { if (c < .8) { o[i - 1] = P[j - 1]; if (c < .4) ok++; } i--; j--; } else if (Math.abs(F[i][j] - F[i - 1][j] - G) < 1e-9) i--; else j--; }
    return ok >= Math.max(1, .6 * Math.max(n, m)) ? o : null;
  }
  const AUTO = [500, 1000, 1609.34, 2000, 5000, 10000], isAuto = R => R.length > 1 && AUTO.some(d => R.slice(0, -1).every(l => Math.abs(l.m0 / d - 1) < .015) && R.at(-1).m0 < d * 1.02);
  /* plán bez stlačených úsekov: rozreže priebeh podľa naplánovaných krokov, ak trvanie aj intenzita sedia */
  function byPlan(s, P, a, fix, sp) {
    if (!s?.t || P.length < 2) return null; const end = s.t.at(-1), R = []; let t = 0; for (const p of P) { if (t >= end - 5) break; let b; if (p.s) b = t + p.s; else if (p.m && s.m) { const d = dAt(s, t) + p.m / fix; let i = at(s.t, t); while (i < s.t.length - 1 && !(s.m[i] >= d)) i++; b = s.t[i]; } else return null; b = Math.min(end, b); if (b - t < 3) continue; R.push({ ...cut(s, t, b, fix), pl: p }); t = b; }
    if (R.length < P.length * .9 || Math.abs(t / end - 1) > .12) return null; if (end - t > 60) R.push(cut(s, t, end, fix)); const q = R.filter(r => r.pl && r.pl.hi).map(r => [(r.pl.lo + r.pl.hi) / 2, sp === 'Bike' ? r.p || 0 : r.m / r.s]), mx = mean(q.map(x => x[0])), my = mean(q.map(x => x[1])), k = add(q.map(x => (x[0] - mx) * (x[1] - my))) / Math.sqrt(add(q.map(x => (x[0] - mx) ** 2)) * add(q.map(x => (x[1] - my) ** 2)) || 1);
    return k > .5 ? R : null;
  }
  /* rovnaké diely: beh po 1 km, bicykel po 5 km, plávanie po 100 m, bez vzdialenosti po 5 minútach */
  function splits(a, sp, s, fix = 1, Z) {
    if (!s?.t || s.t.length < 20) return null; const end = s.t.at(-1), R = [], D = sp === 'Swim' ? 100 : sp === 'Run' ? 1000 : 5000, dist = s.m && s.m.at(-1) * fix > D * 1.5; let t = 0;
    if (dist) { let n = 1; for (let i = 1; i < s.t.length; i++) if (s.m[i] * fix >= n * D) { const d0 = s.m[i - 1] ?? 0, k = cl((n * D / fix - d0) / ((s.m[i] - d0) || 1), 0, 1), b = s.t[i - 1] + (s.t[i] - s.t[i - 1]) * k; if (b - t > 3) R.push(cut(s, t, b, fix)); t = b; n++; } } else for (; t + 300 < end; t += 300) R.push(cut(s, t, t + 300, fix)); if (end - t > (dist ? 15 : 30)) R.push(cut(s, t, end, fix));
    return R.length > 1 ? R.map((r, i) => { const o = fin({ ...r, m: dist && i < R.length - 1 ? D : r.m, i, kind: 'km', n: dist ? D === 1000 ? `${i + 1}. km` : `${((i * D) / 1000).toLocaleString(typeof LOC === 'undefined' ? 'sk-SK' : LOC)}–${(Math.min((i + 1) * D, s.m.at(-1) * fix) / 1000).toLocaleString(typeof LOC === 'undefined' ? 'sk-SK' : LOC, { maximumFractionDigits: 1 })} km` : `${i * 5}–${Math.min((i + 1) * 5, Math.ceil(end / 60))} min` }, s); o.z = zone(o, sp, Z); return o; }) : null;
  }
  const fin = (r, s) => ({ ...r, v: r.m > 0 && r.s ? r.m / r.s : null, h0: edge(s, r.a + 1), h1: edge(s, r.a + r.s) });
  /* opakujúce sa vzory: 4 × (20 s, pauza), 3 × (1 + 1 + 1 + 1 min, pauza) */
  function sets(R, sp) {
    const near = (x, y, k) => x > 0 && y > 0 && Math.abs(Math.log(x / y)) < k, rate = r => sp === 'Bike' ? r.p || r.v : r.v, same = (x, y) => x.kind === y.kind && (x.kind === 'rest' ? true : x.pl && y.pl ? x.pl.lo === y.pl.lo && x.pl.hi === y.pl.hi && (x.pl.s || 0) === (y.pl.s || 0) && (x.pl.m || 0) === (y.pl.m || 0) : (near(x.s, y.s, .16) || sp !== 'Bike' && near(x.m, y.m, .05)) && (!rate(x) || !rate(y) || near(rate(x), rate(y), .22)) && (sp !== 'Swim' || !x.m || near(x.m, y.m, .05)));
    const S = []; for (let i = 0; i < R.length;) { let B = null; if (R[i].kind !== 'rest') for (let L = 1; L <= Math.min(12, R.length - i >> 1 || 1); L++) { if (i + L > R.length) break; const P = R.slice(i, i + L); let r = 1; while (i + (r + 1) * L <= R.length && P.every((p, j) => same(p, R[i + r * L + j]))) r++; let n = r * L; if (L > 1 && P.at(-1).kind === 'rest' && i + n + L - 1 <= R.length && P.slice(0, -1).every((p, j) => same(p, R[i + n + j]))) { r++; n += L - 1; } if (r > 1 && (!B || n > B.n)) B = { i, L, r, n }; }
      const W = B && R.slice(i, i + B.L).filter(r => r.kind !== 'rest'); if (B && W.some(r => r.kind === 'work' || r.kind === 'easy' && B.L > 1)) { S.push(B); i += B.n; } else i++; }
    return S.map((b, si) => { const reps = [...Array(b.r)].map((_, j) => { const q = R.slice(b.i + j * b.L, Math.min(b.i + (j + 1) * b.L, b.i + b.n)), w = q.filter(r => r.kind !== 'rest'), z = q.filter(r => r.kind === 'rest'); q.forEach(r => { r.set = si; r.rep = j + 1; }); const o = { s: add(w.map(r => r.s)), m: add(w.map(r => r.m)), p: wavg(w, 'p'), hr: wavg(w, 'hr'), mx: Math.max(0, ...w.map(r => r.mx || 0)) || null, c: wavg(w, 'c'), g: wavg(w, 'g'), sw: wavg(w, 'sw'), rs: add(z.map(r => r.s)), hd: z.length && z[0].h0 && z.at(-1).h1 ? z[0].h0 - z.at(-1).h1 : null, w, hit: w.some(r => r.hit) ? w.every(r => r.hit === 'ok') ? 'ok' : w.find(r => r.hit && r.hit !== 'ok')?.hit : null, est: w.some(r => r.est) }; o.v = o.m > 0 ? o.m / o.s : wavg(w, 'v'); return o; });
      const w = R.slice(b.i, b.i + b.L).filter(r => r.kind !== 'rest'), pos = w.map((_, j) => { const q = R.slice(b.i, b.i + b.n).filter(r => r.kind !== 'rest').filter((_, x) => x % w.length === j); return amt(q, sp); }), one = w.length === 1, mn = !one && w.every(r => (r.pl ? r.pl.s : r.s) && !(r.pl && r.pl.m)), T = mid(reps.map(r => r.s)), ps = add(w.map(r => r.pl?.s || 0)); return { ...b, reps, pat: w, parts: pos, lab: `${b.r} × ${one ? pos[0] : mn ? fS(ps || T) : fM(mid(reps.map(r => r.m)), sp)}`, sub: one ? '' : pos.every(x => / min$/.test(x)) ? pos.map(x => x.slice(0, -4)).join(' + ') + ' min' : pos.join(' + ') }; });
  }
  const fS = s => { s = Math.round(s); return s < 60 ? s + ' s' : s % 60 ? mmss(s) : s / 60 + ' min'; }, rnd = (m, sp) => { const q = sp === 'Swim' ? 25 : m > 950 ? 100 : m > 180 ? 50 : 10, r = Math.round(m / q) * q; return Math.abs(r / m - 1) < .03 ? r : Math.round(m); }, fM = (m, sp) => { const r = rnd(m, sp); return r >= 1000 ? `${(r / 1000).toLocaleString(typeof LOC === 'undefined' ? 'sk-SK' : LOC, { maximumFractionDigits: 2 })} km` : r + ' m'; };
  /* dĺžka úseku tak, ako ju človek povie: podľa plánu, inak podľa toho, čo sa medzi opakovaniami mení menej */
  function amt(Q, sp) { const p = Q[0].pl; if (p?.s) return fS(p.s); if (p?.m) return fM(p.m, sp); const s = Q.map(r => r.s), m = Q.map(r => r.m).filter(x => x > 0), sr = a => (Math.max(...a) - Math.min(...a)) / mean(a); if (sp === 'Swim' && m.length) return fM(mid(m), sp); const S = mid(s); return m.length === Q.length && sp === 'Run' && (sr(m) < sr(s) - .01 || rnd(mid(m), sp) % 100 === 0 && Math.abs(S % 30) > 1.5 && Math.abs(S % 30) < 28.5) ? fM(mid(m), sp) : fS(Math.abs(S - Math.round(S / 10) * 10) < 1.6 ? Math.round(S / 10) * 10 : S); }
  function judge(r) { const g = r.tg; if (!g || r.kind === 'rest') return r; const x = g.u === 'W' ? r.p : g.u === 'v' ? r.v : g.u === 'hr' ? r.hr : null; if (!x) return r; const e = g.u === 'W' ? .03 * g.hi : g.u === 'v' ? .015 * g.hi : 2; r.hit = x < g.lo - e ? 'lo' : x > g.hi + e ? 'hi' : 'ok'; r.dv = x < g.lo ? x - g.lo : x > g.hi ? x - g.hi : 0; r.x = x; return r; }
  const total = (R, sp) => { const W = R.filter(r => r.kind === 'work'), E = W.filter(r => r.hit); return { W, t: add(W.map(r => r.s)), m: add(W.map(r => r.m)), p: wavg(W, 'p'), hr: wavg(W, 'hr'), ok: E.filter(r => r.hit === 'ok').length, of: E.length }; };
  /* hlavná funkcia: hotový tréning */
  function intervals(a, sp, s, plan, Z) {
    const P = plan?.steps || [], L0 = (s?.laps || []).filter(l => l && l.s >= 5), raw = add(L0.map(l => l.m)) || (s?.m ? s.m.at(-1) : 0), q = a.m && raw ? a.m / raw : 1, fix = /treadmill|indoor_running/.test(a.k) && q > .6 && q < 1.5 && Math.abs(q - 1) > .015 ? q : 1; let t = 0, R = L0.map(l => { const r = { ...l, m0: l.m || 0, m: l.m > 0 ? l.m * fix : l.m, a: l.a ?? t }; t = r.a + l.s; return r; }); if (R.length > 1 && R.at(-1).s < 12 && !(R.at(-1).m > 40)) R.pop();
    const au = sp !== 'Swim' && isAuto(R); let src = R.length > 1 && !au ? 'laps' : null, M = null;
    let belt = 0; if (src && P.length) { M = align(R, P); if (M) { R.forEach((r, i) => { const p = r.pl = M[i]; if (p?.m && /treadmill|indoor_running/.test(a.k) && r.m && Math.abs(r.m / p.m - 1) < .04) { r.m = p.m; belt = 1; } }); src = 'plan'; } } if (!src && P.length > 1) { const Q = byPlan(s, P, a, fix, sp); if (Q) { R = Q; src = 'cut'; } } if (!src && P.length === 1 && R.length === 1 && !au) { M = align(R, P); if (M) R[0].pl = M[0]; }
    R = R.map((r, i) => ({ ...fin(r, s), i })); const rate = r => (sp === 'Bike' ? r.p || r.v : r.v) || 0;
    if (R.some(r => !r.pl)) { const act = R.filter(r => r.s >= 15 && rate(r) > 0), top = act.length ? Math.max(...act.map(rate)) : 0, long = act.filter(r => r.s >= 45), ref = wavg(R, sp === 'Bike' && R.some(r => r.p) ? 'p' : 'v') || 1, fast = R.filter(r => rate(r) > ref * 1.08); R.forEach((r, i) => { if (r.pl) return; const x = rate(r); r.kind = !x ? 'rest' : sp === 'Swim' ? 'work' : x < .62 * top && R.length > 2 || sp === 'Run' && x < 2.1 && x < .8 * ref ? 'rest' : i === 0 && r.s >= 300 && fast.length > 1 && x < .95 * (mid(fast.map(rate)) || top) ? 'warm' : i === R.length - 1 && i && r.s >= 240 && fast.length > 1 && x < .95 * mid(fast.map(rate)) ? 'cool' : fast.length > 1 && x < ref * .92 ? 'easy' : 'work'; }); }
    R.forEach((r, i) => { const l = L0[i]; if (r.pl) { r.kind = stepKind(r.pl, sp); r.tg = tgt(r.pl, plan.unit, sp, Z); } if (!r.pl && src !== 'cut' && l) { if (/WARMUP/.test(l.i || '')) r.kind = 'warm'; if (/COOLDOWN/.test(l.i || '') && !(rate(r) > rate(R[0]) * 1.1 && R.length < 4)) r.kind = 'cool'; if (/REST|RECOV/.test(l.i || '')) r.kind = 'rest'; if (/^(cool|vyjazd|vypl)/i.test(r.nm || '')) r.kind = 'cool'; if (/^(warm|rozj|rozoh)/i.test(r.nm || '')) r.kind = 'warm'; if (r.kind === 'rest' && r.v && (/ACTIVE/.test(l.i || '') || r.s > 420)) r.kind = 'easy'; } r.z = r.kind === 'rest' ? 1 : zone(r, sp, Z); if (!r.tg && r.tw && r.p) { r.tg = { lo: r.tw, hi: r.tw, u: 'W' }; if (src !== 'cut') r.kind = r.tw < .62 * (Z?.ftp || 250) ? r.kind === 'work' ? 'easy' : r.kind : r.kind; } if (!(fix !== 1 && r.s < 60)) judge(r); r.n = name(r, sp); });
    const S = src ? sets(R, sp) : [], K = sp === 'Swim' && src ? null : splits(a, sp, s, fix, Z); return { R, S, K, src: src || (K ? 'km' : R.length ? 'one' : null), fix, belt, tot: total(R, sp) };
  }
  function name(r, sp) { const n = (r.pl?.n || r.nm || '').trim(), e = EN[n.toLowerCase()]; if (n && !(e && /active|úsek/i.test(n))) return e || n; if (r.kind === 'warm') return sp === 'Run' ? 'Rozklusanie' : sp === 'Swim' ? 'Rozplávanie' : 'Rozjazdenie'; if (r.kind === 'cool') return sp === 'Run' ? 'Vyklusanie' : sp === 'Swim' ? 'Vyplávanie' : 'Vyjazdenie'; if (r.kind === 'rest') return 'Pauza'; const m = r.pl && r.pl.hi ? (r.pl.lo + r.pl.hi) / 2 : 0, z = m ? 1 + (sp === 'Bike' ? [56, 76, 91, 106] : [80, 90, 95.5, 103]).filter(x => m >= x).length : r.z; return sp === 'Swim' && r.sk ? { FREESTYLE: 'Kraul', BACKSTROKE: 'Znak', BREASTSTROKE: 'Prsia', BUTTERFLY: 'Motýlik', DRILL: 'Technika', MIXED: 'Mix' }[r.sk] || 'Úsek' : ZN[z] || 'Úsek'; }
  /* naplánovaný tréning: tie isté riadky, len s cieľmi */
  function planned(p, sp, Z) { if (!p?.steps?.length) return null; let t = 0; const def = sp === 'Swim' ? Z?.css || 1 : sp === 'Run' ? (Z?.rpace || 4) : 8.5, R = p.steps.map((s, i) => { const g = tgt(s, p.unit, sp, Z), k = stepKind(s, sp), v = g?.u === 'v' ? Math.max((g.lo + g.hi) / 2, sp === 'Run' ? 1.4 : .5) : def * (k === 'rest' ? .5 : k === 'work' ? 1 : .8), r = { i, pl: s, kind: k, tg: g, a: t, s: s.s || (s.m ? s.m / v : 60), m: s.m || null, est: !s.s, v: g?.u === 'v' ? v : null, p: g?.u === 'W' ? (g.lo + g.hi) / 2 : null }; t += r.s; r.z = k === 'rest' ? 1 : zone(r, sp, Z) || 1 + [56, 76, 91, 106].filter(x => (s.lo + s.hi) / 2 >= x).length; r.n = name(r, sp); return r; }); return { R, S: sets(R, sp), src: 'todo', tot: total(R, sp) }; }
  /* zadanie napísané textom (plávanie, sila): riadky „10x 100m …“ a „1. DREP 4× 8 …“ */
  function textPlan(x, sp) { const o = []; for (const l0 of String(x || '').split('\n')) { const l = l0.trim(); let m; if (sp === 'Strength') { if ((m = /^\d+[.)]\s*(.+?)[\s,:–-]+(\d+)\s*[x×]\s*(\d+)\s*(.*)$/.exec(l))) o.push({ n: m[1], a: `${m[2]} × ${m[3]}`, x: m[4].replace(/^[\s,]+/, ''), k: +m[2] }); } else if ((m = /^(?:[-•]\s*)?(?:(\d+)\s*[x×]\s*)?(\d{2,4})\s*m\b[\s,:–-]*(.*)$/i.exec(l))) o.push({ n: m[3] || 'Úsek', a: (m[1] ? m[1] + ' × ' : '') + m[2] + ' m', x: '', m: (+m[1] || 1) * +m[2] }); } return o; }
  /* ---- Teplo ----
     Zóny podľa HSI ako v CORE: 1 pod 1, 2 od 1, 3 od 3, 4 od 7. Rýchlosť záťaže a rast adaptácie sú vlastný model,
     nastavený tak, aby sedel s verejnými príkladmi CORE (hodina pri HSI 4,5 = 8,8; 12 silných dní zo 14 = 85 až 95 %).
     Strata 2,5 % za deň bez tepla: Daanen a kol. 2018. */
  const hzone = h => h < 1 ? 0 : h < 3 ? 1 : h < 7 ? 2 : 3;
  const hrate = h => h <= 1 ? 0 : h < 2 ? .3 * (h - 1) : h < 3 ? .3 + .9 * (h - 2) : h < 4.5 ? 1.2 + .6 * (h - 3) : Math.min(3, 2.1 + .36 * (h - 4.5));
  const htl = x => 10 * (1 - Math.exp(-x));
  function heat(X, to) {
    const E = Object.entries(X.heat || {}).map(([id, h]) => ({ id, ...h })).filter(e => { if (!/^ride/.test(e.id)) return true; const r = (X.rides || []).find(q => 'ride' + q.id === e.id); return !r || !(X.acts || []).some(a => !a.own && a.d === e.d && X.heat[a.id] && a.o && Math.abs(new Date(a.o.replace(' ', 'T')) - r.t0) < 27e5); }).sort((a, b) => a.d < b.d ? -1 : 1); if (!E.length) return { E, days: [] }; const by = {}; for (const e of E) (by[e.d] ||= []).push(e);
    let A = 0; const days = []; for (let d = E[0].d; d <= to; d = plus(d, 1)) { const l = htl((by[d] || []).reduce((s, e) => s + (e.x || 0), 0)); if (l >= 2) A += (100 - A) * .18 * l / 10; else if (d !== to || by[d]) A *= .975; days.push({ d, l, a: A }); } return { E, days, a: A };
  }
  /* súhrn tepla z plného záznamu; rows: [sekunda, telo, koža, HSI] */
  const heatOf = rows => {
    const z = [0, 0, 0, 0]; let x = 0, mc = null, ms = null, mh = null, t385 = 0, n = 0;
    for (let i = 0; i < rows.length; i++) { const [t, c, s, h] = rows[i], dt = Math.min(10, Math.max(0, (rows[i + 1]?.[0] ?? t + 1) - t)); if (c > 34 && c < 42) { n++; mc = Math.max(mc ?? 0, c); if (c >= 38.5) t385 += dt; } if (s > 15 && s < 42) ms = Math.max(ms ?? 0, s); if (h != null && c > 34) { mh = Math.max(mh ?? 0, h); z[hzone(h)] += dt; x += hrate(h) * dt / 3600; } }
    return n > 20 ? { c: +mc.toFixed(2), s: ms && +ms.toFixed(1), h: mh && +mh.toFixed(1), t: Math.round(t385), z: z.map(Math.round), x: +x.toFixed(3), hsi: mh != null } : null;
  };
  const hlevel = a => a < 25 ? ['mut', 'bez adaptácie'] : a < 50 ? ['info', 'čiastočná'] : a < 75 ? ['warn', 'dobrá'] : ['load', 'vysoká'];
  /* koľko tréningov s danou záťažou treba na cieľ, pri danom počte za týždeň */
  function toGoal(a, goal, l, per) { let n = 0; for (let i = 0; i < 200; i++) { if (a >= goal) return { days: i, n }; if ((i * per) % 7 < per) { a += (100 - a) * .18 * l / 10; n++; } else a *= .975; } return null; }
  /* ---- Bežiaci pás ----
     Z tréningu urobí úseky s rýchlosťou. Tempo z TP sa berie presne; pri tepe a pocite sa rýchlosť odhaduje
     medzi tvojimi ľahkými behmi za 60 dní a prahom. */
  function easy(X, t) { const Z = X.zones || {}, A = (X.acts || []).filter(a => KT.Run.test(a.k) && a.d >= plus(t, -60) && a.s >= 1500 && a.hr > 110 && a.hr <= 152 && a.m), med = q => q.sort((x, y) => x - y)[q.length >> 1]; return A.length > 3 ? { h: med(A.map(a => a.hr)), v: med(A.map(a => a.m / a.s)) } : { h: (Z.rlt || 170) * .84, v: (Z.rpace || 3.5) * .75 }; }
  const kmh = v => Math.round(v * 36) / 10;
  function belt(X, w, p, t, inc0 = 1) {
    const Z = X.zones || {}, thr = Z.rpace || 3.5, lt = Z.rlt || 170, e = easy(X, t), byHr = h => Math.max(1.7, Math.min(thr * 1.15, e.v + (h - e.h) / Math.max(8, lt - e.h) * (thr - e.v))), U = p?.unit || '';
    const txt = `${w?.t || ''}\n${w?.x || ''}`, M = txt.match(/p[aá]s\D{0,24}sklon\D{0,6}(\d+(?:[.,]\d)?)(?:\s*[–-]\s*(\d+))?\s*%/i) || txt.match(/sklon\D{0,6}(\d+(?:[.,]\d)?)(?:\s*[–-]\s*(\d+))?\s*%/i), slope = M ? +M[1].replace(',', '.') : null, hill = /kop[ec]|výbeh|svah/i;
    const S = p?.steps?.length ? p.steps : [{ n: 'Beh', s: Math.round((w?.pd || .75) * 3600), lo: 4, hi: 5, c: 'active', z2: 1 }];
    return S.map(s => { const mid = (s.lo + s.hi) / 2, rest = /rest/i.test(s.c), n = (s.n || '').trim() || (rest ? 'Pauza' : 'Úsek'), act = /active/i.test(s.c); let v, est = false, hr = null;
      if (/pace/i.test(U)) v = thr * (rest && s.lo < 30 ? s.hi : mid) / 100;
      else if (/hr|heart/i.test(U)) { hr = [Math.round(s.lo * lt / 100), Math.round(s.hi * lt / 100)]; v = byHr(mid * lt / 100); est = true; }
      else if (rest || s.lo <= 2 && !act) { v = 6 / 3.6; est = true; }
      else { const r = act && s.hi - s.lo > 3 ? s.hi : mid; v = r >= 9 ? thr * (r >= 9.8 ? 1.15 : 1.08) : byHr(({ 1: 118, 2: 122, 3: 130, 4: 140, 5: 150, 6: 158, 7: 165, 8: 172 })[Math.floor(r)] + (r % 1) * 9); est = true; if (r <= 6) hr = [Math.round(lt * .81), Math.round(lt * .89)]; }
      const steep = slope != null && act && (hill.test(n) || !p?.steps?.some(q => hill.test(q.n || '')) && /sklon/i.test(w?.t || '') && (s.m >= 400 || s.s >= 90)), inc = steep ? slope : inc0; if (steep && est) v *= .2 / (.2 + .9 * inc / 100);
      return { n, s: s.s || null, m: s.s ? null : s.m || 1000, v: kmh(v), inc, est, hr, c: rest ? 'rest' : act ? 'active' : 'easy', pace: /pace/i.test(U) && !(rest && s.lo < 30) ? [kmh(thr * s.lo / 100), kmh(thr * s.hi / 100)] : null }; });
  }
  const sSec = s => s.s || s.m / (s.v / 3.6), flat = (v, inc) => v / 3.6 * (.2 + .9 * inc / 100) / (.2 + .009); // tempo na rovine s rovnakou námahou, 1 % ako beh vonku (ACSM)
  /* ---- Denník ---- */
  const goal = x => { const L = String(x || '').split('\n').map(s => s.trim()), h = s => /^[A-ZÁČĎÉÍĽĹŇÓÔŔŠŤÚÝŽ ]{4,}(:|$)/.test(s); for (const k of ['CIEĽ', 'PREČO']) { const i = L.findIndex(s => s.startsWith(k)); if (i < 0) continue; const o = [L[i].slice(k.length).replace(/^\s*:?\s*/, '')]; for (let j = i + 1; j < L.length && !h(L[j]) && !(L[j] === '' && o.join('').length); j++) o.push(L[j]); const t = o.filter(Boolean).join(' ').trim(); if (!t) continue; const q = t.match(/[^.!?]+[.!?]+/g) || [t]; let r = q[0].trim(); if (r.length < 60 && q[1]) r += ' ' + q[1].trim(); return r.length > 190 ? r.slice(0, 187).replace(/\s\S*$/, '') + '…' : r; } return ''; };
  const PER = { Base: 'Základ', Build: 'Budovanie', Peak: 'Vrchol', Race: 'Preteky', Transition: 'Prechod', Prep: 'Príprava', Preparation: 'Príprava', Recovery: 'Regenerácia' };
  function block(X, d) { const a = mon(d), z = plus(a, 6), p = (X.atp || []).find(q => q.w === a)?.p, m = p?.match(/^(\w+)\s*(\d*)\s*-?\s*(?:Week\s*(\d+))?/i), W = X.workouts.filter(w => w.d >= a && w.d <= z && /FÁZA/.test(w.x || '')), per = k => (X.atp || []).find(q => q.w === mon(k))?.p.replace(/\s*-.*/, ''), w = W.filter(q => q.d <= d).at(-1) || W[0] || (p && X.workouts.filter(q => q.d < a && q.d >= plus(a, -28) && /FÁZA/.test(q.x || '') && per(q.d) === p.replace(/\s*-.*/, '')).at(-1)), f = w?.x.match(/FÁZA\s*\d*\s*[–-]\s*([^·\n]+)(?:·\s*([^\n]+))?/), nt = (X.notes || []).find(n => n.d >= a && n.d <= z && /TÝŽDEŇ|BLOK|FÁZA/i.test(n.t)), low = s => s[0] + s.slice(1).toLowerCase(); return [m ? `${PER[m[1]] || m[1]}${m[2] ? ' ' + m[2] : ''}${m[3] ? `, ${m[3]}. týždeň` : ''}` : '', f?.[1].trim(), nt ? low(nt.t.trim()) : f?.[2] && w.d >= a ? low(f[2].trim()) : ''].filter(Boolean); }
  return { intervals, planned, textPlan, tidy, fS, easy, belt, sSec, flat, kmh, goal, block, heatOf, hzone, hrate, htl, heat, hlevel, toGoal, iso, D, plus, diff, mon, mean, sd, cl, base, ready, dur, mmss, forecast, debt, week, actOf, comp, notes, KT };
})();
if (typeof module !== 'undefined') module.exports = Calc;
