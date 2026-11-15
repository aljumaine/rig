'use strict';
// Rig preview: chop
// ================================================================ Chop
let chopSlices = [], brush = 0;
const TRACKS = ['Low', 'Mid', 'Top', 'Air'];
function sliceCount() { return Math.round(params(byKey('chop')).slices); }
function recomputeSlices() {
  const it = bank.chop; if (!it) { chopSlices = []; return; }
  const n = sliceCount(), d = it.data, N = d.length, mode = state.chop.model;
  let starts = [];
  if (mode === 1) {
    const hop = 512, frames = Math.floor(N / hop), e = new Float32Array(frames);
    for (let k = 0; k < frames; k++) { let s = 0; for (let i = 0; i < hop; i++) { const v = d[k * hop + i]; s += v * v; } e[k] = Math.sqrt(s / hop); }
    const cand = [];
    for (let k = 2; k < frames - 1; k++) { const fl = e[k] - Math.max(e[k - 1], e[k - 2]); if (fl > 0.02 && e[k] >= e[k + 1] * 0.9) cand.push([fl, k * hop]); }
    cand.sort((a, b) => b[0] - a[0]);
    const minGap = N / (n * 2.5);
    starts = [0];
    for (const [, p] of cand) { if (starts.length >= n) break; if (starts.every((q) => Math.abs(q - p) > minGap)) starts.push(Math.max(0, p - 256)); }
    for (let i = 0; starts.length < n && i < n * 4; i++) { const p = Math.floor((i % n) * N / n + (i >= n ? N / (2 * n) : 0)); if (starts.every((q) => Math.abs(q - p) > minGap * 0.5)) starts.push(p); }
    starts.sort((a, b) => a - b); starts = starts.slice(0, n);
  } else for (let i = 0; i < n; i++) starts.push(Math.floor(i * N / n));
  chopSlices = starts.map((a, i) => {
    const b = i + 1 < starts.length ? starts[i + 1] : N;
    let zc = 0, en = 0; const m = Math.min(b, a + 4096);
    for (let j = a + 1; j < m; j++) { if ((d[j] >= 0) !== (d[j - 1] >= 0)) zc++; en += d[j] * d[j]; }
    return { a, b, zcr: zc / Math.max(1, m - a), en: en / Math.max(1, m - a) };
  });
  if (brush >= chopSlices.length) brush = 0;
}
function emptySong() { return { seed: 1, tracks: TRACKS.map((name) => ({ name, steps: Array(16).fill(-1), mute: false, pitch: 0, rev: false })), arr: [{ name: 'Full', mask: [1, 1, 1, 1] }] }; }
function remapSong() { const s = state.chop, n = chopSlices.length || 1; if (!s.song) return; s.song.tracks.forEach((tr) => { tr.steps = tr.steps.map((v) => (v < 0 ? -1 : v % n)); }); }
function genSong(seed) {
  const r = mulberry32(seed), P = params(byKey('chop')), n = chopSlices.length, pick = (a) => a[Math.floor(r() * a.length)];
  const byZ = chopSlices.map((s, i) => [s.zcr, i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const byE = chopSlices.map((s, i) => [s.en, i]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  const low = byZ.slice(0, Math.max(1, Math.ceil(n / 4))), top = byZ.slice(-Math.max(1, Math.ceil(n / 4)));
  const mid = byE.filter((i) => !low.includes(i)).slice(0, Math.max(1, Math.ceil(n / 4)));
  const dens = P.density, song = emptySong(); song.seed = seed;
  const [L, Mi, Tp, A] = song.tracks;
  const l0 = pick(low), l1 = pick(low);
  L.steps[0] = l0; if (r() < 0.8) L.steps[r() < 0.5 ? 8 : 10] = l0;
  [3, 6, 11, 14].forEach((st) => { if (r() < dens * 0.45) L.steps[st] = r() < 0.6 ? l0 : l1; });
  L.pitch = r() < 0.2 ? -12 : 0;
  const m0 = pick(mid); Mi.steps[4] = m0; Mi.steps[12] = m0;
  [7, 10, 15].forEach((st) => { if (r() < dens * 0.35) Mi.steps[st] = pick(mid); });
  const t0 = pick(top), t1 = pick(top), every = dens > 0.7 ? 1 : 2;
  for (let st = 0; st < 16; st += every) if (r() < 0.45 + dens * 0.5) Tp.steps[st] = (st % 4 === 2 && r() < 0.5) ? t1 : t0;
  const hits = 1 + Math.floor(r() * 3);
  for (let h = 0; h < hits; h++) A.steps[Math.floor(r() * 16)] = Math.floor(r() * n);
  A.pitch = pick([-12, -7, -5, 0, 5, 7, 12]); A.rev = r() < 0.5;
  const bars = Math.max(4, Math.round(P.length / 4) * 4), chunks = bars / 4, names = [];
  for (let c = 0; c < chunks; c++) {
    if (c === 0 && chunks > 1) names.push('Intro');
    else if (c === chunks - 1 && chunks > 2) names.push('Outro');
    else names.push(r() < P.drop * 0.5 && c > 1 ? 'Drop' : (c % 2 ? 'Full' : (r() < 0.5 ? 'Build' : 'Full')));
  }
  const MASK = { Intro: [0, 0, 1, 1], Build: [1, 0, 1, 1], Full: [1, 1, 1, 1], Drop: [1, 0, 0, 1], Outro: [0, 1, 0, 1] };
  song.arr = []; names.forEach((nm) => { for (let b = 0; b < 4; b++) song.arr.push({ name: nm, mask: MASK[nm] }); });
  return song;
}
const seq = { on: false, step: 0, bar: 0, next: 0, marks: [], hits: [] };
function songStart() { return ensureAudio().then((E) => { if (!seq.on) { seq.on = true; seq.step = 0; seq.bar = 0; seq.next = E.ctx.currentTime + 0.08; seq.marks = []; } if (current.key === 'chop') renderVoice(); return E; }); }
function songStop() { seq.on = false; if (current.key === 'chop') { renderVoice(); markPlayhead(-1); } }
function playSlice(E, idx, t, o) {
  const it = bank.chop, sl = chopSlices[idx]; if (!it || !sl) return null;
  const ctx = E.ctx, B = E.buses.chop, sr = it.sr, a = sl.a / sr, b = sl.b / sr, len = b - a;
  const dur = Math.max(0.02, len * (o.gate || 1)), rate = Math.pow(2, (o.pitch || 0) / 12), real = dur / rate;
  const src = ctx.createBufferSource(); src.buffer = o.rev ? reversedBuffer(ctx, it) : sampleBuffer(ctx, it); src.playbackRate.value = rate;
  const g = ctx.createGain(), peak = 0.8 * (o.gain || 1);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.003); g.gain.setValueAtTime(peak, t + Math.max(0.004, real - 0.015)); g.gain.linearRampToValueAtTime(0, t + real);
  const pn = ctx.createStereoPanner(); pn.pan.value = o.pan || 0;
  src.connect(g); g.connect(pn); pn.connect(B.input);
  src.start(t, o.rev ? (it.data.length / sr - b) : a, dur + 0.01);
  src.onended = () => { try { src.disconnect(); g.disconnect(); pn.disconnect(); } catch (e) {} };
  if (seq.hits.length > 64) seq.hits.shift();
  seq.hits.push({ idx, t, real, rev: !!o.rev });
  return { src, g };
}
function tickChop(E, now, horizon) {
  if (!seq.on) return;
  const s = state.chop, song = s.song; if (!song || !chopSlices.length) return;
  const P = params(byKey('chop')), sd = 60 / P.tempo / 4;
  if (seq.next < now - 0.2) seq.next = now + 0.05;
  while (seq.next < now + horizon) {
    scheduleStep(E, seq.step, seq.bar % song.arr.length, seq.next, P, sd);
    seq.marks.push({ t: seq.next, step: seq.step, bar: seq.bar % song.arr.length }); if (seq.marks.length > 64) seq.marks.shift();
    seq.step++; if (seq.step >= 16) { seq.step = 0; seq.bar = (seq.bar + 1) % song.arr.length; }
    seq.next += sd;
  }
}
function scheduleStep(E, step, bar, t, P, sd) {
  const song = state.chop.song, sec = song.arr[bar], n = chopSlices.length, rnd = mulberry32((song.seed ^ (bar * 7919)) + step * 31);
  const t0 = t + (step % 2 ? sd * P.swing * 0.5 : 0);
  song.tracks.forEach((tr, ti) => {
    const r1 = rnd(), r2 = rnd(), r3 = rnd(), r4 = rnd(), r5 = rnd(), r6 = rnd();
    if (tr.mute || !sec.mask[ti]) return;
    let v = tr.steps[step];
    if (v >= 0 && r1 < P.variation * 0.25) v = (v + 1 + Math.floor(r2 * Math.max(1, n - 1))) % n;
    if (v < 0 && bar % 4 === 3 && step >= 12 && ti < 3 && r3 < P.fills * 0.5) { const first = tr.steps.find((x) => x >= 0); v = first === undefined ? -1 : first; }
    if (v < 0 || v >= n) return;
    const tt = Math.max(E.ctx.currentTime, t0 + (r6 - 0.5) * 0.014 * P.humanize);
    const o = { pitch: P.pitch + tr.pitch, rev: tr.rev || r4 < P.reverse * 0.3, gate: P.gate, gain: ti === 3 ? 0.7 : 1, pan: [0, 0, 0.25, -0.3][ti] };
    playSlice(E, v, tt, o);
    if (r5 < P.stutter * 0.25) playSlice(E, v, tt + sd / 2, { ...o, gain: o.gain * 0.75 });
  });
}
function chopBrush(i) { if (i < chopSlices.length) { brush = i; document.querySelectorAll('.key').forEach((k) => k.classList.toggle('brush', +k.dataset.idx === brush)); const el = $('brushText'); if (el) el.textContent = 'Brush: slice ' + pad2(brush + 1); } }

// ================================================================ scheduler
setInterval(() => { if (!engine) return; const now = engine.ctx.currentTime; tickAmbient(engine, now, 0.25); tickChop(engine, now, 0.15); tickClock(engine, now, 0.15); tickBloom(engine, now, 0.12); tickParts(engine, now, 0.2); tickDnb(); if (typeof tickTape === 'function') tickTape(engine, now, 0.2); }, 40);

