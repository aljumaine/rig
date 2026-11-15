'use strict';
// Rig preview: engine
// ---------------------------------------------------------------- audio worklets (strings, modal resonators, bit crusher)
const WORKLET = `
class KSString extends AudioWorkletProcessor {
  constructor(o) {
    super();
    const p = o.processorOptions, sr = sampleRate;
    this.N = Math.max(2, sr / p.freq - (0.5 - 0.5 * p.bright));
    let size = 1; while (size < this.N + 8) size <<= 1;
    this.buf = new Float32Array(size); this.mask = size - 1;
    const L = Math.ceil(this.N), m = 0.03 + 0.97 * p.mallet, P = Math.max(1, Math.round(p.position * this.N));
    const e = new Float32Array(L); let lp = 0;
    for (let i = 0; i < L; i++) { lp += m * ((Math.random() * 2 - 1) - lp); e[i] = lp; }
    let peak = 1e-9; for (let i = 0; i < L; i++) { const v = e[i] - 0.9 * e[(i + P) % L]; e[i] = v; peak = Math.max(peak, Math.abs(v)); }
    for (let i = 0; i < L; i++) this.buf[i] = e[i] / peak * p.amp;
    this.w = L; this.prev = 0; this.b = p.bright;
    this.g = Math.pow(10, -3 / (p.decay * p.freq)); this.gr = Math.pow(10, -3 / (p.release * p.freq));
    this.rel = false; this.quiet = 0; this.age = 0; this.maxAge = sr * 40;
    this.port.onmessage = (ev) => { if (ev.data === 'release') this.rel = true; };
  }
  process(inputs, outputs) {
    const out = outputs[0][0], buf = this.buf, mask = this.mask, N = this.N, b = this.b;
    const g = this.rel ? Math.min(this.g, this.gr) : this.g;
    let peak = 0;
    for (let i = 0; i < out.length; i++) {
      const r = this.w - N, ri = Math.floor(r), f = r - ri;
      const y = buf[ri & mask] + (buf[(ri + 1) & mask] - buf[ri & mask]) * f;
      const s = (0.5 + 0.5 * b) * y + (0.5 - 0.5 * b) * this.prev;
      this.prev = y;
      buf[this.w & mask] = s * g; this.w++;
      out[i] = y; const a = Math.abs(y); if (a > peak) peak = a;
    }
    this.age += out.length;
    this.quiet = peak < 1e-4 ? this.quiet + out.length : 0;
    if (this.quiet > sampleRate * 0.25 || this.age > this.maxAge) { this.port.postMessage('done'); return false; }
    return true;
  }
}
registerProcessor('ks-string', KSString);

class ModalBody extends AudioWorkletProcessor {
  constructor(o) {
    super();
    const p = o.processorOptions, sr = sampleRate;
    this.modes = [];
    let norm = 0;
    for (let k = 0; k < p.ratios.length; k++) {
      const f = p.freq * p.ratios[k];
      if (f > sr * 0.45) continue;
      const w = 2 * Math.PI * f / sr, r = Math.exp(-1 / (p.decays[k] * sr)), rr = Math.exp(-1 / (Math.min(p.decays[k], p.release) * sr));
      const amp = p.amps[k]; norm += amp * amp;
      const hit = p.strike * Math.pow(p.hard, k / p.ratios.length * 2) ;
      this.modes.push({ w, c: 2 * Math.cos(w), r, rr, b: 2 * Math.sqrt(1 - r) * Math.sin(w), amp, y1: hit * Math.sin(w), y2: 0 });
    }
    this.norm = 1 / Math.sqrt(Math.max(norm, 1e-6));
    this.bow = p.bow; this.blow = p.blow; this.bowT = p.bowTimbre; this.blowT = p.blowTimbre;
    this.cont = p.bow + p.blow > 0.001;
    this.env = 0; this.att = 1 - Math.exp(-1 / (p.attack * sr)); this.relc = 1 - Math.exp(-1 / (p.envRelease * sr));
    this.phase = 0; this.inc = p.freq / sr; this.lp1 = 0; this.lp2 = 0; this.hp = 0;
    this.rel = false; this.quiet = 0; this.age = 0;
    this.port.onmessage = (ev) => { if (ev.data === 'release') this.rel = true; };
  }
  process(inputs, outputs) {
    const out = outputs[0][0], modes = this.modes, n = modes.length;
    let peak = 0;
    const a1 = 0.02 + 0.5 * this.bowT, a2 = 0.05 + 0.6 * this.blowT;
    for (let i = 0; i < out.length; i++) {
      let e = 0;
      if (this.cont) {
        this.env += (this.rel ? -this.env : 1 - this.env) * (this.rel ? this.relc : this.att);
        const noise = Math.random() * 2 - 1;
        this.phase += this.inc; if (this.phase >= 1) this.phase -= 1;
        this.lp1 += a1 * (noise - this.lp1);
        const bowSig = this.lp1 * 1.5 + (this.phase * 2 - 1) * 0.35 * this.bowT;
        this.lp2 += a2 * (noise - this.lp2); this.hp += 0.02 * (this.lp2 - this.hp);
        const blowSig = (this.lp2 - this.hp) * 6.0;
        e = this.env * (this.bow * bowSig + this.blow * blowSig) * 0.03;
      }
      let y = 0;
      for (let k = 0; k < n; k++) {
        const m = modes[k], r = this.rel ? m.rr : m.r;
        const v = m.c * r * m.y1 - r * r * m.y2 + m.b * e;
        m.y2 = m.y1; m.y1 = v; y += v * m.amp;
      }
      y *= this.norm;
      out[i] = y; const a = Math.abs(y); if (a > peak) peak = a;
    }
    this.age += out.length;
    this.quiet = (peak < 1e-4 && (!this.cont || this.rel)) ? this.quiet + out.length : 0;
    if (this.quiet > sampleRate * 0.25 || this.age > sampleRate * 60) { this.port.postMessage('done'); return false; }
    return true;
  }
}
registerProcessor('modal-body', ModalBody);

class Crusher extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [{ name: 'bits', defaultValue: 16, minValue: 1, maxValue: 16 }, { name: 'hold', defaultValue: 1, minValue: 1, maxValue: 64 }]; }
  constructor() { super(); this.cnt = [0, 0]; this.h = [0, 0]; }
  process(inputs, outputs, p) {
    const inp = inputs[0], out = outputs[0];
    if (!inp || !inp.length) return true;
    const q = Math.pow(2, p.bits[0] - 1), hold = p.hold[0];
    for (let c = 0; c < out.length; c++) {
      const x = inp[c] || inp[0], o = out[c];
      for (let i = 0; i < o.length; i++) {
        if (++this.cnt[c] >= hold) { this.cnt[c] = 0; this.h[c] = Math.round(x[i] * q) / q; }
        o[i] = this.h[c];
      }
    }
    return true;
  }
}
registerProcessor('crusher', Crusher);
`;

// ---------------------------------------------------------------- engine
const midiFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp01 = (x) => Math.min(1, Math.max(0, x));

class Engine {
  constructor(ctx) {
    this.ctx = ctx;
    this.worklets = false;
    this.master = ctx.createGain(); this.master.gain.value = 0.8;
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -8; this.limiter.knee.value = 4; this.limiter.ratio.value = 12;
    this.limiter.attack.value = 0.003; this.limiter.release.value = 0.15;
    this.master.connect(this.limiter); this.limiter.connect(ctx.destination);
    this.masterMeter = ctx.createAnalyser(); this.masterMeter.fftSize = 512; this.limiter.connect(this.masterMeter);
    // Three reverbs, each a send destination: Room (tight), Plate (the classic), Galaxy (huge,
    // slow, gently modulated on the way in - the "endless pad" space).
    this.spaces = {
      room: this.makeSpace({ sec: 0.8, hp: 140, lp: 6800, out: 0.85, decay: [2.4, 3.4] }),
      plate: this.makeSpace({ sec: 3.1, hp: 170, lp: 7200, out: 0.9, decay: [1.9, 2.4] }),
      galaxy: this.makeSpace({ sec: 8.5, hp: 190, lp: 5200, out: 1.05, decay: [1.15, 1.05], pre: 0.045, mod: true }),
    };
    this.reverbIn = this.spaces.plate.in;
    this.noise = this.makeNoise(2);
    this.buses = {};
  }
  async init() {
    try {
      const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
      await this.ctx.audioWorklet.addModule(url);
      this.worklets = true;
    } catch (e) { this.worklets = false; }
    this.tbus = {};
    for (const tr of project.tracks) { this.makeBus(INSTRUMENTS.find((x) => x.key === tr.kind), tr.id); buildFxChain(this.ctx, this.tbus[tr.id], tr.fx || []); }
    bindBuses(this);
  }
  makeNoise(sec) {
    const b = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * sec), this.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  makeSpace(o) {
    const ctx = this.ctx, sp = { in: ctx.createGain() };
    let head = sp.in;
    if (o.mod) {
      // a slow chorus into the tail so long notes drift instead of freezing
      const dl = ctx.createDelay(0.05); dl.delayTime.value = 0.012;
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 0.13; lg.gain.value = 0.005; lfo.connect(lg); lg.connect(dl.delayTime); lfo.start();
      const wet = ctx.createGain(); wet.gain.value = 0.6; const mix = ctx.createGain();
      head.connect(mix); head.connect(dl); dl.connect(wet); wet.connect(mix); head = mix;
      sp.lfo = lfo;
    }
    const hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = o.hp; lp.type = 'lowpass'; lp.frequency.value = o.lp;
    const cv = ctx.createConvolver(); cv.buffer = this.makeImpulse(o.sec, o.decay, o.pre);
    sp.out = ctx.createGain(); sp.out.gain.value = o.out;
    head.connect(hp); hp.connect(lp); lp.connect(cv); cv.connect(sp.out); sp.out.connect(this.master);
    return sp;
  }
  makeImpulse(sec, decay, preSec) {
    // A plate-style tail: a short pre-delay, a cluster of early reflections (offset per ear),
    // then noise run through two falling one-pole filters so the tail gets darker as it fades.
    const sr = this.ctx.sampleRate, n = Math.floor(sr * sec), b = this.ctx.createBuffer(2, n, sr), pre = Math.floor(sr * (preSec || 0.016)), dk = decay || [1.9, 2.4];
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let lp = 0, lp2 = 0;
      for (let i = pre; i < n; i++) {
        const k = (i - pre) / (n - pre), a = 0.2 + 0.55 * Math.exp(-k * 8);
        lp += ((Math.random() * 2 - 1) - lp) * a; lp2 += (lp - lp2) * a;
        d[i] = lp2 * Math.pow(1 - k, dk[0]) * Math.exp(-k * dk[1]) * 2.4;
      }
      for (let e = 0; e < 7; e++) { const at = pre + Math.floor(sr * (0.005 + e * 0.0085 + (c ? 0.0021 : 0))); if (at < n) d[at] += (e % 2 ? -0.5 : 0.5) * Math.pow(0.7, e); }
    }
    return b;
  }
  makeBus(I, id) {
    const ctx = this.ctx, B = { voices: [], kind: I.key, id };
    B.input = ctx.createGain();
    let last = B.input;
    if (I.key === 'shape' && this.worklets) {
      B.crusher = new AudioWorkletNode(ctx, 'crusher', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' });
      last.connect(B.crusher); last = B.crusher;
    }
    B.tone = ctx.createBiquadFilter(); B.tone.type = 'lowpass'; B.tone.Q.value = 0.5;
    last.connect(B.tone);
    B.level = ctx.createGain();
    B.tone.connect(B.level);
    // track channel: fader, then pan, then the master; the Space send is after the fader so mute silences it too
    B.chan = ctx.createGain(); B.pan = ctx.createStereoPanner();
    B.mlp = ctx.createBiquadFilter(); B.mlp.type = 'lowpass'; B.mlp.frequency.value = 18000; B.mlp.Q.value = 0.8;
    B.mhp = ctx.createBiquadFilter(); B.mhp.type = 'highpass'; B.mhp.frequency.value = 22; B.mhp.Q.value = 0.7;
    // per-track insert FX chain lives between the mix filter and the pan: mhp -> fxIn -> [fx] -> fxOut -> pan
    B.fxIn = ctx.createGain(); B.fxOut = ctx.createGain(); B.fxMods = [];
    B.level.connect(B.chan); B.chan.connect(B.mlp); B.mlp.connect(B.mhp); B.mhp.connect(B.fxIn); B.fxIn.connect(B.fxOut); B.fxOut.connect(B.pan); B.pan.connect(this.master);
    B.send = ctx.createGain(); B.pan.connect(B.send); B.send.connect(this.reverbIn); B.space = 'plate';
    B.analyser = ctx.createAnalyser(); B.analyser.fftSize = 2048; B.analyser.smoothingTimeConstant = 0.6;
    B.level.connect(B.analyser);
    B.meter = ctx.createAnalyser(); B.meter.fftSize = 512; B.pan.connect(B.meter);
    this.tbus[id] = B;
    if (!this.buses[I.key]) this.buses[I.key] = B;
    this.updateBus(I, B);
  }
  setSpace(B, name) {
    const sp = this.spaces[name] || this.spaces.plate;
    try { B.send.disconnect(); } catch (e) {}
    B.send.connect(sp.in); B.space = this.spaces[name] ? name : 'plate';
  }
  updateBus(I, B = this.buses[I.key]) {
    if (!B) return;
    const P = params(I), t = this.ctx.currentTime;
    B.level.gain.setTargetAtTime(Math.pow(10, P.level / 20), t, 0.02);
    { const tr = project.tracks.find((x) => x.id === B.id); B.send.gain.setTargetAtTime(Math.min(1.3, (P.space || 0) * 0.7 + (tr && tr.echo ? tr.echo * 0.9 : 0)), t, 0.05); }
    const tone = P.tone === undefined ? 1 : P.tone;
    // while a filter envelope or the cycling modulator is armed, it owns the tone cutoff, so leave it be
    const env = (typeof state !== 'undefined' && state[I.key]) ? state[I.key].env : null;
    if (!envOwnsTone(env)) B.tone.frequency.setTargetAtTime(Math.min(20000, 300 * Math.pow(2, tone * 6.1)), t, 0.03);
    if (B.crusher) {
      B.crusher.parameters.get('bits').setValueAtTime(P.bits, t);
      B.crusher.parameters.get('hold').setValueAtTime(Math.max(1, Math.round(this.ctx.sampleRate / P.rate)), t);
    }
  }
}

// ---------------- per-track insert effects: an extensible, reorderable chain ----------------
// Each effect is a small module with an `in` and `out` node; the chain wires them in series between
// the mix filter and the pan. FX_DEFS drives both the audio and the UI: [min, max, default, unit?].
const FX_DEFS = {
  delay: { name: 'Delay', p: { time: [0.02, 1.2, 0.3, 's'], feedback: [0, 0.92, 0.35], tone: [800, 12000, 4500, 'Hz'], mix: [0, 1, 0.3] } },
  chorus: { name: 'Chorus', p: { rate: [0.05, 6, 0.8, 'Hz'], depth: [0, 1, 0.5], mix: [0, 1, 0.5] } },
  flanger: { name: 'Flanger', p: { rate: [0.05, 4, 0.3, 'Hz'], depth: [0, 1, 0.6], feedback: [0, 0.9, 0.5], mix: [0, 1, 0.5] } },
  phaser: { name: 'Phaser', p: { rate: [0.05, 6, 0.4, 'Hz'], depth: [0, 1, 0.6], feedback: [0, 0.9, 0.4], mix: [0, 1, 0.5] } },
  drive: { name: 'Drive', p: { drive: [0, 1, 0.4], tone: [800, 12000, 6500, 'Hz'] } },
  eq: { name: 'EQ', p: { low: [-18, 18, 0, 'dB'], mid: [-18, 18, 0, 'dB'], high: [-18, 18, 0, 'dB'] } },
  comp: { name: 'Comp', p: { threshold: [-50, 0, -18, 'dB'], ratio: [1, 20, 4, ':1'], attack: [0.001, 0.1, 0.005, 's'], release: [0.02, 1, 0.2, 's'] } }
};
const FX_ORDER = ['eq', 'drive', 'chorus', 'flanger', 'phaser', 'delay', 'comp'];
function fxDefaults(type) { const o = {}, P = FX_DEFS[type].p; for (const k in P) o[k] = P[k][2]; return o; }
function driveCurve(amt) { const n = 1024, c = new Float32Array(n), k = amt * amt * 140 + 0.2; for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); } return c; }
function makeFx(ctx, type, p) {
  const inN = ctx.createGain(), outN = ctx.createGain(), mod = { type, in: inN, out: outN, nodes: [], lfo: null };
  const reg = (...n) => { mod.nodes.push(...n); return n; };
  if (/^(delay|chorus|flanger|phaser)$/.test(type)) { const dry = ctx.createGain(), wet = ctx.createGain(); inN.connect(dry); dry.connect(outN); wet.connect(outN); mod.dry = dry; mod.wet = wet; reg(dry, wet); }
  if (type === 'delay') { const dl = ctx.createDelay(2), fb = ctx.createGain(), damp = ctx.createBiquadFilter(); damp.type = 'lowpass'; inN.connect(dl); dl.connect(damp); damp.connect(mod.wet); damp.connect(fb); fb.connect(dl); mod.dl = dl; mod.fb = fb; mod.damp = damp; reg(dl, fb, damp); }
  if (type === 'chorus' || type === 'flanger') { const dl = ctx.createDelay(0.06), depth = ctx.createGain(), lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.connect(depth); depth.connect(dl.delayTime); inN.connect(dl); dl.connect(mod.wet); if (type === 'flanger') { const fb = ctx.createGain(); dl.connect(fb); fb.connect(dl); mod.fb = fb; reg(fb); } lfo.start(); mod.lfo = lfo; mod.dl = dl; mod.depth = depth; reg(dl, depth); }
  if (type === 'phaser') { const aps = [0, 0, 0, 0].map(() => { const f = ctx.createBiquadFilter(); f.type = 'allpass'; return f; }); const lfo = ctx.createOscillator(), depth = ctx.createGain(); lfo.type = 'sine'; lfo.connect(depth); aps.forEach((f) => depth.connect(f.frequency)); let node = inN; aps.forEach((f) => { node.connect(f); node = f; }); node.connect(mod.wet); const fb = ctx.createGain(); node.connect(fb); fb.connect(aps[0]); lfo.start(); mod.lfo = lfo; mod.depth = depth; mod.aps = aps; mod.fb = fb; reg(...aps, depth, fb); }
  if (type === 'drive') { const pre = ctx.createGain(), sh = ctx.createWaveShaper(), post = ctx.createGain(), tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; sh.oversample = '2x'; inN.connect(pre); pre.connect(sh); sh.connect(tone); tone.connect(post); post.connect(outN); mod.pre = pre; mod.sh = sh; mod.post = post; mod.tone = tone; reg(pre, sh, post, tone); }
  if (type === 'eq') { const lo = ctx.createBiquadFilter(), mid = ctx.createBiquadFilter(), hi = ctx.createBiquadFilter(); lo.type = 'lowshelf'; lo.frequency.value = 250; mid.type = 'peaking'; mid.frequency.value = 1200; mid.Q.value = 0.8; hi.type = 'highshelf'; hi.frequency.value = 4000; inN.connect(lo); lo.connect(mid); mid.connect(hi); hi.connect(outN); mod.lo = lo; mod.mid = mid; mod.hi = hi; reg(lo, mid, hi); }
  if (type === 'comp') { const c = ctx.createDynamicsCompressor(); inN.connect(c); c.connect(outN); mod.comp = c; reg(c); }
  mod.set = (pp) => setFx(ctx, mod, pp); mod.set(Object.assign(fxDefaults(type), p || {}));
  return mod;
}
function setFx(ctx, mod, p) {
  const t = ctx.currentTime, T = mod.type, st = (par, v, tc = 0.02) => { try { par.setTargetAtTime(v, t, tc); } catch (e) {} };
  if (T === 'delay') { st(mod.dl.delayTime, p.time); st(mod.fb.gain, p.feedback); st(mod.damp.frequency, p.tone); st(mod.wet.gain, p.mix); st(mod.dry.gain, 1); }
  if (T === 'chorus') { st(mod.lfo.frequency, p.rate); st(mod.depth.gain, p.depth * 0.004); try { mod.dl.delayTime.setValueAtTime(0.012, t); } catch (e) {} st(mod.wet.gain, p.mix); st(mod.dry.gain, 1); }
  if (T === 'flanger') { st(mod.lfo.frequency, p.rate); st(mod.depth.gain, p.depth * 0.003); try { mod.dl.delayTime.setValueAtTime(0.004, t); } catch (e) {} st(mod.fb.gain, p.feedback * 0.9); st(mod.wet.gain, p.mix); st(mod.dry.gain, 1); }
  if (T === 'phaser') { st(mod.lfo.frequency, p.rate); st(mod.depth.gain, p.depth * 1300); mod.aps.forEach((f) => st(f.frequency, 800)); st(mod.fb.gain, p.feedback * 0.7); st(mod.wet.gain, p.mix); st(mod.dry.gain, 1); }
  if (T === 'drive') { mod.sh.curve = driveCurve(p.drive); st(mod.pre.gain, 1 + p.drive * 3); st(mod.post.gain, 1 / (1 + p.drive * 1.6)); st(mod.tone.frequency, p.tone); }
  if (T === 'eq') { st(mod.lo.gain, p.low); st(mod.mid.gain, p.mid); st(mod.hi.gain, p.high); }
  if (T === 'comp') { st(mod.comp.threshold, p.threshold); st(mod.comp.ratio, p.ratio); st(mod.comp.attack, p.attack); st(mod.comp.release, p.release); }
}
function disposeFx(mod) { try { if (mod.lfo) mod.lfo.stop(); } catch (e) {} try { mod.in.disconnect(); } catch (e) {} try { mod.out.disconnect(); } catch (e) {} mod.nodes.forEach((n) => { try { n.disconnect(); } catch (e) {} }); }
// (re)build a bus's FX chain from a track's fx list; enabled effects map 1:1 to B.fxMods in order
function buildFxChain(ctx, B, fx) {
  if (!B || !B.fxIn) return;
  try { B.fxIn.disconnect(); } catch (e) {}
  (B.fxMods || []).forEach(disposeFx); B.fxMods = [];
  let node = B.fxIn;
  (fx || []).filter((f) => f && f.on !== false && FX_DEFS[f.type]).forEach((f) => { const m = makeFx(ctx, f.type, f.p); node.connect(m.in); node = m.out; B.fxMods.push(m); });
  node.connect(B.fxOut);
}

// ---------------- modulation envelope: an ADSR filter sweep and a looping "cycling" modulator ----------------
// Both drive the per-track tone filter, so one implementation covers every instrument without touching a
// single voice builder. The ADSR reuses the instrument's own attack/decay/sustain/release times.
function toneBase(P) { const tone = P.tone === undefined ? 1 : P.tone; return Math.min(20000, 300 * Math.pow(2, tone * 6.1)); }
function adsrOwnsTone(env) { return !!(env && env.mode === 'adsr' && env.fenv); }
function cycOwnsTone(env) { return !!(env && env.mode === 'cycle' && env.cyc && env.cyc.on); }
function envOwnsTone(env) { return adsrOwnsTone(env) || cycOwnsTone(env); }
// The tone knob sets the bright end; the envelope sweeps a floor up to six octaves below it. A positive
// Filter amount starts the note dark and opens it (classic pluck/wah); a negative one starts open and closes.
function fenvPoints(env, P) {
  const base = toneBase(P), mag = Math.min(1, Math.abs(env.fenv)), floor = Math.max(60, base * Math.pow(2, -mag * 6));
  const sus = Math.max(0, Math.min(1, P.sustain == null ? 1 : P.sustain)), sustainC = floor + (base - floor) * sus;
  const open = env.fenv >= 0;
  return { start: open ? floor : base, apex: open ? base : floor, sustainC, rest: open ? floor : base };
}
// ADSR: open (or close) the tone filter with the note — attack → hold → decay to a sustain cutoff, release on note-off
function triggerFilterEnv(E, B, env, P) {
  if (!adsrOwnsTone(env) || !B || !B.tone) return;
  const t = E.ctx.currentTime, f = B.tone.frequency, pt = fenvPoints(env, P);
  const a = Math.max(0.003, P.attack || 0.01), hold = Math.max(0, env.hold || 0), d = Math.max(0.02, P.decay || 0.3);
  try {
    f.cancelScheduledValues(t);
    f.setValueAtTime(Math.max(60, pt.start), t);
    f.linearRampToValueAtTime(Math.max(60, pt.apex), t + a);
    f.setValueAtTime(Math.max(60, pt.apex), t + a + hold);
    f.setTargetAtTime(Math.max(60, pt.sustainC), t + a + hold, Math.max(0.01, d / 4));
  } catch (e) {}
}
function releaseFilterEnv(E, B, env, P) {
  if (!adsrOwnsTone(env) || !B || !B.tone) return;
  const t = E.ctx.currentTime, f = B.tone.frequency, r = Math.max(0.02, P.release || 0.3), pt = fenvPoints(env, P);
  try { f.cancelScheduledValues(t); f.setValueAtTime(Math.max(60, f.value), t); f.setTargetAtTime(Math.max(60, pt.rest), t, Math.max(0.01, r / 4)); } catch (e) {}
}
// Cycling: one period of a rise / hold / fall / hold shape, baked into a looping buffer that adds onto the
// filter cutoff. playbackRate sets the cycle time from the rise+hold+fall seconds; a gain sets the depth.
function cycBuffer(ctx, env) {
  const c = env.cyc, n = 2048, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  const rise = Math.max(0.0001, c.rise || 0.3), fall = Math.max(0.0001, c.fall || 0.3), hold = Math.max(0, c.hold || 0);
  const total = rise + hold + fall + hold, shp = c.shape || 0; // shape: -1 logarithmic .. 0 linear .. 1 exponential
  const curve = (x) => { x = Math.max(0, Math.min(1, x)); if (shp > 0) return Math.pow(x, 1 + shp * 2.5); if (shp < 0) return 1 - Math.pow(1 - x, 1 - shp * 2.5); return x; };
  for (let i = 0; i < n; i++) {
    const p = i / n * total; let v;
    if (p < rise) v = curve(p / rise);
    else if (p < rise + hold) v = 1;
    else if (p < rise + hold + fall) v = 1 - curve((p - rise - hold) / fall);
    else v = 0;
    d[i] = v; // unipolar 0..1
  }
  return b;
}
function setCycling(E, B, env, P) {
  if (!E || !B) return;
  if (B.cyc) { try { B.cyc.src.stop(); } catch (e) {} try { B.cyc.src.disconnect(); B.cyc.gain.disconnect(); } catch (e) {} B.cyc = null; }
  const ctx = E.ctx;
  if (!(env && env.mode === 'cycle' && env.cyc && env.cyc.on) || !B.tone) {
    if (B.tone) try { B.tone.frequency.setTargetAtTime(toneBase(P), ctx.currentTime, 0.05); } catch (e) {}
    return;
  }
  const c = env.cyc, T = Math.max(0.05, (c.rise || 0.3) + (c.hold || 0) * 2 + (c.fall || 0.3));
  const src = ctx.createBufferSource(); src.buffer = cycBuffer(ctx, env); src.loop = true;
  src.playbackRate.value = (src.buffer.length / ctx.sampleRate) / T;
  // the cutoff rests at a floor (up to six octaves below the tone knob) and the loop sweeps it up toward the knob
  const base = toneBase(P), amt = Math.max(0, Math.min(1, c.amount == null ? 0.4 : c.amount));
  const floor = Math.max(60, base * Math.pow(2, -amt * 6)), depth = Math.max(0, base - floor);
  const g = ctx.createGain(); g.gain.value = depth;
  try { B.tone.frequency.setValueAtTime(floor, ctx.currentTime); src.connect(g); g.connect(B.tone.frequency); src.start(); } catch (e) { return; }
  B.cyc = { src, gain: g };
}

let engine = null, starting = null;
async function ensureAudio() {
  if (engine) { if (engine.ctx.state === 'suspended') await engine.ctx.resume(); return engine; }
  if (!starting) {
    starting = (async () => {
      const ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      const E = new Engine(ctx);
      await E.init();
      if (ctx.state === 'suspended') await ctx.resume();
      engine = E;
      applyMix();
      const st = document.getElementById('status'); st.classList.add('on');
      document.getElementById('statusText').textContent = 'Sound on' + (E.worklets ? '' : ' (simplified strings)');
      return E;
    })();
  }
  return starting;
}

// ------------------------------------------------ voice building blocks
// Every voice returns { stop(time), kill(), nodes } and feeds its panner into the instrument bus.
function makeVoiceShell(E, B, pan) {
  const ctx = E.ctx;
  const vca = ctx.createGain(); vca.gain.value = 0;
  const panner = ctx.createStereoPanner(); panner.pan.value = Math.max(-1, Math.min(1, pan));
  vca.connect(panner); panner.connect(B.input);
  return { vca, panner, srcs: [], extra: [] };
}
function envOn(g, t, a, d, s, peak) {
  g.cancelScheduledValues(t);
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(peak, t + Math.max(0.002, a));
  g.setTargetAtTime(peak * s, t + Math.max(0.002, a), Math.max(0.005, d / 4));
}
function envOff(g, t, r) {
  if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); }
  g.setTargetAtTime(0, t, Math.max(0.005, r / 4));
}
function finishLater(E, shell, at) {
  const ms = Math.max(50, (at - E.ctx.currentTime) * 1000 + 100);
  setTimeout(() => {
    for (const s of shell.srcs) { try { s.stop(); } catch (e) {} try { s.disconnect(); } catch (e) {} }
    for (const n of shell.extra) { try { n.disconnect(); } catch (e) {} }
    try { shell.vca.disconnect(); shell.panner.disconnect(); } catch (e) {}
  }, ms);
}

// Oscillator-based voices (Macro, most of Shape, Resonator's FM voice).
function oscVoice(E, B, opt) {
  const ctx = E.ctx, t = ctx.currentTime, shell = makeVoiceShell(E, B, opt.pan);
  const f = opt.freq, glideFrom = opt.glideFrom, glide = opt.glide || 0, drift = opt.drift || 0;
  const H = {
    ctx, t, f,
    gain(v) { const g = ctx.createGain(); g.gain.value = v; shell.extra.push(g); return g; },
    filter(type, freq, q) { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = Math.min(20000, Math.max(20, freq)); n.Q.value = q; shell.extra.push(n); return n; },
    setF(param, mul) {
      const to = Math.min(20000, f * mul);
      if (glideFrom && glide > 0.004) { param.setValueAtTime(Math.min(20000, glideFrom * mul), t); param.exponentialRampToValueAtTime(to, t + glide); }
      else param.setValueAtTime(to, t);
    },
    osc(type, mul = 1, wave = null) {
      const o = ctx.createOscillator();
      if (wave) o.setPeriodicWave(wave); else o.type = type;
      H.setF(o.frequency, mul);
      if (drift) o.detune.value = (Math.random() * 2 - 1) * drift;
      shell.srcs.push(o); return o;
    },
    noise() { const s = ctx.createBufferSource(); s.buffer = E.noise; s.loop = true; shell.srcs.push(s); return s; },
    wave(imag) { const real = new Float32Array(imag.length); return ctx.createPeriodicWave(real, imag); }
  };
  const out = opt.build(H);
  out.connect(shell.vca);
  for (const s of shell.srcs) s.start(t, s.buffer ? Math.random() * 1.5 : undefined);
  const a = opt.attack, d = opt.decay, s = opt.sustain, r = opt.release;
  envOn(shell.vca.gain, t, a, d, s, opt.peak);
  let stopped = false;
  const voice = {
    stop(tr) {
      if (stopped) return; stopped = true;
      tr = Math.max(tr, ctx.currentTime);
      envOff(shell.vca.gain, tr, r);
      finishLater(E, shell, tr + r * 1.6 + 0.05);
    },
    kill() { if (!stopped) { stopped = true; envOff(shell.vca.gain, ctx.currentTime, 0.02); finishLater(E, shell, ctx.currentTime + 0.05); } }
  };
  if (s < 0.001) setTimeout(() => voice.stop(ctx.currentTime), (a + d * 5) * 1000);
  return voice;
}

// Plucked string (worklet), with a native fallback.
function pluck(E, dest, o) {
  const ctx = E.ctx;
  if (E.worklets) {
    const node = new AudioWorkletNode(ctx, 'ks-string', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1],
      processorOptions: { freq: o.freq, decay: o.decay, release: o.release, bright: o.bright, position: o.position, mallet: o.mallet, amp: o.amp } });
    let src = node;
    if (o.delay > 0) { const dl = ctx.createDelay(1); dl.delayTime.value = o.delay; node.connect(dl); src = dl; }
    src.connect(dest);
    return { release() { node.port.postMessage('release'); }, dispose() { try { node.disconnect(); src.disconnect(); } catch (e) {} } };
  }
  const t = ctx.currentTime + (o.delay || 0), osc = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
  osc.type = 'sawtooth'; osc.frequency.value = o.freq; lp.type = 'lowpass'; lp.frequency.value = o.freq * (2 + o.bright * 10);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.amp * 0.4, t + 0.003); g.gain.setTargetAtTime(0, t + 0.003, o.decay / 5);
  osc.connect(lp); lp.connect(g); g.connect(dest); osc.start(t); osc.stop(t + o.decay * 1.5 + 0.1);
  return { release() { const n = ctx.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, o.release / 4); }, dispose() { try { g.disconnect(); } catch (e) {} } };
}

// Modal body (worklet): strike, bow and blow into a bank of resonant modes.
function modalBody(E, dest, o) {
  const ctx = E.ctx;
  if (E.worklets) {
    const node = new AudioWorkletNode(ctx, 'modal-body', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: o });
    node.connect(dest);
    return { release() { node.port.postMessage('release'); }, dispose() { try { node.disconnect(); } catch (e) {} } };
  }
  const t = ctx.currentTime, oscs = [], sum = ctx.createGain(); sum.gain.value = 0.25; sum.connect(dest);
  o.ratios.slice(0, 6).forEach((r, k) => {
    const osc = ctx.createOscillator(), g = ctx.createGain(); osc.frequency.value = o.freq * r;
    const amp = o.amps[k] * Math.max(0.2, o.strike + o.bow + o.blow);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + Math.max(0.003, o.attack)); g.gain.setTargetAtTime(0, t + o.attack, o.decays[k] / 5);
    osc.connect(g); g.connect(sum); osc.start(t); osc.stop(t + o.decays[k] * 1.5 + o.attack + 0.2); oscs.push(g);
  });
  return { release() { const n = ctx.currentTime; oscs.forEach((g) => { g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, o.release / 4); }); }, dispose() { try { sum.disconnect(); } catch (e) {} } };
}

// Group voice: several strings or bodies released together.
function groupVoice(E, B, pan, parts, life) {
  const ctx = E.ctx, out = ctx.createGain(), panner = ctx.createStereoPanner();
  panner.pan.value = Math.max(-1, Math.min(1, pan)); out.connect(panner); panner.connect(B.input);
  const list = parts(out);
  let stopped = false;
  const dispose = () => { list.forEach((p) => p.dispose()); try { out.disconnect(); panner.disconnect(); } catch (e) {} };
  const timer = setTimeout(dispose, life * 1000);
  return {
    stop() { if (stopped) return; stopped = true; list.forEach((p) => p.release()); },
    kill() { stopped = true; clearTimeout(timer); out.gain.setTargetAtTime(0, ctx.currentTime, 0.01); setTimeout(dispose, 80); }
  };
}

// ------------------------------------------------ Macro
const WT = (() => {
  const n = 64, T = [];
  const mk = (fn) => { const a = new Float32Array(n); for (let k = 1; k < n; k++) a[k] = fn(k); return a; };
  T.push(mk((k) => (k === 1 ? 1 : 0)));
  T.push(mk((k) => (k % 2 ? (((k - 1) / 2) % 2 ? -1 : 1) / (k * k) : 0)));
  T.push(mk((k) => 1 / k));
  T.push(mk((k) => (k % 2 ? 1 / k : 0)));
  T.push(mk((k) => Math.exp(-Math.pow((k - 9) / 3, 2)) + 0.3 / k));
  return T;
})();
const VOWELS = [[800, 1150, 2900], [400, 1600, 2700], [300, 2300, 3000], [450, 800, 2830], [325, 700, 2530]];
function vowelAt(x) {
  const p = clamp01(x) * 4, i = Math.min(3, Math.floor(p)), fr = p - i;
  return VOWELS[i].map((v, j) => v + (VOWELS[i + 1][j] - v) * fr);
}

// Cipher: one instrument, six switchable engines (wavetable, additive, FM, formant, supersaw, grit),
// all reshaped by the same Wave / Timbre / Shape macros. Built on the shared oscVoice envelope.
function cipherVoice(E, B, f, vel, P, model, pan, glideFrom) {
  const wave = P.wave == null ? 0.5 : P.wave, shp = P.shape == null ? 0.5 : P.shape;
  const tim = clamp01((P.timbre == null ? 0.5 : P.timbre) + (P.velTimbre || 0) * (vel - 0.6));
  const bright = P.bright == null ? 0.6 : P.bright, drive = P.drive || 0, sub = P.sub || 0;
  return oscVoice(E, B, {
    freq: f, pan, glideFrom, glide: P.glide, drift: P.spread || 0, peak: 0.5 * (0.4 + 0.6 * vel),
    attack: P.attack, decay: P.decay, sustain: P.sustain, release: P.release,
    build(H) {
      const makeup = [1, 1, 1, 2.6, 1.8, 3.3][model] || 1; // level-match the thinner engines (vowel, super, grit)
      const mix = H.gain(makeup);
      const lp = H.filter('lowpass', 300 + bright * bright * 15000, 0.6 + drive * 5);
      lp.connect(mix);
      if (model === 0) { // Table — a morphing wavetable: harmonic roll-off set by Timbre, odd/even tilt by Shape
        const im = new Float32Array(18);
        for (let n = 1; n < 18; n++) { const odd = n % 2; const tilt = odd ? 1 : (0.2 + shp * 1.1); im[n] = Math.pow(1 - tim * 0.92, n * 0.55) * tilt / n; }
        H.osc('custom', 1, H.wave(im)).connect(lp);
      } else if (model === 1) { // Harmonic — additive partials, count by Wave, even-balance by Shape
        const parts = 1 + Math.round(wave * 7);
        for (let n = 1; n <= 8; n++) { const a = n <= parts ? Math.pow(1 - tim * 0.6, n * 0.5) * (n % 2 ? 1 : 0.25 + shp * 0.9) / n : 0; if (a > 0.004) H.osc('sine', n).connect(H.gain(a)).connect(lp); }
      } else if (model === 2) { // FM — two-operator, index by Timbre, ratio by Shape
        const ratio = [0.5, 1, 1.5, 2, 3, 3.5, 5][Math.round(shp * 6)];
        const car = H.osc('sine', 1), mod = H.osc('sine', ratio);
        mod.connect(H.gain(f * (0.4 + tim * 9))).connect(car.frequency); car.connect(lp);
      } else if (model === 3) { // Vowel — a buzzy source through formant band-passes that morph by Shape
        const src = H.osc(wave < 0.5 ? 'sawtooth' : 'square', 1);
        const V = [[730, 1090, 2440], [530, 1840, 2480], [390, 1990, 2550], [360, 640, 2240], [300, 870, 2240]];
        const F = V[Math.min(4, Math.floor(shp * 4.999))];
        F.forEach((fr, i) => { const bp = H.filter('bandpass', fr, 5 - i + tim * 6); src.connect(bp).connect(H.gain(0.9 / (i + 1))).connect(lp); });
      } else if (model === 4) { // Super — a stack of detuned saws, spread by Timbre, sine blend by Shape
        const n = 7, det = 3 + tim * 34;
        for (let i = 0; i < n; i++) { const o = H.osc('sawtooth', 1); o.detune.value = (i - (n - 1) / 2) * det; o.connect(H.gain(0.42 / n)).connect(lp); }
        H.osc('sine', 1).connect(H.gain(shp * 0.4)).connect(lp);
      } else { // Grit — resonant filtered noise plus a tuned core, noise/tone balance by Timbre
        const ns = H.noise();
        ns.connect(H.filter('bandpass', 250 + bright * 7000, 2 + shp * 10)).connect(H.gain(0.4 * (1 - tim * 0.5))).connect(lp);
        H.osc(shp < 0.5 ? 'triangle' : 'sawtooth', 1).connect(H.gain(0.3 * (0.3 + tim * 0.8))).connect(lp);
      }
      if (sub > 0.01) H.osc('sine', 0.5).connect(H.gain(sub * 0.5)).connect(mix); // sub octave for body
      return mix;
    }
  });
}
function macroVoice(E, B, f, vel, P, model, pan, glideFrom) {
  const tim = clamp01(P.timbre + P.velTimbre * (vel - 0.6));
  return oscVoice(E, B, {
    freq: f, pan, glideFrom, glide: P.glide, peak: 0.32 * (0.4 + 0.6 * vel),
    attack: P.attack, decay: P.decay, sustain: P.sustain, release: P.release,
    build(H) {
      const mix = H.gain(1);
      switch (model) {
        case 0: { // Virtual analog
          const det = 4 + P.harmonics * 26;
          const o1 = H.osc('sawtooth'), o2 = H.osc('square'); o1.detune.value -= det / 2; o2.detune.value += det / 2;
          o1.connect(H.gain(1 - tim)).connect(mix); o2.connect(H.gain(tim * 0.7)).connect(mix);
          H.osc('sine', 0.5).connect(H.gain(P.morph * 0.8)).connect(mix);
          break;
        }
        case 1: { // Waveshaper
          const o = H.osc(P.morph < 0.5 ? 'sine' : 'triangle'), ws = H.ctx.createWaveShaper(), n = 2048, c = new Float32Array(n);
          const drive = 1 + tim * 10, fold = 1 + P.harmonics * 7;
          for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(Math.sin(x * Math.PI / 2 * fold) * drive) / Math.tanh(drive); }
          ws.curve = c; ws.oversample = '2x'; o.connect(ws); ws.connect(H.gain(0.8)).connect(mix);
          break;
        }
        case 2: { // 2-op FM
          const ratios = [0.5, 1, 1.5, 2, 3, 3.5, 5, 7], r = ratios[Math.min(7, Math.floor(P.harmonics * 8))];
          const car = H.osc('sine'), mod = H.osc(P.morph < 0.5 ? 'sine' : 'triangle', r), mg = H.gain(0);
          const dev = tim * 7 * f * r;
          mg.gain.setValueAtTime(dev, H.t); mg.gain.setTargetAtTime(dev * (1 - 0.9 * P.morph), H.t + 0.01, Math.max(0.05, P.decay * 0.4));
          mod.connect(mg); mg.connect(car.frequency); car.connect(mix);
          break;
        }
        case 3: { // Formant
          const o = H.osc('sawtooth'), sh = Math.pow(2, (P.harmonics - 0.5) * 1.2);
          o.connect(H.filter('bandpass', (300 + tim * 700) * sh, 7)).connect(H.gain(3.6)).connect(mix);
          o.connect(H.filter('bandpass', (900 + P.morph * 1700) * sh, 9)).connect(H.gain(2.7)).connect(mix);
          break;
        }
        case 4: { // Harmonic
          const n = 64, im = new Float32Array(n), c = 1 + P.morph * 24, w = 1 + P.harmonics * 14;
          for (let k = 1; k < n; k++) im[k] = Math.exp(-Math.pow((k - c) / w, 2)) / (1 + (1 - tim) * k * 0.15) + (k === 1 ? 0.3 : 0);
          H.osc(null, 1, H.wave(im)).connect(H.gain(1.6)).connect(mix);
          break;
        }
        case 5: { // Wavetable
          const n = 64, im = new Float32Array(n), pos = Math.min(3.999, P.morph * 4), i0 = Math.floor(pos), fr = pos - i0;
          const cut = 3 + tim * 45;
          for (let k = 1; k < n; k++) {
            const v = WT[i0][k] + (WT[i0 + 1][k] - WT[i0][k]) * fr;
            im[k] = v / (1 + Math.exp((k - cut) / 2)) * (1 + P.harmonics * 0.8 * Math.cos(k * 1.3));
          }
          H.osc(null, 1, H.wave(im)).connect(mix);
          break;
        }
        case 6: { // Chords
          const chords = [[0, 4, 7, 12], [0, 3, 7, 12], [0, 5, 7, 12], [0, 4, 7, 11], [0, 3, 7, 10], [0, 4, 9, 14], [0, 12, 19, 24], [0, 7, 12, 19]];
          const ch = chords[Math.min(7, Math.floor(P.harmonics * 8))].slice();
          if (tim > 0.5) ch[0] += 12;
          const type = P.morph < 0.33 ? 'sawtooth' : (P.morph < 0.66 ? 'square' : 'triangle');
          ch.forEach((st, i) => { const o = H.osc(type, Math.pow(2, st / 12)); o.detune.value += (i - 1.5) * 3; o.connect(H.gain(type === 'triangle' ? 0.45 : 0.28)).connect(mix); });
          break;
        }
        default: { // Speech
          const o = H.osc('sawtooth'), nz = H.noise(), src = H.gain(1), sh = 0.8 + tim * 0.6;
          o.connect(src); nz.connect(H.gain(P.harmonics * 0.7)).connect(src);
          const fm = vowelAt(P.morph);
          [[fm[0], 10, 4.2], [fm[1], 12, 2.9], [fm[2], 14, 1.9]].forEach(([fq, q, g]) => src.connect(H.filter('bandpass', fq * sh, q)).connect(H.gain(g)).connect(mix));
          break;
        }
      }
      if (P.aux > 0.001) H.osc('sine', 0.5).connect(H.gain(P.aux * 0.6)).connect(mix);
      const lp = H.filter('lowpass', 180 * Math.pow(2, P.color * 7) * (0.6 + 0.4 * vel), 0.6);
      mix.connect(lp);
      return lp;
    }
  });
}

// ------------------------------------------------ Shape
function shapeVoice(E, B, f, vel, P, model, pan, glideFrom) {
  const tim = clamp01(P.timbre + P.velTimbre * (vel - 0.6)), col = P.color;
  if (model === 6) { // Plucked: a string through the same bus
    return groupVoice(E, B, pan, (out) => [pluck(E, out, { freq: f, decay: 0.3 + col * 6, release: P.release, bright: tim, position: 0.25, mallet: 0.4 + 0.6 * tim, amp: 0.7 * (0.4 + 0.6 * vel), delay: 0 })], 8);
  }
  let attack = P.attack, decay = P.decay, sustain = P.sustain;
  if (model === 7) { attack = 0.001; decay = 1 + col * 4; sustain = 0; }
  if (model === 8) { attack = 0.001; decay = 0.15 + col * 0.6; sustain = 0; }
  return oscVoice(E, B, {
    freq: f, pan, glideFrom, glide: P.glide, drift: P.drift || 0, peak: 0.3 * (0.4 + 0.6 * vel),
    attack, decay, sustain, release: P.release,
    build(H) {
      const mix = H.gain(1);
      switch (model) {
        case 0: { // Saw swarm
          [-2, -1, 0, 1, 2].forEach((i) => { const o = H.osc('sawtooth'); o.detune.value += i * (4 + tim * 20); o.connect(H.gain(0.26)).connect(mix); });
          const lp = H.filter('lowpass', 200 * Math.pow(2, col * 6.5), 0.7); mix.connect(lp); return lp;
        }
        case 1: { // Sync-like: resonant peak that tracks the note
          const o = H.osc('sawtooth'), lp = H.filter('lowpass', f * (1.5 + tim * 10), 8 + col * 12);
          o.connect(lp); lp.connect(H.gain(0.7)).connect(mix); H.osc('square').connect(H.gain(col * 0.25)).connect(mix); return mix;
        }
        case 2: { // Buzz
          const n = 64, im = new Float32Array(n), N = 3 + Math.floor(tim * 45);
          for (let k = 1; k < n; k++) im[k] = k <= N ? Math.pow(k, -col * 1.5) : 0;
          H.osc(null, 1, H.wave(im)).connect(mix); return mix;
        }
        case 3: { // Vowel
          const o = H.osc('sawtooth'), fm = vowelAt(tim), q = 6 + col * 14;
          [[fm[0], 2.4], [fm[1], 1.7], [fm[2], 1.1]].forEach(([fq, g], i) => o.connect(H.filter('bandpass', fq, q + i * 2)).connect(H.gain(g * (1 + col))).connect(mix));
          return mix;
        }
        case 4: { // Additive
          const n = 64, im = new Float32Array(n), N = 2 + Math.floor(tim * 40);
          for (let k = 1; k < n; k++) im[k] = k <= N ? (k % 2 ? 1 : col) / Math.pow(k, 0.7) : 0;
          H.osc(null, 1, H.wave(im)).connect(mix); return mix;
        }
        case 5: { // Feedback FM
          const car = H.osc('sine'), r = [1, 2, 3][Math.min(2, Math.floor(col * 3))], m1 = H.osc('sine', r), m2 = H.osc('sine', 1);
          const g1 = H.gain(tim * 5 * f * r), g2 = H.gain(tim * 2 * f);
          m2.connect(g2); g2.connect(m1.frequency); m1.connect(g1); g1.connect(car.frequency); car.connect(mix); return mix;
        }
        case 7: { // Bells
          const car = H.osc('sine'), mod = H.osc('sine', 3.5), mg = H.gain(0), dev = tim * 6 * f * 3.5;
          mg.gain.setValueAtTime(dev, H.t); mg.gain.setTargetAtTime(dev * 0.15, H.t, 0.3);
          mod.connect(mg); mg.connect(car.frequency); car.connect(mix); H.osc('sine', 2.76).connect(H.gain(0.25)).connect(mix); return mix;
        }
        case 8: { // Kick: a sine that drops in pitch, then a little saturation
          const o = H.osc('sine');
          o.frequency.setValueAtTime(Math.min(4000, f * 6), H.t);
          o.frequency.exponentialRampToValueAtTime(Math.max(30, f / 2), H.t + 0.03 + tim * 0.12);
          const ws = H.ctx.createWaveShaper(), n = 1024, c = new Float32Array(n), dr = 1 + col * 8;
          for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(x * dr) / Math.tanh(dr); }
          ws.curve = c; o.connect(ws); ws.connect(H.gain(1.4)).connect(mix); return mix;
        }
        default: { // Noise
          const nz = H.noise();
          nz.connect(H.filter('bandpass', f, 1 + tim * 40)).connect(H.gain(3 + tim * 8)).connect(mix);
          nz.connect(H.filter('lowpass', 300 + col * 6000, 0.7)).connect(H.gain(col * 1.2)).connect(mix);
          return mix;
        }
      }
    }
  });
}

// ------------------------------------------------ Resonator
const STRUCT = {
  sympathetic: [[12, 19, 24, 7], [7, 12, 16, 19], [5, 9, 14, 17]],
  chords: [[0, 4, 7, 12], [0, 3, 7, 10], [0, 5, 7, 12], [0, 7, 12, 16]]
};
function lerpTable(a, b, x) { return a.map((v, i) => v + (b[i] - v) * x); }
const MODE_TABLES = {
  string: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  plate: [1, 1.594, 2.136, 2.296, 2.653, 2.918, 3.156, 3.501, 3.6, 4.06],
  bell: [1, 2.0, 2.4, 3.0, 4.5, 5.33, 6.0, 7.2, 8.0, 9.6],
  bar: [1, 2.756, 5.404, 8.933, 13.34, 18.64, 24.81, 31.87, 39.81, 48.6]
};
function ratiosFor(g) {
  const T = MODE_TABLES;
  if (g < 1 / 3) return lerpTable(T.string, T.plate, g * 3);
  if (g < 2 / 3) return lerpTable(T.plate, T.bell, (g - 1 / 3) * 3);
  return lerpTable(T.bell, T.bar, (g - 2 / 3) * 3);
}

function resonatorVoice(E, B, f, vel, P, model, pan) {
  const amp = (0.25 + 0.75 * P.excite) * (1 - P.velocity + P.velocity * vel) * 0.55;
  const st = (semis) => Math.pow(2, semis / 12);
  const det = () => Math.pow(2, ((Math.random() * 2 - 1) * P.detune) / 1200);
  const base = { decay: P.damping, release: P.release, bright: P.brightness, position: P.position, mallet: P.mallet };
  const life = P.damping * 1.3 + 2;
  if (model === 3) { // FM voice
    const ratios = [1, 1.5, 2, 3, 3.5, 5], r = ratios[Math.min(5, Math.floor(P.structure * 6))];
    return oscVoice(E, B, {
      freq: f, pan, peak: amp * 0.7, attack: 0.002, decay: P.damping, sustain: 0, release: P.release,
      build(H) {
        const car = H.osc('sine'), mod = H.osc('sine', r), mg = H.gain(0), dev = (0.5 + P.brightness * 5) * f * r;
        mg.gain.setValueAtTime(dev, H.t); mg.gain.setTargetAtTime(dev * 0.1, H.t, P.damping * 0.25);
        mod.connect(mg); mg.connect(car.frequency); return car;
      }
    });
  }
  if (model === 0) { // Modal
    const ratios = ratiosFor(0.33 + P.structure * 0.6);
    const amps = ratios.map((r, k) => Math.abs(Math.sin(Math.PI * (k + 1) * P.position + 0.3)) * Math.pow(k + 1, -(1 - P.brightness) * 1.6));
    const decays = ratios.map((r, k) => P.damping * Math.pow(k + 1, -0.6));
    return groupVoice(E, B, pan, (out) => [modalBody(E, out, { freq: f, ratios, amps, decays, release: P.release, strike: amp * 0.5, hard: 0.2 + 0.8 * P.mallet,
      bow: 0, blow: 0, bowTimbre: 0, blowTimbre: 0, attack: 0.002, envRelease: P.release })], life);
  }
  const sAmp = amp * 1.4; // strings ring quieter than the struck bodies
  return groupVoice(E, B, pan, (out) => {
    const parts = [], w = P.width, amp = sAmp;
    const add = (fr, a, extra = {}) => {
      const p = E.ctx.createStereoPanner(); p.pan.value = (Math.random() * 2 - 1) * w; p.connect(out);
      parts.push(pluck(E, p, Object.assign({}, base, { freq: fr, amp: a, delay: 0 }, extra)));
      const d = parts[parts.length - 1], dispose = d.dispose; d.dispose = () => { dispose(); try { p.disconnect(); } catch (e) {} };
    };
    if (model === 1) { // Sympathetic strings
      add(f, amp);
      const set = STRUCT.sympathetic[Math.min(2, Math.floor(P.structure * 3))];
      set.forEach((s) => add(f * st(s) * det(), amp * P.sympathy * 0.45, { mallet: 0.08, decay: P.damping * 1.5 }));
    } else if (model === 2) { // Inharmonic string
      add(f, amp);
      add(f * (1 + 0.01 + P.structure * 0.035) * det(), amp * 0.7);
      add(f * 2.76 * (1 + P.structure * 0.02), amp * 0.25 * P.structure, { decay: P.damping * 0.5 });
    } else if (model === 4) { // Chord strings
      const ch = STRUCT.chords[Math.min(3, Math.floor(P.structure * 4))];
      ch.forEach((s, i) => add(f * st(s) * det(), amp * 0.6, { delay: i * P.strum / 1000 }));
    } else { // String and reverb
      add(f, amp * 1.6);
      const g = E.ctx.createGain(); g.gain.value = 0.9; out.connect(g); g.connect(E.reverb);
      parts.push({ release() {}, dispose() { try { g.disconnect(); } catch (e) {} } });
    }
    return parts;
  }, life);
}

// ------------------------------------------------ Modal voice
function modalVoice(E, B, f, vel, P, pan) {
  const v = 1 - P.velocity + P.velocity * vel;
  const ratios = ratiosFor(P.geometry);
  const amps = ratios.map((r, k) => (0.15 + Math.abs(Math.sin(Math.PI * (k + 1) * (0.05 + P.position * 0.9)))) * Math.pow(k + 1, -(1 - P.brightness) * 1.6));
  const decays = ratios.map((r, k) => P.damping * Math.pow(k + 1, -0.35 - (1 - P.brightness) * 0.5));
  const o = {
    freq: f, ratios, amps, decays, release: 0.15 + P.contour * 2,
    strike: P.strike * 0.3 * v, hard: 0.15 + 0.85 * P.strikeHard,
    bow: P.bow * v, blow: P.blow * v, bowTimbre: P.bowTimbre, blowTimbre: P.blowTimbre,
    attack: 0.004 + P.contour * P.contour * 1.6, envRelease: 0.08 + P.contour * 1.8
  };
  return groupVoice(E, B, pan, (out) => [modalBody(E, out, o)], 60);
}


// ------------------------------------------------ Flux: a wavetable that will not sit still
// Each model is a pair of spectra. Scan crossfades between them; Motion is an LFO that sweeps the
// crossfade on its own, so the tone is always slowly becoming the other one.
const FLUX_BANKS = (() => {
  const mk = (fn, n = 48) => { const a = new Float32Array(n); for (let k = 1; k < n; k++) a[k] = fn(k) || 0; return a; };
  return [
    [mk((k) => (k === 1 ? 1 : k === 4 ? 0.35 : k === 10 ? 0.18 : 0)), mk((k) => (k % 2 ? 0.9 / k : 0))], // Glass
    [mk((k) => ([1, 0.7, 0.45, 0.55, 0, 0.35, 0, 0.25][k - 1] || 0)), mk((k) => ([1, 0, 0.8, 0, 0.5][k - 1] || 0))], // Organ
    [mk((k) => Math.exp(-Math.pow((k - 3) / 1.4, 2)) + 0.6 * Math.exp(-Math.pow((k - 8) / 2, 2))), mk((k) => Math.exp(-Math.pow((k - 5) / 1.6, 2)) + 0.5 * Math.exp(-Math.pow((k - 12) / 2.4, 2)))], // Voice
    [mk((k) => 1 / k), mk((k) => (k % 2 ? 1.2 / k : 0))], // Digital
    [mk((k) => ([1, 0, 0.6, 0, 0.45, 0, 0, 0, 0.3][k - 1] || 0)), mk((k) => (k > 10 && k % 3 === 0 ? 2.4 / k : k === 1 ? 0.4 : 0))], // Bells
    [mk((k) => (k % 2 ? (((k - 1) / 2) % 2 ? -1 : 1) / (k * k) : 0)), mk((k) => Math.exp(-Math.pow((k - 6) / 2.2, 2)) * 0.8)] // Dunes
  ];
})();
function fluxVoice(E, B, f, vel, P, model, pan, glideFrom) {
  const motion = clamp01(P.motion + (P.velTimbre || 0) * (vel - 0.6));
  return oscVoice(E, B, {
    freq: f, pan, glideFrom, glide: P.glide, peak: 0.3 * (0.4 + 0.6 * vel),
    attack: P.attack, decay: P.decay, sustain: P.sustain, release: P.release,
    build(H) {
      const bank = FLUX_BANKS[model % FLUX_BANKS.length], wA = H.wave(bank[0]), wB = H.wave(bank[1]);
      const oA = H.osc(null, 1, wA), oB = H.osc(null, 1, wB);
      const scan = clamp01(P.scan), gA = H.gain(1 - scan), gB = H.gain(scan);
      oA.connect(gA); oB.connect(gB);
      const depth = motion * 0.5 * Math.min(scan, 1 - scan) * 2 + motion * 0.1;
      if (depth > 0.01) { const lfo = H.osc('sine', Math.max(0.02, P.rate) / f), up = H.gain(depth), dn = H.gain(-depth); lfo.connect(up); lfo.connect(dn); up.connect(gB.gain); dn.connect(gA.gain); }
      const mix = H.gain(0.9); gA.connect(mix); gB.connect(mix);
      if (P.fm > 0.01) { const m = H.osc('sine', 2.003), mg = H.gain(P.fm * f * 1.6); m.connect(mg); mg.connect(oA.frequency); mg.connect(oB.frequency); }
      let out = H.filter('lowpass', Math.min(18000, Math.max(300, f * (1.5 + P.bright * 26))), 0.7); mix.connect(out);
      if (P.drive > 0.02) { const ws = H.ctx.createWaveShaper(), n = 512, c = new Float32Array(n), a = 1 + P.drive * 9; for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(a * x) / Math.tanh(a); } ws.curve = c; ws.oversample = '2x'; const g2 = H.gain(1 - P.drive * 0.3); out.connect(ws); ws.connect(g2); out = g2; H.ctx.createGain(); }
      return out;
    }
  });
}
// ------------------------------------------------ Drift: the warm one. Two voices out of tune on
// purpose, a resonant filter that opens with every note, and a slow wander so no two notes match.
function driftVoice(E, B, f, vel, P, model, pan, glideFrom) {
  const cut = 60 * Math.pow(230, clamp01(P.cutoff)) * (1 + (P.velCut || 0) * (vel - 0.5) * 1.6);
  return oscVoice(E, B, {
    freq: f, pan, glideFrom, glide: P.glide, drift: 2 + P.drift * 16,
    peak: 0.3 * (0.4 + 0.6 * vel),
    attack: model === 3 ? Math.max(0.12, P.attack) : P.attack, decay: P.decay, sustain: P.sustain, release: P.release,
    build(H) {
      const det = 2 + P.detune * 16, mix = H.gain(0.8), oscs = [];
      const add = (type, mul, g) => { const o = H.osc(type, mul); o.connect(H.gain(g)).connect(mix); oscs.push(o); return o; };
      if (model === 1) { add('triangle', 1, 0.7).detune.value -= det; add('sawtooth', 1, 0.4).detune.value += det; }
      else if (model === 2) { add('square', 1, 0.45).detune.value -= det * 0.5; add('sine', 1, 0.6).detune.value += det * 0.5; }
      else if (model === 3) { add('sawtooth', 1, 0.42).detune.value -= det * 1.4; add('sawtooth', 1, 0.42).detune.value += det * 1.4; add('sawtooth', 1.002, 0.36); }
      else if (model === 4) { add('square', 1, 0.55).detune.value -= det; add('square', 2, 0.2).detune.value += det; }
      else if (model === 5) { add('sine', 1, 0.8); add('triangle', 1, 0.3).detune.value += det * 0.6; }
      else { add('sawtooth', 1, 0.5).detune.value -= det; add('sawtooth', 1, 0.5).detune.value += det; }
      if (P.sub > 0.02 && model !== 5) add('sine', 0.5, P.sub * 0.8);
      // the wander: one slow LFO nudging every oscillator a few cents
      const lfo = H.osc('sine', (0.13 + P.drift * 0.5) / f), lg = H.gain(P.drift * 7); lfo.connect(lg);
      oscs.forEach((o) => lg.connect(o.detune));
      const flt = H.filter('lowpass', 20000, 0.5 + P.resonance * 10.5); mix.connect(flt);
      const t = H.t, f0 = Math.max(40, cut * 0.22), fpk = Math.min(18000, cut * (1 + P.envAmt * 4));
      flt.frequency.setValueAtTime(Math.min(18000, f0), t);
      flt.frequency.linearRampToValueAtTime(fpk, t + 0.006 + Math.min(0.4, P.attack * 0.3));
      flt.frequency.setTargetAtTime(Math.min(18000, cut), t + 0.006, Math.max(0.05, P.decay * 0.45));
      return flt;
    }
  });
}

// ------------------------------------------------ Prism: four-operator FM, Digitone-school.
// Each model is a routing: who modulates whom. The modulators get their own envelope (Mod decay),
// so notes can start glassy and settle warm. Feedback pushes the top operator toward noise.
const PRISM_RATS = [0.25, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 7, 8, 10, 12];
const prismRat = (n) => PRISM_RATS[Math.round(clamp01(n) * (PRISM_RATS.length - 1))];
// per algorithm: [modulator -> target] pairs over ops A(0) B(1) C(2) D(3), then the carriers
const PRISM_ALGOS = [
  { m: [[3, 2], [2, 1], [1, 0]], c: [0] },            // Stack: D->C->B->A
  { m: [[3, 1], [2, 1], [1, 0]], c: [0] },            // Branch: D and C into B, B into A
  { m: [[1, 0], [3, 2]], c: [0, 2] },                 // Pairs: two 2-op voices
  { m: [[1, 0], [2, 0], [3, 0]], c: [0] },            // Fan: three modulators on one carrier
  { m: [[1, 0], [3, 2], [3, 0]], c: [0, 2] },         // Twin: pairs, with D leaking into A
  { m: [], c: [0, 1, 2, 3] }                          // Organ: all four run clean, like drawbars
];
function prismVoice(E, B, f, vel, P, model, pan, glideFrom) {
  const A = PRISM_ALGOS[model % PRISM_ALGOS.length];
  const idx = clamp01(P.fm * (1 + (P.velFM || 0) * (vel - 0.6) * 1.6));
  return oscVoice(E, B, {
    freq: f, pan, glideFrom, glide: P.glide, peak: 0.36 * (0.4 + 0.6 * vel),
    attack: P.attack, decay: P.decay, sustain: P.sustain, release: P.release,
    build(H) {
      const rats = [1, prismRat(P.ratioB), prismRat(P.ratioC), prismRat(P.ratioD)];
      const ops = rats.map((rt) => H.osc('sine', rt));
      const t = H.t, modT = Math.max(0.02, P.opDecay);
      for (const [from, to] of A.m) {
        const g = H.gain(0);
        const depth = idx * f * rats[to] * (2.2 + rats[from] * 0.35);
        g.gain.setValueAtTime(depth, t); g.gain.setTargetAtTime(depth * 0.22, t + 0.004, modT); // the mod envelope
        ops[from].connect(g); g.connect(ops[to].frequency);
      }
      if (P.feedback > 0.01) { const fb = H.gain(P.feedback * f * 2.6); ops[3].connect(fb); fb.connect(ops[3].frequency); }
      const mix = H.gain(1 / Math.sqrt(A.c.length));
      A.c.forEach((ci, i) => { const g = H.gain(A.c.length > 1 ? (model === 5 ? [1, 0.6, 0.4, 0.25][i] : 0.8) : 1); ops[ci].connect(g); g.connect(mix); });
      const lp = H.filter('lowpass', Math.min(18000, f * 30), 0.6); mix.connect(lp); // just a safety rail on top
      return lp;
    }
  });
}

// ------------------------------------------------ Crate: the one-shot sampler, Digitakt-school.
// Every pad is a sample. Start, pitch, tone and decay all sit on knobs, which means the step
// sequencer can lock them per hit: that is the whole Digitakt trick.
function crateVoice(E, B, idx, vel, P, pan = 0) {
  if (!bank.crate) loadCrateKit();
  const kit = bank.crate; if (!kit || !kit.length) return { stop() {}, kill() {} };
  const it = kit[((idx % kit.length) + kit.length) % kit.length], ctx = E.ctx, t = ctx.currentTime + 0.003;
  const buf = sampleBuffer(ctx, it), len = buf.duration;
  const src = ctx.createBufferSource(); src.buffer = buf;
  src.playbackRate.value = Math.pow(2, (P.pitch || 0) / 12);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(18000, 300 * Math.pow(60, P.tone === undefined ? 1 : P.tone)); lp.Q.value = 0.5;
  const g = ctx.createGain(), peak = (0.35 + 0.65 * vel) * 0.9;
  const punch = P.punch || 0, dec = Math.max(0.03, P.decay || 1);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak * (1 + punch * 0.8), t + 0.002);
  if (punch > 0.02) g.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), t + 0.03);
  g.gain.setTargetAtTime(0, t + 0.03, dec / 3);
  const pn = ctx.createStereoPanner(); pn.pan.value = pan;
  src.connect(lp); lp.connect(g); g.connect(pn); pn.connect(B.input || B.level || B.chan);
  const start = Math.min(len - 0.01, (P.start || 0) * len * 0.9);
  src.start(t, start); src.stop(t + Math.min(len - start + 0.1, dec * 3 + 0.2));
  src.onended = () => { try { src.disconnect(); g.disconnect(); pn.disconnect(); } catch (e) {} };
  return { stop() {}, kill() { try { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0, ctx.currentTime, 0.008); } catch (e) {} } };
}
