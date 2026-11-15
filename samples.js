'use strict';
// Rig preview: samples
// ================================================================ samples
const SR = 44100;
const bank = { ambient: [], chop: null, crate: null };
function makeItem(name, data, sr, demo) { return { name, data, sr, demo: !!demo, on: true, buf: null, rev: null, ctx: null, cursor: Math.random(), peaks: null }; }
function normalize(d, target = 0.9) { let m = 1e-9; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); const k = target / m; for (let i = 0; i < d.length; i++) d[i] *= k; return d; }
function sampleBuffer(ctx, it) {
  if (it.buf && it.ctx === ctx) return it.buf;
  const b = ctx.createBuffer(1, it.data.length, it.sr); b.getChannelData(0).set(it.data);
  it.buf = b; it.ctx = ctx; it.rev = null; return b;
}
function reversedBuffer(ctx, it) {
  sampleBuffer(ctx, it);
  if (!it.rev) { const b = ctx.createBuffer(1, it.data.length, it.sr), d = b.getChannelData(0), s = it.data, n = s.length; for (let i = 0; i < n; i++) d[i] = s[n - 1 - i]; it.rev = b; }
  return it.rev;
}
function peaksOf(it, cols = 900) {
  if (it.peaks && it.peaks.cols === cols) return it.peaks;
  const d = it.data, n = d.length, mn = new Float32Array(cols), mx = new Float32Array(cols);
  for (let c = 0; c < cols; c++) { let lo = 0, hi = 0; const a = Math.floor(c * n / cols), b = Math.floor((c + 1) * n / cols); for (let i = a; i < b; i++) { const v = d[i]; if (v < lo) lo = v; if (v > hi) hi = v; } mn[c] = lo; mx[c] = hi; }
  it.peaks = { cols, mn, mx }; return it.peaks;
}
async function decodeFile(file) {
  const ab = await file.arrayBuffer();
  const off = new OfflineAudioContext(1, 1, SR);
  const buf = await new Promise((res, rej) => { const p = off.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
  const n = Math.min(buf.length, buf.sampleRate * 60), data = new Float32Array(n);
  for (let c = 0; c < buf.numberOfChannels; c++) { const ch = buf.getChannelData(c); for (let i = 0; i < n; i++) data[i] += ch[i] / buf.numberOfChannels; }
  const name = file.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'Sample';
  return makeItem(name, normalize(data), buf.sampleRate, false);
}
// Built-in demo sounds, synthesised here so the tabs work before you add anything of your own.
function synth(sec, fn) { const d = new Float32Array(Math.floor(SR * sec)); fn(d, SR); return normalize(d); }
function demoGlass() {
  return synth(6.5, (d, sr) => {
    const hits = [[0, 76], [0.9, 79], [1.7, 83], [2.9, 86], [3.6, 88], [4.8, 91], [5.4, 83]];
    for (const [t0, m] of hits) {
      const f = 440 * Math.pow(2, (m - 69) / 12), s0 = Math.floor(t0 * sr);
      [[1, 1, 2.4], [2.76, 0.4, 1.2], [5.4, 0.2, 0.6], [8.9, 0.08, 0.3]].forEach(([r, a, dec]) => {
        const w = 2 * Math.PI * f * r / sr;
        for (let i = 0; s0 + i < d.length && i < sr * dec * 3; i++) d[s0 + i] += a * Math.sin(w * i) * Math.exp(-i / (sr * dec));
      });
    }
  });
}
function demoBreath() {
  return synth(6, (d, sr) => {
    let lp = 0, lp2 = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr, env = Math.pow(Math.sin(Math.PI * ((t % 3) / 3)), 2), cut = 0.02 + 0.12 * env;
      lp += cut * ((Math.random() * 2 - 1) - lp); lp2 += cut * (lp - lp2);
      d[i] = lp2 * env;
    }
  });
}
function demoChoir() {
  return synth(6, (d, sr) => {
    const voices = [220, 277.18, 329.63, 440], F = [[800, 1], [1150, 0.5], [2900, 0.25]];
    for (const f0 of voices) {
      const ph = new Float64Array(14);
      for (let i = 0; i < d.length; i++) {
        const t = i / sr, vib = 1 + 0.004 * Math.sin(2 * Math.PI * 5.2 * t + f0), env = Math.min(1, t / 1.2) * Math.min(1, (6 - t) / 1.5);
        let s = 0;
        for (let h = 1; h <= 14; h++) {
          const fh = f0 * h * vib; ph[h - 1] += 2 * Math.PI * fh / sr;
          let w = 0; for (const [fc, a] of F) w += a * Math.exp(-Math.pow((fh - fc) / 160, 2));
          s += (w + 0.02) * Math.sin(ph[h - 1]) / h;
        }
        d[i] += s * env;
      }
    }
  });
}
function demoRain() {
  return synth(6, (d, sr) => {
    let lp = 0;
    for (let i = 0; i < d.length; i++) { lp += 0.05 * ((Math.random() * 2 - 1) - lp); d[i] = lp * 0.25; }
    for (let k = 0; k < 420; k++) {
      const s0 = Math.floor(Math.random() * (d.length - sr * 0.05)), f = 1200 + Math.random() * 3200, a = 0.1 + Math.random() * 0.5, w = 2 * Math.PI * f / sr;
      for (let i = 0; i < sr * 0.04; i++) d[s0 + i] += a * Math.sin(w * i * (1 + i / (sr * 0.05))) * Math.exp(-i / (sr * 0.008));
    }
  });
}
function demoBreak() {
  // Two bars at 96 bpm: kick, snare, hats, a chord stab and a bassline, so slices have clear hits.
  const bpm = 96, sixteenth = 60 / bpm / 4;
  return synth(sixteenth * 32, (d, sr) => {
    const add = (t0, len, fn) => { const s0 = Math.floor(t0 * sr); for (let i = 0; i < len * sr && s0 + i < d.length; i++) d[s0 + i] += fn(i / sr); };
    const kick = (t) => { const f = 45 + 80 * Math.exp(-t / 0.04); return Math.sin(2 * Math.PI * (45 * t + 80 * 0.04 * (1 - Math.exp(-t / 0.04)))) * Math.exp(-t / 0.28) * 1.1 + 0 * f; };
    let last = 0; const snare = (t) => { const n = Math.random() * 2 - 1, hp = n - last; last = n; return hp * 0.5 * Math.exp(-t / 0.11) + 0.4 * Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t / 0.06); };
    let lh = 0; const hat = (dec) => (t) => { const n = Math.random() * 2 - 1, hp = n - lh; lh = n; return hp * 0.22 * Math.exp(-t / dec); };
    const chord = [220, 261.63, 329.63, 392];
    const stab = (t) => { let s = 0; for (const f of chord) s += ((f * t) % 1) * 2 - 1; return s * 0.12 * Math.exp(-t / 0.35); };
    const bass = (f) => (t) => Math.sin(2 * Math.PI * f * t) * 0.6 * Math.exp(-t / 0.3);
    const K = [0, 6, 8, 16, 26, 27], S = [4, 12, 20, 28], O = [14, 30];
    for (const s of K) add(s * sixteenth, 0.5, kick);
    for (const s of S) add(s * sixteenth, 0.4, snare);
    for (let s = 0; s < 32; s += 2) if (!O.includes(s)) add(s * sixteenth, 0.1, hat(0.025));
    for (const s of O) add(s * sixteenth, 0.3, hat(0.12));
    for (const s of [0, 10, 22]) add(s * sixteenth, 0.9, stab);
    [[0, 55], [3, 55], [8, 65.41], [11, 82.41], [16, 55], [19, 55], [24, 73.42], [29, 82.41]].forEach(([s, f]) => add(s * sixteenth, 0.5, bass(f)));
  });
}
// age a clean render the way an old console sounded: ~22 kHz, slightly crushed, slow warble, soft top
function consoleize(d) {
  const out = new Float32Array(d.length); let lp = 0;
  for (let i = 0; i < d.length; i++) {
    const warb = 1 + 0.0035 * Math.sin(i / SR * 2 * Math.PI * 0.9) + 0.0012 * Math.sin(i / SR * 2 * Math.PI * 4.7);
    const j = Math.min(d.length - 1, Math.floor(i * warb / 2) * 2); // half rate, zero-order hold
    const q = Math.round(d[j] * 1024) / 1024; // a gentle crush
    lp += (q - lp) * 0.38;
    out[i] = lp + (Math.random() - 0.5) * 0.004;
  }
  return out;
}
function demoVelvet() { // slow detuned-saw chord swells
  return consoleize(synth(8, (d, sr) => {
    const chords = [[0, [57, 60, 64]], [4, [55, 59, 62]]];
    for (const [t0, ms] of chords) for (const m of ms) for (const det of [-6, 5]) {
      const f = 440 * Math.pow(2, (m - 69 + det / 100) / 12), s0 = Math.floor(t0 * sr), n = sr * 4.2;
      let ph = Math.random();
      for (let i = 0; s0 + i < d.length && i < n; i++) { ph += f / sr; const saw = 2 * (ph % 1) - 1; const env = Math.min(1, i / (sr * 1.6)) * Math.exp(-Math.max(0, i - sr * 2.6) / (sr * 0.9)); d[s0 + i] += saw * 0.05 * env; }
    }
  }));
}
function demoMallow() { // soft FM keys, a lullaby phrase
  return consoleize(synth(7, (d, sr) => {
    const hits = [[0, 64], [0.8, 67], [1.6, 71], [2.6, 69], [3.4, 64], [4.4, 62], [5.2, 60]];
    for (const [t0, m] of hits) {
      const f = 440 * Math.pow(2, (m - 69) / 12), s0 = Math.floor(t0 * sr), n = sr * 2.2;
      for (let i = 0; s0 + i < d.length && i < n; i++) { const env = Math.exp(-i / (sr * 0.7)); const mod = Math.sin(2 * Math.PI * f * 2 * i / sr) * 2.2 * env; d[s0 + i] += Math.sin(2 * Math.PI * f * i / sr + mod) * 0.16 * env; }
    }
  }));
}
function demoVapor() { // airy fifths with slow vibrato, like a town theme heard from the next room
  return consoleize(synth(8, (d, sr) => {
    for (const m of [52, 59, 64, 71]) {
      const f0 = 440 * Math.pow(2, (m - 69) / 12); let ph = Math.random();
      for (let i = 0; i < d.length; i++) { const f = f0 * (1 + 0.006 * Math.sin(2 * Math.PI * 5.2 * i / sr + m)); ph += f / sr; const tri = 2 * Math.abs(2 * (ph % 1) - 1) - 1; const env = Math.sin(Math.PI * i / d.length); d[i] += tri * 0.045 * env; }
    }
  }));
}
function loadDreamBank() { bank.ambient = synthGet('dream').map(([n, data]) => makeItem(n, data, SR, true)); }
function oneShot(sec, fn) { const d = new Float32Array(Math.floor(SR * sec)); fn(d, SR); return normalize(d, 0.85); }
function crateKitItems() {
  const osc = (d, sr, f0, fEnd, dec, amp = 1, shape = Math.sin) => { let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, f = fEnd + (f0 - fEnd) * Math.exp(-t * 18); ph += 2 * Math.PI * f / sr; d[i] += shape(ph) * amp * Math.exp(-t / dec); } };
  const nz = (d, sr, dec, hp = 0, amp = 1) => { let last = 0; for (let i = 0; i < d.length; i++) { const n = Math.random() * 2 - 1, v = hp ? n - last : n; last = n; d[i] += v * amp * Math.exp(-i / sr / dec); } };
  const K = [];
  K.push(['Kick', oneShot(0.5, (d, sr) => osc(d, sr, 120, 44, 0.24))]);
  K.push(['Kick 808', oneShot(0.9, (d, sr) => osc(d, sr, 90, 38, 0.5))]);
  K.push(['Snare', oneShot(0.35, (d, sr) => { osc(d, sr, 210, 170, 0.08, 0.7); nz(d, sr, 0.1, 1, 0.8); })]);
  K.push(['Clap', oneShot(0.35, (d, sr) => { for (const off of [0, 0.012, 0.026]) { const s0 = Math.floor(off * sr); let last = 0; for (let i = s0; i < d.length; i++) { const n = Math.random() * 2 - 1, v = n - last; last = n; d[i] += v * 0.7 * Math.exp(-(i - s0) / sr / 0.05); } } })]);
  K.push(['Rim', oneShot(0.15, (d, sr) => { osc(d, sr, 820, 700, 0.025, 0.8); osc(d, sr, 1700, 1500, 0.012, 0.4); })]);
  K.push(['Hat', oneShot(0.12, (d, sr) => nz(d, sr, 0.025, 1, 1))]);
  K.push(['Open hat', oneShot(0.6, (d, sr) => nz(d, sr, 0.2, 1, 0.8))]);
  K.push(['Shaker', oneShot(0.2, (d, sr) => { let lp = 0, last = 0; for (let i = 0; i < d.length; i++) { const n = Math.random() * 2 - 1; lp += 0.5 * (n - lp); const v = lp - last; last = lp; d[i] += v * 2 * Math.pow(Math.sin(Math.PI * i / d.length), 2); } })]);
  K.push(['Tom', oneShot(0.4, (d, sr) => osc(d, sr, 200, 110, 0.2))]);
  K.push(['Cowbell', oneShot(0.3, (d, sr) => { [555, 835].forEach((f) => { let ph = 0; for (let i = 0; i < d.length; i++) { ph += 2 * Math.PI * f / sr; d[i] += (2 * Math.abs(2 * ((ph / (2 * Math.PI)) % 1) - 1) - 1) * 0.4 * Math.exp(-i / sr / 0.09); } }); })]);
  K.push(['Zap', oneShot(0.3, (d, sr) => osc(d, sr, 1800, 60, 0.09))]);
  K.push(['Noise rise', oneShot(0.8, (d, sr) => { let lp = 0; for (let i = 0; i < d.length; i++) { const k = i / d.length; lp += (0.02 + k * 0.5) * ((Math.random() * 2 - 1) - lp); d[i] += lp * k; } })]);
  return K;
}
function demoAmbientData() { return [['Glass bells', demoGlass()], ['Breath', demoBreath()], ['Choir hum', demoChoir()], ['Rain', demoRain()]]; }
function dreamData() { return [['Velvet swell', demoVelvet()], ['Mallow keys', demoMallow()], ['Vapor theme', demoVapor()], ['Rain', demoRain()]]; }
// the hideout tape (Adventure): the demo break slowed and dulled, with a hum and crackle under it
function hideoutTapeData() {
  const br = demoBreak(), ch = demoChoir(), n = br.length, d = new Float32Array(n);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const wow = 1 + 0.004 * Math.sin(i / SR * 2 * Math.PI * 0.7);
    const j = Math.min(n - 1, Math.floor(i * wow)), v = br[j] * 0.85 + (ch[i % ch.length] || 0) * 0.35;
    lp += (v - lp) * 0.35;
    d[i] = lp + (Math.random() < 0.0009 ? (Math.random() - 0.5) * 0.6 : 0) + (Math.random() - 0.5) * 0.012;
  }
  return d;
}
// ---------------- the synth cache: these sounds are the same every run, so they are built once,
// off the main thread, and kept in the song database. Picking an instrument never freezes again.
const synthMem = {};
const SYNTH_BUILDERS = { break: () => demoBreak(), choir: () => demoChoir(), glass: () => demoGlass(), ambient: () => demoAmbientData(), crate: () => crateKitItems(), dream: () => dreamData(), hideout: () => hideoutTapeData() };
let _sw = null; const _swq = new Map(); let _swid = 0;
function synthWorkerRun(name) {
  return new Promise((res, rej) => {
    try {
      if (!_sw) {
        const fns = [synth, normalize, oneShot, consoleize, demoGlass, demoBreath, demoChoir, demoRain, demoBreak, demoVelvet, demoMallow, demoVapor, crateKitItems, demoAmbientData, dreamData, hideoutTapeData];
        const src = 'const SR=' + SR + ';\n' + fns.map((f) => f.toString()).join('\n')
          + '\nconst R={break:demoBreak,choir:demoChoir,glass:demoGlass,ambient:demoAmbientData,crate:crateKitItems,dream:dreamData,hideout:hideoutTapeData};'
          + 'onmessage=(e)=>{const {id,task}=e.data;try{postMessage({id,v:R[task]()});}catch(err){postMessage({id,err:err.message});}};';
        _sw = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
        _sw.onmessage = (e) => { const q = _swq.get(e.data.id); if (q) { _swq.delete(e.data.id); e.data.err ? q[1](new Error(e.data.err)) : q[0](e.data.v); } };
        _sw.onerror = () => { for (const [, q] of _swq) q[1](new Error('worker failed')); _swq.clear(); };
      }
      const id = ++_swid; _swq.set(id, [res, rej]); _sw.postMessage({ id, task: name });
    } catch (err) { rej(err); }
  });
}
// allowSync=false means "background prefetch only": use the cache or the worker (off the main
// thread), but DON'T synthesize on the main thread if the worker is unavailable. That matters
// because a few of these sounds take seconds to build, and doing that on the main thread makes
// the whole app crawl. On-demand builds (synthGet) still allow a one-off synchronous build.
let _workerDead = false;
async function synthWarm(name, allowSync = true) {
  if (synthMem[name]) return synthMem[name];
  try { const c = await idb('audio', 'readonly', (st) => st.get('demo2:' + name)); if (c) { synthMem[name] = c; return c; } } catch (e) {}
  let v = null; if (!_workerDead) { try { v = await synthWorkerRun(name); } catch (e) { _workerDead = true; } }
  if (!v && allowSync) v = SYNTH_BUILDERS[name]();
  if (!v) return null; // worker unavailable and sync not allowed: leave it for lazy on-demand build
  synthMem[name] = v;
  try { idb('audio', 'readwrite', (st) => st.put(v, 'demo2:' + name)); } catch (e) {}
  return v;
}
function synthGet(name) { if (!synthMem[name]) { synthMem[name] = SYNTH_BUILDERS[name](); try { idb('audio', 'readwrite', (st) => st.put(synthMem[name], 'demo2:' + name)); } catch (e) {} } return synthMem[name]; }
// warmed shortly after launch via the worker/cache only — never on the main thread
function synthWarmAll() { (async () => { for (const n of ['break', 'choir', 'glass', 'crate', 'ambient', 'dream', 'hideout']) { try { await synthWarm(n, false); } catch (e) {} } })(); }
function loadCrateKit() { bank.crate = synthGet('crate').map(([n, data]) => makeItem(n, data, SR, true)); }
function loadDemoAmbient() { bank.ambient = synthGet('ambient').map(([n, data]) => makeItem(n, data, SR, true)); }
function loadDemoChop() { bank.chop = makeItem('Demo break', synthGet('break'), SR, true); recomputeSlices(); }
async function addAmbientFiles(files) {
  const list = [...files].filter((f) => /^audio\//.test(f.type) || /\.(wav|mp3|ogg|flac|m4a|aac|aif|aiff|webm)$/i.test(f.name));
  if (!list.length) return toast('Those are not audio files');
  const own = bank.ambient.filter((x) => !x.demo);
  if (!own.length) bank.ambient = []; // first of your own replace the demo sounds
  let added = 0;
  for (const f of list) {
    if (bank.ambient.length >= 10) { toast('The bin holds 10 sounds'); break; }
    try { bank.ambient.push(await decodeFile(f)); added++; } catch (e) { toast('Could not read ' + f.name); }
  }
  if (added) toast(added + (added === 1 ? ' sample added' : ' samples added'));
  if (current.key === 'ambient') { renderLeft(); updateLabels(); }
}
async function setChopFile(file) {
  try { bank.chop = await decodeFile(file); recomputeSlices(); remapSong(); toast('Loaded ' + bank.chop.name); }
  catch (e) { toast('Could not read ' + file.name); }
  if (current.key === 'chop') renderAll();
  if (project.view === 'dnb') { dnb.breakPick = -2; if (state.chop.song) state.chop.song.arr = [{ name: 'Full', mask: [1, 1, 1, 1] }]; renderScreen(); }
}

