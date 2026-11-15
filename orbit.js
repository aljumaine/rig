'use strict';
// Rig preview: Orbit, FM drums and tones in the spirit of an Elektron Model:Cycles.
// Six machines share one small set of controls: Decay, Color, Shape, Sweep, Contour and Punch.
//   Kick  : a sine that sweeps down (Sweep = how far, Shape = how slowly); Color adds FM bite
//   Snare : a short tonal body plus band-passed noise (Shape = body vs noise, Color = brightness)
//   Metal : six square partials, high-passed: hats and cymbals (Shape = spacing, Color = brightness)
//   Perc  : 2-operator FM with an inharmonic ratio (Shape = ratio, Color = FM depth): toms, wood, blips
//   Tone  : 2-operator FM tone (Shape = ratio, Color = depth, Contour = how long the brightness lasts)
//   Chord : the Tone voice stacked into a chord (Shape picks the chord)
const ORBIT_RATIOS = [0.5, 1, 1.5, 2, 3, 4, 5, 7];
const ORBIT_CHORDS = [[0, 4, 7], [0, 3, 7], [0, 2, 7], [0, 5, 7], [0, 4, 7, 11], [0, 3, 7, 10], [0, 7, 12], [0, 4, 7, 14]];
const ORBIT_CHORD_NAMES = ['major', 'minor', 'sus2', 'sus4', 'maj7', 'min7', 'fifth', 'add9'];
const orbitCurves = new Map();
function orbitDrive(k) {
  const key = Math.round(k * 20); if (orbitCurves.has(key)) return orbitCurves.get(key);
  const n = 1024, c = new Float32Array(n), a = 1 + key * 0.6;
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(a * x) / Math.tanh(a); }
  orbitCurves.set(key, c); return c;
}
function orbitVoice(E, B, f, vel, P, model, pan) {
  const ctx = E.ctx, t = ctx.currentTime + 0.003, sh = makeVoiceShell(E, B, pan);
  const G = (v) => { const g = ctx.createGain(); g.gain.value = v; sh.extra.push(g); return g; };
  const O = (type, fr) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(Math.min(18000, fr), t); sh.srcs.push(o); return o; };
  const F = (type, fr, q) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = Math.min(19000, Math.max(20, fr)); n.Q.value = q; sh.extra.push(n); return n; };
  const N = () => { const s = ctx.createBufferSource(); s.buffer = E.noise; s.loop = true; sh.srcs.push(s); return s; };
  const sweep = (o, from, to, time) => { o.frequency.setValueAtTime(Math.min(18000, from), t); o.frequency.exponentialRampToValueAtTime(Math.max(10, to), t + Math.max(0.004, time)); };
  const decayEnv = (g, peak, tc, hold = 0) => { g.gain.setValueAtTime(peak, t); g.gain.setValueAtTime(peak, t + hold); g.gain.setTargetAtTime(0.0001, t + hold, Math.max(0.003, tc)); };
  // FM pair: modulator into the carrier's frequency, with its own decaying depth
  const fmPair = (fc, ratio, index, idec, sweepMul = 1, sweepTime = 0) => {
    const c = O('sine', fc), m = O('sine', fc * ratio), mg = G(0);
    if (sweepMul > 1.001) { sweep(c, fc * sweepMul, fc, sweepTime); sweep(m, fc * ratio * sweepMul, fc * ratio, sweepTime); }
    m.connect(mg); mg.connect(c.frequency);
    const depth = index * fc * ratio; mg.gain.setValueAtTime(depth, t); mg.gain.setTargetAtTime(depth * 0.04, t, Math.max(0.004, idec));
    return c;
  };
  const col = clamp01(P.color + P.velColor * (vel - 0.6)), dec = P.decay, shp = P.shape, sw = P.sweep, con = P.contour;
  const a = Math.max(0.0008, P.attack || 0.001), hold = con * dec * 0.5, amp = 0.55 * (0.35 + 0.65 * vel);
  const pre = G(1); let tail = pre;
  if (P.drive > 0.02) { const ws = ctx.createWaveShaper(); ws.curve = orbitDrive(P.drive); ws.oversample = '2x'; sh.extra.push(ws); pre.connect(ws); tail = ws; }
  tail.connect(sh.vca);
  // amp envelope: attack, a Contour-long hold, then the Decay
  const vg = sh.vca.gain; vg.setValueAtTime(0.0001, t); vg.linearRampToValueAtTime(amp, t + a); vg.setValueAtTime(amp, t + a + hold); vg.setTargetAtTime(0.0001, t + a + hold, Math.max(0.005, dec / 4));
  // Punch: a louder first few milliseconds and a click
  if (P.punch > 0.02) {
    pre.gain.setValueAtTime(1 + P.punch * 1.6, t); pre.gain.setTargetAtTime(1, t + 0.004, 0.025);
    const cl = N(), hp = F('highpass', 2800, 0.7), cg = G(0); cl.connect(hp); hp.connect(cg); cg.connect(pre); decayEnv(cg, P.punch * 0.5, 0.003 + P.punch * 0.004);
  }
  let end = t + a + hold + dec * 1.7 + 0.08;
  switch (model) {
    case 0: { // Kick
      const st = 0.008 + shp * 0.14, c = fmPair(f, 1, col * 2.2, 0.02 + col * 0.06, 1 + sw * 9, st);
      c.connect(pre);
      if (shp > 0.7) { const tr = O('triangle', f); sweep(tr, f * (1 + sw * 4), f, st); const tg = G((shp - 0.7) * 1.2); tr.connect(tg); tg.connect(pre); }
      break;
    }
    case 1: { // Snare
      const fb = f * 2.6, body = fmPair(fb, 1.48, 0.3 + col * 0.8, 0.03, 1 + sw * 1.6, 0.03), bg = G(0);
      body.connect(bg); bg.connect(pre); decayEnv(bg, 1 - shp * 0.75, Math.min(dec, 0.25) / 3);
      const nz = N(), bp = F('bandpass', 1300 + col * 6500, 0.7), hp = F('highpass', 600, 0.7), ng = G(0);
      nz.connect(hp); hp.connect(bp); bp.connect(ng); ng.connect(pre); decayEnv(ng, (0.25 + shp * 0.9) * (0.5 + P.noise), dec / 4);
      break;
    }
    case 2: { // Metal
      const base = f * (2 + shp * 3) * 1.2, sum = G(0.5);
      [1, 1.4471, 1.617, 1.9265, 2.5028, 2.6637].forEach((r) => { const o = O('square', base * r); if (sw > 0.02) sweep(o, base * r * (1 + sw * 0.6), base * r, 0.05); o.connect(sum); });
      const bp = F('bandpass', 6500 + col * 5500, 0.6), hp = F('highpass', 4200 + col * 3500, 0.7), mg = G(3.2);
      sum.connect(bp); bp.connect(hp); hp.connect(mg); mg.connect(pre);
      if (P.noise > 0.02) { const nz = N(), nh = F('highpass', 8000, 0.7), ng = G(P.noise * 0.35); nz.connect(nh); nh.connect(ng); ng.connect(pre); }
      break;
    }
    case 3: { // Perc
      const fb = f * 4, ratio = 0.5 + shp * 3.37, c = fmPair(fb, ratio, col * 6, dec * 0.35, 1 + sw * 3, 0.015 + sw * 0.05);
      c.connect(pre);
      if (P.noise > 0.05) { const nz = N(), bp = F('bandpass', fb * 3, 2), ng = G(0); nz.connect(bp); bp.connect(ng); ng.connect(pre); decayEnv(ng, P.noise * 0.4, 0.008); }
      break;
    }
    case 4: case 5: { // Tone and Chord
      const ratio = ORBIT_RATIOS[Math.min(7, Math.floor(shp * 7.99))], idec = 0.04 + con * dec + dec * 0.15;
      const ivs = model === 5 ? ORBIT_CHORDS[Math.min(7, Math.floor(shp * 7.99))] : [0], g = G(1 / Math.sqrt(ivs.length));
      const r = model === 5 ? 1 + Math.round(col * 2) : ratio;
      ivs.forEach((iv, i) => {
        const fc = f * 4 * Math.pow(2, iv / 12);
        const c = fmPair(fc, r, col * (model === 5 ? 2.5 : 5), idec, 1 + sw * 1.5, 0.06 + sw * 0.2); c.connect(g);
        if (P.spread > 1) { const d = fmPair(fc * Math.pow(2, (P.spread * (i % 2 ? -1 : 1)) / 1200), r, col * 2, idec); const dg = G(0.5); d.connect(dg); dg.connect(g); }
      });
      g.connect(pre);
      break;
    }
  }
  for (const s of sh.srcs) s.start(t, s.buffer ? Math.random() * 1.5 : undefined);
  finishLater(E, sh, end);
  return {
    stop() {}, // drums ring out by themselves
    kill() { const n = ctx.currentTime; vg.cancelScheduledValues(n); vg.setTargetAtTime(0, n, 0.008); finishLater(E, sh, n + 0.06); }
  };
}
