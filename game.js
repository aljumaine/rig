'use strict';
// Rig preview: game layer (options, menu sounds, Jam, Perform, Daily Bloom, Collection, clip capture, guide, tutorial)

// ---------------- options (remembered in this browser)
const opts = { sfx: true, rumble: true, navRumble: true, fairy: true, fairyColor: 'look', jamPopups: true, tips: true, showAll: false, hideGuides: false, hideExport: false, randomInst: false, seqGen: false };
try { Object.assign(opts, JSON.parse(localStorage.getItem('rig-opts') || '{}')); } catch (e) {}
function saveOpts() { try { localStorage.setItem('rig-opts', JSON.stringify(opts)); } catch (e) {} }
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

// ---------------- menu sounds: tiny blips straight to the speakers (never into recordings)
let sfxLast = 0, sfxKind = '';
function sfx(kind) {
  if (!opts.sfx) return;
  const ctx = sfxCtx(); if (!ctx) return;
  const now = ctx.currentTime;
  const tnow = performance.now();
  if (kind === 'select' && sfxKind === 'tab' && tnow - sfxLast < 120) return; // a tab switch already made its sound
  if ((kind === 'move' || kind === 'tab') && tnow - sfxLast < 45) return; sfxLast = tnow; sfxKind = kind;
  if (CHIME_KINDS[kind]) return chime(ctx, kind, now);
  const P = { move: [[1250, 0.035, 'triangle', 0.05], [2500, 0.02, 'sine', 0.012]], tab: [[520, 0.07, 'triangle', 0.05, 0, 980], [1560, 0.05, 'sine', 0.022, 0.035]], select: [[880, 0.05, 'triangle', 0.05], [1320, 0.06, 'triangle', 0.05, 0.05]], back: [[700, 0.05, 'triangle', 0.045], [470, 0.07, 'triangle', 0.045, 0.05]],
    gen: [[300, 0.22, 'sawtooth', 0.04, 0, 2200]], good: [[1760, 0.06, 'sine', 0.04]], perfect: [[1320, 0.05, 'sine', 0.05], [1980, 0.08, 'sine', 0.045, 0.04]], miss: [[180, 0.08, 'square', 0.025]], zone: [[660, 0.1, 'triangle', 0.05], [990, 0.1, 'triangle', 0.05, 0.08], [1320, 0.2, 'triangle', 0.05, 0.16]] }[kind] || [];
  P.forEach(([f, dur, type, gain, delay = 0, f2]) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = now + delay; o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02); o.onended = () => { try { o.disconnect(); g.disconnect(); } catch (e) {} };
  });
}
// Menu chimes: a soft, glassy bell (three sine partials, quick decay) with a short airy echo, tuned to a
// five-note scale in the song's key. Moving walks that scale, so getting around plays a gentle melody.
const CHIME_KINDS = { move: 1, tab: 1, select: 1, back: 1, good: 1, perfect: 1 };
const sfxBuses = new WeakMap();
let chimeStep = 2;
function chimeBus(ctx) {
  let b = sfxBuses.get(ctx); if (b) return b;
  const inp = ctx.createGain(), dry = ctx.createGain(), dl = ctx.createDelay(1), fb = ctx.createGain(), lp = ctx.createBiquadFilter(), wet = ctx.createGain();
  dry.gain.value = 0.9; dl.delayTime.value = 0.16; fb.gain.value = 0.28; lp.type = 'lowpass'; lp.frequency.value = 3800; wet.gain.value = 0.32;
  inp.connect(dry); dry.connect(ctx.destination); inp.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(ctx.destination);
  b = { inp }; sfxBuses.set(ctx, b); return b;
}
function chimeScale() {
  let root = 0, minor = true;
  try { if (typeof project !== 'undefined' && project.key) { root = project.key.root; minor = project.key.mode !== 'major'; } } catch (e) {}
  return (minor ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9]).map((x) => x + root);
}
function chimeNote(ctx, midi, at, gain, decay) {
  const f = 440 * Math.pow(2, (midi - 69) / 12), bus = chimeBus(ctx).inp, g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  g.connect(bus);
  const parts = [[1, 1], [2.0, 0.28], [3.01, 0.1]];
  for (const [r, a] of parts) {
    const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f * r, at); og.gain.value = a;
    o.connect(og); og.connect(g); o.start(at); o.stop(at + decay + 0.05); o.onended = () => { try { o.disconnect(); og.disconnect(); } catch (e) {} };
  }
  setTimeout(() => { try { g.disconnect(); } catch (e) {} }, (decay + 0.2) * 1000 + (at - ctx.currentTime) * 1000);
}
function chime(ctx, kind, now) {
  const sc = chimeScale(), deg = (i) => 84 + sc[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5); // around C6
  if (kind === 'move') { chimeStep += [-1, 1, 1, -1, 2, -2][Math.floor(Math.random() * 6)]; if (chimeStep < 0) chimeStep = 2; if (chimeStep > 7) chimeStep = 5; chimeNote(ctx, deg(chimeStep), now, 0.045, 0.22); }
  else if (kind === 'tab') { chimeNote(ctx, deg(0), now, 0.05, 0.3); chimeNote(ctx, deg(3), now + 0.055, 0.045, 0.35); }
  else if (kind === 'select') { chimeNote(ctx, deg(2), now, 0.05, 0.25); chimeNote(ctx, deg(4), now + 0.045, 0.05, 0.28); chimeNote(ctx, deg(7), now + 0.09, 0.045, 0.45); }
  else if (kind === 'back') { chimeNote(ctx, deg(4), now, 0.045, 0.25); chimeNote(ctx, deg(1), now + 0.06, 0.04, 0.35); }
  else if (kind === 'good') chimeNote(ctx, deg(5), now, 0.045, 0.3);
  else if (kind === 'perfect') { chimeNote(ctx, deg(5), now, 0.05, 0.3); chimeNote(ctx, deg(7), now + 0.04, 0.05, 0.4); chimeNote(ctx, deg(10), now + 0.08, 0.04, 0.55); }
}
// before the music engine starts (the title screen), menu sounds use their own small audio context
let uiCtx = null;
function sfxCtx() {
  if (engine && engine.ctx.state === 'running') return engine.ctx;
  if (!uiCtx) { try { uiCtx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); } catch (e) { return null; } }
  if (uiCtx.state !== 'running') { uiCtx.resume().catch(() => {}); return null; }
  return uiCtx;
}
['pointerdown', 'keydown'].forEach((t) => window.addEventListener(t, () => { if (!engine) sfxCtx(); }, { capture: true, passive: true }));
document.addEventListener('pointerdown', (e) => { if (!e.target.closest) return; if (e.target.closest('#tabx button, #tabs button, .titem, .hitem')) navTick('tab'); else if (e.target.closest('button, .dial, [role="slider"]')) sfx('move'); }, true);
// moving between screens, tracks and main-menu items: a blip plus, if allowed, a very light rumble
function navTick(kind) { sfx(kind); if (opts.navRumble) rumble(kind === 'tab' ? 30 : 20, kind === 'tab' ? 0.22 : 0.12); }
const _rumble = rumble;
rumble = function (ms, s) { if (opts.rumble) _rumble(ms, s); }; // eslint-disable-line no-func-assign

// ---------------- Jam: play along with the clock and get graded on timing
const jam = { on: false, combo: 0, best: lsGet('rig-jam-best', 0), flow: 0, notes: 0, last: '', lastAt: 0 };
function jamToggle(force) {
  jam.on = force === undefined ? !jam.on : force;
  jam.combo = 0; jam.flow = 0;
  if (jam.on && !clock.playing) transportPlay();
  renderJam(); toast(jam.on ? 'Jam on · play in time with the beat' : 'Jam off');
  sfx(jam.on ? 'select' : 'back');
}
function jamGrade(idx) {
  jam.notes++;
  if (!jam.on || !clock.playing) return;
  // grade against 16ths at moderate tempos and 8ths above 140 BPM, with windows scaled to the grid
  const per = clock.bpm > 140 ? 2 : 4, gridMs = 60000 / clock.bpm / per, pos = clockBeat() * per;
  const offMs = Math.max(0, Math.abs(pos - Math.round(pos)) * gridMs - 12); // 12 ms allowance for input lag
  const g = offMs < gridMs * 0.12 ? 'Perfect' : offMs < gridMs * 0.25 ? 'Great' : offMs < gridMs * 0.38 ? 'Good' : 'Off'; jam.g = g;
  if (g === 'Perfect' || g === 'Great') jam.combo++; else if (g === 'Off') jam.combo = 0;
  jam.flow = Math.max(0, Math.min(100, jam.flow + { Perfect: 9, Great: 6, Good: 2, Off: -14 }[g]));
  if (jam.combo > jam.best) { jam.best = jam.combo; lsSet('rig-jam-best', jam.best); }
  sfx(g === 'Perfect' ? 'perfect' : g === 'Off' ? 'miss' : 'good');
  if (jam.flow >= 100 && jam.last !== 'zone') { jam.last = 'zone'; toast('In the zone!'); burstCenter(220); rumble(260, 0.9); sfx('zone'); }
  else if (jam.flow < 80) jam.last = '';
  if (opts.jamPopups) jamPop(g, idx);
  renderJam();
}
function jamPop(g, idx) {
  const k = document.querySelector('.key[data-idx="' + idx + '"]'); if (!k) return;
  const r = k.getBoundingClientRect(), p = document.createElement('div');
  p.className = 'jampop ' + g.toLowerCase(); p.textContent = g + (jam.combo > 2 && g !== 'Off' ? ' ×' + jam.combo : '');
  p.style.left = (r.left + r.width / 2) + 'px'; p.style.top = (r.top - 8) + 'px';
  document.body.appendChild(p); setTimeout(() => p.remove(), 700);
}
function renderJam() {
  const b = $('jamBtn'); if (b) b.setAttribute('aria-pressed', String(jam.on));
  const h = $('jamHud'); if (!h) return;
  h.hidden = !jam.on;
  if (jam.on) h.innerHTML = '<b>' + jam.combo + '</b><small>combo · best ' + jam.best + '</small><span class="flow"><i style="width:' + jam.flow.toFixed(0) + '%"></i></span><small>' + (jam.flow >= 100 ? 'In the zone' : 'Flow') + '</small>';
}
function jamFrame() {
  if (!jam.on) return;
  jam.flow = Math.max(0, jam.flow - 0.04);
  if (jam.flow > 30 && Math.random() < jam.flow / 400 && cw) spawn(Math.random() * cw, ch - 30, (Math.random() - 0.5) * 2, -2 - Math.random() * 3, 50, 2 + Math.random() * 3, Math.random() < 0.5 ? current.accent : T.signal);
  const f = document.querySelector('#jamHud .flow i'); if (f) f.style.width = jam.flow.toFixed(0) + '%';
}

// ---------------- master performance effects (used by Perform and the DnB build-ups)
function ensurePerfFx(E = engine) {
  if (!E || E.pfx) return E && E.pfx;
  const ctx = E.ctx, hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), send = ctx.createGain(), dl = ctx.createDelay(2), fb = ctx.createGain(), tone = ctx.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 20; lp.type = 'lowpass'; lp.frequency.value = 20000; lp.Q.value = 0.9;
  send.gain.value = 0; fb.gain.value = 0.42; tone.type = 'lowpass'; tone.frequency.value = 3200;
  try { E.master.disconnect(E.limiter); } catch (e) {}
  E.master.connect(hp); hp.connect(lp); lp.connect(E.limiter);
  lp.connect(send); send.connect(dl); dl.connect(tone); tone.connect(fb); fb.connect(dl); tone.connect(E.limiter);
  E.pfx = { hp, lp, send, dl, fb };
  return E.pfx;
}
function perfSet({ lpN, hpN, echo, fbk }) {
  const F = ensurePerfFx(); if (!F) return; const t = engine.ctx.currentTime;
  if (lpN !== undefined) F.lp.frequency.setTargetAtTime(180 * Math.pow(20000 / 180, lpN), t, 0.03);
  if (hpN !== undefined) F.hp.frequency.setTargetAtTime(20 * Math.pow(1200 / 20, hpN), t, 0.03);
  if (echo !== undefined) F.send.gain.setTargetAtTime(echo, t, 0.04);
  if (fbk !== undefined) F.fb.gain.setTargetAtTime(fbk, t, 0.05);
  F.dl.delayTime.setTargetAtTime(Math.min(1.9, 0.75 * 60 / clock.bpm), t, 0.1);
}

// ---------------- Perform: full-screen visuals, sticks and triggers play the master effects, the take lands in Tape
const perf = { on: false, rec: null, lpN: 1, echo: 0, t0: 0 };
// ---------------- Scenes: the Octatrack crossfader. Save the whole studio into A and into B,
// then slide between them and every knob on every track moves at once.
const scenes = { A: null, B: null, x: 0, live: false };
function sceneSnap() {
  const snap = { tracks: {}, master: { filter: (project.song && project.song.fx.filter) || 0, drive: (project.song && project.song.fx.drive) || 0 } };
  for (const tr of project.tracks) snap.tracks[tr.id] = { v: { ...tr.st.v }, vol: tr.vol, pan: tr.pan, filter: tr.filter || 0, echo: tr.echo || 0 };
  return snap;
}
function sceneSet(which) {
  scenes[which] = sceneSnap();
  toast('Scene ' + which + ' captured · slide the crossfader to morph');
  sfx('select'); rumble(70, 0.45); if (perf.on) renderPerform();
}
function sceneMorph(x) {
  scenes.x = clamp01(x);
  const A = scenes.A, B = scenes.B; if (!A || !B) return;
  const k = scenes.x, mix = (a, b) => a + (b - a) * k;
  for (const tr of project.tracks) {
    const a = A.tracks[tr.id], b = B.tracks[tr.id]; if (!a || !b) continue;
    for (const id in a.v) if (id in b.v && typeof a.v[id] === 'number') tr.st.v[id] = mix(a.v[id], b.v[id]);
    tr.vol = mix(a.vol, b.vol); tr.pan = mix(a.pan, b.pan); tr.filter = mix(a.filter, b.filter); tr.echo = mix(a.echo, b.echo);
  }
  if (project.song) { project.song.fx.filter = mix(A.master.filter, B.master.filter); project.song.fx.drive = mix(A.master.drive, B.master.drive); }
  applyMix();
  if (engine && current) { try { engine.updateBus(current); } catch (e) {} }
  const f = $('pfFadeFill'); if (f) f.style.width = (scenes.x * 100).toFixed(1) + '%';
  const d = $('pfFadeDot'); if (d) d.style.left = (scenes.x * 100).toFixed(1) + '%';
}
const sceneReady = () => !!(scenes.A && scenes.B);
function performStart() {
  ensureAudio().then((E) => {
    perf.on = true; perf.t0 = performance.now(); perf.lpN = 1; perf.echo = 0;
    ensurePerfFx(E); perfSet({ lpN: 1, hpN: 0, echo: 0, fbk: 0.42 });
    const el = $('perform'); el.hidden = false; document.body.classList.add('performing');
    // record the master while performing
    const sp = E.ctx.createScriptProcessor(4096, 2, 2), z = E.ctx.createGain(); z.gain.value = 0;
    perf.rec = { sp, z, chunks: [], n: 0, sr: E.ctx.sampleRate };
    sp.onaudioprocess = (e) => { if (!perf.rec) return; const L = e.inputBuffer.getChannelData(0), R = e.inputBuffer.getChannelData(1), m = new Float32Array(L.length); for (let i = 0; i < L.length; i++) m[i] = (L[i] + R[i]) * 0.5; perf.rec.chunks.push(m); perf.rec.n += m.length; };
    E.limiter.connect(sp); sp.connect(z); z.connect(E.ctx.destination);
    if (!clock.playing) transportPlay();
    renderPerform(); sfx('select'); rumble(120, 0.5);
  });
}
function performStop() {
  if (!perf.on) return;
  perf.on = false; $('perform').hidden = true; document.body.classList.remove('performing');
  perfSet({ lpN: 1, hpN: 0, echo: 0 });
  const R = perf.rec; perf.rec = null;
  if (R) {
    try { engine.limiter.disconnect(R.sp); R.sp.onaudioprocess = null; R.sp.disconnect(); R.z.disconnect(); } catch (e) {}
    if (R.n > R.sr * 3) {
      const data = new Float32Array(R.n); let o = 0; for (const c of R.chunks) { data.set(c, o); o += c.length; }
      const n = tape.clips.filter((c) => /^Performance/.test(c.name)).length + 1, item = makeItem('Performance ' + n, data, R.sr, false);
      const lane = [3, 2, 1, 0].find((l) => !tape.clips.some((c) => c.lane === l)) ?? 3, start = tape.clips.filter((c) => c.lane === lane).reduce((m, c) => Math.max(m, clipEnd(c)), 0);
      pushUndo(); tape.clips.push(newClip({ lane, start, item, len: data.length / R.sr, name: item.name }));
      toast('Performance saved to Tape, lane ' + (lane + 1));
    }
  }
  sfx('back'); renderAll();
}
// ---------------- Perform visuals: every real note becomes light
// visEv is fed by the wrapped playOnTrack and noteOn below, so sequenced notes and your fingers both flare.
const visEv = [];
{ const _po = playOnTrack; playOnTrack = function (tr, midi, vel, dur, extra, lock) { try { if (perf.on) { visEv.push({ at: performance.now(), col: byKey(tr.kind).accent, vel: vel || 0.8, midi: typeof midi === 'number' ? midi : 60 }); if (visEv.length > 90) visEv.shift(); } } catch (e) {} return _po.apply(this, arguments); }; } // eslint-disable-line no-func-assign
{ const _no = noteOn; noteOn = function (idx, vel) { try { if (perf.on) { visEv.push({ at: performance.now(), col: current.accent, vel: vel || 0.8, midi: 48 + idx * 2 }); if (visEv.length > 90) visEv.shift(); } } catch (e) {} return _no.apply(this, arguments); }; } // eslint-disable-line no-func-assign
const perfVis = { scene: lsGet('rig-perf-scene', 'horizon'), shock: [], sparks: [], ridge: null, lastBar: -1, flash: 0, bars: null };
function perfSceneToggle() { perfVis.scene = perfVis.scene === 'horizon' ? 'orrery' : 'horizon'; lsSet('rig-perf-scene', perfVis.scene); toast(perfVis.scene === 'horizon' ? 'Look: Horizon' : 'Look: Orrery'); sfx('tab'); renderPerform(); }
function drawPerform(t) {
  if (perfVis.scene === 'orrery') return drawBloom(t, 'perfCanvas');
  const c = $('perfCanvas'); if (!c || !c.offsetParent) return;
  const g = c.getContext('2d'), r0 = c.getBoundingClientRect(), dp = Math.min(2, window.devicePixelRatio || 1);
  if (c.width !== Math.round(r0.width * dp) || c.height !== Math.round(r0.height * dp)) { c.width = Math.round(r0.width * dp); c.height = Math.round(r0.height * dp); g.fillStyle = T.light ? '#f6f3ec' : '#0a0a0e'; g.fillRect(0, 0, c.width, c.height); }
  const w = r0.width, h = r0.height; g.setTransform(dp, 0, 0, dp, 0, 0);
  const playing = clock.playing, beat = playing ? clockBeat() : t * (clock.bpm / 60), frac = beat - Math.floor(beat), pulse = Math.exp(-frac * 5);
  // trails: echo makes the past linger
  g.fillStyle = (T.light ? 'rgba(246,243,236,' : 'rgba(10,10,14,') + Math.max(0.05, 0.4 - (perf.echo || 0) * 0.36) + ')';
  g.fillRect(0, 0, w, h);
  const hy = h * 0.64, cx = w / 2;
  // the ridge: the master spectrum as a mountain range of light on the horizon
  const an = engine && engine.masterMeter, N = 56;
  if (!perfVis.ridge) perfVis.ridge = new Float32Array(N);
  if (an) {
    const bins = new Uint8Array(an.frequencyBinCount); an.getByteFrequencyData(bins);
    for (let i = 0; i < N; i++) {
      const a = Math.floor(Math.pow(i / N, 1.7) * bins.length * 0.72), b = Math.max(a + 1, Math.floor(Math.pow((i + 1) / N, 1.7) * bins.length * 0.72));
      let v = 0; for (let k = a; k < b; k++) v = Math.max(v, bins[k]); v /= 255;
      perfVis.ridge[i] += (v - perfVis.ridge[i]) * (v > perfVis.ridge[i] ? 0.5 : 0.08);
    }
  }
  g.save(); g.globalCompositeOperation = T.light ? 'source-over' : 'lighter';
  for (let layer = 2; layer >= 0; layer--) {
    const amp = h * (0.34 - layer * 0.09), off = layer * 2.1, col = [T.signal, T.pop2 || '#ff8be2', '#6ff3ff'][layer];
    g.beginPath(); g.moveTo(0, hy);
    for (let i = 0; i <= N; i++) { const v = perfVis.ridge[Math.min(N - 1, i)] || 0; const x = i / N * w, y = hy - Math.pow(v, 1.4) * amp * (0.55 + 0.45 * Math.sin(i * 1.7 + off + t * 0.6) ** 2); g.lineTo(x, y); }
    g.lineTo(w, hy); g.closePath();
    const grad = g.createLinearGradient(0, hy - amp, 0, hy); grad.addColorStop(0, hexA(col, 0.02)); grad.addColorStop(1, hexA(col, T.light ? 0.3 : 0.34 + pulse * 0.2));
    g.fillStyle = grad; g.fill();
    g.strokeStyle = hexA(col, 0.7); g.lineWidth = 1.4; g.stroke();
  }
  // the floor: a perspective grid rolling toward you in time
  const rows = 11;
  g.strokeStyle = hexA(T.signal, T.light ? 0.3 : 0.26); g.lineWidth = 1;
  for (let i = 0; i < rows; i++) { const k = ((i + frac) / rows) ** 2.2, y = hy + k * (h - hy); g.globalAlpha = 0.12 + k * 0.5; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  for (let i = -8; i <= 8; i++) { g.globalAlpha = 0.16; g.beginPath(); g.moveTo(cx + i * w * 0.045, hy); g.lineTo(cx + i * w * 0.3, h); g.stroke(); }
  g.globalAlpha = 1;
  // a sun that beats, sitting behind the ridge
  const sr = Math.min(w, h) * (0.085 + pulse * 0.012), sy = hy - sr * 2.2;
  const sun = g.createRadialGradient(cx, sy, sr * 0.2, cx, sy, sr * 2.6);
  sun.addColorStop(0, hexA(T.signal, 0.8)); sun.addColorStop(0.35, hexA(T.pop2 || T.signal, 0.3)); sun.addColorStop(1, hexA(T.signal, 0));
  g.fillStyle = sun; g.beginPath(); g.arc(cx, sy, sr * 2.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = T.light ? '#111' : '#fff'; g.beginPath(); g.arc(cx, sy, sr * 0.5, 0, Math.PI * 2); g.fill();
  // your Bloom, in miniature: one orbit per ring around the sun, its moon circling in real time
  if (bloom.enabled && bloom.rings.length) {
    const nowP = performance.now();
    bloom.rings.forEach((r, ri) => {
      const tr = trackById(r.trackId), col = tr ? byKey(tr.kind).accent : T.muted, R = sr * (1.1 + (ri + 1) * 0.5);
      const hitRecent = bloom.hits.some((hh) => hh.ri === ri && nowP - hh.at < 240);
      g.globalAlpha = r.on ? (hitRecent ? 0.95 : 0.4) : 0.12; g.strokeStyle = col; g.lineWidth = hitRecent ? 2.2 : 1.2;
      g.beginPath(); g.ellipse(cx, sy, R, R * 0.38, 0, 0, Math.PI * 2); g.stroke();
      const ph = ((r.k % r.steps) / r.steps) * Math.PI * 2 - Math.PI / 2;
      g.globalAlpha = r.on ? 1 : 0.25; g.fillStyle = col;
      g.beginPath(); g.arc(cx + Math.cos(ph) * R, sy + Math.sin(ph) * R * 0.38, hitRecent ? 4.5 : 2.6, 0, Math.PI * 2); g.fill();
    });
    g.globalAlpha = 1;
    // every ring fire bursts on the horizon under its own orbit
    if (!perfVis.lastHit) perfVis.lastHit = 0;
    for (const hh of bloom.hits) if (hh.at > perfVis.lastHit) { const r = bloom.rings[hh.ri]; if (!r) continue; const tr = trackById(r.trackId), col = tr ? byKey(tr.kind).accent : T.signal; perfVis.shock.push({ x: cx + ((hh.ri + 1) - bloom.rings.length / 2) * w * 0.07, born: nowP, col, vel: 0.7 }); }
    perfVis.lastHit = nowP;
  }
  // notes: shockwaves on the horizon where the pitch lives (low left, high right), sparks rising
  const now = performance.now();
  while (visEv.length) { const ev = visEv.shift(); const x = w * clamp01(0.08 + ((ev.midi - 30) / 60) * 0.84); perfVis.shock.push({ x, born: now, col: ev.col, vel: ev.vel }); for (let k = 0; k < 5; k++) perfVis.sparks.push({ x, y: hy, vx: (Math.random() - 0.5) * 1.6, vy: -1.2 - Math.random() * 2.2 * ev.vel, col: ev.col, life: 1 }); }
  for (let i = perfVis.shock.length - 1; i >= 0; i--) {
    const sdot = perfVis.shock[i], age = (now - sdot.born) / 900; if (age > 1) { perfVis.shock.splice(i, 1); continue; }
    const R = 8 + age * Math.min(w, h) * 0.3 * (0.5 + sdot.vel * 0.7);
    g.globalAlpha = (1 - age) * 0.8; g.strokeStyle = sdot.col; g.lineWidth = 2.4 * (1 - age) + 0.6;
    g.beginPath(); g.ellipse(sdot.x, hy, R, R * 0.34, 0, Math.PI, Math.PI * 2); g.stroke();
  }
  for (let i = perfVis.sparks.length - 1; i >= 0; i--) { const sp = perfVis.sparks[i]; sp.x += sp.vx; sp.y += sp.vy; sp.vy += 0.03; sp.life -= 0.022; if (sp.life <= 0 || sp.y > h) { perfVis.sparks.splice(i, 1); continue; } g.globalAlpha = sp.life; g.fillStyle = sp.col; g.fillRect(sp.x - 1.2, sp.y - 1.2, 2.4, 2.4); }
  if (perfVis.sparks.length > 240) perfVis.sparks.splice(0, perfVis.sparks.length - 240);
  g.globalAlpha = 1; g.restore();
  // a bar flash, and the big type: the chord large and alive, the bar count under it
  const bar = playing ? Math.floor(beat / 4) : -1;
  if (bar !== perfVis.lastBar) { perfVis.lastBar = bar; if (bar >= 0) perfVis.flash = bar % 4 === 0 ? 1 : 0.4; }
  perfVis.flash *= 0.9;
  if (perfVis.flash > 0.02) { g.fillStyle = hexA('#ffffff', perfVis.flash * 0.08); g.fillRect(0, 0, w, h); }
  const chord = chordName(playing ? currentChordDeg() : bloom.prog[0]);
  g.save(); g.translate(w * 0.055, h * 0.84); g.rotate(-0.045);
  g.font = 'italic 400 ' + Math.round(Math.min(w, h) * 0.17) + 'px "Instrument Serif", Georgia, serif';
  g.fillStyle = hexA('#111111', 0.85); g.fillText(chord, 5, 5);
  g.fillStyle = T.light ? '#111' : '#fff'; g.fillText(chord, 0, 0);
  g.font = '800 ' + Math.round(Math.min(w, h) * 0.022) + 'px "Instrument Sans", system-ui, sans-serif';
  g.fillStyle = T.signal; g.fillText((playing ? 'BAR ' + posText() + '  ·  ' : '') + clock.bpm + ' BPM  ·  ' + NOTE[project.key.root] + ' ' + project.key.mode.toUpperCase(), 4, Math.min(w, h) * 0.045);
  g.restore();
  // the filter as weather: closing it dims the sky, raising it thins the ground
  if (perf.lpN < 0.98) { const k = 1 - perf.lpN; const v = g.createLinearGradient(0, 0, 0, hy); v.addColorStop(0, 'rgba(6,6,10,' + 0.7 * k + ')'); v.addColorStop(1, 'rgba(6,6,10,0)'); g.fillStyle = v; g.fillRect(0, 0, w, hy); }
}
function renderPerform() {
  const h = $('perfHud'); if (!h) return;
  const sec = dnb.arranging ? dnbSection() : null;
  h.innerHTML = '<div class="pftop"><h2>Perform</h2><span class="pfsub">' + esc(bloom.gen ? bloom.gen.name : project.name) + ' · ' + clock.bpm + ' BPM · ' + NOTE[project.key.root] + ' ' + project.key.mode + (sec ? ' · ' + sec.name : '') + '</span><span class="grow"></span>'
    + '<button class="act alt" id="pfPlay">' + (clock.playing ? 'Stop' : 'Play') + '</button><button class="act alt" id="pfGen">New bloom</button><button class="act alt" id="pfLook">Look: ' + (perfVis.scene === 'horizon' ? 'Horizon' : 'Orrery') + '</button><button class="act alt" id="pfCap">Capture clip</button><button class="act" id="pfExit">Done</button></div>'
    + '<div class="pfscenes"><button class="act alt' + (scenes.A ? ' set' : '') + '" id="pfA" title="Save every knob on every track into scene A">Set A</button>'
    + '<div class="pffade' + (sceneReady() ? '' : ' empty') + '" id="pfFade" role="slider" aria-label="Crossfader between scene A and scene B" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(scenes.x * 100) + '"><i class="fill" id="pfFadeFill" style="width:' + (scenes.x * 100) + '%"></i><i class="dot" id="pfFadeDot" style="left:' + (scenes.x * 100) + '%"></i><small>' + (sceneReady() ? 'A ↔ B · left stick' : 'save A and B to morph between them') + '</small></div>'
    + '<button class="act alt' + (scenes.B ? ' set' : '') + '" id="pfB" title="Save every knob on every track into scene B">Set B</button></div>'
    + '<div class="pflegend"><span><b>Drag</b> across the screen: sideways = filter, up = echo</span><span><b>R stick</b> filter and echo</span><span><b>LT</b> rise (high-pass)</span><span><b>RT</b> echo throw</span><span><b>A</b> play · <b>Y</b> new · <b>X</b> mutate · <b>B</b> done</span></div>';
  $('pfPlay').onclick = () => { (clock.playing ? (transportStop(), Promise.resolve()) : transportPlay()).then(() => renderPerform()); };
  $('pfGen').onclick = () => { genBloom(freshSeed()); if (!clock.playing) transportPlay(); sfx('gen'); renderPerform(); };
  $('pfLook').onclick = perfSceneToggle;
  $('pfA').onclick = () => sceneSet('A'); $('pfB').onclick = () => sceneSet('B');
  const fade = $('pfFade');
  const fadeTo = (e) => { const r = fade.getBoundingClientRect(); sceneMorph((e.clientX - r.left) / r.width); fade.setAttribute('aria-valuenow', String(Math.round(scenes.x * 100))); };
  fade.addEventListener('pointerdown', (e) => { if (!sceneReady()) return toast('Save scene A and scene B first'); fade.setPointerCapture(e.pointerId); fadeTo(e); });
  fade.addEventListener('pointermove', (e) => { if (e.buttons && sceneReady()) fadeTo(e); });
  $('pfCap').onclick = () => captureClip($('perfCanvas'));
  $('pfExit').onclick = performStop;
}
(() => {
  const c = $('perfCanvas'); if (!c) return;
  c.addEventListener('pointerdown', (e) => {
    c.setPointerCapture(e.pointerId);
    const mv = (ev) => { const r = c.getBoundingClientRect(); perf.lpN = clamp01((ev.clientX - r.left) / r.width); perf.echo = clamp01(1 - (ev.clientY - r.top) / r.height) * 0.8; perfSet({ lpN: 0.15 + perf.lpN * 0.85, echo: perf.echo }); };
    mv(e); c.onpointermove = mv;
    c.onpointerup = c.onpointercancel = () => { c.onpointermove = null; perf.lpN = 1; perf.echo = 0; perfSet({ lpN: 1, echo: 0 }); };
  });
})();
function performPad(gp) {
  const rx = gp.axes[2] || 0, ry = gp.axes[3] || 0, lt = (gp.buttons[6] && gp.buttons[6].value) || 0, rt = (gp.buttons[7] && gp.buttons[7].value) || 0;
  const lpN = Math.abs(rx) > 0.15 ? clamp01(0.5 + rx * 0.5) : 1;
  perfSet({ lpN: 0.15 + lpN * 0.85, hpN: lt, echo: Math.max(Math.abs(ry) > 0.15 ? clamp01(-ry) * 0.7 : 0, rt * 0.9), fbk: 0.42 + rt * 0.4 });
  perf.lpN = lpN; perf.echo = Math.max(-ry, rt);
  const lx = gp.axes[0] || 0; // the left stick is the crossfader: all the way left is A, right is B
  if (sceneReady() && Math.abs(lx) > 0.08) sceneMorph(clamp01(0.5 + lx * 0.5));
}

// ---------------- 10-second clip: visuals plus sound, saved as a video
let capturing = false;
async function captureClip(canvas, secs = 10) {
  if (capturing) return; const dl = await downloadsP;
  if (!dl) return toast('Saving files is not available here');
  if (!window.MediaRecorder || !canvas || !canvas.captureStream) return toast('Clip capture is not supported in this browser');
  const E = await ensureAudio(); capturing = true;
  const dest = E.ctx.createMediaStreamDestination(); E.limiter.connect(dest);
  const stream = canvas.captureStream(30); dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
  const type = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
  const rec = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 4000000 } : {}), chunks = [];
  rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  const badge = $('capBadge'); badge.hidden = false; let left = secs; badge.textContent = '● Capturing ' + left + ' s';
  const iv = setInterval(() => { left--; badge.textContent = '● Capturing ' + Math.max(0, left) + ' s'; }, 1000);
  rec.onstop = async () => {
    clearInterval(iv); badge.hidden = true; capturing = false;
    try { E.limiter.disconnect(dest); } catch (e) {}
    const blob = new Blob(chunks, { type: 'video/webm' });
    try { await dl.save({ filename: (project.name.replace(/[^\w -]+/g, '').trim() || 'rig') + ' clip.webm', data: blob }); toast('Clip saved'); }
    catch (e) { toast(e && e.code === 'declined' ? 'Clip not saved' : 'Could not save the clip'); }
  };
  if (!clock.playing) transportPlay();
  rec.start(500); setTimeout(() => rec.stop(), secs * 1000);
  sfx('select');
}
function captureCurrent() {
  const c = perf.on ? $('perfCanvas') : project.view === 'bloom' ? $('bloomCanvas') : project.view === 'track' ? $('heroCanvas') : null;
  if (!c) { select('bloom'); setTimeout(() => captureClip($('bloomCanvas')), 300); return; }
  captureClip(c);
}

// ---------------- Daily Bloom: the same seed for everyone today, a small rule, ten minutes
const DAILY_RULES = [
  ['Turning mode only', () => { bloom.mode = 2; }],
  ['Three rings, no more', () => { bloom.rings = bloom.rings.slice(0, 3); }],
  ['No chords: bass, rhythm and melody only', () => { bloom.rings = bloom.rings.filter((r) => r.notes !== 'chord'); }],
  ['Phase mode: let the rings drift', () => { bloom.mode = 1; }],
  ['Keep one odd ring in the mix', () => { const r = bloom.rings[bloom.rings.length - 1]; if (r) { r.steps = 7; r.hits = Math.min(r.hits, 3); } }],
  ['Pentatonic only', () => { setProjectKey(project.key.root, 'pentatonic'); }]
];
function dailyInfo(d = new Date()) {
  const key = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(), r = mulberry32(Math.imul(key, 2654435761) >>> 0), pick = (a) => a[Math.floor(r() * a.length)];
  return { key, seed: Math.floor(r() * 4294967295), bpm: pick([84, 90, 96, 100, 110, 120, 128, 140, 172]), root: Math.floor(r() * 12), mode: pick(['minor', 'dorian', 'major', 'minor']), rule: Math.floor(r() * DAILY_RULES.length),
    name: pick(LOOK_WORDS[0]) + ' ' + pick(['Morning', 'Signal', 'Orbit', 'Garden', 'Tide', 'Relay']), date: d.toLocaleDateString(undefined, { month: 'long', day: 'numeric' }) };
}
const daily = { end: 0, info: null, rec: lsGet('rig-daily', { last: 0, streak: 0 }) };
function showDaily() {
  const d = dailyInfo(), done = daily.rec.last === d.key;
  openModal('<small class="mtag">Daily Bloom · ' + esc(d.date) + '</small><h2>' + esc(d.name) + '</h2>'
    + '<div class="dchips"><span>' + d.bpm + ' BPM</span><span>' + NOTE[d.root] + ' ' + d.mode + '</span><span>10 minutes</span></div>'
    + '<p class="drule"><b>Today’s rule</b>' + esc(DAILY_RULES[d.rule][0]) + '</p>'
    + '<p class="note">Everyone gets the same starting Bloom today. Shape it within the rule, then press the timer chip at the top when you are happy.</p>'
    + '<p class="note">Streak: <b>' + daily.rec.streak + (daily.rec.streak === 1 ? ' day' : ' days') + '</b>' + (done ? ' · today is done' : '') + '</p>'
    + '<div class="mbtns"><button class="gen-btn" id="dGo">' + (done ? 'Play it again' : 'Start') + '</button><button class="act alt" data-close>Not now</button></div>');
  $('dGo').onclick = () => { closeModal(); startDaily(d); };
}
function startDaily(d) {
  daily.info = d; daily.end = performance.now() + 600000;
  setBpm(d.bpm); genBloom(d.seed); setProjectKey(d.root, d.mode); DAILY_RULES[d.rule][1]();
  select('bloom'); if (!clock.playing) transportPlay().then(() => renderScreen());
  $('dailyChip').hidden = false; sfx('gen'); rumble(160, 0.6);
}
function finishDaily(timeUp) {
  if (!daily.info) return;
  const d = daily.info, prev = daily.rec, yesterday = dailyInfo(new Date(Date.now() - 864e5)).key;
  daily.rec = { last: d.key, streak: prev.last === d.key ? prev.streak : prev.last === yesterday ? prev.streak + 1 : 1 };
  lsSet('rig-daily', daily.rec);
  daily.info = null; daily.end = 0; $('dailyChip').hidden = true;
  toast((timeUp ? 'Time! ' : '') + 'Daily Bloom done · streak ' + daily.rec.streak); burstCenter(160); rumble(260, 0.8); sfx('zone');
}
function dailyFrame() {
  if (!daily.end) return;
  const left = Math.max(0, daily.end - performance.now()), c = $('dailyChip');
  if (c) c.textContent = 'Daily ' + Math.floor(left / 60000) + ':' + pad2(Math.floor(left / 1000) % 60) + ' · finish';
  if (left <= 0) finishDaily(true);
}

// ---------------- Collection: keep sounds you love as cards; some seeds are rarer than others
let collection = lsGet('rig-collection', []);
const RARITY = (seed) => { const x = hash01(seed >>> 0, 99); return x < 0.06 ? 'Mythic' : x < 0.3 ? 'Rare' : 'Common'; };
function collectCurrent() {
  if (!isUnlocked('Collect & Daily')) return toast(unlockHint('Collect & Daily'));
  if (project.view !== 'track' || ['chop', 'tape'].includes(current.key)) return toast('Open a synth or Ambient track to collect its sound');
  const s = state[current.key], name = s.gen ? s.gen.name : current.presets[s.preset].name, seed = s.gen ? s.gen.seed : (hash01(name.length, s.preset) * 4294967295) >>> 0;
  if (collection.some((c) => c.kind === current.key && c.seed === seed && c.name === name)) return toast('Already in your collection');
  const rarity = RARITY(seed);
  collection.unshift({ id: Date.now(), kind: current.key, name, seed, v: { ...s.v }, model: s.model, rarity });
  collection = collection.slice(0, 120); lsSet('rig-collection', collection);
  toast('Collected' + (rarity !== 'Common' ? ' · ' + rarity + '!' : '') + ' · ' + collection.length + ' cards'); sfx(rarity === 'Common' ? 'select' : 'zone'); rumble(rarity === 'Mythic' ? 400 : 140, rarity === 'Mythic' ? 1 : 0.5);
  if (rarity !== 'Common') burstCenter(rarity === 'Mythic' ? 260 : 120);
}
let colFilter = 'all';
function renderCollection(box) {
  const kinds = ['all', ...new Set(collection.map((c) => c.kind))], list = collection.filter((c) => colFilter === 'all' || c.kind === colFilter);
  const count = (r) => collection.filter((c) => c.rarity === r).length;
  box.innerHTML = screenHead('Collection', collection.length + ' sounds · ' + count('Rare') + ' rare · ' + count('Mythic') + ' mythic. Collect a sound from any synth or Ambient track (♥ Collect, or R3).', 'var(--signal)')
    + '<div class="colfilters">' + kinds.map((k) => '<button class="act alt" data-k="' + k + '" aria-pressed="' + (k === colFilter) + '">' + (k === 'all' ? 'All' : byKey(k).name) + '</button>').join('') + '</div>'
    + (list.length ? '<div class="colgrid">' + list.map((c) => '<div class="ccard ' + c.rarity.toLowerCase() + '" style="--c:' + byKey(c.kind).accent + '"><canvas width="96" height="96" data-seed="' + c.seed + '" data-kind="' + c.kind + '"></canvas><b>' + esc(c.name) + '</b><small>' + byKey(c.kind).name + ' · ' + c.rarity + '</small><span class="ccbtns"><button class="act" data-load="' + c.id + '">Load</button><button class="act alt" data-del="' + c.id + '" aria-label="Remove ' + esc(c.name) + '">×</button></span></div>').join('') + '</div>'
      : '<div class="colempty"><h3>No cards yet</h3><p class="note">Open a track, press Generate until something sounds great, then press ♥ Collect. About 1 in 4 sounds is Rare and 1 in 16 is Mythic.</p><button class="act" data-go="t1">Open a track</button></div>')
    + dialBar(dialsFor(project.view), 'A loads a card · B goes back');
  wireGo(box);
  box.querySelectorAll('canvas[data-seed]').forEach((cv) => drawSigil(cv, +cv.dataset.seed, byKey(cv.dataset.kind).accent, false));
  box.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => { colFilter = b.dataset.k; renderScreen(); }));
  box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => { collection = collection.filter((c) => c.id !== +b.dataset.del); lsSet('rig-collection', collection); renderScreen(); }));
  box.querySelectorAll('[data-load]').forEach((b) => b.addEventListener('click', () => {
    const c = collection.find((x) => x.id === +b.dataset.load); if (!c) return;
    let tr = activeTrack(c.kind); if (!tr) { addTrack(c.kind); tr = activeTrack(c.kind); }
    Object.assign(tr.st.v, c.v); tr.st.model = c.model; tr.st.gen = { name: c.name, seed: c.seed, base: c.name, mut: 0 };
    select(tr.id); if (engine) engine.updateBus(byKey(c.kind)); toast('Loaded ' + c.name + ' onto ' + tr.name); sfx('select');
  }));
}

// ---------------- modal, guide and options
let modalBack = null; // where B goes from this window, if not just closing it
function modalGoBack() { const m = $('modal'); if (modalBack && m.className.includes(modalBack.kind)) { const f = modalBack.fn; modalBack = null; f(); sfx('back'); return; } closeModal(); }
function openModal(html, cls) {
  const m = $('modal'); m.className = 'modal' + (cls ? ' ' + cls : ''); m.innerHTML = '<div class="mcard" role="dialog" aria-modal="true">' + html + '</div>'; m.hidden = false;
  m.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeModal));
  const f = m.querySelector('button'); if (f) f.focus();
}
function closeModal() { modalBack = null; const m = $('modal'); if (m) { m.hidden = true; m.innerHTML = ''; } }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('modal').hidden) modalGoBack(); });
const PAD_MAP = [['LT RT', 'Tap: previous / next track. Hold one and press a pad: LT plays softer, RT plays harder'], ['L stick', 'Steer the fairy pointer: whatever it touches is highlighted'], ['D-pad', 'Jump the highlight from item to item'], ['A', 'Press the highlighted button, play the highlighted pad, or grab a knob to adjust it'], ['B', 'Back to the previous screen; let go of a knob. Hold B to stop everything'], ['R stick', 'Turn the highlighted knob, fader or dial; on a track, the sound picture'], ['LB / RB', 'Previous / next screen'], ['Arp', 'On synth tracks, the Arp switch by Play / Steps / Sound plays held pads in time. Tap its chips for mode and rate, ⋯ for range, gate and latch'], ['Hold LB', 'Shift: D-pad ←→ presets, ↑↓ octave; L stick ←→ tempo, ↑↓ master'], ['LT / RT', 'Previous / next track'], ['X', 'Mutate'], ['Y', 'Generate (on the DnB guide: try the next sound)'], ['View', 'Record over the current track'], ['Menu', 'Pause menu: save, guides, settings, quit to title'], ['L3', 'Mutate look'], ['R3', 'Synth tracks: switch Play / Steps / Sound. Elsewhere: collect this sound'], ['Hold RB', 'Fill: trigs set to Fill play, !Fill trigs rest']];
const OPT_LIST = [['fairy', 'Fairy cursor'], ['sfx', 'Menu sounds'], ['rumble', 'Controller rumble'], ['navRumble', 'Light rumble when moving between menus and tabs'], ['jamPopups', 'Jam timing pop-ups'], ['tips', 'First-time tips'], ['showAll', 'Show everything now (skip the Adventure unlocks)'],
  ['hideGuides', 'Hide Guides from the home screen and navigation'], ['hideExport', 'Hide Export from navigation'], ['randomInst', 'Generate picks a random instrument for new tracks'], ['seqGen', 'Generate makes an ambient + a drum & bass track (sequential)']];
const SCREEN_HELP = {
  dnb: ['DnB guide', ['Work down the steps on the left. Each one explains a part of a drum & bass track and what makes it work.', 'You make every part: pick a starting sound from the suggestions, then press Play your part and record it on the pads.', 'Hear an example plays an idea through your own sound. It is never added to your track.', 'A step is done when its checks are ticked. The last step is arranging your parts into intro, drop and breakdown.']],
  home: ['Home', ['Next up on the left points at the most useful next thing: continue a guide, record on an empty track, mix or export. Move with the D-pad, open with A.', 'Your tracks are on the right: open one, play only that track, record over it, mute it or delete it (press ✕ twice).', 'Play all, and the red Rec button at the top, work from every screen.', 'The four dials at the bottom set tempo, master level, key and scale.']],
  guides: ['Guides', ['Song guides walk you through a whole song; you play every part.', 'Instrument guides are 4 or 5 short steps on a real track. Each step checks what you did, then Next lights up.', 'Exit a guide any time; Home shows Continue so you can pick it up again.']],
  bloom: ['Bloom', ['Each ring plays one track. Dots are hits; the hand sweeps round and plays what it touches.', 'Y builds a new Bloom from your tracks (bass, chords, drums, melody). X nudges it. Keep teaches Generate your taste.', 'Pick a ring with the D-pad, then shape it with the dials: Hits, Steps, Turn, Octave.', 'A plays and stops.']],
  dnbOld: ['DnB Lab', ['Pick a style at the top: it sets the tempo, the break and the sounds.', 'Work down the steps on the left. Each one explains what that part does in drum & bass and sets it up for you.', 'Build the whole track does every step at once. Play song runs the arrangement: intro, build, drop, breakdown, second drop, outro.']],
  song: ['Song', ['A preview of the clip grid. Scene launching arrives in a coming round.']],
  add: ['Add a track', ['Pick an engine, then start from Generate (a fresh sound) or its first preset. Up to 16 tracks.']],
  export: ['Export', ['Save MIDI of your Bloom for Ableton. Stems, mixdown and an Ableton set come later.']],
  collection: ['Collection', ['Every sound you collect becomes a card. Load puts it back on a track. Rarity comes from the sound’s seed.']],
  mix: ['Mix', ['Faders, pan, mute (M) and solo (S) for every track. Play all starts everything on one clock. Rename a track by typing its name.']],
  track: ['Track', ['The pads play this track in the project key. Y makes a new sound, X nudges it, ♥ Collect keeps it.', 'Rec (or View, or the R key) records a part: play the pads in time and it loops on the project clock. Tap a note in the part lane to remove it.', 'Drag the picture to move two controls; the eight knobs below are the Push-style encoders.', 'Jam grades your timing against the beat: hit Perfect and Great to build Flow.']]
};
function showGuide(tab = 'screen') {
  const v = SCREENS.includes(project.view) || project.view === 'mix' ? project.view : 'track', [title, lines] = SCREEN_HELP[v] || SCREEN_HELP.track;
  const tabs = [['screen', 'This screen'], ['pad', 'Controller'], ['opts', 'Options']];
  let body = '';
  if (tab === 'screen') body = '<h3>' + title + '</h3><ul>' + lines.map((l) => '<li>' + esc(l) + '</li>').join('') + '</ul>';
  else if (tab === 'pad') body = '<div class="padmap">' + PAD_MAP.map(([k, d]) => '<span class="pk">' + k + '</span><span>' + d + '</span>').join('') + '</div>';
  else body = '<div class="optlist">' + OPT_LIST.map(([k, n]) => '<label class="opt"><input type="checkbox" data-opt="' + k + '"' + (opts[k] ? ' checked' : '') + '><span>' + n + '</span></label>').join('') + '</div>'
    + fairySettingsHtml() + '<h3>Look</h3><div class="looks tlooks"><span>Look</span></div>'
    + '<div class="mbtns"><button class="act" id="tutAgain">Start the tutorial again</button><button class="act alt" id="optDiag">Diagnostics</button><button class="act alt" id="resetTaste">Forget Keep and kept looks</button></div>';
  openModal('<div class="ghead"><h2>Help</h2><div class="seg gtabs">' + tabs.map(([k, n]) => '<button data-tab="' + k + '" aria-pressed="' + (k === tab) + '">' + n + '</button>').join('') + '</div></div>' + body + '<div class="mbtns"><button class="act alt" data-close>Close</button></div>', 'guide');
  $('modal').querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { const back = modalBack; showGuide(b.dataset.tab); modalBack = back; }));
  $('modal').querySelectorAll('[data-opt]').forEach((c) => c.addEventListener('change', () => { opts[c.dataset.opt] = c.checked; saveOpts(); if (/^(hideGuides|hideExport)$/.test(c.dataset.opt)) { if (['guides', 'export'].includes(project.view) && ((project.view === 'guides' && opts.hideGuides) || (project.view === 'export' && opts.hideExport))) select('home'); else { renderTabs(); if (project.view === 'home') renderAll(); } } }));
  renderLooks(); wireFairySettings($('modal'));
  const od = $('optDiag'); if (od) od.addEventListener('click', openDiagnostics);
  const ta = $('tutAgain'); if (ta) ta.onclick = () => { closeModal(); tutStart(); };
  const rt = $('resetTaste'); if (rt) rt.onclick = () => { taste = []; keptLooks = []; lsSet('rig-taste', []); lsSet('rig-looks', []); renderLooks(); toast('Forgotten'); };
}

// ---------------- first run: a welcome, then a three-minute tutorial with coach marks
function maybeWelcome() {
  return; // the title screen greets first-time players now
  if (lsGet('rig-welcomed', false) || !opts.tips) return;
  lsSet('rig-welcomed', true);
  openModal('<small class="mtag">Welcome to Rig</small><h2>Make music like you play a game</h2>'
    + '<ul><li><b>Tracks</b> are instruments. Every one plays in the same key, so nothing clashes.</li><li><b>Y</b> generates something new anywhere; <b>X</b> mutates it.</li><li><b>Bloom</b> turns your tracks into a song idea; <b>Jam</b> and <b>Perform</b> let you play along; <b>DnB Lab</b> walks you through drum & bass.</li></ul>'
    + '<div class="mbtns"><button class="gen-btn" id="wTut">Start the 3-minute tutorial</button><button class="act alt" data-close>Explore on my own</button></div><p class="note">You can open the Guide any time with the ? button or Menu on the controller.</p>', 'welcome');
  $('wTut').onclick = () => { closeModal(); tutStart(); };
}
const TUT = [
  ['Open Bloom: tap it on the menu, or move there with the D-pad and press A.', '[data-go="bloom"]', () => project.view === 'bloom'],
  ['Press Generate (Y). Rig writes a song idea from your tracks.', '#bGen', (s) => bloom.gen && bloom.gen.seed !== s.seed],
  ['Press Play (A) to hear it.', '#bPlay', () => clock.playing],
  ['Shape the first ring: drag the Hits dial up or down, or push the left stick sideways.', '[data-dial="0"]', (s) => bloom.rings[0] && bloom.rings[0].hits !== s.hits],
  ['Open a track: tap Strings in the top row.', '.tab[title^="Strings"]', () => project.view === 'track'],
  ['Play the pads: tap them, or use the keys Z to /.', '#keys', (s) => jam.notes >= s.notes + 3],
  ['Make a new sound for this track with Generate (Y). If you love it, press ♥ Collect.', '#genBtn', (s) => state[current.key].gen && state[current.key].gen.seed !== s.genSeed],
  ['Record a part: press Rec (or View), wait for the count-in, then play a few pads in time. Press Rec again to stop.', '#pRec', () => partNotes(currentTrack) >= 3 && !partRT.rec],
  ['Open Mix and move any fader.', '.tab.mixtab', (s) => project.tracks.some((t, i) => t.vol !== s.vols[i])]
];
const tut = { on: false, i: 0, snap: null };
function tutSnap() { return { seed: bloom.gen && bloom.gen.seed, hits: bloom.rings[0] && bloom.rings[0].hits, notes: jam.notes, genSeed: current && state[current.key].gen && state[current.key].gen.seed, vols: project.tracks.map((t) => t.vol) }; }
function tutStart() { tut.on = true; tut.i = 0; tut.snap = tutSnap(); select('home'); renderCoach(); }
function tutStop(done) {
  tut.on = false; $('coach').hidden = true; document.querySelectorAll('.coach-target').forEach((e) => e.classList.remove('coach-target'));
  if (done) { toast('Tutorial complete · you made your first track'); burstCenter(220); sfx('zone'); rumble(300, 0.8); }
}
function renderCoach() {
  const c = $('coach'); if (!tut.on) { c.hidden = true; return; }
  const [text] = TUT[tut.i];
  c.hidden = false;
  c.innerHTML = '<small>Tutorial · ' + (tut.i + 1) + ' of ' + TUT.length + '</small><p>' + esc(text) + '</p><div class="cbtns"><button class="act alt" id="tutSkip">Skip tutorial</button></div>';
  $('tutSkip').onclick = () => tutStop(false);
}
function tutFrame() {
  if (!tut.on) return;
  const [, sel, check] = TUT[tut.i];
  document.querySelectorAll('.coach-target').forEach((e) => { if (!e.matches(sel)) e.classList.remove('coach-target'); });
  const t = document.querySelector(sel); if (t && !t.classList.contains('coach-target')) t.classList.add('coach-target');
  let ok = false; try { ok = check(tut.snap); } catch (e) {}
  if (ok) { sfx('perfect'); tut.i++; tut.snap = tutSnap(); if (tut.i >= TUT.length) tutStop(true); else renderCoach(); }
}
function gameFrame() { jamFrame(); dailyFrame(); tutFrame(); if (perf.on) drawPerform(performance.now() / 1000); }
