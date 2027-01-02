/* Recenzia tréningu: appka ju poskladá z úsekov, tepu, spánku a podobných tréningov. Beží v počítači, nič nikam neposiela. */
window.Recenzia = K => {
  const { nf, mmss, pace, paceS } = K, M = LabM, sum = a => a.reduce((x, y) => x + (y || 0), 0), mean = a => a.length ? sum(a) / a.length : null, plus = (d, n) => { const q = new Date(d + 'T12:00'); q.setDate(q.getDate() + n); return `${q.getFullYear()}-${String(q.getMonth() + 1).padStart(2, '0')}-${String(q.getDate()).padStart(2, '0')}`; };
  const hm = h => { const m = Math.round(h * 60); return m < 60 ? `${m} min` : m % 60 ? `${m / 60 | 0} h ${String(m % 60).padStart(2, '0')}` : `${m / 60} h`; }, pl = (n, a, b, c) => n === 1 ? a : n > 1 && n < 5 ? b : c, inside = a => /virtual|treadmill|indoor/.test(a.k || '');
  const EASY = /Z ?[12]\b|vytrval|ľahk|regener|aerób|voľn|dlh[ýéá]|easy|recovery/i;
  const HARD = /\d ?[x×]|úsek|prah|tempo|vo2|kopc|sprint|interval|key|test(?!.*Z ?2)|crit|rovink|pretek|race/i, hard = (X, q) => HARD.test(`${K.wo(q)?.t || ''} ${q.n || ''}`);
  function facts(a, w) {
    const X = K.data(), k = K.kind(a), s = K.stream(a.id), I = K.iv(a, w), o = K.opt(a), D = s?.t?.length > 20 ? M.prep(s, o) : null, S = D && M.stats(D), F = { a, w, k, I, S, X, run: k === 'Run', bike: k === 'Bike', swim: k === 'Swim' };
    F.val = F.bike ? r => r.p : r => r.v; F.f = F.bike ? v => nf(v) : F.swim ? paceS : pace; F.u = F.bike ? 'W' : F.swim ? '/100 m' : '/km';
    /* hlavná séria je tá, v ktorej je najviac práce */
    const T = I?.tot, L = (I?.S || []).map(q => ({ q, W: q.reps.map(r => r.w || [r]) })).map(z => { const n = Math.min(...z.W.map(r => r.length)), T = [...Array(n)].map((_, j) => sum(z.W.map(r => r[j].s))), j = T.indexOf(Math.max(...T)); return { ...z, R: z.W.map(r => r[j]), t: sum(z.W.flat().map(r => r.s)) }; }).filter(z => z.q.reps.length > 1 && z.R.every(r => r && F.val(r) > 0)).sort((x, y) => y.t - x.t);
    if (L[0]) { const R = L[0].R, v = R.map(F.val), h = R.map(r => r.hr).filter(Boolean), up = F.bike ? v.at(-1) / v[0] - 1 : v.at(-1) / v[0] - 1; F.set = { lab: L[0].q.lab, R, v, h: h.length === R.length ? h : null, up: up * 100, tg: R[0].tg }; }
    if (T?.of) { const H = T.W.filter(r => r.hit); F.hit = { ok: T.ok, of: T.of, hi: H.filter(r => r.hit === 'hi').length, lo: H.filter(r => r.hit === 'lo').length }; }
    F.work = !!(I?.S?.length || T?.W?.some(r => r.z >= 3 && r.s > 60 && r.kind === 'work' && r.tg)); F.easy = !F.work && EASY.test(`${w?.t || ''} ${a.n || ''}`);
    const Z = sum(a.z || []); F.hz = Z > 300 ? (a.z[2] + a.z[3] + a.z[4]) / Z : null; F.hard = F.work || hard(X, a); F.dec = S && !F.set && !F.hard && a.s > 2100 ? S.dec : null;
    /* tep pri rovnakom výkone alebo tempe oproti podobným tréningom za 90 dní */
    const sp = q => F.bike ? q.np || q.p : F.run && q.s ? q.m / q.s : null, y = sp(a), cl = q => (q.el || 0) / Math.max(1, q.m / 1000);
    if (y && a.hr && !F.hard) { const Q = X.acts.filter(q => q.id !== a.id && !hard(X, q) && q.d < a.d && q.d >= plus(a.d, -90) && K.kind(q) === k && inside(q) === inside(a) && q.hr && sp(q) && Math.abs(sp(q) / y - 1) < (F.bike ? .12 : .08) && q.s > a.s * .5 && q.s < a.s * 1.8 && (F.bike || Math.abs(cl(q) - cl(a)) < 8)).slice(-8); if (Q.length > 2) F.sim = { n: Q.length, d: a.hr - y / mean(Q.map(q => sp(q) / q.hr)) }; }
    const i = X.health.findIndex(q => q.d === a.d), h = X.health[i]; if (h) { const b = K.base(X.health, i, 'hrv', 28); F.slp = h.s ? h.s / 3600 : null; F.hrv = h.hrv; F.low = b && h.hrv ? h.hrv < b.m - b.s : false; F.hi = b && h.hrv ? h.hrv >= b.m - b.s : null; }
    const C = X.acts.filter(q => q.id !== a.id && q.d < a.d && q.d >= plus(a.d, -60) && K.kind(q) === k && inside(q) === inside(a) && q.c > 40).map(q => q.c), c = a.c; if (F.bike && c > 40 && C.length > 3) F.cad = { c, d: c - mean(C) };
    F.heat = X.heat?.[a.id]; F.rpe = w && X.rpe?.[w.id]; F.tsb = X.load?.find(q => q.d === a.d)?.tsb; if (w?.pd && a.s) { const t = w.ad || a.s / 3600; F.dur = Math.abs(t - w.pd) < .17 || w.pk && w.ak && w.ak / w.pk > .95 && t < w.pd ? 1 : t / w.pd; }
    if (a.d >= plus(K.today(), -1)) { const n = X.workouts.filter(q => q.d > a.d && q.d <= plus(a.d, 2) && !q.done && q.sp !== 'DayOff').sort((p, q) => p.d < q.d ? -1 : 1); if (n.length) F.next = { d: n[0].d === plus(a.d, 1) ? 'Zajtra' : 'Pozajtra', L: n.filter(q => q.d === n[0].d) }; }
    return F;
  }
  function make(a, w) {
    const F = facts(a, w), by = s => { if (F.bike) return `${nf(Math.abs(s.up))} %`; const m = F.swim ? 100 : 1000; return `${nf(Math.abs(m / s.v[0] - m / s.v.at(-1)))} s na ${F.swim ? '100 metrov' : 'kilometer'}`; }, L = [], add = (c, t) => L.push([c, t]), { set, hit, S } = F; let h, tone = 'ok', tip = null;
    /* verdikt */
    if (hit && hit.of > 1 && hit.ok / hit.of >= .8) h = 'Intervaly sadli';
    else if (hit && hit.hi > hit.lo && hit.hi > hit.ok) { h = 'Išiel si nad cieľ'; tone = 'warn'; tip = 'Nabudúce začni prvé opakovanie pri spodnej hranici cieľa a pridaj až v poslednom.'; }
    else if (hit && hit.lo > hit.ok) { h = 'Pod cieľom'; tone = 'warn'; tip = set && set.up < -4 ? 'Začiatok bol na dnešný deň rýchly. Nabudúce prvé opakovanie uber, nech vydržíš až do konca.' : 'Napíš trénerovi, ako si sa cítil, môže upraviť ciele.'; }
    else if (hit && hit.of > 1) { h = `V cieli ${hit.ok} z ${hit.of} úsekov`; tone = 'info'; }
    else if (F.easy && F.hz > .25) { h = 'Na ľahký tréning to bolo tvrdé'; tone = 'warn'; const z = (F.bike ? F.X.zones?.bhr : F.X.zones?.rhr)?.[1]?.[1]; if (z && !F.swim) tip = `Nabudúce drž tep do ${z}, aj keby to malo byť pomalšie.`; }
    else if (F.dur && F.dur < .8) { h = 'Kratšie, ako bolo v pláne'; tone = 'info'; }
    else if (F.dur > 1.25) { h = 'Dlhšie, ako bolo v pláne'; tone = 'info'; }
    else h = F.dur ? 'Odtrénované podľa plánu' : F.easy ? 'Pokojný tréning' : 'Hotovo';
    /* čo ukazujú čísla */
    if (set) { const q = Math.abs(set.up), sm = q < 1.5; add(sm || set.up > 0 ? 'ok' : q < 4 ? 'info' : 'warn', `${set.lab}: ${set.v.length > 8 ? `od ${F.f(Math.min(...set.v))} do ${F.f(Math.max(...set.v))}` : set.v.map(F.f).join(' / ')} ${F.u}. ${sm ? 'Posledné opakovanie bolo rovnaké ako prvé, tempo si si rozložil dobre.' : set.up > 0 ? `Posledné bolo o ${by(set)} ${F.bike ? 'silnejšie' : 'rýchlejšie'} ako prvé, ku koncu si ešte vedel pridať.` : `Posledné bolo o ${by(set)} ${F.bike ? 'slabšie' : 'pomalšie'} ako prvé.`}`); }
    if (set?.h && set.h.length > 1) { const d = set.h.at(-1) - set.h[0]; if (d >= 3) add(d > 9 ? 'warn' : 'info', `Tep v opakovaniach stúpol ${set.h[0] >= 100 && set.h[0] < 200 ? 'zo' : 'z'} ${set.h[0]} na ${set.h.at(-1)}. ${d > 9 ? 'To je na rovnakú prácu dosť, býva to teplom, krátkou pauzou alebo únavou.' : 'Pri intervaloch je to bežné.'}`); else add('ok', `Tep sa v opakovaniach držal, ${set.h[0]} na začiatku a ${set.h.at(-1)} na konci.`); }
    if (F.dec != null && Math.abs(F.dec) < 40) { const d = F.dec; if (d < 5) add('ok', d < 1 ? `Tep zostal k ${F.bike ? 'výkonu' : 'tempu'} rovnaký celý čas, výdrž je dobrá.` : `Tep sa v druhej polovici rozišiel s ${F.bike ? 'výkonom' : 'tempom'} len o ${nf(d, 1)} %, to je dobrá výdrž.`); else { add(d > 9 ? 'warn' : 'info', `V druhej polovici stál rovnaký ${F.bike ? 'výkon' : 'beh'} o ${nf(d, 1)} % viac tepov.`); if (d > 9 && !tip) tip = inside(a) ? 'Vnútri pomáha ventilátor a pitie od prvých minút.' : 'Pri dlhších tréningoch jedz a pi od začiatku, nie až keď cítiš únavu.'; } }
    if (F.easy && F.hz != null && F.hz <= .25) add('ok', `${nf((1 - F.hz) * 100)} % času si bol v pokojnom tepe, presne na to ľahký tréning je.`); else if (F.easy && F.hz > .25) add('warn', `${nf(F.hz * 100)} % času bol tep v tretej zóne alebo vyššie.`);
    if (F.sim) { const d = Math.round(F.sim.d), what = F.bike ? 'výkon' : 'tempo', n = `${F.sim.n} ${pl(F.sim.n, 'podobného tréningu', 'podobných tréningov', 'podobných tréningov')}`; if (d <= -2) add('ok', `Na rovnaké ${F.bike ? 'watty' : 'tempo'} ti stačil o ${-d} nižší tep ako v priemere ${n} za posledné tri mesiace. ${d <= -8 ? 'Časť rozdielu môže robiť počasie alebo meranie tepu, ale smer je dobrý.' : 'To býva znak lepšej formy.'}`); else if (d >= 4) add('info', `Tep bol na tento ${what} o ${d} vyšší ako v priemere ${n} za posledné tri mesiace.`.replace('tento tempo', 'toto tempo')); }
    if (F.cad && Math.abs(F.cad.d) >= 5) add('info', `Kadencia ${nf(F.cad.c)}, o ${nf(Math.abs(F.cad.d))} ${F.cad.d > 0 ? 'vyššia' : 'nižšia'} ako zvyčajne.`);
    if (S?.vi > 1.12 && F.bike && !F.work && !inside(a)) add('info', `Jazda bola nerovnomerná, normalizovaný výkon je o ${nf((S.vi - 1) * 100)} % nad priemerom.`);
    if (F.heat?.c >= 38.5) add('info', `Teplota tela vystúpila na ${nf(F.heat.c, 1)} °C.`);
    const bad = tone === 'warn' || F.sim?.d >= 4 || L.some(q => q[0] === 'warn'); if (F.slp && F.slp < 6.3 || F.low) { const q = [F.slp < 6.3 ? `spal si len ${hm(F.slp)}` : '', F.low ? `HRV ${nf(F.hrv)} bola pod tvojím bežným rozsahom` : ''].filter(Boolean).join(' a '); add('info', `${q[0].toUpperCase() + q.slice(1)}. ${bad ? 'Aj preto mohlo byť dnes ťažšie.' : 'Napriek tomu to vyšlo.'}`); }
    if (F.tsb < -25) add('info', `Únava je vysoká, forma ${nf(F.tsb)}. Oddych je teraz súčasť tréningu.`);
    if (!L.length) add('mut', F.dur ? `Čas ${hm(a.s / 3600)}, v pláne bolo ${hm(w.pd)}.` : `Čas ${hm(a.s / 3600)}${a.hr ? `, priemerný tep ${a.hr}` : ''}.`);
    const nx = F.next && `${F.next.d}: ${F.next.L.map(q => `${q.t}${q.pd ? `, ${hm(q.pd)}` : ''}`).join(' a ')}.`;
    return { h, tone, L, tip, nx, F };
  }
  /* text pre trénera v prvej osobe */
  function msg(a, w) {
    const { F, h } = make(a, w), { set, hit } = F, o = [], b = [hm(a.s / 3600), a.m > 50 && !F.swim ? `${nf(a.m / 1000, 1)} km` : a.m > 50 ? `${nf(a.m)} m` : '', F.bike && (a.np || a.p) ? `NP ${a.np || a.p} W` : F.run && a.m ? `${pace(a.m / a.s)} /km` : '', a.hr ? `TF ${a.hr}, max ${a.mx}` : ''].filter(Boolean).join(', '); o.push(`${w?.t || a.n}: ${b}.`);
    if (hit && hit.of > 1) o.push(hit.ok === hit.of ? `Všetky úseky v cieli (${hit.of}).` : `V cieli ${hit.ok} z ${hit.of} úsekov${hit.hi ? `, ${hit.hi} nad` : ''}${hit.lo ? `, ${hit.lo} pod` : ''}.`);
    if (set) o.push(`${set.lab}: ${set.v.map(F.f).join(' / ')} ${F.u}${set.h ? `, TF ${set.h.join(' / ')}` : ''}.`);
    if (F.dec != null && Math.abs(F.dec) < 40) o.push(`Drift ${nf(F.dec, 1).replace('-', '−')} %.`); if (F.easy && F.hz > .25) o.push(`Bolo to na ľahký tréning tvrdšie, ${nf(F.hz * 100)} % času nad Z2.`);
    if (F.sim && Math.abs(F.sim.d) >= 3) o.push(`Tep o ${nf(Math.abs(F.sim.d))} ${F.sim.d < 0 ? 'nižší' : 'vyšší'} ako pri podobných tréningoch.`);
    if (F.slp) o.push(`Spal som ${hm(F.slp)}${F.hrv ? `, HRV ${nf(F.hrv)}` : ''}.`); if (F.rpe) o.push(`Náročnosť ${F.rpe} z 10.`); return o.join('\n');
  }
  /* podklady pre AI: len čísla z tohto tréningu a z rána */
  function data(a, w) { const { F, h, L } = make(a, w), I = F.I, r1 = v => v == null ? undefined : Math.round(v * 10) / 10, P = r => ({ usek: r.n, trvanie: mmss(r.s), hodnota: F.val(r) ? `${F.f(F.val(r))} ${F.u}` : undefined, ciel: r.tg ? K.tg(r.tg, F.k) : undefined, splnenie: { ok: 'v cieli', hi: 'nad cieľom', lo: 'pod cieľom' }[r.hit], tep: r.hr || undefined, tepMax: r.mx || undefined });
    return { sport: { Bike: 'bicykel', Run: 'beh', Swim: 'plávanie', Strength: 'sila' }[F.k] || 'iné', nazov: w?.t || undefined, zadanie: w?.x ? String(w.x).slice(0, 1500) : undefined, datum: a.d, vnutri: inside(a), trvanie: hm(a.s / 3600), vPlane: w?.pd ? hm(w.pd) : undefined, vzdialenostKm: a.m ? r1(a.m / 1000) : undefined, prevysenieM: a.el || undefined, vykonW: F.bike ? a.p || undefined : undefined, normalizovanyW: a.np || undefined, ftp: F.bike ? F.X.zones?.ftp : undefined, tempo: F.run && a.m ? `${pace(a.m / a.s)} /km` : F.swim && a.m ? `${paceS(a.m / a.s)} /100 m` : undefined, tep: a.hr || undefined, tepMax: a.mx || undefined, kadencia: a.c || undefined, casVTepovychZonachMin: a.z?.map(z => Math.round(z / 60)), tss: w?.at ? Math.round(w.at) : undefined, tssVPlane: w?.pt ? Math.round(w.pt) : undefined, useky: I?.R?.length > 1 ? I.R.slice(0, 40).map(P) : undefined, driftPercent: r1(F.dec), narocnostZ10: F.rpe || undefined, teplotaTelaMax: F.heat?.c, rano: { spanok: F.slp ? hm(F.slp) : undefined, hrv: F.hrv || undefined, hrvPodBeznym: F.low || undefined, formaTSB: r1(F.tsb) }, zistilaAppka: [h, ...L.map(q => q[1])] }; }
  return { make, msg, data };
};
