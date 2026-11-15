'use strict';
// Rig preview: screens (Home, Bloom, Song, Add track, Export)
// Each is a full-screen view drawn into #screen. Bloom really plays the tracks on the project clock.

const SCREENS = ['home', 'bloom', 'dnb', 'guides', 'song', 'add', 'export', 'collection'];
project.key = { root: 0, mode: 'minor' };

// ---------------- playing a note on any track (not just the selected one)
function trackParams(tr) { const I = byKey(tr.kind), saved = state[I.key]; state[I.key] = tr.st; const P = params(I); state[I.key] = saved; return P; }
function playOnTrack(tr, midi, vel, dur, extra, lock) {
  const E = engine; if (!E || !tr) return;
  const B = E.tbus[tr.id]; if (!B) return;
  const I = byKey(tr.kind), P = lock ? { ...trackParams(tr), ...lock } : trackParams(tr), pan = (Math.random() * 2 - 1) * 0.3;
  const f = midiFreq(midi + Math.round(P.pitch || 0)) * Math.pow(2, (P.fine || 0) / 1200);
  let v = null;
  try {
    if (I.key === 'macro') v = macroVoice(E, B, f, vel, P, tr.st.model, pan, null);
    else if (I.key === 'shape') v = shapeVoice(E, B, f, vel, P, tr.st.model, pan, null);
    else if (I.key === 'resonator') v = resonatorVoice(E, B, f, vel, P, tr.st.model, pan);
    else if (I.key === 'modal') v = modalVoice(E, B, f, vel, P, pan);
    else if (I.key === 'orbit') v = orbitVoice(E, B, f, vel, P, tr.st.model, pan);
    else if (I.key === 'ambient') v = ambientVoice(E, B, f, vel, P, tr.st.mode, pan);
    else if (I.key === 'crate') { crateVoice(E, B, midi - 36, vel, P, (Math.random() * 2 - 1) * (P.width || 0) * 0.7); return; }
    else if (I.key === 'chop') { if (chopSlices.length) playSlice(E, (extra || 0) % chopSlices.length, E.ctx.currentTime + 0.002, { pitch: P.pitch, gate: P.gate, gain: vel }); return; }
  } catch (e) { return; }
  if (v) setTimeout(() => { try { v.stop(E.ctx.currentTime); } catch (e) {} }, Math.max(60, dur * 1000));
}

// ---------------- Bloom: Euclidean rings, one per track, all on the project clock
const euclid = (n, k, rot) => Array.from({ length: n }, (_, i) => ((((i + rot) % n + n) % n) * k) % n < k);
const NOTE_MODES = ['chord', 'root', 'arp', 'thirds', 'scale'];
let bloomPrev = null;
function bloomUndo() { if (!bloomPrev) return; const { key, ...rest } = bloomPrev; Object.assign(bloom, rest); if (key) setProjectKey(key.root, key.mode); if (clock.playing && engine) bloomStart(engine.ctx.currentTime + 0.05); bloomPrev = null; renderScreen(); toast('Previous bloom back'); sfx('back'); }
const bloom = { enabled: true, mode: 0, barsPerCycle: 1, barsPerChord: 2, prog: [0, 5, 3, 4], rings: [], hits: [], sel: 0, chordIdx: 0, gen: null };
function defaultRings() {
  const want = [['macro', 16, 5, 0, 'chord'], ['shape', 12, 7, 2, 'root'], ['resonator', 10, 4, 1, 'arp'], ['modal', 7, 3, 0, 'thirds'], ['chop', 16, 9, 0, 'slices'], ['ambient', 5, 2, 1, 'scale']];
  bloom.rings = want.map(([kind, steps, hits, turn, notes]) => { const tr = tracksOf(kind)[0]; return tr ? { trackId: tr.id, steps, hits, turn, notes, oct: kind === 'shape' ? -1 : 0, on: true, k: 0, nextT: 0 } : null; }).filter(Boolean);
}
defaultRings();
const MODES = [['Polyrhythm', 'every ring shares one bar'], ['Phase', 'rings drift slowly apart'], ['Turning', 'each ring rotates every cycle']];
function keyMidi(deg, oct) { const st = SCALES[project.key.mode], n = st.length, o = Math.floor(deg / n), d = ((deg % n) + n) % n; return 12 * (oct + 4) + project.key.root + st[d] + 12 * o; }
function chordName(deg) {
  const a = keyMidi(deg, 0), b = keyMidi(deg + 2, 0), c = keyMidi(deg + 4, 0), third = b - a, fifth = c - a;
  return NOTE[a % 12] + (fifth === 6 ? 'dim' : third === 3 ? 'm' : '');
}
function bloomBeat() { return clockBeat(); }
function currentChordDeg() { const bar = Math.floor(bloomBeat() / 4); return bloom.prog[Math.floor(bar / bloom.barsPerChord) % bloom.prog.length]; }
function cycleLen(ri) { const r = bloom.rings[ri], base = bloom.barsPerCycle * 4 * 60 / clock.bpm * ((r && r.speed) || 1); return bloom.mode === 1 ? base * (1 + ri * 0.018) : base; }
// a ring plays its euclid rhythm until you edit it; then your pattern (mask) is the truth
function ringPat(r, rot) { if (r.mask && r.mask.length === r.steps) return r.mask; return euclid(r.steps, r.hits, rot); }
function ringToggleStep(r, step) { const rot = r.turn + (bloom.mode === 2 && clock.playing ? Math.floor(r.k / r.steps) : 0); if (!r.mask || r.mask.length !== r.steps) r.mask = ringPat(r, rot).slice(); r.mask[step] = r.mask[step] ? 0 : 1; r.hits = r.mask.filter(Boolean).length; }
function ringMoveStep(r, from, to) { const rot = r.turn + (bloom.mode === 2 && clock.playing ? Math.floor(r.k / r.steps) : 0); if (!r.mask || r.mask.length !== r.steps) r.mask = ringPat(r, rot).slice(); if (from === to || !r.mask[from] || r.mask[to]) return false; r.mask[from] = 0; r.mask[to] = 1; return true; }
function bloomStart(t0) { bloom.rings.forEach((r) => { r.k = 0; r.nextT = t0; }); bloom.hits = []; }
function tickBloom(E, now, horizon) {
  if (!clock.playing || !bloom.enabled) return;
  bloom.rings.forEach((r, ri) => {
    if (r.nextT < now - 0.25) { r.nextT = now; }
    const stepT = cycleLen(ri) / r.steps;
    while (r.nextT < now + horizon) {
      const step = r.k % r.steps, rot = r.turn + (bloom.mode === 2 ? Math.floor(r.k / r.steps) : 0);
      if (r.on && ringPat(r, rot)[step] && (!(r.prob < 1) || Math.random() < r.prob)) fireRing(E, r, ri, step, r.nextT, stepT);
      r.k++; r.nextT += stepT;
    }
  });
}
// ---------------- what a ring plays on one hit (shared by playback and MIDI export, so both match)
// Roles keep parts apart: the bass sits low, one ring holds the chords, melodies sit above them.
const ROLE_OF = { shape: 'bass', macro: 'chords', resonator: 'arp', modal: 'lead', flux: 'lead', prism: 'arp', drift: 'chords', crate: 'drums', ambient: 'texture', chop: 'drums' };
const hash01 = (a, b) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35); h ^= h >>> 13; h = Math.imul(h, 0x27d4eb2f); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function voiceChord(degs, oct, center) {
  // move each chord tone by octaves so it sits closest to the previous chord: smooth voice leading, no jumps
  return degs.map((d) => { let m = keyMidi(d, oct); while (m - center > 6) m -= 12; while (center - m > 6) m += 12; return m; }).sort((a, b) => a - b);
}
let chopRoles = null;
function chopRoleSlice(step, steps) {
  if (!chopSlices.length) return 0;
  if (!chopRoles || chopRoles.n !== chopSlices.length) {
    const byZ = chopSlices.map((s, i) => [s.zcr, i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    const byE = chopSlices.map((s, i) => [s.en, i]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
    const low = byZ[0], top = byZ[byZ.length - 1], mid = byE.find((i) => i !== low && i !== top) ?? byE[0];
    chopRoles = { n: chopSlices.length, low, mid, top };
  }
  const q = steps / 4, onBeat = step % q === 0, beat = Math.floor(step / q);
  if (onBeat && (beat === 0 || beat === 2)) return chopRoles.low;
  if (onBeat) return chopRoles.mid;
  return chopRoles.top;
}
function ringEvent(r, k, step, deg) {
  const q = r.steps % 4 === 0 ? r.steps / 4 : 0;
  const accent = step === 0 ? 1 : (q && step % q === 0 ? 0.88 : 0.68);
  const oct = r.oct || 0;
  let notes, len = 0.9;
  switch (r.notes) {
    case 'chord': {
      const center = r.center || keyMidi(0, oct) + 7;
      notes = voiceChord([deg, deg + 2, deg + 4], oct, center);
      r.center = notes[1]; len = 2.6; break;
    }
    case 'root': notes = [keyMidi(deg + (k % 8 === 7 && hash01(k, 3) < 0.4 ? 4 : 0), oct - 1)]; break;
    case 'arp': notes = [keyMidi(deg + [0, 2, 4, 7][k % 4], oct)]; break;
    case 'thirds': notes = [keyMidi(deg + (k % 2 ? 2 : 4), oct)]; break;
    case 'slices': notes = [chopRoleSlice(step, r.steps)]; break;
    default: { // a melody that leans on chord tones and moves mostly by step
      const pool = [0, 2, 4, 0, 2, 4, 1, 5, 7];
      notes = [keyMidi(deg + pool[Math.floor(hash01(k, r.steps * 31 + r.hits) * pool.length)], oct)];
      len = 1.4;
    }
  }
  return { notes, vel: (r.notes === 'chord' ? 0.55 : 0.8) * accent, len };
}
function fireRing(E, r, ri, step, t, stepT) {
  const tr = trackById(r.trackId); if (!tr || tr.mute) return;
  const deg = currentChordDeg(), ev = ringEvent(r, r.k, step, deg);
  const humanize = r.notes === 'chord' || r.notes === 'slices' ? 0 : (Math.random() - 0.5) * 0.012;
  const delay = Math.max(0, (t + humanize - E.ctx.currentTime) * 1000);
  setTimeout(() => {
    ev.notes.forEach((m) => playOnTrack(tr, r.notes === 'slices' ? 60 : m, ev.vel, stepT * ev.len, r.notes === 'slices' ? m : 0));
    bloom.hits.push({ ri, step, at: performance.now() }); if (bloom.hits.length > 120) bloom.hits.shift();
  }, delay);
}

// ---------------- Generate: build 8 candidate blooms, score each, keep the best
const KEY_MODES = Object.keys(SCALES).filter((k) => k !== 'chromatic');
const PROGS = [[0, 5, 3, 4], [0, 3, 0, 4], [5, 3, 0, 4], [0, 2, 5, 4], [0, 4, 5, 3], [0, 5, 1, 4], [0, 3, 4, 3], [5, 4, 3, 4]];
function makeRing(tr, role, r, allowOdd) {
  const pick = (a) => a[Math.floor(r() * a.length)], base = { trackId: tr.id, turn: 0, oct: 0, on: true, k: 0, nextT: 0, role };
  switch (role) {
    case 'bass': { const steps = pick([8, 16, 16]); return { ...base, steps, hits: steps === 8 ? pick([2, 3, 3, 4]) : pick([3, 4, 5, 6]), notes: 'root' }; }
    case 'chords': { const steps = pick([4, 8, 8, 16]); return { ...base, steps, hits: steps === 4 ? pick([1, 2]) : steps === 8 ? pick([2, 3]) : pick([3, 4, 5]), notes: 'chord' }; }
    case 'drums': return { ...base, steps: 16, hits: pick([5, 6, 7, 8, 9]), notes: 'slices' };
    case 'texture': { const steps = allowOdd ? pick([5, 6, 7]) : pick([4, 8]); return { ...base, steps, hits: pick([1, 2]), turn: Math.floor(r() * steps), notes: 'scale', oct: 1, prob: pick([1, 1, 0.75, 0.5]) }; }
    case 'lead': { const steps = allowOdd ? pick([5, 6, 7, 12]) : pick([8, 16]); return { ...base, steps, hits: Math.max(2, Math.round(steps * (0.2 + r() * 0.18))), turn: Math.floor(r() * steps), notes: 'scale', oct: 1 }; }
    default: { const steps = allowOdd ? pick([5, 6, 7, 12]) : pick([8, 16]); return { ...base, steps, hits: Math.max(2, Math.round(steps * (0.3 + r() * 0.25))), turn: Math.floor(r() * steps), notes: pick(['arp', 'arp', 'thirds']), oct: 1 }; }
  }
}
function bloomCandidate(seed) {
  const r = mulberry32(seed), pick = (a) => a[Math.floor(r() * a.length)];
  const c = { seed, prog: pick(PROGS), mode: r() < 0.6 ? 0 : (r() < 0.5 ? 1 : 2), barsPerChord: pick([1, 2, 2, 4]),
    key: { root: Math.floor(r() * 12), mode: pick(['minor', 'minor', 'major', 'dorian', 'pentatonic', 'lydian', 'mixolydian', 'hirajoshi']) }, rings: [] };
  const pool = project.tracks.filter((t) => t.kind !== 'tape' && !t.mute);
  const used = new Set(), taken = new Set();
  const want = 3 + Math.floor(r() * 4);
  let oddLeft = r() < 0.5 ? 1 : 0;
  for (const role of ['bass', 'chords', 'drums', 'arp', 'lead', 'texture']) {
    if (c.rings.length >= want) break;
    let tr = pool.find((t) => !taken.has(t.id) && ROLE_OF[t.kind] === role);
    if (!tr && (role === 'arp' || role === 'lead')) tr = pool.find((t) => !taken.has(t.id) && !['chop', 'ambient'].includes(t.kind));
    if (!tr || used.has(role)) continue;
    if (role === 'drums' && (!chopSlices.length || r() < 0.25)) continue;
    const odd = oddLeft > 0 && ['arp', 'lead', 'texture'].includes(role) && r() < 0.6;
    if (odd) oddLeft--;
    c.rings.push(makeRing(tr, role, r, odd)); used.add(role); taken.add(tr.id);
  }
  return c;
}
let taste = [];
try { taste = JSON.parse(localStorage.getItem('rig-taste') || '[]'); } catch (e) { taste = []; }
function bloomFeatures(c) {
  const density = c.rings.reduce((s, g) => s + g.hits, 0) / bloom.barsPerCycle;
  return { density, odd: c.rings.filter((g) => g.steps % 4 !== 0).length, mode: c.mode, rings: c.rings.length };
}
function scoreBloom(c) {
  const f = bloomFeatures(c), roles = new Set(c.rings.map((g) => g.role));
  let s = -Math.abs(f.density - 13) * 0.6;                 // about 13 hits a bar: busy enough to move, not crowded
  if (roles.has('bass')) s += 2; if (roles.has('chords')) s += 2; if (roles.has('drums')) s += 1;
  if (f.odd > 1) s -= 6;                                  // one off-kilter ring is interesting; two sounds unsteady
  if (f.rings >= 4 && f.rings <= 5) s += 1;
  if (new Set(c.rings.map((g) => g.steps)).size >= 2) s += 0.5;
  if (taste.length) { // a lean, not a leash: capped so Keep cannot collapse the variety                                     // lean toward what you kept before
    const avg = (k) => taste.reduce((a, t) => a + t[k], 0) / taste.length;
    s -= Math.min(2.5, Math.abs(f.density - avg('density')) * 0.35);
    s -= Math.min(1.6, Math.abs(f.odd - avg('odd')) * 0.8);
    s += taste.filter((t) => t.mode === f.mode).length / taste.length;
  }
  return s;
}
let bloomHist = [];
function bloomAddRing() {
  if (bloom.rings.length >= 8) return toast('Eight rings is the limit');
  const used = new Set(bloom.rings.map((r) => r.trackId));
  const tr = project.tracks.find((t) => t.kind !== 'tape' && !used.has(t.id)) || project.tracks.find((t) => t.kind !== 'tape');
  if (!tr) return;
  const r = mulberry32(freshSeed());
  const ring = makeRing(tr, tr.kind === 'chop' ? 'drums' : ROLE_OF[tr.kind] || 'arp', r, r() < 0.3);
  ring.nextT = clock.playing && engine ? engine.ctx.currentTime : 0;
  bloom.rings.push(ring); bloom.sel = bloom.rings.length - 1;
  sfx('gen'); rumble(60, 0.4); toast('New orbit · ' + tr.name);
  if (project.view === 'bloom') renderScreen();
}
function genBloom(seed) {
  let best = null, bestS = -Infinity;
  for (let i = 0; i < 8; i++) {
    const c = bloomCandidate((seed + i * 1013904223) >>> 0); let s = scoreBloom(c);
    const f = bloomFeatures(c);
    for (const h of bloomHist) s -= Math.max(0, 2 - Math.abs(f.density - h.density) * 0.5) * 0.5 + (f.rings === h.rings ? 0.5 : 0) + (c.key.mode === h.keyMode ? 0.7 : 0); // not the same bloom twice
    if (s > bestS) { best = c; bestS = s; }
  }
  bloomHist.push({ ...bloomFeatures(best), keyMode: best.key.mode }); if (bloomHist.length > 3) bloomHist.shift();
  bloom.prog = best.prog; bloom.mode = best.mode; bloom.barsPerChord = best.barsPerChord; bloom.rings = best.rings; bloom.sel = 0;
  setProjectKey(best.key.root, best.key.mode);
  const r = mulberry32(seed);
  const name = ADJ[Math.floor(r() * ADJ.length)] + ' ' + ['Bloom', 'Orbit', 'Garden', 'Spiral', 'Tide', 'Chorus'][Math.floor(r() * 6)];
  bloom.gen = { name, seed, score: +bestS.toFixed(1) };
  if (clock.playing) bloomStart(engine.ctx.currentTime + 0.05);
  return name;
}
function keepBloom() {
  taste.push({ ...bloomFeatures({ rings: bloom.rings, mode: bloom.mode }) });
  taste = taste.slice(-20);
  try { localStorage.setItem('rig-taste', JSON.stringify(taste)); } catch (e) {}
  toast('Kept · Generate will lean this way');
}
function mutateBloom() {
  const r = mulberry32(freshSeed());
  bloom.rings.forEach((g) => {
    delete g.mask; // a mutation re-rolls the rhythm, so hand edits give way
    if (r() < 0.5) g.hits = Math.max(1, Math.min(g.steps - 1, g.hits + (r() < 0.5 ? -1 : 1)));
    if (r() < 0.4 && g.role !== 'bass' && g.role !== 'drums') g.turn = (g.turn + 1) % g.steps;
    if (r() < 0.2 && (g.notes === 'arp' || g.notes === 'thirds')) g.notes = g.notes === 'arp' ? 'thirds' : 'arp';
    if (r() < 0.2 && g.role !== 'bass') g.prob = [1, 0.75, 0.5][Math.floor(r() * 3)];
  });
  // one bigger move per press: re-roll a whole ring, stretch the harmony, or re-shuffle the progression
  const big = r();
  if (big < 0.3 && bloom.rings.length) { const i = Math.floor(r() * bloom.rings.length), old = bloom.rings[i], tr = trackById(old.trackId); if (tr) bloom.rings[i] = { ...makeRing(tr, old.role || 'arp', r, r() < 0.4), on: old.on }; }
  else if (big < 0.5) bloom.barsPerChord = [1, 2, 2, 4][Math.floor(r() * 4)];
  else if (big < 0.8) bloom.prog = bloom.prog.slice(1).concat(bloom.prog[0]);
}

// ---------------- MIDI export of the Bloom (one track per ring, same notes as playback)
function bloomMidi(bars = 8) {
  const ppq = 480, enc = (n) => { const b = [n & 0x7f]; while ((n >>= 7)) b.unshift((n & 0x7f) | 0x80); return b; };
  const str = (s) => [...s].map((c) => c.charCodeAt(0) & 0x7f), u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  const tracks = [], tempo = Math.round(60000000 / clock.bpm);
  tracks.push([0, 0xff, 0x51, 3, (tempo >> 16) & 255, (tempo >> 8) & 255, tempo & 255, 0, 0xff, 0x58, 4, 4, 2, 24, 8, 0, 0xff, 0x2f, 0]);
  bloom.rings.forEach((r0, ri) => {
    const tr = trackById(r0.trackId); if (!tr || r0.notes === 'slices') return;
    const r = { ...r0, center: 0 }, ev = [], cycTicks = bloom.barsPerCycle * 4 * ppq, total = bars * 4 * ppq, stepTicks = cycTicks / r.steps;
    for (let k = 0; k * stepTicks < total; k++) {
      const step = k % r.steps, rot = r.turn + (bloom.mode === 2 ? Math.floor(k / r.steps) : 0);
      if (!ringPat(r, rot)[step]) continue;
      const tick = Math.round(k * stepTicks), bar = Math.floor(tick / (4 * ppq)), deg = bloom.prog[Math.floor(bar / bloom.barsPerChord) % bloom.prog.length];
      const e = ringEvent(r, k, step, deg), len = Math.round(stepTicks * e.len), vel = Math.max(1, Math.min(127, Math.round(e.vel * 127)));
      e.notes.forEach((m) => { ev.push([tick, 0x90 | (ri % 16), m, vel]); ev.push([tick + len, 0x80 | (ri % 16), m, 0]); });
    }
    ev.sort((a, b) => a[0] - b[0] || (a[1] & 0xf0) - (b[1] & 0xf0));
    const out = [0, 0xff, 0x03, ...enc(tr.name.length), ...str(tr.name)]; let last = 0;
    ev.forEach(([t, s, n, v]) => { out.push(...enc(t - last), s, n, v); last = t; });
    out.push(0, 0xff, 0x2f, 0);
    tracks.push(out);
  });
  const bytes = [...str('MThd'), ...u32(6), 0, 1, 0, tracks.length, (ppq >> 8) & 255, ppq & 255];
  tracks.forEach((t) => bytes.push(...str('MTrk'), ...u32(t.length), ...t));
  return new Uint8Array(bytes);
}

// ---------------- navigation
function showScreen(name) { project.view = name; allOff(); closeAddMenu(); if (location.hash !== '#' + name) history.replaceState(null, '', '#' + name); renderAll(); }
function renderScreen() {
  const box = $('screen'); box.innerHTML = '';
  const v = project.view;
  box.className = 'screen sc-' + v;
  if (v === 'home') renderHome(box);
  else if (v === 'bloom') renderBloom(box);
  else if (v === 'song') renderSong(box);
  else if (v === 'add') renderAdd(box);
  else if (v === 'export') renderExport(box);
  else if (v === 'dnb') renderDnb(box);
  else if (v === 'guides') renderGuides(box);
  else if (v === 'collection') renderCollection(box);
  wireDials(box);
}
// ---------------- the four dials: drag on screen, arrow keys, or the two sticks
const DIAL_INPUTS = ['Highlight + R stick', 'Highlight + R stick', 'R stick ←→', 'R stick ↑↓'];
const DIAL_COLORS = ['#4a8cff', '#3fd17a', 'var(--ink)', '#ff8a1f'];
const GLOBAL_DIALS = [
  { label: 'Tempo', get: () => clock.bpm, set: (v) => setBpm(v), min: 60, max: 180, step: 1, fmt: (v) => v + ' BPM' },
  { label: 'Master', get: () => project.master, set: (v) => { project.master = v; applyMix(); }, min: 0, max: 1, step: 0.02, fmt: (v) => volDb(v) + ' dB' },
  { label: 'Key', get: () => project.key.root, set: (v) => setProjectKey(v, project.key.mode), min: 0, max: 11, step: 1, wrap: true, fmt: (v) => NOTE[v] },
  { label: 'Scale', get: () => Math.max(0, KEY_MODES.indexOf(project.key.mode)), set: (v) => setProjectKey(project.key.root, KEY_MODES[v]), min: 0, max: KEY_MODES.length - 1, step: 1, wrap: true, fmt: (v) => KEY_MODES[v] }
];
function ringDials() {
  const r = () => bloom.rings[bloom.sel];
  const none = { label: '—', get: () => 0, set: () => {}, min: 0, max: 1, step: 1, fmt: () => 'no ring' };
  if (!r()) return [none, none, none, none];
  return [
    { label: 'Hits', get: () => r().hits, set: (v) => { r().hits = v; }, min: 0, max: r().steps, step: 1, fmt: (v) => String(v) },
    { label: 'Steps', get: () => r().steps, set: (v) => { const g = r(); g.steps = v; g.hits = Math.min(g.hits, v); g.turn %= v; }, min: 2, max: 32, step: 1, fmt: (v) => String(v) },
    { label: 'Turn', get: () => r().turn, set: (v) => { r().turn = v; }, min: 0, max: r().steps - 1, step: 1, wrap: true, fmt: (v) => '+' + v },
    { label: 'Octave', get: () => r().oct || 0, set: (v) => { r().oct = v; }, min: -2, max: 2, step: 1, fmt: (v) => (v > 0 ? '+' : '') + v }
  ];
}
function dialsFor(view) { return view === 'bloom' ? ringDials() : GLOBAL_DIALS; }
function dialBar(defs, hint) {
  if (defs === GLOBAL_DIALS) return ''; // tempo, master, key and scale live in Song settings (the BPM chip at the top)
  return '<div class="dialbar">' + defs.map((d, i) => {
    const v = d.get(), n = (v - d.min) / Math.max(1e-9, d.max - d.min);
    return '<div class="dial" role="slider" tabindex="0" data-dial="' + i + '" aria-label="' + d.label + '" aria-valuetext="' + esc(d.fmt(v)) + '" title="Drag up or down, or use ' + DIAL_INPUTS[i] + '">'
      + '<span class="dring" style="--dc:' + DIAL_COLORS[i] + ';--rot:' + (-135 + 270 * n).toFixed(0) + 'deg"></span>'
      + '<span class="dtx"><small>' + DIAL_INPUTS[i] + '</small><b>' + d.label + ' <em>' + esc(d.fmt(v)) + '</em></b></span></div>';
  }).join('') + '<span class="dhint">' + hint + '</span></div>';
}
function dialStep(i, dir) {
  const d = dialsFor(project.view)[i]; if (!d || d.label === '—') return;
  let v = d.get() + dir * d.step;
  if (d.wrap) { const span = d.max - d.min + d.step; v = ((v - d.min) % span + span) % span + d.min; }
  v = Math.max(d.min, Math.min(d.max, Math.round(v / d.step) * d.step));
  d.set(+v.toFixed(4));
}
function refreshDials(box) {
  const defs = dialsFor(project.view);
  box.querySelectorAll('[data-dial]').forEach((el2) => {
    const d = defs[+el2.dataset.dial]; if (!d) return;
    const v = d.get(), n = (v - d.min) / Math.max(1e-9, d.max - d.min);
    el2.querySelector('.dring').style.setProperty('--rot', (-135 + 270 * n).toFixed(0) + 'deg');
    el2.querySelector('em').textContent = d.fmt(v); el2.setAttribute('aria-valuetext', d.fmt(v));
  });
}
function wireDials(box) {
  box.querySelectorAll('[data-dial]').forEach((el2) => {
    const i = +el2.dataset.dial;
    el2.addEventListener('pointerdown', (e) => {
      el2.setPointerCapture(e.pointerId); let y0 = e.clientY;
      el2.onpointermove = (ev) => { const dy = y0 - ev.clientY; if (Math.abs(dy) >= 14) { dialStep(i, Math.sign(dy)); y0 = ev.clientY; refreshDials(box); } };
      el2.onpointerup = el2.onpointercancel = () => { el2.onpointermove = null; renderScreen(); const again = $('screen').querySelector('[data-dial="' + i + '"]'); if (again) again.focus({ preventScroll: true }); };
    });
    el2.addEventListener('keydown', (e) => {
      const dir = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -1 : 0;
      if (!dir) return; e.preventDefault(); e.stopPropagation(); dialStep(i, dir); renderScreen();
      const again = $('screen').querySelector('[data-dial="' + i + '"]'); if (again) again.focus({ preventScroll: true });
    });
  });
}
// sticks: held deflection repeats the step, faster the further you push
const stickAcc = [0, 0, 0, 0]; let stickLast = 0, stickDirty = 0;
function stickDials(gp) {
  if (dialsFor(project.view) === GLOBAL_DIALS) return;
  const now = performance.now(), dt = Math.min(0.1, (now - (stickLast || now)) / 1000); stickLast = now;
  const ax = [0, 0, gp.axes[2] || 0, -(gp.axes[3] || 0)]; // the left stick moves the highlight now
  for (let i = 0; i < 4; i++) {
    const a = Math.abs(ax[i]) > 0.25 ? ax[i] : 0;
    if (!a) { stickAcc[i] = 0; continue; }
    stickAcc[i] += a * dt * (4 + 10 * Math.abs(a));
    if (Math.abs(stickAcc[i]) >= 1) { dialStep(i, Math.sign(stickAcc[i])); stickAcc[i] -= Math.sign(stickAcc[i]); stickDirty = now; }
  }
  if (stickDirty && now - stickDirty > 90) { stickDirty = 0; renderScreen(); }
  else if (stickDirty) refreshDials($('screen'));
}

function screenHead(title, sub, shadow) {
  return '<div class="schead"><button class="back" data-go="home">‹ Home</button><h1 class="sctitle" style="text-shadow: 4px 4px 0 ' + shadow + '">' + title + '</h1><p class="scsub">' + sub + '</p><span class="grow"></span></div>';
}
function wireGo(box) { box.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => select(b.dataset.go))); }

// ---------------- Home
// Home: the project, a short "Next up" list that points at the useful next thing, and your tracks
function homeItems() {
  const out = [], seen = new Set(), add = (n, sub, go, k) => { if (seen.has(n) || out.length >= 4) return; seen.add(n); out.push([n, sub, go, k || '']); };
  if (opts.seqGen) add('Generate ambient + D&B', 'One press: an ambient scene and a drum & bass track, both editable', () => genSequential(), 'Y');
  if (isGuided() && !dnb.completed) { const st = DNB_STEPS[Math.min(dnb.sel || 0, DNB_STEPS.length - 1)]; add('Continue your song', 'Drum & bass guide · step ' + ((dnb.sel || 0) + 1) + ': ' + st.name, 'dnb'); }
  if (ig.on && trackById(ig.trackId)) { const G = IGUIDES[ig.kind]; add('Continue the ' + byKey(ig.kind).name + ' guide', 'Step ' + (ig.step + 1) + ' of ' + G.steps.length + ': ' + G.steps[ig.step].h, () => { select(ig.trackId); renderRail(); }); }
  const empty = project.tracks.find((t) => PART_KINDS.has(t.kind) && !partNotes(t));
  if (empty) add('Play ' + empty.name, 'Nothing recorded yet. Open it, press Rec and play', empty.id, 'View');
  const parts = project.tracks.filter((t) => partNotes(t)).length;
  if (parts >= 2 && !(project.song && project.song.sections.length)) add('Finish the song', 'One press writes an intro, builds, drops and an outro from your loops', 'song', 'Y');
  else if (project.song && project.song.sections.length) add('Your arrangement', project.song.sections.length + ' sections · ' + songTotalBars() + ' bars · play it or tweak it', 'song');
  if (parts) add('Mix it', 'Levels, panning, echo, mute and solo', 'mix');
  if (project.tracks.length < MAX_TRACKS) add('Add a track', project.tracks.length + ' of ' + MAX_TRACKS + ' used', 'add');
  if (!opts.hideGuides) add('Guides', 'Song guides and instrument guides', 'guides');
  if (!opts.hideExport) add('Export', 'Song, stems and MIDI of your parts', 'export');
  return out;
}
const goHome = (g) => (typeof g === 'function' ? g() : select(g));
let homeSel = 0;
function renderHome(box) {
  const tracks = project.tracks.map((tr, i) => { const I = byKey(tr.kind), me = clock.playing && listenId === tr.id, p = tr.st && tr.st.part ? tr.st.part.notes.length : 0, n = esc(tr.name);
    return '<div class="htrack' + (tr.mute ? ' muted' : '') + '" style="--c:' + I.accent + '"><button class="hopen" data-track="' + tr.id + '" aria-label="Open ' + n + '"><span class="hn">' + pad2(i + 1) + '</span><span class="hname">' + n + '</span><span class="hkind">' + I.name + (p ? ' · ' + p + ' notes' : '') + '</span><span class="hmeter"><i data-meter="' + tr.id + '"></i></span></button>'
      + '<span class="hctl"><button class="hc hplay' + (me ? ' on' : '') + '" data-play="' + tr.id + '" data-name="' + n + '" aria-label="' + (me ? 'Stop ' : 'Play only ') + n + '"><span class="ic"></span></button>'
      + (PART_KINDS.has(tr.kind) || tr.kind === 'tape' ? '<button class="hc hrec" data-rec="' + tr.id + '" aria-label="Record over ' + n + '"><span class="dot"></span></button>' : '<span class="hc ghost"></span>')
      + '<button class="hc hmute" data-mute="' + tr.id + '" aria-pressed="' + tr.mute + '" aria-label="Mute ' + n + '">M</button>'
      + '<button class="hc hdel" data-del="' + tr.id + '" aria-label="Delete ' + n + '">✕</button></span></div>'; }).join('');
  box.innerHTML = '<div class="home">'
    + '<div class="hleft"><div class="hproj"><small>Project · ' + project.tracks.length + ' tracks · ' + clock.bpm + ' BPM · ' + NOTE[project.key.root] + ' ' + project.key.mode + '</small><input class="hname-in" aria-label="Project name" maxlength="28" value="' + esc(project.name) + '"></div>'
    + '<small class="hnext">Next up</small><nav class="hmenu" aria-label="Next up">' + homeItems().map(([n, s, go, k], i) => '<button class="hitem' + (i === homeSel ? ' on' : '') + '" data-hi="' + i + '" style="margin-left:' + i * 14 + 'px"><span class="hedge"></span><span class="ht"><b>' + n + '</b><small>' + s + '</small></span>' + (k ? '<span class="hk">' + k + '</span>' : '') + '</button>').join('') + '</nav></div>'
    + '<div class="hright"><div class="hrhead"><b>Tracks</b><small>Open, play, record over, mute or delete</small><button class="hplayall' + (clock.playing && !listenId ? ' on' : '') + '"><span class="ic"></span><span>' + (clock.playing && !listenId ? 'Stop' : 'Play all') + '</span></button></div>' + (project.tracks.length < MAX_TRACKS ? '' : '') + '<div class="htracks">' + tracks + '</div></div>'
    + '</div>' + dialBar(dialsFor(project.view), 'A opens · D-pad moves');
  wireGo(box);
  const items = homeItems(); box.querySelectorAll('[data-hi]').forEach((b) => b.addEventListener('click', () => goHome(items[+b.dataset.hi][2])));
  box.querySelectorAll('.hitem').forEach((b, i) => b.addEventListener('pointerenter', () => { homeSel = i; box.querySelectorAll('.hitem').forEach((x, j) => x.classList.toggle('on', j === i)); }));
  box.querySelectorAll('.hopen').forEach((b) => b.addEventListener('click', () => select(b.dataset.track)));
  box.querySelector('.hplayall').addEventListener('click', playAll);
  box.querySelectorAll('.hplay').forEach((b) => b.addEventListener('click', () => listenTrack(b.dataset.play)));
  box.querySelectorAll('.hrec').forEach((b) => b.addEventListener('click', () => recTrack(b.dataset.rec)));
  box.querySelectorAll('.hmute').forEach((b) => b.addEventListener('click', () => { const tr = trackById(b.dataset.mute); tr.mute = !tr.mute; applyMix(); b.setAttribute('aria-pressed', String(tr.mute)); b.closest('.htrack').classList.toggle('muted', tr.mute); }));
  box.querySelectorAll('.hdel').forEach((b) => b.addEventListener('click', () => {
    const tr = trackById(b.dataset.del); if (!tr) return;
    if (project.tracks.length <= 1) return toast('A project needs one track');
    if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Delete?'; b.setAttribute('aria-label', 'Press again to delete ' + tr.name); clearTimeout(b._t); b._t = setTimeout(() => { b.classList.remove('sure'); b.textContent = '✕'; }, 3000); return; }
    deleteTrack(tr); if (project.view === 'home') { renderScreen(); const f = $('screen').querySelector('.hopen'); if (f) f.focus(); }
  }));
  const ni = box.querySelector('.hname-in'); ni.addEventListener('change', () => { project.name = ni.value.trim() || 'Untitled song'; });
}

// ---------------- Bloom screen
function renderBloom(box) {
  const rows = bloom.rings.map((r, i) => {
    const tr = trackById(r.trackId), I = tr ? byKey(tr.kind) : null;
    const opts = project.tracks.filter((t) => t.kind !== 'tape').map((t) => '<option value="' + t.id + '"' + (t.id === r.trackId ? ' selected' : '') + '>' + esc(t.name) + '</option>').join('');
    const nopts = (tr && tr.kind === 'chop' ? ['slices'] : NOTE_MODES).map((n) => '<option' + (n === r.notes ? ' selected' : '') + '>' + n + '</option>').join('');
    return '<div class="brow' + (i === bloom.sel ? ' sel' : '') + (r.on ? '' : ' off') + '" data-i="' + i + '" style="--c:' + (I ? I.accent : '#888') + '">'
      + '<button class="bon" aria-pressed="' + r.on + '" aria-label="Ring ' + (i + 1) + ' on"></button>'
      + '<select class="btr" aria-label="Track for ring ' + (i + 1) + '">' + opts + '</select>'
      + ['steps', 'hits', 'turn'].map((f) => '<span class="bnum"><button data-f="' + f + '" data-d="-1" aria-label="Fewer ' + f + '">−</button><b>' + r[f] + '</b><button data-f="' + f + '" data-d="1" aria-label="More ' + f + '">+</button></span>').join('')
      + '<select class="bnotes" aria-label="Notes for ring ' + (i + 1) + '">' + nopts + '</select>'
      + '<button class="bprob" aria-label="Chance a note on this ring plays" title="Chance each note plays">' + Math.round((r.prob === undefined ? 1 : r.prob) * 100) + '%</button>'
      + '<button class="bdel" aria-label="Remove ring">×</button></div>';
  }).join('');
  box.innerHTML = '<div class="bloomwrap">'
    + '<div class="bstage"><canvas id="bloomCanvas" aria-label="Bloom rings"></canvas></div>'
    + '<div class="bpanel">'
    + '<div class="bhead"><h1 class="sctitle" style="text-shadow:4px 4px 0 var(--edge)">Bloom</h1><span class="grow"></span><button class="act alt" id="bKeep" title="Generate will lean toward blooms like this">Keep</button>' + (bloomPrev ? '<button class="act alt" id="bUndo">↶ Undo new bloom</button>' : '') + '<button class="mut-btn" id="bMut"><span class="pad round x">X</span>Mutate</button><button class="gen-btn" id="bGen"><span class="pad round y">Y</span>Generate</button></div>'
    + '<div class="bplay"><button class="transport' + (clock.playing ? ' on' : '') + '" id="bPlay"><span class="ic"></span>' + (clock.playing ? 'Stop' : 'Play bloom') + '</button>'
    + '<select id="bRoot" aria-label="Key">' + NOTE.map((n, i) => '<option value="' + i + '"' + (i === project.key.root ? ' selected' : '') + '>' + n + '</option>').join('') + '</select>'
    + '<select id="bMode" aria-label="Scale">' + KEY_MODES.map((m) => '<option' + (m === project.key.mode ? ' selected' : '') + '>' + m + '</option>').join('') + '</select>'
    + '<span class="bname">' + (bloom.gen ? esc(bloom.gen.name) : 'Starter bloom') + '</span></div>'
    + '<div class="bcols"><span></span><span>Track</span><span>Steps</span><span>Hits</span><span>Turn</span><span>Notes</span><span>Chance</span><span></span></div>'
    + '<div class="brows">' + rows + '</div>'
    + '<button class="act alt baddring" id="bAdd"' + (bloom.rings.length >= 8 ? ' disabled' : '') + '>+ Ring</button>'
    + '<div class="seg bmodes">' + MODES.map(([n, s], i) => '<button aria-pressed="' + (i === bloom.mode) + '" data-mode="' + i + '"><b>' + n + '</b><small>' + s + '</small></button>').join('') + '</div>'
    + '<div class="bprog"><small>Chords</small>' + bloom.prog.map((d) => '<span>' + chordName(d) + '</span>').join('') + '<label>change every <select id="bBpc">' + [1, 2, 4].map((b) => '<option value="' + b + '"' + (b === bloom.barsPerChord ? ' selected' : '') + '>' + b + (b === 1 ? ' bar' : ' bars') + '</option>').join('') + '</select></label></div>'
    + '</div></div>' + dialBar(dialsFor(project.view), 'D-pad picks a ring · A plays · B stops');
  const redraw = () => renderScreen();
  box.querySelector('#bPlay').addEventListener('click', () => { playToggle(); setTimeout(redraw, 120); });
  box.querySelector('#bGen').addEventListener('click', () => generate());
  box.querySelector('#bMut').addEventListener('click', () => mutate());
  box.querySelector('#bKeep').addEventListener('click', keepBloom);
  const bu = box.querySelector('#bUndo'); if (bu) bu.addEventListener('click', bloomUndo);
  box.querySelector('#bRoot').addEventListener('change', (e) => { setProjectKey(+e.target.value, project.key.mode); redraw(); });
  box.querySelector('#bMode').addEventListener('change', (e) => { setProjectKey(project.key.root, e.target.value); redraw(); });
  box.querySelector('#bBpc').addEventListener('change', (e) => { bloom.barsPerChord = +e.target.value; });
  box.querySelector('#bAdd').addEventListener('click', bloomAddRing);
  box.querySelectorAll('.bmodes button').forEach((b) => b.addEventListener('click', () => { bloom.mode = +b.dataset.mode; redraw(); }));
  box.querySelectorAll('.brow').forEach((row) => {
    const i = +row.dataset.i, r = bloom.rings[i];
    row.addEventListener('pointerdown', () => { if (bloom.sel !== i) { bloom.sel = i; box.querySelectorAll('.brow').forEach((x) => x.classList.toggle('sel', +x.dataset.i === i)); } });
    row.querySelector('.bon').addEventListener('click', () => { r.on = !r.on; redraw(); });
    row.querySelector('.btr').addEventListener('change', (e) => { r.trackId = e.target.value; const tr = trackById(r.trackId); if (tr.kind === 'chop') r.notes = 'slices'; else if (r.notes === 'slices') r.notes = 'arp'; redraw(); });
    row.querySelector('.bnotes').addEventListener('change', (e) => { r.notes = e.target.value; });
    row.querySelector('.bprob').addEventListener('click', (e) => { const seq = [1, 0.75, 0.5, 0.25]; r.prob = seq[(seq.indexOf(r.prob === undefined ? 1 : r.prob) + 1) % seq.length]; e.currentTarget.textContent = Math.round(r.prob * 100) + '%'; sfx('move'); });
    row.querySelector('.bdel').addEventListener('click', () => { bloom.rings.splice(i, 1); bloom.sel = 0; redraw(); });
    row.querySelectorAll('.bnum button').forEach((b) => b.addEventListener('click', () => { ringNudge(r, b.dataset.f, +b.dataset.d); redraw(); }));
  });
}
function ringNudge(r, f, d) {
  delete r.mask; // nudging steps, hits or turn goes back to the euclid rhythm
  if (f === 'steps') { r.steps = Math.max(2, Math.min(32, r.steps + d)); r.hits = Math.min(r.hits, r.steps); r.turn %= r.steps; }
  else if (f === 'hits') r.hits = Math.max(0, Math.min(r.steps, r.hits + d));
  else r.turn = ((r.turn + d) % r.steps + r.steps) % r.steps;
}
const bsparks = [];
// Bloom as an orrery: the chord is a star; each ring is a tilted orbit; its hits are moons on the orbit;
// a comet runs each orbit at that ring's own speed and the moons flare as it passes. Drag to look around,
// tap an orbit to pick its ring. Perform uses the same view, full screen.
const SPEED_SLOTS = [0.5, 1, 2, 4];
const speedText = (s) => (s === 0.5 ? 'half a bar' : s === 1 ? '1 bar' : s + ' bars');
const orr = { yaw: 0.6, pitch: 0.95, dragging: false, lx: 0, ly: 0, moved: 0, stars: null, flash: [], wired: new WeakSet(), pulse: 0, lastBeat: -1, grab: null, moonPts: [], label: '', labelAt: 0 };
function orrProject(x, y, z, cx, cy, S) {
  const cyw = Math.cos(orr.yaw), syw = Math.sin(orr.yaw), x1 = x * cyw - z * syw, z1 = x * syw + z * cyw;
  const cp = Math.cos(orr.pitch), sp = Math.sin(orr.pitch), y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
  const f = 3.2 / (3.2 + z2); return [cx + x1 * S * f, cy + y2 * S * f, z2, f];
}
function orrRingPoint(ri, a, rad) { // a point on ring ri's tilted plane
  const inc = (ri % 2 ? 1 : -1) * (0.08 + ri * 0.05), node = ri * 0.9;
  let x = Math.cos(a) * rad, z = Math.sin(a) * rad, y = 0;
  const xn = x * Math.cos(node) - z * Math.sin(node), zn = x * Math.sin(node) + z * Math.cos(node); x = xn; z = zn;
  const yi = y * Math.cos(inc) - z * Math.sin(inc), zi = y * Math.sin(inc) + z * Math.cos(inc);
  return [x, yi, zi];
}
function orrWire(c) {
  if (orr.wired.has(c)) return; orr.wired.add(c);
  c.style.touchAction = 'none'; c.style.cursor = 'grab';
  c.addEventListener('pointerdown', (e) => {
    const r = c.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    orr.dragging = true; orr.lx = e.clientX; orr.ly = e.clientY; orr.moved = 0; orr.grab = null; try { c.setPointerCapture(e.pointerId); } catch (err) {}
    if (c.id === 'bloomCanvas') {
      if (orr.addPt && Math.hypot(orr.addPt.x - px, orr.addPt.y - py) < 15) { bloomAddRing(); orr.dragging = false; return; }
      const mp = (orr.mutePts || []).find((m) => Math.hypot(m.x - px, m.y - py) < 12);
      if (mp) { const ring = bloom.rings[mp.ri]; ring.on = !ring.on; orr.dragging = false; sfx(ring.on ? 'select' : 'back'); renderScreen(); return; }
      let best = null, bd = 16; // a lit moon first: grabbing one moves that note
      (orr.moonPts || []).forEach((m) => { if (!m.on) return; const d = Math.hypot(m.x - px, m.y - py); if (d < bd) { bd = d; best = m; } });
      if (best) { orr.grab = { kind: 'moon', ri: best.ri, step: best.step, on: true }; return; }
      // otherwise the orbit itself: a dust dot or the line. A tap on dust adds a note there; a drag changes the orbit's speed
      let ring = -1, step = null; bd = 14;
      (orr.moonPts || []).forEach((m) => { const d = Math.hypot(m.x - px, m.y - py); if (d < bd) { bd = d; ring = m.ri; step = m.step; } });
      if (ring < 0) { bd = 12; (orr.hit || []).forEach(([ri, x, y]) => { const d = Math.hypot(x - px, y - py); if (d < bd) { bd = d; ring = ri; } }); }
      if (ring >= 0) orr.grab = { kind: 'ring', ri: ring, step, acc: 0, slot: SPEED_SLOTS.indexOf(bloom.rings[ring].speed || 1) };
    }
  });
  c.addEventListener('pointermove', (e) => {
    if (!orr.dragging) return;
    const dx = e.clientX - orr.lx, dy = e.clientY - orr.ly; orr.lx = e.clientX; orr.ly = e.clientY; orr.moved += Math.abs(dx) + Math.abs(dy);
    const g = orr.grab;
    if (g && g.kind === 'moon') { // carry the moon to another step on its orbit
      if (orr.moved < 7 || !g.on) return;
      const r = c.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, ring = bloom.rings[g.ri]; if (!ring) return;
      let best = -1, bd = 1e9;
      (orr.moonPts || []).forEach((m) => { if (m.ri !== g.ri) return; const d = Math.hypot(m.x - px, m.y - py); if (d < bd) { bd = d; best = m.step; } });
      if (best >= 0 && best !== g.step && ringMoveStep(ring, g.step, best)) { g.step = best; sfx('move'); if (typeof rumble === 'function') rumble(12, 0.15); }
      return;
    }
    if (g && g.kind === 'ring') { // pull an orbit in or out: how many bars one lap takes
      const ring = bloom.rings[g.ri]; if (!ring) return;
      g.acc += dy;
      const want = Math.max(0, Math.min(SPEED_SLOTS.length - 1, (g.slot < 0 ? 1 : g.slot) + Math.round(g.acc / 46)));
      const cur = SPEED_SLOTS.indexOf(ring.speed || 1);
      if (want !== cur) { ring.speed = SPEED_SLOTS[want]; ring.nextT = clock.playing && engine ? engine.ctx.currentTime : 0; ring.k = 0; orr.label = speedText(ring.speed) + ' per orbit'; orr.labelAt = performance.now(); sfx('move'); }
      return;
    }
    orr.yaw += dx * 0.008; orr.pitch = Math.max(0.15, Math.min(1.45, orr.pitch + dy * 0.006)); });
  c.addEventListener('pointerup', (e) => {
    const g = orr.grab; orr.dragging = false; orr.grab = null;
    if (c.id !== 'bloomCanvas') return;
    if (g && orr.moved <= 6) { // a tap
      if (g.kind === 'moon') { const ring = bloom.rings[g.ri]; ringToggleStep(ring, g.step); bloom.sel = g.ri; sfx('back'); renderScreen(); return; }
      if (g.kind === 'ring') { const ring = bloom.rings[g.ri]; if (g.step != null) { ringToggleStep(ring, g.step); bloom.sel = g.ri; sfx('select'); renderScreen(); return; } if (g.ri !== bloom.sel) { bloom.sel = g.ri; renderScreen(); sfx('select'); } return; }
    }
    if (g && g.kind === 'moon' && orr.moved > 6) { bloom.sel = g.ri; renderScreen(); return; }
    if (g || orr.moved > 6) return;
    const r = c.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top; let best = -1, bd = 18;
    (orr.hit || []).forEach(([ri, x, y]) => { const d = Math.hypot(x - px, y - py); if (d < bd) { bd = d; best = ri; } });
    if (best >= 0 && best !== bloom.sel) { bloom.sel = best; renderScreen(); sfx('select'); }
  });
}
function drawBloom(t, id = 'bloomCanvas') {
  const c = $(id); if (!c || !c.offsetParent) return;
  orrWire(c);
  const g = c.getContext('2d'), r0 = c.getBoundingClientRect(), dp = Math.min(2, window.devicePixelRatio || 1);
  if (c.width !== Math.round(r0.width * dp) || c.height !== Math.round(r0.height * dp)) { c.width = Math.round(r0.width * dp); c.height = Math.round(r0.height * dp); }
  const w = r0.width, h = r0.height; g.setTransform(dp, 0, 0, dp, 0, 0); g.clearRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2 + 10, S = Math.min(w * 1.08, h * 1.4) * 0.46, n = bloom.rings.length, now = engine ? engine.ctx.currentTime : 0, playing = clock.playing;
  if (!orr.dragging && !reduceMotion) orr.yaw += 0.0012;
  // deep space: a soft nebula and stars that drift with the view
  const neb = g.createRadialGradient(cx, cy, 10, cx, cy, Math.max(w, h) * 0.7);
  neb.addColorStop(0, hexA(T.signal, T.light ? 0.10 : 0.16)); neb.addColorStop(0.5, hexA(T.pop2 || T.signal, T.light ? 0.04 : 0.07)); neb.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = neb; g.fillRect(0, 0, w, h);
  if (!orr.stars) orr.stars = Array.from({ length: 140 }, (_, i) => [Math.random(), Math.random(), Math.random() * 1.6 + 0.3, Math.random() * 6.28]);
  g.fillStyle = T.light ? 'rgba(0,0,0,.35)' : '#fff';
  for (const [sx, sy, sz, ph] of orr.stars) { g.globalAlpha = (0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * 1.5 + ph))) * (T.light ? 0.6 : 1); g.fillRect(((sx * w + orr.yaw * 20 * sz) % w + w) % w, sy * h, sz, sz); }
  g.globalAlpha = 1;
  // beat pulse for the star
  const beat = playing ? Math.floor(clockBeat()) : -1; if (beat !== orr.lastBeat) { orr.lastBeat = beat; if (beat >= 0) orr.pulse = beat % 4 === 0 ? 1 : 0.5; }
  orr.pulse *= 0.92;
  const items = [], hitPts = [], moonPts = [];
  const maxR = 1, minR = 0.3, step = n > 1 ? (maxR - minR) / (n - 1) : 0;
  for (let ri = 0; ri < n; ri++) {
    const r = bloom.rings[ri], tr = trackById(r.trackId), col = tr ? byKey(tr.kind).accent : T.muted, rad = minR + ri * step, sel = ri === bloom.sel;
    const prog = playing ? ((now - clock.t0) / cycleLen(ri)) % 1 : (t * 0.03) % 1;
    const rot = r.turn + (bloom.mode === 2 && playing ? Math.floor(r.k / r.steps) : 0), pat = ringPat(r, rot);
    // the orbit, as short segments so the far side can fade behind the star
    const seg = 96;
    for (let k = 0; k < seg; k++) {
      const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2, p0 = orrProject(...orrRingPoint(ri, a0, rad), cx, cy, S), p1 = orrProject(...orrRingPoint(ri, a1, rad), cx, cy, S);
      items.push({ z: (p0[2] + p1[2]) / 2, draw: () => { g.strokeStyle = hexA(col, (sel ? 0.75 : 0.32) * (r.on ? 1 : 0.35) * (0.45 + 0.55 * p0[3] / 1.3)); g.lineWidth = sel ? 2.4 : 1.2; g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke(); } });
      if (k % 6 === 0) hitPts.push([ri, p0[0], p0[1]]);
    }
    // moons: one per hit; steps without a hit are faint dust
    for (let i = 0; i < r.steps; i++) {
      const a = (i / r.steps) * Math.PI * 2 - Math.PI / 2, p = orrProject(...orrRingPoint(ri, a, rad), cx, cy, S);
      moonPts.push({ ri, step: i, x: p[0], y: p[1], on: !!pat[i] });
      const grabbed = orr.grab && orr.grab.kind === 'moon' && orr.grab.ri === ri && orr.grab.step === i;
      const lit = grabbed || bloom.hits.some((hh) => hh.ri === ri && hh.step === i && performance.now() - hh.at < 260);
      const glow = lit ? 1 : 0;
      items.push({ z: p[2], draw: () => {
        const f = p[3];
        if (!pat[i]) { g.fillStyle = hexA(T.muted, 0.35); g.beginPath(); g.arc(p[0], p[1], 1.3 * f, 0, Math.PI * 2); g.fill(); return; }
        const R = (lit ? 9 : 5.5) * f * (sel ? 1.15 : 1);
        if (r.on) { const gg = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], R * (lit ? 4.5 : 2.6)); gg.addColorStop(0, hexA(col, lit ? 0.9 : 0.35)); gg.addColorStop(1, hexA(col, 0)); g.fillStyle = gg; g.beginPath(); g.arc(p[0], p[1], R * (lit ? 4.5 : 2.6), 0, Math.PI * 2); g.fill(); }
        const body = g.createRadialGradient(p[0] - R * 0.35, p[1] - R * 0.35, R * 0.1, p[0], p[1], R);
        body.addColorStop(0, glow ? '#fff' : hexA('#ffffff', 0.9)); body.addColorStop(0.35, r.on ? col : hexA(T.muted, 0.6)); body.addColorStop(1, hexA('#000000', 0.55));
        g.fillStyle = body; g.beginPath(); g.arc(p[0], p[1], R, 0, Math.PI * 2); g.fill();
      } });
      if (lit && Math.random() < 0.4) orr.flash.push({ x: p[0], y: p[1], vx: (Math.random() - 0.5) * 2.4, vy: (Math.random() - 0.5) * 2.4, life: 1, col });
    }
    if (sel && tr) { const lp = orrProject(...orrRingPoint(ri, -0.35, rad), cx, cy, S); items.push({ z: -1e9, draw: () => { const op = g.globalCompositeOperation; g.globalCompositeOperation = 'source-over'; const txt = tr.name.toUpperCase() + ' · ' + r.hits + '/' + r.steps; g.font = 'italic 700 13px "Instrument Sans", sans-serif'; const tw = g.measureText(txt).width; g.fillStyle = col; g.beginPath(); g.moveTo(lp[0] + 10, lp[1] + 6); g.lineTo(lp[0] + 22 + tw, lp[1] + 6); g.lineTo(lp[0] + 16 + tw, lp[1] + 24); g.lineTo(lp[0] + 4, lp[1] + 24); g.closePath(); g.fill(); g.fillStyle = '#111'; g.fillText(txt, lp[0] + 13, lp[1] + 20); g.globalCompositeOperation = op; } }); }
    // the comet: this ring's playhead, with a tail
    const ca = prog * Math.PI * 2 - Math.PI / 2;
    items.push({ z: orrProject(...orrRingPoint(ri, ca, rad), cx, cy, S)[2], draw: () => {
      for (let k = 14; k >= 0; k--) { const p = orrProject(...orrRingPoint(ri, ca - k * 0.035, rad), cx, cy, S); g.globalAlpha = (1 - k / 15) * (r.on ? 0.9 : 0.3); g.fillStyle = k ? col : '#fff'; g.beginPath(); g.arc(p[0], p[1], (k ? 3.2 - k * 0.18 : 3.6) * p[3], 0, Math.PI * 2); g.fill(); }
      g.globalAlpha = 1;
    } });
  }
  // the star in the middle: the current chord
  items.push({ z: 0, draw: () => {
    const R = S * 0.16 * (1 + orr.pulse * 0.12), chord = chordName(playing ? currentChordDeg() : bloom.prog[0]);
    const cor = g.createRadialGradient(cx, cy, R * 0.4, cx, cy, R * 3.2); cor.addColorStop(0, hexA(T.signal, 0.55 + orr.pulse * 0.3)); cor.addColorStop(1, hexA(T.signal, 0));
    g.fillStyle = cor; g.beginPath(); g.arc(cx, cy, R * 3.2, 0, Math.PI * 2); g.fill();
    const core = g.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R); core.addColorStop(0, '#ffffff'); core.addColorStop(0.5, T.signal); core.addColorStop(1, hexA(T.signal, 0.6));
    g.fillStyle = core; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
    const op = g.globalCompositeOperation; g.globalCompositeOperation = 'source-over';
    g.textAlign = 'center'; g.fillStyle = '#111'; g.font = 'italic 400 ' + Math.round(R * 0.95) + 'px "Instrument Serif", Georgia, serif'; g.fillText(chord, cx, cy + R * 0.32);
    g.globalCompositeOperation = op;
  } });
  items.sort((a, b) => b.z - a.z);
  g.save(); g.globalCompositeOperation = T.light ? 'source-over' : 'lighter';
  for (const it of items) it.draw();
  for (let i = orr.flash.length - 1; i >= 0; i--) { const p = orr.flash[i]; p.x += p.vx; p.y += p.vy; p.life -= 0.035; if (p.life <= 0) { orr.flash.splice(i, 1); continue; } g.globalAlpha = p.life; g.fillStyle = p.col; g.fillRect(p.x - 1.5, p.y - 1.5, 3, 3); }
  if (orr.flash.length > 300) orr.flash.splice(0, orr.flash.length - 300);
  g.restore(); g.globalAlpha = 1;
  // a mute dot at each orbit's left edge: filled = playing, hollow = muted. Its track's name floats at the right edge
  orr.mutePts = []; orr.addPt = null;
  if (id === 'bloomCanvas') for (let ri = 0; ri < bloom.rings.length; ri++) {
    const r = bloom.rings[ri], rad = minR + ri * step, p = orrProject(...orrRingPoint(ri, Math.PI, rad), cx, cy, S);
    const tr2 = trackById(r.trackId), col2 = tr2 ? byKey(tr2.kind).accent : T.muted;
    const lp = orrProject(...orrRingPoint(ri, 0, rad), cx, cy, S);
    g.font = (ri === bloom.sel ? '800 12px ' : '600 11px ') + '"Instrument Sans", system-ui, sans-serif';
    g.fillStyle = col2; g.globalAlpha = r.on ? (ri === bloom.sel ? 1 : 0.65) : 0.3; g.textAlign = 'left';
    g.fillText(tr2 ? tr2.name : '—', lp[0] + 10, lp[1] + 4); g.globalAlpha = 1;
    orr.mutePts.push({ ri, x: p[0], y: p[1] });
    g.beginPath(); g.arc(p[0], p[1], 7, 0, Math.PI * 2);
    if (r.on) { g.fillStyle = col2; g.fill(); g.strokeStyle = '#111'; g.lineWidth = 2; g.stroke(); }
    else { g.strokeStyle = col2; g.lineWidth = 2; g.globalAlpha = 0.7; g.stroke(); g.beginPath(); g.moveTo(p[0] - 5, p[1] + 5); g.lineTo(p[0] + 5, p[1] - 5); g.stroke(); g.globalAlpha = 1; }
  }
  // one ghost orbit outside the last ring: tap its + to grow the bloom
  if (id === 'bloomCanvas' && bloom.rings.length && bloom.rings.length < 8) {
    const rad = minR + bloom.rings.length * (step || 0.22);
    g.setLineDash([3, 9]); g.strokeStyle = T.muted; g.globalAlpha = 0.5; g.lineWidth = 1.5;
    g.beginPath();
    for (let k = 0; k <= 60; k++) { const a = k / 60 * Math.PI * 2, p = orrProject(...orrRingPoint(bloom.rings.length, a, rad), cx, cy, S); if (k) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }
    g.stroke(); g.setLineDash([]);
    const ap = orrProject(...orrRingPoint(bloom.rings.length, -Math.PI / 2, rad), cx, cy, S);
    orr.addPt = { x: ap[0], y: ap[1] };
    g.globalAlpha = 0.9; g.fillStyle = T.bg; g.beginPath(); g.arc(ap[0], ap[1], 11, 0, Math.PI * 2); g.fill();
    g.strokeStyle = T.muted; g.lineWidth = 2; g.stroke();
    g.fillStyle = T.ink; g.font = '800 15px "Instrument Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('+', ap[0], ap[1] + 5);
    g.globalAlpha = 1; g.textAlign = 'left';
  }
  orr.hit = hitPts; orr.moonPts = moonPts;
  if (orr.label && performance.now() - orr.labelAt < 1400) {
    g.textAlign = 'center'; g.font = 'italic 400 26px "Instrument Serif", Georgia, serif'; g.fillStyle = T.signal;
    g.globalAlpha = Math.min(1, (1400 - (performance.now() - orr.labelAt)) / 400); g.fillText(orr.label, cx, cy - S * 0.72); g.globalAlpha = 1;
  }
  g.textAlign = 'center'; g.font = '600 12px "Instrument Sans", system-ui, sans-serif'; g.fillStyle = T.muted;
  g.fillText(id !== 'bloomCanvas' ? (playing ? 'bar ' + posText() : '') : playing ? 'bar ' + posText() + ' · tap a moon to add or remove it · drag a moon along its orbit · pull an orbit to change its speed' : 'press Play · tap a moon to toggle it · drag moons and orbits · drag space to look around', cx, h - 14); g.textAlign = 'left';
}

// ---------------- Song (preview of the next round)
const SCENE_NAMES = ['Intro', 'Rise', 'Verse', 'Bloom', 'Drop', 'Outro'];
let songScene = 3;
function renderSong(box) {
  const has = (r, s) => ((r * 3 + s * 5) % 7) > (s === 0 ? 4 : s === 5 ? 3 : 1);
  const grid = project.tracks.map((tr, ri) => {
    const I = byKey(tr.kind);
    return '<div class="sgh" style="--c:' + I.accent + '"><b>' + esc(tr.name) + '</b><small>' + I.name + '</small></div>' + SCENE_NAMES.map((_, s) => {
      const on = has(ri, s), live = on && s === songScene;
      return '<div class="sgc' + (on ? ' on' : '') + (live ? ' live' : '') + '" style="--c:' + I.accent + '">' + (on ? '<span>' + (tr.kind === 'tape' ? 'Take ' + (s + 1) : esc(tr.name) + ' ' + String.fromCharCode(65 + s)) + '</span><i>' + Array.from({ length: 10 }, (_, k) => '<em style="height:' + (2 + ((k * (ri + 2) + s) % 5) * 2) + 'px"></em>').join('') + '</i>' : '') + '</div>';
    }).join('');
  }).join('');
  box.innerHTML = screenHead('Song', 'Clips down each track, scenes across. Launch a scene and every track switches together.', 'var(--pop2)')
    + '<div class="preview-badge">Preview · scene launching and the arrangement arrive in the next round</div>'
    + '<div class="sgrid" style="grid-template-columns: 150px repeat(6, minmax(0, 1fr))"><span></span>' + SCENE_NAMES.map((n, i) => '<button class="sgs' + (i === songScene ? ' on' : '') + '" data-s="' + i + '"><span class="tri"></span>' + n + '</button>').join('') + grid + '</div>'
    + '<div class="sarr"><b>Arrangement</b><small>Scenes you launch are written here as you play</small><div class="sarrow">' + ['Intro', 'Rise', 'Verse', 'Bloom', 'Drop', 'Bloom', 'Outro'].map((n, i) => '<span style="flex:' + [10, 12, 18, 14, 20, 16, 10][i] + '"' + (i === 3 ? ' class="on"' : '') + '>' + n + '</span>').join('') + '</div></div>'
    + dialBar(dialsFor(project.view), 'A launches · X duplicates · B stops');
  wireGo(box);
  box.querySelectorAll('.sgs').forEach((b) => b.addEventListener('click', () => { songScene = +b.dataset.s; renderScreen(); toast('Scene ' + SCENE_NAMES[songScene] + ' (preview)'); }));
}

// ---------------- Add a track (full screen)
// Each entry is [short tag, longer description]. The description ends with a familiar touchstone
// ("like X") so you can place the engine against gear you already know.
// Each entry: [short tag that names the closest well-known instrument, a fuller description].
const ENGINE_INFO = {
  macro: ['Like a Mutable Plaits', 'A do-anything macro-oscillator: sixteen ways to make a tone, from soft organs to formant voices. A good first track for chords.'],
  shape: ['Like a PPG / Waldorf Microwave', '33 raw single-cycle digital waves — bright, gritty and lo-fi. Great for basses and leads with bite.'],
  resonator: ['Like Mutable Rings / Ableton Tension', 'Plucked strings and struck bars that ring together — a physical model that plays chords beautifully under Bloom.'],
  crate: ['Like an Akai MPC / SP-404', 'A one-shot sampler: twelve drums and hits, one per pad, with start, pitch, filter and decay the step sequencer can lock per hit.'],
  prism: ['Like a Yamaha DX7 / Elektron Digitone', 'Four-operator FM — glassy pianos, chrome basses and bells with teeth. Mod decay is the magic knob.'],
  flux: ['Like Serum / a Waldorf wavetable', 'A wavetable in motion: two tones always becoming each other — glass, organs, voices, bells. Holds a chord like weather.'],
  drift: ['Like a Roland Juno / Prophet-5', 'The warm analog poly: two detuned voices per note through one resonant filter. Pads, keys and classic basses.'],
  cipher: ['Like an Arturia MicroFreak', 'Six engines in one — wavetable, additive, FM, vowel, supersaw and gritty noise — reshaped by two macros (Timbre and Shape). Pairs with the Envelope panel\'s cycling sweep.'],
  modal: ['Like Madrona Kaivo / Ableton Collision', 'A physical model you play with a bow, breath and mallet at once — bowed, blown and struck.'],
  orbit: ['Like an Elektron Model:Cycles', 'Six FM drum machines — Kick, Snare, Metal, Perc, Tone and Chord — shaped with the same few controls. One track per drum.'],
  ambient: ['Like an OP-1 scene / Make Noise system', 'A generative soundscape that plays itself: drones, pads, bells and your own samples drifting together.'],
  chop: ['Like a Digitakt / SP-404', 'Slice one sample and let it write a beat across four tracks — chop, lock and re-sequence the pieces.'],
  tape: ['Like an OP-1 four-track / Portastudio', 'Record the mix or a mic, then cut, loop and remix your takes.']
};
let addSel = 'resonator';
function renderAdd(box) {
  const I = byKey(addSel), info = ENGINE_INFO[addSel] || [byKey(addSel).name, ''], EI = (k) => ENGINE_INFO[k] || [byKey(k).name, ''], taken = (k) => SINGLE.has(k) && tracksOf(k).length > 0;
  box.innerHTML = '<div class="schead"><button class="back" data-go="home">‹ Home</button><div class="addtitle"><small>Track ' + pad2(project.tracks.length + 1) + ' is empty · ' + project.tracks.length + ' of ' + MAX_TRACKS + ' used</small><h1 class="sctitle" style="text-shadow:4px 4px 0 ' + I.accent + '">Choose an instrument</h1></div></div>'
    + '<div class="addwrap"><div class="cards">' + INSTRUMENTS.map((x) => '<button class="ecard' + (x.key === addSel ? ' on' : '') + '" data-k="' + x.key + '" style="--c:' + x.accent + '"' + (taken(x.key) ? ' aria-disabled="true"' : '') + '><span class="eg eg-' + x.key + '"></span><b>' + x.name + '</b><small>' + (taken(x.key) ? 'Already in this project' : EI(x.key)[0]) + '</small></button>').join('') + '</div>'
    + '<div class="addside" style="--c:' + I.accent + '"><small class="sel">Selected</small><h2>' + I.name + '</h2><p>' + info[1] + '</p>'
    + '<small class="sel muted">Start from</small>'
    + '<button class="startbtn gen" data-start="gen"' + (taken(addSel) || project.tracks.length >= MAX_TRACKS ? ' disabled' : '') + '>Generate a sound <span>Y</span></button>'
    + '<button class="startbtn" data-start="preset"' + (taken(addSel) || project.tracks.length >= MAX_TRACKS ? ' disabled' : '') + '>Its first preset <span>' + esc((I.presets[0] || { name: 'Init' }).name) + '</span></button>'
    + (taken(addSel) ? '<p class="note">One ' + I.name + ' track per project for now.</p>' : '') + '</div></div>'
    + dialBar(dialsFor(project.view), 'A adds the track · B goes back');
  wireGo(box);
  box.querySelectorAll('.ecard').forEach((b) => b.addEventListener('click', () => { addSel = b.dataset.k; renderScreen(); }));
  box.querySelectorAll('.startbtn').forEach((b) => b.addEventListener('click', () => { const gen = b.dataset.start === 'gen'; addTrack(addSel); if (gen) { ensureAudio(); generate(); } }));
}

// ---------------- Export
// live meters on the home screen
function updateHomeMeters() {
  if (project.view !== 'home' || !engine) return;
  document.querySelectorAll('[data-meter]').forEach((i) => {
    const B = engine.tbus[i.dataset.meter]; if (!B) return;
    B.meter.getFloatTimeDomainData(mBuf); let p = 0; for (let k = 0; k < mBuf.length; k++) p = Math.max(p, Math.abs(mBuf[k]));
    i.style.width = Math.max(0, Math.min(100, (20 * Math.log10(p + 1e-9) + 48) / 48 * 100)).toFixed(0) + '%';
  });
}

