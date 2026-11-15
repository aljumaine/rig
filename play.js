'use strict';
// Rig preview: play
// ================================================================ looks (palettes)
const LOOKS = {
  tide: { name: 'Tide', sw: ['#040a2b', '#1d3cff', '#ffe23d'], on: '#040a2b', acc: { macro: '#ffd23f', shape: '#ff6b8b', resonator: '#35f0c9', modal: '#b9a3ff', orbit: '#ff7ad9', flux: '#58e6ff', prism: '#7a9bff', drift: '#c8f05a', crate: '#ffb340', ambient: '#8fd3ff', chop: '#ff9f1c', tape: '#ff4d6d' } },
  paper: { name: 'Paper', sw: ['#ffffff', '#0d0d0d', '#ff2a1f'], on: '#ffffff', light: true, acc: { macro: '#ff2a1f', shape: '#1f4bff', resonator: '#00976b', modal: '#7a32f0', orbit: '#c4007a', flux: '#006ed0', prism: '#3b47d6', drift: '#4a7a00', crate: '#b86a00', ambient: '#0088b5', chop: '#f06a00', tape: '#e0003d' } },
  ink: { name: 'Ink', sw: ['#0a0a0a', '#ffffff', '#c6ff00'], on: '#0a0a0a', acc: { macro: '#ffd400', shape: '#ff3d7f', resonator: '#00e0a4', modal: '#a184ff', orbit: '#ff9ef0', flux: '#6ff3ff', prism: '#7a9bff', drift: '#caff5e', crate: '#ffc24d', ambient: '#5ad1ff', chop: '#ff8a1f', tape: '#ff5c5c' } },
  dusk: { name: 'Dusk', sw: ['#170826', '#ff5e8a', '#ffb347'], on: '#170826', acc: { macro: '#ffb347', shape: '#ff5e8a', resonator: '#4fe3c1', modal: '#c49bff', orbit: '#a6ff8a', flux: '#7fe8ff', prism: '#9fb4ff', drift: '#e4ff8a', crate: '#ffd27f', ambient: '#7fd6ff', chop: '#ffd166', tape: '#ff7a90' } }
};
const BASE_LOOKS = Object.keys(LOOKS);

// ---------------- generated looks: a palette from one seed, built in OKLCH so lightness stays even across hues,
// then checked for contrast (text on background, text on accents) before it is used.
const GEN_VARS = ['--bg', '--glow1', '--glow2', '--band1', '--band2', '--band3', '--band-line', '--stripe', '--ink', '--muted', '--dim', '--panel1', '--panel2', '--well', '--chip', '--chip-hover', '--chip-ink', '--sel', '--sel-ink', '--edge', '--signal', '--on-signal', '--pop2', '--guide', '--hero1', '--hero2', '--key1', '--key2', '--tab', '--name-shadow'];
function oklchRgb(L, C, h) {
  const hr = h * Math.PI / 180;
  for (let c = C; ; c = Math.max(0, c - 0.01)) {
    const a = c * Math.cos(hr), b = c * Math.sin(hr);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
    const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
    if (c === 0 || rgb.every((x) => x >= -0.0005 && x <= 1.0005)) return rgb.map((x) => { x = Math.min(1, Math.max(0, x)); return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055)); });
  }
}
const okHex = (L, C, h) => '#' + oklchRgb(L, C, h).map((x) => x.toString(16).padStart(2, '0')).join('');
const okA = (L, C, h, a) => 'rgba(' + oklchRgb(L, C, h).join(',') + ',' + a + ')';
function lum(hex) { return hexRgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0); }
function contrast(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
const LOOK_WORDS = [['Neon', 'Velvet', 'Midnight', 'Citrus', 'Frost', 'Ember', 'Orchid', 'Static', 'Lunar', 'Coral', 'Moss', 'Signal'], ['Lagoon', 'Arcade', 'Bloom', 'Harbor', 'Dune', 'Garden', 'Circuit', 'Tide', 'Sakura', 'Vapor', 'Comet', 'Atlas']];
function genLook(seed) {
  const r = mulberry32(seed ^ 0x51ed27), pick = (a) => a[Math.floor(r() * a.length)];
  const h0 = r() * 360, light = r() < 0.25, harmony = pick(['complement', 'triad', 'analog', 'split']);
  const hA = h0 + { complement: 180, triad: 120, analog: 45, split: 150 }[harmony], hB = h0 + { complement: 200, triad: 240, analog: -50, split: 210 }[harmony];
  const tint = 0.035 + r() * 0.07, V = {};
  if (!light) {
    const bgL = 0.14 + r() * 0.05;
    Object.assign(V, {
      '--bg': okHex(bgL, tint, h0), '--glow1': okHex(bgL + 0.17, tint * 2.4, h0 + 10), '--glow2': okHex(bgL + 0.07, tint * 1.6, h0 - 20),
      '--band1': okA(0.5, 0.2, h0, 0.55), '--band2': okA(0.48, 0.17, h0, 0.16), '--band3': okA(0.74, 0.14, hB, 0.3), '--band-line': okA(0.82, 0.14, hB, 0.6), '--stripe': 'rgba(255,255,255,0.03)',
      '--ink': okHex(0.97, 0.012, h0), '--muted': okHex(0.8, 0.06, h0), '--dim': okHex(0.58, 0.07, h0),
      '--panel1': okA(bgL + 0.1, tint * 1.7, h0, 0.94), '--panel2': okA(bgL + 0.02, tint, h0, 0.94), '--well': okA(bgL - 0.04, tint, h0, 0.6),
      '--chip': okA(0.5, 0.16, h0, 0.28), '--chip-hover': okA(0.5, 0.16, h0, 0.46), '--edge': okHex(0.66, 0.22, hA), '--signal': okHex(0.88, 0.17, hB),
      '--pop2': okHex(0.83, 0.13, h0 + 35), '--guide': okA(0.83, 0.13, h0 + 35, 0.16), '--hero1': okHex(bgL + 0.14, tint * 2.2, h0),
      '--key1': okA(0.5, 0.16, h0, 0.45), '--key2': okA(bgL + 0.1, tint * 1.7, h0, 0.95), '--tab': okA(bgL + 0.02, tint, h0, 0.88), '--name-shadow': okA(bgL, tint, h0, 0.9)
    });
    V['--chip-ink'] = V['--ink']; V['--sel'] = V['--ink']; V['--sel-ink'] = V['--bg']; V['--hero2'] = V['--bg'];
  } else {
    Object.assign(V, {
      '--bg': okHex(0.94, 0.02 + tint * 0.3, h0), '--glow1': okHex(0.99, 0.008, h0), '--glow2': okHex(0.89, 0.04, h0),
      '--band1': okA(0.5, 0.19, h0, 0.88), '--band2': okA(0.5, 0.19, h0, 0.72), '--band3': okA(0.6, 0.2, hB, 0.88), '--band-line': okHex(0.6, 0.22, hA), '--stripe': 'rgba(0,0,0,0.035)',
      '--ink': okHex(0.2, 0.03, h0), '--muted': okHex(0.45, 0.04, h0), '--dim': okHex(0.62, 0.04, h0),
      '--panel1': okHex(0.995, 0.004, h0), '--panel2': okHex(0.975, 0.01, h0), '--well': okHex(0.935, 0.015, h0),
      '--chip': okHex(0.905, 0.025, h0), '--chip-hover': okHex(0.86, 0.035, h0), '--sel-ink': '#ffffff', '--edge': okHex(0.58, 0.22, hA), '--signal': okHex(0.86, 0.17, hB),
      '--pop2': okHex(0.5, 0.18, h0 + 35), '--guide': 'rgba(0,0,0,0.12)', '--hero2': okHex(0.965, 0.012, h0), '--name-shadow': okA(0.2, 0.03, h0, 0.9)
    });
    V['--chip-ink'] = V['--ink']; V['--sel'] = V['--ink']; V['--hero1'] = V['--panel1']; V['--key1'] = V['--panel1']; V['--key2'] = V['--chip']; V['--tab'] = V['--panel1'];
  }
  V['--on-signal'] = contrast(V['--signal'], V['--bg']) >= contrast(V['--signal'], '#ffffff') ? V['--bg'] : '#ffffff';
  if (contrast(V['--signal'], V['--on-signal']) < 4.5) V['--on-signal'] = contrast(V['--signal'], '#000000') > contrast(V['--signal'], '#ffffff') ? '#000000' : '#ffffff';
  // instrument accents: evenly spaced hues at one lightness, each readable on the background and under its own label
  const on = light ? '#ffffff' : V['--bg'], acc = {}, base = h0 + 25 + r() * 40;
  ['macro', 'shape', 'resonator', 'modal', 'orbit', 'flux', 'prism', 'drift', 'cipher', 'crate', 'ambient', 'chop', 'tape'].forEach((k, i, A) => {
    const h = base + i * (360 / A.length) + (r() - 0.5) * 12;
    let L = light ? 0.57 : 0.8, c = light ? 0.19 : 0.15, hex = okHex(L, c, h);
    for (let n = 0; n < 12 && (contrast(hex, on) < 4.5 || contrast(hex, V['--bg']) < 3); n++) { L += light ? -0.03 : 0.025; hex = okHex(Math.min(0.95, Math.max(0.3, L)), c, h); }
    acc[k] = hex;
  });
  const name = pick(LOOK_WORDS[0]) + ' ' + pick(LOOK_WORDS[1]);
  return { name, sw: [V['--bg'], V['--edge'], V['--signal']], on, light, acc, vars: V, gen: true, seed };
}
// ---------------- brand colour presets (Mutate colour schemes), from the Nitro-Gen-Omega references.
// Permanent, always-visible swatches built like a generated look (full CSS-variable set) so one click
// recolours the whole app — panels, menus, accents and the Adventure art.
function shade(hex, f) { const [r, g, b] = hexRgb(hex), t = f < 0 ? 0 : 255, a = Math.min(1, Math.abs(f)); return '#' + [r, g, b].map((v) => Math.round(v + (t - v) * a).toString(16).padStart(2, '0')).join(''); }
function brandLook(key, name, C) {
  const bg = C.bg, ink = C.ink, V = {
    '--bg': bg, '--glow1': hexA(C.edge, 0.22), '--glow2': hexA(C.signal, 0.12),
    '--band1': hexA(C.edge, 0.5), '--band2': hexA(C.edge, 0.16), '--band3': hexA(C.signal, 0.3), '--band-line': hexA(C.signal, 0.6), '--stripe': 'rgba(255,255,255,0.03)',
    '--ink': ink, '--muted': C.muted, '--dim': hexA(ink, 0.5),
    '--panel1': C.panel, '--panel2': shade(C.panel, -0.22), '--well': shade(bg, -0.14),
    '--chip': hexA(C.edge, 0.26), '--chip-hover': hexA(C.edge, 0.44), '--chip-ink': ink, '--sel': ink, '--sel-ink': bg,
    '--edge': C.edge, '--signal': C.signal, '--pop2': C.pop, '--guide': hexA(C.pop, 0.16),
    '--hero1': shade(bg, 0.1), '--hero2': bg, '--key1': hexA(C.edge, 0.42), '--key2': shade(C.panel, -0.1), '--tab': hexA(C.panel, 0.88), '--name-shadow': hexA(bg, 0.9)
  };
  V['--on-signal'] = contrast(C.signal, '#000') > contrast(C.signal, '#fff') ? '#0a0a0a' : '#ffffff';
  const keys = ['macro', 'shape', 'resonator', 'modal', 'orbit', 'flux', 'prism', 'drift', 'cipher', 'crate', 'ambient', 'chop', 'tape'], acc = {};
  keys.forEach((k, i) => { acc[k] = C.accents[i % C.accents.length]; });
  return { name, sw: [bg, C.edge, C.signal], on: bg, acc, vars: V, gen: true, brand: true };
}
const BRAND_LOOKS = {
  crimson: brandLook('crimson', 'Crimson / Cobalt', { bg: '#0a1230', ink: '#ffffff', muted: '#9fb0e0', panel: '#141d46', signal: '#ff2a3a', edge: '#315dff', pop: '#ffffff', accents: ['#ff3a4a', '#3f6bff', '#ffd23f', '#ff7a90', '#5aa0ff', '#ffffff', '#ff2a3a', '#6f8cff', '#ffc14d', '#ff5c6e', '#8ab4ff', '#ffe066'] }),
  industrial: brandLook('industrial', 'Industrial Yellow', { bg: '#15130b', ink: '#fdf6e3', muted: '#cdbf96', panel: '#211c10', signal: '#ffcf1a', edge: '#ff8a00', pop: '#fdf6e3', accents: ['#ffcf1a', '#ff8a00', '#ffe066', '#f4d35e', '#ffb347', '#fff0c0', '#ffd700', '#ff9e1a', '#ffe9a6', '#ffbf40', '#ffcf5a', '#e8c66a'] }),
  electric: brandLook('electric', 'Electric Blue', { bg: '#05102e', ink: '#ffffff', muted: '#9fc4f0', panel: '#0e1d46', signal: '#22e0ff', edge: '#2b6bff', pop: '#ffffff', accents: ['#22e0ff', '#2b6bff', '#6fe8ff', '#4f9bff', '#9fd4ff', '#ffffff', '#18c4ff', '#3f7fff', '#7fe0ff', '#5aa0ff', '#aee4ff', '#2bd0ff'] }),
  tactical: brandLook('tactical', 'Tactical Green', { bg: '#0d140c', ink: '#eef3e0', muted: '#a8bf96', panel: '#17200f', signal: '#a6e04f', edge: '#3a8f3e', pop: '#d9e0b0', accents: ['#a6e04f', '#4f9d42', '#d2d96a', '#8fc24f', '#6faa3a', '#e4ecc0', '#b8e05a', '#5aa846', '#cdd97a', '#9fd14f', '#7fb84a', '#e0e8a0'] }),
  violet: brandLook('violet', 'Violet Energy', { bg: '#130a24', ink: '#ffffff', muted: '#c0a8e8', panel: '#1e1038', signal: '#ff3df0', edge: '#7a3df0', pop: '#e0c6ff', accents: ['#ff3df0', '#8a4fff', '#c86fff', '#ff6fe0', '#9f6aff', '#ffffff', '#ff2ae0', '#7a4ff0', '#d08aff', '#ff5cf0', '#b08aff', '#f0c6ff'] }),
  retro: brandLook('retro', 'Retro Mech', { bg: '#0e1526', ink: '#f4e9d0', muted: '#c2b79a', panel: '#16213c', signal: '#ff7a1a', edge: '#c8302a', pop: '#f4e9d0', accents: ['#ff7a1a', '#c8302a', '#ffd9a0', '#ff5a3a', '#e8762a', '#f4e9d0', '#ff8a2a', '#d8402a', '#ffc27a', '#ff6a3a', '#e8a05a', '#ffe0b0'] })
};
Object.assign(LOOKS, BRAND_LOOKS);
let keptLooks = [];
try { keptLooks = JSON.parse(localStorage.getItem('rig-looks') || '[]').filter((n) => Number.isFinite(n)).slice(0, 8); } catch (e) { keptLooks = []; }
keptLooks.forEach((s) => { try { LOOKS['g' + s] = genLook(s); } catch (e) { diagPush('look', 'could not rebuild kept look ' + s + ': ' + e.message); } });
let look = 'ink';
try { let saved = localStorage.getItem('rig-look'); if (!localStorage.getItem('rig-look-v2')) { if (saved === 'tide') saved = 'ink'; localStorage.setItem('rig-look-v2', '1'); } if (saved && /^g\d+$/.test(saved) && !LOOKS[saved]) LOOKS[saved] = genLook(+saved.slice(1)); if (saved && LOOKS[saved]) look = saved; } catch (e) {}
const T = {};
function readTokens() {
  const cs = getComputedStyle(document.documentElement), g = (n) => cs.getPropertyValue(n).trim();
  Object.assign(T, { ink: g('--ink'), muted: g('--muted'), dim: g('--dim'), guide: g('--guide'), pop2: g('--pop2'), signal: g('--signal'), edge: g('--edge'),
    well: g('--well'), hero1: g('--hero1'), hero2: g('--hero2'), bg: g('--bg'), light: !!LOOKS[look].light });
  T.blend = T.light ? 'source-over' : 'lighter';
}
function applyLook(name, animate) {
  look = LOOKS[name] ? name : 'tide';
  const L = LOOKS[look], root = document.documentElement;
  root.dataset.look = L.gen ? (L.light ? 'genlight' : 'gen') : look;
  GEN_VARS.forEach((v) => root.style.removeProperty(v));
  if (L.vars) Object.entries(L.vars).forEach(([k, v]) => root.style.setProperty(k, v));
  root.style.colorScheme = L.light ? 'light' : 'dark';
  root.style.setProperty('--on-accent', L.on);
  for (const I of INSTRUMENTS) I.accent = L.acc[I.key] || LOOKS.ink.acc[I.key] || I.accent;
  try { localStorage.setItem('rig-look', look); } catch (e) {}
  readTokens();
  if (animate) { const w = $('wipe'); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); toast(L.name + (L.gen ? ' · generated look' : ' look')); }
  renderLooks();
  if (current) renderAll();
}
function mutateLook() {
  const seed = freshSeed() % 1000000000, key = 'g' + seed;
  LOOKS[key] = genLook(seed);
  // keep only the three most recent unkept generated looks
  Object.keys(LOOKS).filter((k) => LOOKS[k].gen && !keptLooks.includes(LOOKS[k].seed) && k !== key).slice(0, -2).forEach((k) => { if (k !== look) delete LOOKS[k]; });
  applyLook(key, true);
  if (typeof rumble === 'function') rumble(90, 0.5);
}
function keepLook() {
  const L = LOOKS[look]; if (!L || !L.gen) return;
  if (!keptLooks.includes(L.seed)) { keptLooks.unshift(L.seed); keptLooks = keptLooks.slice(0, 8); }
  try { localStorage.setItem('rig-looks', JSON.stringify(keptLooks)); } catch (e) {}
  toast('Kept ' + L.name); renderLooks();
}
function forgetLook(k) {
  const L = LOOKS[k]; if (!L || !L.gen) return;
  keptLooks = keptLooks.filter((s) => s !== L.seed);
  try { localStorage.setItem('rig-looks', JSON.stringify(keptLooks)); } catch (e) {}
  if (k !== look) delete LOOKS[k];
  renderLooks();
}
function renderLooks() {
  document.querySelectorAll('.looks').forEach((box) => {
    box.querySelectorAll('.look, .lookbtn').forEach((b) => b.remove());
    Object.entries(LOOKS).forEach(([k, L]) => {
      if (L.gen && !L.brand && !keptLooks.includes(L.seed) && k !== look) return;
      const b = document.createElement('button'); b.className = 'look' + (L.gen && !L.brand ? ' gen' : '') + (L.brand ? ' brand' : '');
      b.title = L.name + (L.gen ? ' (generated' + (keptLooks.includes(L.seed) ? ', kept · right-click to forget' : '') + ')' : '') + ' look';
      b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', String(k === look));
      b.style.setProperty('--a', L.sw[0]); b.style.setProperty('--b', L.sw[1]); b.style.setProperty('--c', L.sw[2]);
      b.addEventListener('click', () => applyLook(k, true));
      if (L.gen) b.addEventListener('contextmenu', (e) => { e.preventDefault(); forgetLook(k); });
      box.appendChild(b);
    });
    const m = document.createElement('button'); m.className = 'lookbtn mutate'; m.innerHTML = '<span aria-hidden="true">✦</span> Mutate look';
    m.title = 'Make a brand-new colour scheme'; m.addEventListener('click', mutateLook); box.appendChild(m);
    const L = LOOKS[look];
    if (L.gen && !keptLooks.includes(L.seed)) { const k = document.createElement('button'); k.className = 'lookbtn'; k.textContent = 'Keep'; k.title = 'Keep ' + L.name + ' as a swatch'; k.addEventListener('click', keepLook); box.appendChild(k); }
  });
}
function cycleLook() { const ks = Object.keys(LOOKS).filter((k) => !LOOKS[k].gen || keptLooks.includes(LOOKS[k].seed) || k === look); applyLook(ks[(ks.indexOf(look) + 1) % ks.length], true); }
// controller rumble on big moments (Generate, a new look); silently does nothing where unsupported
function rumble(ms, strength) {
  try { const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find((g) => g && g.connected); const va = gp && gp.vibrationActuator; if (va && va.playEffect) va.playEffect('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength * 0.6 }); } catch (e) {}
}
const byKey = (k) => INSTRUMENTS.find((x) => x.key === k);

// ================================================================ playing notes
const held = new Map();
let lastFreq = {};
function voiceLimit(I) { return I.voiceModes[state[I.key].mode][1]; }
async function noteOn(idx, vel = 0.8) {
  if (held.has(idx)) return;
  setKeyDown(idx, true);
  held.set(idx, null);
  noteHook(idx, vel);
  jamGrade(idx);
  partNoteOn(idx, vel); if (typeof igNote === 'function') igNote(); sqs.lastIdx = idx;
  const E = await ensureAudio();
  if (!held.has(idx)) return;
  const I = current, s = state[I.key], P = params(I), B = E.buses[I.key];
  E.updateBus(I);
  triggerFilterEnv(E, B, s.env, P); // arm the per-note filter sweep when ADSR mode is set
  const limit = voiceLimit(I);
  while (B.voices.length >= limit) { const old = B.voices.shift(); old.v.kill(); }
  let voice;
  if (I.kind === 'tape') {
    voice = tapeVoice(E, idx, vel) || { stop() {}, kill() {} };
  } else if (I.kind === 'crate') {
    if (!bank.crate) loadCrateKit();
    const P2 = params(I);
    voice = crateVoice(E, B, idx, vel, P2, (Math.random() * 2 - 1) * (P2.width || 0) * 0.7) || { stop() {}, kill() {} };
  } else if (I.kind === 'chop') {
    chopBrush(idx);
    const h = playSlice(E, idx, E.ctx.currentTime + 0.005, { pitch: P.pitch, rev: false, gate: 1, gain: 0.5 + vel * 0.5, pan: 0 });
    voice = { stop() {}, kill() { if (h) { h.g.gain.cancelScheduledValues(E.ctx.currentTime); h.g.gain.setTargetAtTime(0, E.ctx.currentTime, 0.01); } } };
  } else {
    const midi = noteMidi(I, idx) + Math.round(P.pitch || 0);
    const f = midiFreq(midi) * Math.pow(2, (P.fine || 0) / 1200);
    const modeName = I.voiceModes[s.mode][0];
    const glideFrom = (limit === 1 && lastFreq[I.key]) ? lastFreq[I.key] : null;
    lastFreq[I.key] = f;
    const pan = () => (Math.random() * 2 - 1) * (P.width === undefined ? 0.4 : P.width) * 0.7;
    const one = (fr, p) => {
      switch (I.key) {
        case 'macro': return macroVoice(E, B, fr, vel, P, s.model, p, glideFrom);
        case 'shape': return shapeVoice(E, B, fr, vel, P, s.model, p, glideFrom);
        case 'resonator': return resonatorVoice(E, B, fr, vel, P, s.model, p);
        case 'flux': return fluxVoice(E, B, fr, vel, P, s.model, p, glideFrom);
        case 'prism': return prismVoice(E, B, fr, vel, P, s.model, p, glideFrom);
        case 'drift': return driftVoice(E, B, fr, vel, P, s.model, p, glideFrom);
        case 'cipher': return cipherVoice(E, B, fr, vel, P, s.model, p, glideFrom);
        case 'ambient': return ambientVoice(E, B, fr, vel, P, s.mode, p);
        case 'orbit': return orbitVoice(E, B, fr, vel, P, s.model, p);
        default: return modalVoice(E, B, fr, vel, P, p);
      }
    };
    if (modeName === 'Unison') {
      const sp = Math.max(4, P.spread || 0), list = [-1, 0, 1].map((d) => one(f * Math.pow(2, d * sp / 1200), d * 0.6));
      voice = { stop: (t) => list.forEach((x) => x.stop(t)), kill: () => list.forEach((x) => x.kill()) };
    } else voice = one(f, pan());
  }
  const entry = { v: voice, idx };
  B.voices.push(entry);
  held.set(idx, entry);
  updateCount();
}
function noteOff(idx) {
  if (!held.has(idx)) return;
  const entry = held.get(idx);
  held.delete(idx);
  partNoteOff(idx);
  setKeyDown(idx, false);
  if (entry && engine) {
    entry.v.stop(engine.ctx.currentTime);
    for (const B of Object.values(engine.buses)) { const i = B.voices.indexOf(entry); if (i >= 0) B.voices.splice(i, 1); }
    if (!held.size) { const I = current, B = engine.buses[I.key]; if (B) releaseFilterEnv(engine, B, state[I.key].env, params(I)); } // last note up → close the filter
  }
  updateCount();
}
function allOff() { for (const idx of [...held.keys()]) noteOff(idx); }
function noteMidi(I, idx) {
  const sc = state[I.key].scale, steps = SCALES[sc.mode], n = steps.length;
  return 12 * (sc.oct + 1) + sc.root + steps[idx % n] + 12 * Math.floor(idx / n);
}
function scaleMidi(I, deg, octOff) {
  const sc = state[I.key].scale, steps = SCALES[sc.mode], n = steps.length, o = Math.floor(deg / n), d = ((deg % n) + n) % n;
  return 12 * (sc.oct + 1 + octOff) + sc.root + steps[d] + 12 * o;
}
function updateCount() {
  if (current.kind) return;
  const n = held.size;
  $('heroCount').innerHTML = '<em>' + n + '</em> ' + (n === 1 ? 'note' : 'notes');
}
function ambientVoice(E, B, f, vel, P, mode, pan) {
  const M = MOODS[state.ambient.model] || MOODS[0];
  if (mode === 1) {
    return oscVoice(E, B, { freq: f * 2, pan, attack: 0.002, decay: 2.6, sustain: 0, release: 2.5, peak: 0.16 * vel, build: (H) => {
      const sum = H.gain(1);
      [[1, 1], [2.76, 0.35], [5.4, 0.15]].forEach(([m, a]) => { const o = H.osc('sine', m), g = H.gain(a); o.connect(g); g.connect(sum); });
      return sum;
    } });
  }
  const swell = mode === 2;
  return oscVoice(E, B, { freq: f, pan, attack: swell ? 2.2 : 0.6, decay: 1, sustain: 0.85, release: swell ? 4 : 2.5, peak: (swell ? 0.09 : 0.11) * vel, drift: 8, build: (H) => {
    const lp = H.filter('lowpass', 400 + P.bright * 3000, 0.5);
    const a = H.osc(swell ? 'sawtooth' : M.pw, 1), b = H.osc('triangle', 1.003), c = H.osc('sine', 0.5);
    const ga = H.gain(swell || M.pw === 'sawtooth' ? 0.3 : 0.5); a.connect(ga); ga.connect(lp); b.connect(lp);
    const gc = H.gain(0.4); c.connect(gc); gc.connect(lp);
    return lp;
  } });
}

