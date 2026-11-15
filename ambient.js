'use strict';
// Rig preview: ambient
// ================================================================ Ambient scene
const MOODS = [
  { name: 'Drone', drone: 1.2, pad: 0.6, bells: 0.6, tex: 0.8, smp: 0.8, dw: 'sine', dw2: 'triangle', pw: 'triangle', iv: [0, 7, 12, -12], bellOct: 2, dark: 0, wob: 1 },
  { name: 'Slow pads', drone: 0.6, pad: 1.2, bells: 0.7, tex: 0.6, smp: 0.8, dw: 'triangle', dw2: 'sine', pw: 'sawtooth', iv: [0, 7], bellOct: 2, dark: 0.1, wob: 1 },
  { name: 'Glacier', drone: 0.9, pad: 0.9, bells: 1.2, tex: 0.7, smp: 0.8, dw: 'sawtooth', dw2: 'triangle', pw: 'sawtooth', iv: [0, 7, 14], bellOct: 3, dark: 0.25, wob: 0.6 },
  { name: 'Night field', drone: 0.7, pad: 0.5, bells: 0.5, tex: 1.5, smp: 1, dw: 'sine', dw2: 'sine', pw: 'triangle', iv: [0, -12], bellOct: 2, dark: 0.2, wob: 0.8, crackle: true },
  { name: 'Tape memory', drone: 0.9, pad: 1, bells: 0.6, tex: 0.8, smp: 1, dw: 'triangle', dw2: 'sawtooth', pw: 'triangle', iv: [0, 7, 12], bellOct: 2, dark: 0.35, wob: 2.2 },
  { name: 'Soundscape', drone: 0.5, pad: 0.5, bells: 0.5, tex: 0.6, smp: 1.6, dw: 'sine', dw2: 'triangle', pw: 'triangle', iv: [0, 12], bellOct: 2, dark: 0.1, wob: 1 },
  // Memory: the granular one. Evolve stops meaning "wander" and becomes WHERE in the sample the playhead
  // is frozen; grains bloom around that spot, mostly pitched down, until you scrub somewhere else.
  { name: 'Memory', drone: 0.35, pad: 0.5, bells: 0.25, tex: 0.5, smp: 2.3, dw: 'sine', dw2: 'triangle', pw: 'triangle', iv: [0, 12], bellOct: 2, dark: 0.3, wob: 1.8, mem: true },
  // ---- PS2-era soundscapes: ethereal, surreal, unmistakably digital. Early-2000s game-world ambience.
  // Crystalline shimmer, detuned digital pads, melancholic intervals, bit-crushed lo-fi colour.
  { name: 'Signal drift', drone: 0.5, pad: 1.1, bells: 1.3, tex: 0.7, smp: 0.6, dw: 'sine', dw2: 'sawtooth', pw: 'sawtooth', iv: [0, 7, 10, 14], bellOct: 3, dark: 0.15, wob: 1.4, digi: 10, shimmer: true },
  { name: 'Datawake', drone: 0.3, pad: 0.6, bells: 0.4, tex: 0.9, smp: 2.0, dw: 'triangle', dw2: 'sawtooth', pw: 'triangle', iv: [0, 5, 7, 12], bellOct: 2, dark: 0.35, wob: 2.0, digi: 7, mem: true },
  { name: 'Hollow sky', drone: 0.8, pad: 1.0, bells: 0.55, tex: 1.0, smp: 0.7, dw: 'triangle', dw2: 'sine', pw: 'triangle', iv: [0, 3, 7, -5], bellOct: 2, dark: 0.4, wob: 1.1, digi: 12 }
];
const CHORD_NAMES = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii'];
// PS2-era digital colour: a waveshaper that quantises amplitude to 2^bits levels (bit-crush),
// giving the stair-stepped, slightly gritty, unmistakably-digital character of early-2000s game audio.
// Lower bits = more crushed. A model sets `digi` (the bit depth) to switch it on.
function digiCurve(bits) {
  const n = 1024, c = new Float32Array(n), step = Math.pow(2, Math.max(2, bits));
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.round(x * step) / step; }
  return c;
}
const scene = { on: false, N: null, t0: 0, nextPad: 0, nextEvolve: 0, nextGrain: 0, nextBell: 0, chord: 0, mod: { bright: 0, tex: 0 }, motes: [], ripples: [], grainsLive: 0 };
function dreamBankMaybe() { if (typeof loadDreamBank === 'function' && (MOODS[state.ambient.model] || {}).mem && bank.ambient.every((x) => x.demo)) { loadDreamBank(); if (engine) bindBuses(); } }
function sceneStart() {
  dreamBankMaybe();
  return ensureAudio().then((E) => { if (!scene.on) buildScene(E); return E; });
}
function buildScene(E) {
  const ctx = E.ctx, B = E.buses.ambient, s = state.ambient, M = MOODS[s.model] || MOODS[0], t = ctx.currentTime;
  const mk = () => ctx.createGain();
  const N = { out: mk(), lp: ctx.createBiquadFilter(), echoIn: mk(), dl: ctx.createDelay(4), fb: mk(), dlp: ctx.createBiquadFilter(),
    drone: mk(), droneSum: mk(), pad: mk(), bells: mk(), tex: mk(), smp: mk(), srcs: [], droneOsc: [], M };
  N.out.gain.value = 0; N.lp.type = 'lowpass'; N.lp.Q.value = 0.4; N.dlp.type = 'lowpass'; N.dlp.frequency.value = 2600;
  N.droneSum.connect(N.drone);
  [N.drone, N.pad, N.tex, N.smp, N.bells].forEach((g) => g.connect(N.lp));
  N.bells.connect(N.echoIn); N.smp.connect(N.echoIn);
  // optional digital bit-crush on the dry path for PS2-era models (echo stays cleaner, for depth)
  if (M.digi) { const sh = ctx.createWaveShaper(); sh.curve = digiCurve(M.digi); const pre = mk(); pre.gain.value = 0.9; N.lp.connect(pre); pre.connect(sh); sh.connect(N.out); N.digi = sh; }
  else N.lp.connect(N.out);
  N.echoIn.connect(N.dl); N.dl.connect(N.dlp); N.dlp.connect(N.fb); N.fb.connect(N.dl); N.dlp.connect(N.out);
  N.out.connect(B.input);
  N.lfo = ctx.createOscillator(); N.lfo.frequency.value = 0.21; N.lfoG = mk(); N.lfo.connect(N.lfoG); N.srcs.push(N.lfo);
  M.iv.forEach((iv, k) => [M.dw, M.dw2].forEach((w, j) => {
    const o = ctx.createOscillator(); o.type = w; o.detune.value = (j ? 1 : -1) * (4 + k * 1.5); N.lfoG.connect(o.detune);
    const g = mk(); g.gain.value = (w === 'sawtooth' ? 0.3 : 1) / (M.iv.length * 2); o.connect(g); g.connect(N.droneSum);
    N.srcs.push(o); N.droneOsc.push({ o, iv });
  }));
  N.breath = ctx.createOscillator(); N.breath.frequency.value = 0.07; const bg = mk(); bg.gain.value = 0.3; N.breath.connect(bg); bg.connect(N.droneSum.gain); N.srcs.push(N.breath);
  const nz = ctx.createBufferSource(); nz.buffer = E.noise; nz.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8; bp.frequency.value = 800;
  const tl = ctx.createOscillator(); tl.frequency.value = 0.05; const tlg = mk(); tlg.gain.value = 500; tl.connect(tlg); tlg.connect(bp.frequency);
  nz.connect(bp); bp.connect(N.tex); N.srcs.push(nz, tl);
  N.srcs.forEach((x) => x.start(t));
  Object.assign(scene, { N, on: true, t0: t, nextPad: t + 0.4, nextEvolve: t + 6, nextGrain: t + 0.2, nextBell: t + 1.5, chord: 0, mod: { bright: 0, tex: 0 } });
  retuneDrone(0.01);
  sceneUpdate();
  N.out.gain.setTargetAtTime(1.5, t, 1.0);
  if (current.key === 'ambient') { renderVoice(); updateLabels(); }
}
function sceneStop(fade = 2.5) {
  if (!scene.on || !engine) return;
  const N = scene.N, t = engine.ctx.currentTime;
  scene.on = false; scene.N = null;
  N.out.gain.cancelScheduledValues(t); N.out.gain.setTargetAtTime(0, t, fade / 4);
  setTimeout(() => { N.srcs.forEach((x) => { try { x.stop(); } catch (e) {} }); try { N.out.disconnect(); } catch (e) {} }, fade * 1000 + 400);
  if (current.key === 'ambient') { renderVoice(); updateLabels(); }
}
function sceneRestart() { if (scene.on) { sceneStop(1.6); } return sceneStart(); }
function retuneDrone(glide) {
  const N = scene.N; if (!N || !engine) return;
  const I = byKey('ambient'), t = engine.ctx.currentTime, base = scaleMidi(I, scene.chord, -1);
  N.droneOsc.forEach(({ o, iv }) => o.frequency.setTargetAtTime(midiFreq(base + iv), t, glide));
}
function sceneUpdate() {
  const N = scene.N; if (!N || !engine) return;
  const P = params(byKey('ambient')), M = N.M, t = engine.ctx.currentTime;
  N.drone.gain.setTargetAtTime(P.drone * 0.5 * M.drone, t, 0.4);
  N.pad.gain.setTargetAtTime(P.pad * M.pad, t, 0.4);
  N.bells.gain.setTargetAtTime(P.bells * M.bells, t, 0.2);
  N.tex.gain.setTargetAtTime(clamp01(P.texture + scene.mod.tex) * 0.16 * M.tex, t, 0.6);
  N.smp.gain.setTargetAtTime(P.samples * M.smp, t, 0.3);
  const br = clamp01(P.bright + scene.mod.bright - M.dark);
  N.lp.frequency.setTargetAtTime(Math.min(18000, 250 * Math.pow(2, br * 6.2)), t, 1.2);
  N.fb.gain.setTargetAtTime(0.25 + P.echo * 0.5, t, 0.2);
  N.echoIn.gain.setTargetAtTime(P.echo * 0.8, t, 0.2);
  N.dl.delayTime.setTargetAtTime(0.38 + (1 - P.density) * 0.5, t, 1.5);
  N.lfoG.gain.setTargetAtTime(P.wobble * 14 * M.wob, t, 0.3);
  N.lfo.frequency.setTargetAtTime(0.12 + P.wobble * 0.5, t, 0.3);
}
function padChord(E, t, P) {
  const ctx = E.ctx, N = scene.N, M = N.M, I = byKey('ambient');
  const degs = [scene.chord, scene.chord + 2, scene.chord + 4];
  if (Math.random() < 0.5) degs.push(scene.chord + (Math.random() < 0.5 ? 6 : 7));
  const dur = P.change, atk = dur * 0.45, hold = dur * 0.75, rel = dur * 0.9, peak = 0.07 * (M.pw === 'sawtooth' ? 0.55 : 1);
  degs.forEach((d, i) => {
    const f = midiFreq(scaleMidi(I, d, 0));
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + atk); g.gain.setValueAtTime(peak, t + hold); g.gain.linearRampToValueAtTime(0, t + hold + rel);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500 + P.bright * 2500;
    const pn = ctx.createStereoPanner(); pn.pan.value = degs.length > 1 ? (i / (degs.length - 1) - 0.5) * 1.2 : 0;
    [-6, 6].forEach((dt) => {
      const o = ctx.createOscillator(); o.type = M.pw; o.frequency.value = f; o.detune.value = dt; N.lfoG.connect(o.detune);
      o.connect(lp); o.start(t); o.stop(t + hold + rel + 0.1);
      o.onended = () => { try { o.disconnect(); N.lfoG.disconnect(o.detune); } catch (e) {} };
    });
    lp.connect(g); g.connect(pn); pn.connect(N.pad);
    setTimeout(() => { try { pn.disconnect(); } catch (e) {} }, (hold + rel + 1 + (t - ctx.currentTime)) * 1000);
  });
  scene.ripples.push({ kind: 'pad', t, life: dur + rel });
}
function bell(E, t, P) {
  const ctx = E.ctx, N = scene.N, M = N.M, I = byKey('ambient');
  const deg = [0, 1, 2, 4, 5][Math.floor(Math.random() * 5)] + scene.chord, f = midiFreq(scaleMidi(I, deg, M.bellOct - 1 + (Math.random() < 0.3 ? 1 : 0)));
  const dec = 2 + Math.random() * 3, pn = ctx.createStereoPanner(); pn.pan.value = Math.random() * 1.6 - 0.8; pn.connect(N.bells);
  [[1, 1], [2.76, 0.35], [5.4, 0.15]].forEach(([r, a]) => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * r;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06 * a, t + 0.004); g.gain.setTargetAtTime(0, t + 0.004, dec / (4 * r));
    o.connect(g); g.connect(pn); o.start(t); o.stop(t + dec * 1.5);
    o.onended = () => { try { o.disconnect(); g.disconnect(); } catch (e) {} };
  });
  scene.ripples.push({ kind: 'bell', t, life: 2.4, x: 0.1 + Math.random() * 0.8, y: 0.2 + Math.random() * 0.5 });
}
function grain(E, t, items, P, gps) {
  const ctx = E.ctx, N = scene.N, M = MOODS[state.ambient.model] || MOODS[0], k = Math.floor(Math.random() * items.length), it = items[k];
  const buf = sampleBuffer(ctx, it), len = buf.duration;
  const dur = Math.min(P.grain, len * 0.5);
  let pos;
  if (M.mem) { // frozen: Evolve is the playhead, grains spray gently around it
    pos = P.evolve * len + (Math.random() - 0.5) * (0.02 + P.density * 0.1) * len;
  } else {
    it.cursor = (it.cursor + (Math.random() - 0.5) * 0.04 * (0.2 + P.evolve) + 1) % 1;
    pos = it.cursor * len + (Math.random() - 0.5) * 0.06 * len;
  }
  pos = Math.max(0, Math.min(len - dur, pos));
  let rate = M.mem && Math.random() < 0.45 ? 0.5 : 1; // memories sit an octave low half the time
  if (Math.random() < P.scatter) { const opts = [0.5, 2, 1.5, 0.75, 1.3348, 0.6674]; rate = opts[Math.floor(Math.random() * opts.length)]; }
  rate *= Math.pow(2, (Math.random() - 0.5) * P.wobble * 0.4 / 12);
  const rev = Math.random() < P.reverse;
  const src = ctx.createBufferSource(); src.buffer = rev ? reversedBuffer(ctx, it) : buf; src.playbackRate.value = rate;
  const real = dur / rate, peak = 0.5 / Math.sqrt(1 + gps * real * 0.6);
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + real * 0.4); g.gain.linearRampToValueAtTime(0, t + real);
  const pn = ctx.createStereoPanner(); pn.pan.value = Math.random() * 1.4 - 0.7;
  src.connect(g); g.connect(pn); pn.connect(N.smp);
  src.start(t, rev ? Math.max(0, len - pos - dur) : pos, dur + 0.01);
  src.onended = () => { try { src.disconnect(); g.disconnect(); pn.disconnect(); } catch (e) {} };
  if (scene.motes.length > 260) scene.motes.shift();
  scene.motes.push({ t, D: real, x: pos / len, lane: bank.ambient.indexOf(it), rate, rev });
}
function crackle(E, t) {
  const ctx = E.ctx, src = ctx.createBufferSource(), g = ctx.createGain(), hp = ctx.createBiquadFilter();
  src.buffer = E.noise; hp.type = 'highpass'; hp.frequency.value = 2500;
  g.gain.setValueAtTime(0.05 + Math.random() * 0.15, t); g.gain.setTargetAtTime(0, t, 0.002 + Math.random() * 0.004);
  src.connect(hp); hp.connect(g); g.connect(scene.N.tex); src.start(t, Math.random(), 0.04);
  src.onended = () => { try { src.disconnect(); g.disconnect(); } catch (e) {} };
}
function tickAmbient(E, now, horizon) {
  if (!scene.on) return;
  const P = params(byKey('ambient')), M = scene.N.M, end = now + horizon;
  if (P.pad > 0.02) { while (scene.nextPad < end) { padChord(E, Math.max(now, scene.nextPad), P); scene.nextPad += P.change * (0.7 + 0.5 * Math.random()); } }
  else scene.nextPad = Math.max(scene.nextPad, now);
  while (scene.nextEvolve < end) {
    if (Math.random() < 0.2 + P.evolve * 0.6) {
      const pick = [0, 3, 4, 5, 0, 1][Math.floor(Math.random() * 6)];
      if (pick !== scene.chord) { scene.chord = pick; retuneDrone(1.5 + P.change * 0.25); scene.ripples.push({ kind: 'shift', t: scene.nextEvolve, life: 3 }); if (current.key === 'ambient') updateLabels(); }
    }
    scene.mod.bright = Math.max(-0.25, Math.min(0.25, scene.mod.bright + (Math.random() - 0.5) * 0.3 * P.evolve));
    scene.mod.tex = Math.max(-0.2, Math.min(0.2, scene.mod.tex + (Math.random() - 0.5) * 0.25 * P.evolve));
    sceneUpdate();
    scene.nextEvolve += Math.max(3, P.change * 1.2);
  }
  const bellRate = P.bells > 0.02 ? 0.08 + P.density * 0.7 : 0;
  if (bellRate) { while (scene.nextBell < end) { bell(E, Math.max(now, scene.nextBell), P); scene.nextBell += -Math.log(1 - Math.random()) / bellRate; } }
  else scene.nextBell = now + 1;
  const items = bank.ambient.filter((x) => x.on);
  if (items.length && P.samples > 0.02) {
    const gps = 1.5 + P.density * 22;
    while (scene.nextGrain < end) { grain(E, Math.max(now, scene.nextGrain), items, P, gps); scene.nextGrain += (0.5 + Math.random()) / gps; }
  } else scene.nextGrain = now + 0.1;
  if (M.crackle && P.texture > 0.05) { const n = Math.random() < P.texture * 6 * horizon ? 1 + Math.floor(Math.random() * 2) : 0; for (let i = 0; i < n; i++) crackle(E, now + Math.random() * horizon); }
}

