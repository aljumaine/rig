'use strict';
// Rig preview: studio (project, tracks, shared clock, mixer)
// A project holds up to 16 tracks. Each track is one engine with its own settings and its own channel
// (instrument bus → fader → pan → master). The screens edit whichever track is selected.

const MAX_TRACKS = 16;
const KIND_NAMES = { macro: 'Pads', shape: 'Grit', resonator: 'Strings', modal: 'Bowed', orbit: 'Orbit', flux: 'Shimmer', prism: 'Chrome', drift: 'Velvet', crate: 'Kit', ambient: 'Fog bed', chop: 'Break', tape: 'Tape' };
const SINGLE = new Set(['ambient', 'chop', 'tape']); // one each for now: their engines run in the background
const project = { name: 'Untitled song', tracks: [], nextId: 1, master: 0.8, view: 'track', active: {} };
let currentTrack = null;

function newTrack(kind, st, name) {
  const I = INSTRUMENTS.find((x) => x.key === kind);
  return { id: 't' + project.nextId++, kind, name: name || KIND_NAMES[kind] || I.name, st: st || makeState(I), vol: 0.8, pan: 0, mute: false, solo: false };
}
for (const I of INSTRUMENTS) project.tracks.push(newTrack(I.key, state[I.key]));
currentTrack = project.tracks[0];
for (const tr of project.tracks) project.active[tr.kind] = tr.id;

const trackById = (id) => project.tracks.find((t) => t.id === id) || null;
const tracksOf = (kind) => project.tracks.filter((t) => t.kind === kind);
function activeTrack(kind) { return trackById(project.active[kind]) || tracksOf(kind)[0] || null; }

// The rest of the app talks to `state[kind]` and `engine.buses[kind]`; point both at the active track of each kind.
function bindBuses(E = engine) {
  for (const I of INSTRUMENTS) {
    const tr = activeTrack(I.key);
    if (!tr) continue;
    state[I.key] = tr.st;
    if (E && E.tbus && E.tbus[tr.id]) E.buses[I.key] = E.tbus[tr.id];
  }
}
function selectTrack(tr) {
  project.view = 'track';
  project.active[tr.kind] = tr.id;
  currentTrack = tr;
  bindBuses();
}

// ---------------- shared clock
const clock = { bpm: 100, playing: false, t0: 0, metro: false, nextClick: 0, clickN: 0 };
function clockBeat() { return clock.playing && engine ? Math.max(0, (engine.ctx.currentTime - clock.t0) * clock.bpm / 60) : 0; }
function setBpm(b) {
  b = Math.max(60, Math.min(180, Math.round(b)));
  if (clock.playing && engine) { const beat = clockBeat(); clock.t0 = engine.ctx.currentTime - beat * 60 / b; clock.nextClick = clock.t0 + Math.ceil(beat) * 60 / b; }
  clock.bpm = b;
  syncTempoKnobs();
  const bi = $('bpmIn'); if (bi && document.activeElement !== bi) bi.value = String(b);
  const gb = $('gBpm'); if (gb) gb.textContent = b + ' BPM';
}
function syncTempoKnobs() {
  for (const tr of project.tracks) { const I = INSTRUMENTS.find((x) => x.key === tr.kind); const k = knobDef(I, 'tempo'); if (k) tr.st.v.tempo = clamp01((clock.bpm - k.min) / (k.max - k.min)); }
  if (current && knobEls.tempo) syncKnob('tempo');
}
function transportPlay() {
  return ensureAudio().then((E) => {
    const t0 = E.ctx.currentTime + 0.08;
    Object.assign(clock, { playing: true, t0, nextClick: t0, clickN: 0 });
    const chopT = activeTrack('chop');
    if (chopT && chopSlices.length && state.chop.song) { seq.on = true; seq.step = 0; seq.bar = 0; seq.next = t0; seq.marks = []; }
    if (activeTrack('tape') && tape.clips.length) { tape.playing = false; tapePlay(0, t0); }
    bloomStart(t0);
    const amb = activeTrack('ambient'); if (amb && !amb.mute && !scene.on) sceneStart();
    if (chopT && chopSlices.length && !seq.on) { if (!state.chop.song) state.chop.song = genSong(1000); seq.on = true; seq.step = 0; seq.bar = 0; seq.next = t0; seq.marks = []; }
    renderTransport();
    if (current.kind === 'chop' || current.kind === 'tape') renderVoice();
  });
}
function transportStop() {
  clock.playing = false;
  if (listenId) { listenId = null; applyMix(); }
  if (seq.on) songStop();
  if (tape.playing) { tapeStop(); tape.ph = 0; }
  if (scene.on) sceneStop(1.2);
  renderTransport();
  if (project.view === 'track' && current.kind) renderVoice();
}
function tickClock(E, now, horizon) {
  if (!clock.playing || !clock.metro) return;
  while (clock.nextClick < now + horizon) {
    const t = Math.max(now, clock.nextClick), down = clock.clickN % 4 === 0;
    const o = E.ctx.createOscillator(), g = E.ctx.createGain();
    o.frequency.value = down ? 1760 : 1320;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(down ? 0.25 : 0.14, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g); g.connect(E.limiter); o.start(t); o.stop(t + 0.06);
    o.onended = () => { try { o.disconnect(); g.disconnect(); } catch (e) {} };
    clock.clickN++; clock.nextClick += 60 / clock.bpm;
  }
}
function posText() { const b = clockBeat(); return (Math.floor(b / 4) + 1) + '.' + (Math.floor(b % 4) + 1) + '.' + (Math.floor((b % 1) * 4) + 1); }
function renderTransport() {
  const on = isPlayingAny();
  const g = $('gPlay'); if (g) { g.classList.toggle('on', on); g.setAttribute('aria-label', on ? 'Stop all tracks' : 'Play all tracks'); }
  if (!on) { const gp = $('gPos'); if (gp) gp.textContent = '1.1.1'; const pb = $('posBig'); if (pb) pb.textContent = '1.1.1'; }
  const m = $('mPlay'); if (m) { m.classList.toggle('on', on); m.innerHTML = '<span class="ic"></span>' + (on ? 'Stop' : 'Play all'); }
  renderRecState();
  document.querySelectorAll('.hplay').forEach((b) => { const me = on && listenId === b.dataset.play; b.classList.toggle('on', me); b.setAttribute('aria-label', (me ? 'Stop ' : 'Play only ') + b.dataset.name); });
  const ha = document.querySelector('.hplayall'); if (ha) { ha.classList.toggle('on', on && !listenId); ha.lastChild.textContent = on && !listenId ? 'Stop' : 'Play all'; }
}
// ---------------- play one track, record from anywhere
let listenId = null;
function listenTrack(id) {
  if (clock.playing && listenId === id) { transportStop(); return; }
  listenId = id; applyMix();
  const tr = trackById(id);
  if (tr && tr.kind === 'ambient' && typeof scene !== 'undefined' && !scene.on) sceneStart();
  if (!clock.playing) transportPlay().then(() => { applyMix(); renderTransport(); }); else renderTransport();
}
function isPlayingAny() { return clock.playing || scene.on || seq.on || tape.playing; }
// the one Play button: every Play on every screen calls this
function playToggle() { if (isPlayingAny()) { transportStop(); if (scene.on) sceneStop(1.2); if (seq.on) songStop(); if (tape.playing) tapeStop(); renderTransport(); return Promise.resolve(); } listenId = null; applyMix(); return transportPlay().then(() => { renderTransport(); if (project.view === 'track' && current.kind) renderVoice(); if (project.view === 'bloom') renderScreen(); }); }
function playAll() { if (clock.playing && !listenId) return transportStop(); listenId = null; applyMix(); if (!clock.playing) transportPlay(); else renderTransport(); }
function isRecording() { return (typeof partRT !== 'undefined' && partRT.rec) || (typeof tape !== 'undefined' && tape.rec); }
function renderRecState() { document.body.classList.toggle('recording', isRecording()); const r = $('gRec'); if (r) { const on = isRecording(); r.classList.toggle('on', on); r.setAttribute('aria-label', on ? 'Stop recording' : 'Record over the current track'); } }
function recTrack(id) {
  if (isRecording()) { if (partRT.rec) partRecStop(); else tapeRecStop(); renderRecState(); return; }
  const tr = id ? trackById(id) : currentTrack;
  if (!tr) return toast('Add a track first');
  if (!id && partCanRec()) { partRecStart(); renderRecState(); return; }
  if (PART_KINDS.has(tr.kind)) {
    if (project.view !== 'track' || currentTrack !== tr) select(tr.id);
    setTimeout(() => { if (partCanRec()) partRecStart(); renderRecState(); }, 60);
  } else if (tr.kind === 'tape') {
    if (project.view !== 'track' || currentTrack !== tr) select(tr.id);
    setTimeout(() => { tapeRecord(); renderRecState(); }, 60);
  } else toast(byKey(tr.kind).name + ' plays itself. Pick a synth or Tape track to record');
}

// ---------------- mixer
const volGain = (v) => v <= 0.001 ? 0 : v * v * 1.5625; // 0.8 on the fader is 0 dB
const volDb = (v) => { const g = volGain(v); return g <= 0 ? '−∞' : (20 * Math.log10(g) >= 0 ? '+' : '') + (20 * Math.log10(g)).toFixed(1); };
function applyMix() {
  if (!engine) return;
  const t = engine.ctx.currentTime, anySolo = project.tracks.some((x) => x.solo);
  for (const tr of project.tracks) {
    const B = engine.tbus[tr.id]; if (!B) continue;
    const audible = !tr.mute && !tr.arrMute && (!anySolo || tr.solo) && (!listenId || tr.id === listenId);
    B.chan.gain.setTargetAtTime(audible ? volGain(tr.vol) : 0, t, 0.015);
    B.pan.pan.setTargetAtTime(tr.pan, t, 0.015);
    if (B.space !== (tr.verb || 'plate')) engine.setSpace(B, tr.verb || 'plate');
    if (B.mlp) { const f = tr.filter || 0; B.mlp.frequency.setTargetAtTime(f < 0 ? 18000 * Math.pow(2, f * 6.5) : 18000, t, 0.02); B.mhp.frequency.setTargetAtTime(f > 0 ? 25 * Math.pow(2, f * 7.5) : 25, t, 0.02); }
    if (B.send) B.send.gain.setTargetAtTime(mixSend(tr), t, 0.03); // the Mix "Space" send amount
  }
  engine.master.gain.setTargetAtTime(volGain(project.master) * 0.8, t, 0.02);
}
// per-track reverb send: the instrument's own space knob plus the Mix strip's Space-send amount
function mixSend(tr) {
  let base = 0; try { base = (params(byKey(tr.kind)).space || 0) * 0.7; } catch (e) {}
  return Math.min(1.3, base + (tr.echo || 0) * 0.9);
}
// per-track insert FX: rebuild the chain on structural change, re-tune params without a rebuild
function rebuildTrackFx(tr) { if (engine && engine.tbus[tr.id]) buildFxChain(engine.ctx, engine.tbus[tr.id], tr.fx || []); }
function tuneTrackFx(tr) {
  if (!engine) return; const B = engine.tbus[tr.id]; if (!B || !B.fxMods) return;
  (tr.fx || []).filter((f) => f && f.on !== false && FX_DEFS[f.type]).forEach((f, i) => { if (B.fxMods[i]) B.fxMods[i].set(f.p || {}); });
}
function rebuildAllFx() { if (engine) project.tracks.forEach(rebuildTrackFx); }
// modulation envelope: (re)start or stop the cycling modulator for an instrument's active bus / every bus
function applyEnv(I) { if (engine) setCycling(engine, engine.buses[I.key], state[I.key] && state[I.key].env, params(I)); }
function applyEnvAll() { if (engine) for (const t of project.tracks) setCycling(engine, engine.tbus[t.id], state[t.kind] && state[t.kind].env, params(byKey(t.kind))); }
// ---------------- FX panel: add, remove, reorder, toggle and tune per-track insert effects ----------------
const FX_PNAME = { time: 'Time', feedback: 'Feedback', tone: 'Tone', mix: 'Mix', rate: 'Rate', depth: 'Depth', drive: 'Drive', low: 'Low', mid: 'Mid', high: 'High', threshold: 'Thresh', ratio: 'Ratio', attack: 'Attack', release: 'Release' };
function fxFmt(v, unit) {
  v = +v;
  if (unit === 's') return v < 1 ? Math.round(v * 1000) + ' ms' : v.toFixed(2) + ' s';
  if (unit === 'Hz') return v >= 1000 ? (v / 1000).toFixed(1) + ' kHz' : Math.round(v) + ' Hz';
  if (unit === 'dB') return (v > 0 ? '+' : '') + v.toFixed(1) + ' dB';
  if (unit === ':1') return v.toFixed(1) + ':1';
  return Math.round(v * 100) + '%';
}
function openFxPanel(tr) {
  tr.fx = tr.fx || [];
  const draw = (focusSel) => {
    const fx = tr.fx, m = $('modal');
    let h = '<h2 class="fxh">Effects · ' + esc(tr.name) + '</h2><p class="fxsub">Insert chain — the signal runs top to bottom, after the voice and before reverb.</p><div class="fxlist">';
    if (!fx.length) h += '<p class="fxempty">No effects yet. Add one below.</p>';
    fx.forEach((f, i) => {
      const D = FX_DEFS[f.type]; if (!D) return;
      h += '<div class="fxmod' + (f.on === false ? ' off' : '') + '"><div class="fxbar">'
        + '<button class="ms fxtog" data-fi="' + i + '" aria-pressed="' + (f.on !== false) + '" aria-label="' + (f.on !== false ? 'Bypass ' : 'Enable ') + D.name + '">' + (f.on !== false ? 'On' : 'Off') + '</button>'
        + '<strong>' + D.name + '</strong><span class="fxsp"></span>'
        + '<button class="ms fxmv fxup" data-fi="' + i + '" aria-label="Move ' + D.name + ' up"' + (i === 0 ? ' disabled' : '') + '>▲</button>'
        + '<button class="ms fxmv fxdn" data-fi="' + i + '" aria-label="Move ' + D.name + ' down"' + (i === fx.length - 1 ? ' disabled' : '') + '>▼</button>'
        + '<button class="ms fxdel" data-fi="' + i + '" aria-label="Remove ' + D.name + '">✕</button></div><div class="fxparams">';
      for (const k in D.p) {
        const def = D.p[k], val = (f.p && f.p[k] != null) ? f.p[k] : def[2], step = (def[1] - def[0]) / 240;
        h += '<label class="fxp"><span>' + (FX_PNAME[k] || k) + '</span>'
          + '<input type="range" data-fi="' + i + '" data-pk="' + k + '" min="' + def[0] + '" max="' + def[1] + '" step="' + step + '" value="' + val + '" aria-label="' + D.name + ' ' + (FX_PNAME[k] || k) + '">'
          + '<output>' + fxFmt(val, def[3]) + '</output></label>';
      }
      h += '</div></div>';
    });
    h += '</div><div class="fxadd"><span>Add</span>';
    FX_ORDER.forEach((t) => { h += '<button class="ms fxaddb" data-add="' + t + '"' + (fx.length >= 6 ? ' disabled' : '') + '>' + FX_DEFS[t].name + '</button>'; });
    h += '</div><div class="row end"><button class="btn primary" data-fxclose>Done</button></div>';
    m.className = 'modal fxpanel'; m.innerHTML = '<div class="mcard" role="dialog" aria-modal="true" aria-label="Track effects">' + h + '</div>'; m.hidden = false;
    // wire
    m.querySelectorAll('.fxtog').forEach((b) => b.addEventListener('click', () => { const i = +b.dataset.fi; tr.fx[i].on = tr.fx[i].on === false; rebuildTrackFx(tr); sfx('tab'); draw('.fxtog[data-fi="' + i + '"]'); }));
    m.querySelectorAll('.fxup').forEach((b) => b.addEventListener('click', () => { const i = +b.dataset.fi, a = tr.fx; if (i > 0) { const x = a[i]; a[i] = a[i - 1]; a[i - 1] = x; rebuildTrackFx(tr); sfx('tab'); draw('.fxup[data-fi="' + (i - 1) + '"]'); } }));
    m.querySelectorAll('.fxdn').forEach((b) => b.addEventListener('click', () => { const i = +b.dataset.fi, a = tr.fx; if (i < a.length - 1) { const x = a[i]; a[i] = a[i + 1]; a[i + 1] = x; rebuildTrackFx(tr); sfx('tab'); draw('.fxdn[data-fi="' + (i + 1) + '"]'); } }));
    m.querySelectorAll('.fxdel').forEach((b) => b.addEventListener('click', () => { const i = +b.dataset.fi; tr.fx.splice(i, 1); rebuildTrackFx(tr); sfx('back'); draw(tr.fx.length ? '.fxmod .fxtog' : '.fxaddb'); }));
    m.querySelectorAll('.fxaddb').forEach((b) => b.addEventListener('click', () => { if (tr.fx.length >= 6) return toast('Six effects per track'); tr.fx.push({ type: b.dataset.add, on: true, p: fxDefaults(b.dataset.add) }); rebuildTrackFx(tr); sfx('add'); draw('.fxmod:last-child .fxtog'); }));
    m.querySelectorAll('.fxparams input').forEach((r) => {
      const i = +r.dataset.fi, k = r.dataset.pk, unit = FX_DEFS[tr.fx[i].type].p[k][3], o = r.nextElementSibling;
      r.addEventListener('input', () => { if (!tr.fx[i].p) tr.fx[i].p = {}; tr.fx[i].p[k] = +r.value; if (o) o.textContent = fxFmt(+r.value, unit); tuneTrackFx(tr); });
      r.addEventListener('dblclick', () => { const dv = FX_DEFS[tr.fx[i].type].p[k][2]; tr.fx[i].p[k] = dv; r.value = dv; if (o) o.textContent = fxFmt(dv, unit); tuneTrackFx(tr); });
    });
    const dn = m.querySelector('[data-fxclose]'); if (dn) dn.addEventListener('click', () => { closeModal(); renderMixer(); });
    const f = (focusSel && m.querySelector(focusSel)) || m.querySelector('.fxtog') || m.querySelector('.fxaddb'); if (f) f.focus();
  };
  modalBack = null; draw();
}
function addTrack(kind) {
  if (project.tracks.length >= MAX_TRACKS) return toast('16 tracks is the limit');
  if (SINGLE.has(kind) && tracksOf(kind).length) return toast('One ' + byKey(kind).name + ' track for now');
  if (kind === 'chop' && !bank.chop) loadDemoChop();
  if (kind === 'crate' && !bank.crate) loadCrateKit();
  const tr = newTrack(kind, null, KIND_NAMES[kind] + ' ' + (tracksOf(kind).length + 1));
  if (kind === 'chop' && !tr.st.song) { tr.st.song = genSong(1000); if (!bank.chop) loadDemoChop(); }
  project.tracks.push(tr);
  if (engine) { engine.makeBus(byKey(kind), tr.id); rebuildTrackFx(tr); applyMix(); }
  closeAddMenu();
  select(tr.id);
  toast('Added ' + tr.name);
}
// a random playable instrument (the full melodic library, never Tape), avoiding recent repeats
let genInstHist = [];
function randomKind(avoid) {
  const pool = [...PART_KINDS].filter((k) => k !== avoid && !genInstHist.includes(k));
  const pick = (pool.length ? pool : [...PART_KINDS].filter((k) => k !== avoid))[Math.floor(Math.random() * (pool.length ? pool.length : PART_KINDS.size - 1))];
  genInstHist.push(pick); if (genInstHist.length > 4) genInstHist.shift();
  return pick;
}
// swap a track to a different instrument in place (keeps any recorded part, which plays on the new voice)
function swapTrackKind(tr, kind) {
  if (!PART_KINDS.has(kind) || tr.kind === kind) return false;
  if (kind === 'crate' && !bank.crate) loadCrateKit();
  const I = byKey(kind);
  tr.kind = kind; tr.st = makeState(I); tr.name = KIND_NAMES[kind] || I.name;
  if (project.active) project.active[kind] = tr.id;
  if (engine) { engine.makeBus(I, tr.id); bindBuses(); applyMix(); }
  if (tr === currentTrack) current = I;
  return true;
}
function duplicateTrack(tr) {
  if (SINGLE.has(tr.kind)) return toast('One ' + byKey(tr.kind).name + ' track for now');
  if (project.tracks.length >= MAX_TRACKS) return toast('16 tracks is the limit');
  const d = newTrack(tr.kind, JSON.parse(JSON.stringify(tr.st)), tr.name + ' copy');
  Object.assign(d, { vol: tr.vol, pan: tr.pan });
  project.tracks.splice(project.tracks.indexOf(tr) + 1, 0, d);
  if (engine) { engine.makeBus(byKey(d.kind), d.id); applyMix(); }
  renderAll(); toast('Duplicated ' + tr.name);
}
function deleteTrack(tr) {
  if (project.tracks.length <= 1) return toast('A project needs one track');
  if (tr.kind === 'ambient') sceneStop(); if (tr.kind === 'chop') songStop(); if (tr.kind === 'tape' && tape.playing) tapeStop();
  if (engine && engine.tbus[tr.id]) engine.tbus[tr.id].chan.gain.setTargetAtTime(0, engine.ctx.currentTime, 0.02);
  const i = project.tracks.indexOf(tr);
  project.tracks.splice(i, 1);
  if (listenId === tr.id) { listenId = null; applyMix(); }
  if (typeof dnb !== 'undefined' && dnb.tracks) for (const e of Object.keys(dnb.tracks)) if (dnb.tracks[e] === tr.id) { dnb.tracks[e] = null; if (dnb.sound) delete dnb.sound[e]; }
  if (project.active[tr.kind] === tr.id) { const next = tracksOf(tr.kind)[0]; if (next) project.active[tr.kind] = next.id; else delete project.active[tr.kind]; }
  if (currentTrack === tr) currentTrack = project.tracks[Math.max(0, i - 1)];
  bindBuses(); renderAll(); toast('Deleted ' + tr.name);
}
const meterEls = [];
function renderMixer() {
  const box = $('strips'); if (!box) return;
  box.innerHTML = ''; meterEls.length = 0;
  const bi = $('bpmIn'); if (bi) bi.value = String(clock.bpm);
  const mt = $('metroBtn'); if (mt) mt.setAttribute('aria-pressed', String(clock.metro));
  project.tracks.forEach((tr) => {
    const I = byKey(tr.kind), s = el('div', 'mstrip' + (tr === currentTrack ? ' sel' : ''));
    s.style.setProperty('--c', I.accent);
    s.innerHTML = '<input class="mname" aria-label="Track name" maxlength="18"><small>' + I.name + '</small>'
      + '<div class="vf"><div class="meter2"><i></i></div><input type="range" class="vfader" min="0" max="1" step="0.01" aria-label="' + esc(tr.name) + ' volume"></div>'
      + '<output class="mdb"></output><input type="range" class="mpan" min="-1" max="1" step="0.05" aria-label="' + esc(tr.name) + ' pan">'
      + '<label class="mecho mspace"><span>Space</span><button class="ms verbb" aria-label="' + esc(tr.name) + ' reverb type: Room, Plate or Galaxy"></button></label>'
      + '<label class="mecho"><span>Send</span><input type="range" class="mechor" min="0" max="1" step="0.02" aria-label="' + esc(tr.name) + ' reverb send amount"></label>'
      + '<label class="mecho mfilt"><span>Filter</span><input type="range" class="mfiltr" min="-1" max="1" step="0.02" aria-label="' + esc(tr.name) + ' filter: left closes it down, right thins it out"></label>'
      + '<button class="ms hold" title="Hold to hear only this track">▶ Hold</button>'
      + '<div class="mbtns"><button class="ms m">M</button><button class="ms s">S</button><button class="ms fxb" aria-label="Effects for ' + esc(tr.name) + '">FX</button><button class="ms open">Edit</button><button class="ms more" aria-label="Duplicate track">⧉</button></div>'
      + '<button class="ms del" aria-label="Delete ' + esc(tr.name) + '">Delete</button>';
    const nm = s.querySelector('.mname'); nm.value = tr.name;
    nm.addEventListener('change', () => { tr.name = nm.value.trim() || KIND_NAMES[tr.kind]; renderTabs(); });
    const vf = s.querySelector('.vfader'), out = s.querySelector('.mdb');
    vf.value = String(tr.vol); out.textContent = volDb(tr.vol) + ' dB';
    vf.addEventListener('input', () => { tr.vol = +vf.value; out.textContent = volDb(tr.vol) + ' dB'; applyMix(); });
    vf.addEventListener('dblclick', () => { tr.vol = 0.8; vf.value = '0.8'; out.textContent = volDb(0.8) + ' dB'; applyMix(); });
    const pn = s.querySelector('.mpan'); pn.value = String(tr.pan);
    pn.addEventListener('input', () => { tr.pan = +pn.value; applyMix(); });
    pn.addEventListener('dblclick', () => { tr.pan = 0; pn.value = '0'; applyMix(); });
    const VERBS = ['room', 'plate', 'galaxy'], VN = { room: 'Room', plate: 'Plate', galaxy: 'Galaxy' };
    const vb = s.querySelector('.verbb'); vb.textContent = VN[tr.verb] || 'Plate';
    vb.addEventListener('click', () => { tr.verb = VERBS[(VERBS.indexOf(tr.verb || 'plate') + 1) % 3]; vb.textContent = VN[tr.verb]; applyMix(); sfx('tab'); });
    const ec = s.querySelector('.mechor'); ec.value = String(tr.echo || 0);
    ec.addEventListener('input', () => { tr.echo = +ec.value; applyMix(); });
    ec.addEventListener('dblclick', () => { tr.echo = 0; ec.value = '0'; applyMix(); });
    const fl = s.querySelector('.mfiltr'); fl.value = String(tr.filter || 0);
    fl.addEventListener('input', () => { tr.filter = +fl.value; applyMix(); });
    fl.addEventListener('dblclick', () => { tr.filter = 0; fl.value = '0'; applyMix(); });
    // hold the button, hear just this track; let go and the mix comes back exactly as it was
    const hd = s.querySelector('.hold'); let held = null;
    const holdStart = async (ev) => {
      if (ev) ev.preventDefault(); if (held) return;
      held = { solos: project.tracks.map((x) => x.solo), started: !isPlayingAny() };
      hd.classList.add('on');
      project.tracks.forEach((x) => { x.solo = x === tr; }); applyMix();
      if (held.started) { await ensureAudio(); if (held) transportPlay(); }
    };
    const holdEnd = () => { if (!held) return; project.tracks.forEach((x, i) => { x.solo = held.solos[i]; }); if (held.started) transportStop(); held = null; hd.classList.remove('on'); applyMix(); };
    hd.addEventListener('pointerdown', holdStart); hd.addEventListener('pointerup', holdEnd); hd.addEventListener('pointercancel', holdEnd); hd.addEventListener('pointerleave', holdEnd);
    hd.addEventListener('keydown', (ev) => { if ((ev.key === ' ' || ev.key === 'Enter') && !ev.repeat) { ev.preventDefault(); holdStart(ev); } });
    hd.addEventListener('keyup', (ev) => { if (ev.key === ' ' || ev.key === 'Enter') holdEnd(); });
    hd.addEventListener('blur', holdEnd);
    const m = s.querySelector('.m'), so = s.querySelector('.s');
    m.setAttribute('aria-pressed', String(tr.mute)); so.setAttribute('aria-pressed', String(tr.solo));
    m.setAttribute('aria-label', 'Mute ' + tr.name); so.setAttribute('aria-label', 'Solo ' + tr.name);
    m.addEventListener('click', () => { tr.mute = !tr.mute; m.setAttribute('aria-pressed', String(tr.mute)); applyMix(); });
    so.addEventListener('click', () => { tr.solo = !tr.solo; so.setAttribute('aria-pressed', String(tr.solo)); applyMix(); });
    const fxb = s.querySelector('.fxb'); const nfx = (tr.fx || []).filter((f) => f && f.on !== false && FX_DEFS[f.type]).length;
    if (nfx) { fxb.classList.add('on'); fxb.textContent = 'FX ' + nfx; }
    fxb.addEventListener('click', () => openFxPanel(tr));
    s.querySelector('.open').addEventListener('click', () => select(tr.id));
    s.querySelector('.more').addEventListener('click', () => duplicateTrack(tr));
    s.querySelector('.del').addEventListener('click', (e) => { const b = e.currentTarget; if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Delete?'; clearTimeout(b._t); b._t = setTimeout(() => { b.classList.remove('sure'); b.textContent = 'Delete'; }, 3000); return; } deleteTrack(tr); });
    box.appendChild(s);
    meterEls.push([tr.id, s.querySelector('.meter2 i')]);
  });
  const ms = el('div', 'mstrip master');
  ms.innerHTML = '<div class="mname">Master</div><small>Out</small><div class="vf"><div class="meter2"><i></i></div><input type="range" class="vfader" min="0" max="1" step="0.01" aria-label="Master volume"></div><output class="mdb"></output>';
  const mv = ms.querySelector('.vfader'), mo = ms.querySelector('.mdb');
  mv.value = String(project.master); mo.textContent = volDb(project.master) + ' dB';
  mv.addEventListener('input', () => { project.master = +mv.value; mo.textContent = volDb(project.master) + ' dB'; applyMix(); });
  box.appendChild(ms);
  meterEls.push(['master', ms.querySelector('.meter2 i')]);
  const add = el('button', 'mstrip addstrip', '<span>+</span>Add track'); add.addEventListener('click', (e) => openAddMenu(e.currentTarget)); box.appendChild(add);
}
const mBuf = new Float32Array(512);
function updateMeters() {
  if (!engine || project.view !== 'mix') return;
  for (const [id, i] of meterEls) {
    const an = id === 'master' ? engine.masterMeter : engine.tbus[id] && engine.tbus[id].meter;
    if (!an) continue;
    an.getFloatTimeDomainData(mBuf); let p = 0; for (let k = 0; k < mBuf.length; k++) p = Math.max(p, Math.abs(mBuf[k]));
    const db = p > 0 ? 20 * Math.log10(p) : -90, h = Math.max(0, Math.min(100, (db + 48) / 48 * 100));
    i.style.height = h.toFixed(0) + '%';
  }
}
function openAddMenu(anchor) {
  const m = $('addMenu'); m.innerHTML = '';
  m.appendChild(el('div', 'amhead', 'Add a track · ' + project.tracks.length + ' of ' + MAX_TRACKS));
  for (const I of INSTRUMENTS) {
    const taken = SINGLE.has(I.key) && tracksOf(I.key).length > 0;
    const b = el('button', 'amitem', '<span class="sw" style="background:' + I.accent + '"></span><b>' + I.name + '</b><small>' + (taken ? 'one per project for now' : (SINGLE.has(I.key) ? 'one per project' : 'add as many as you like')) + '</small>');
    b.disabled = taken || project.tracks.length >= MAX_TRACKS;
    b.addEventListener('click', () => addTrack(I.key));
    m.appendChild(b);
  }
  const r = anchor.getBoundingClientRect();
  m.style.left = Math.max(8, Math.min(window.innerWidth - 300, r.left)) + 'px';
  m.style.top = (r.bottom + 6) + 'px';
  m.hidden = false;
  const first = m.querySelector('.amitem:not(:disabled)'); if (first) first.focus();
}
function closeAddMenu() { const m = $('addMenu'); if (m) m.hidden = true; }
document.addEventListener('pointerdown', (e) => { const m = $('addMenu'); if (m && !m.hidden && !m.contains(e.target) && !e.target.closest('.addtab, .addstrip')) closeAddMenu(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAddMenu(); });

// ---------------- one key for the whole project: every tonal track, Ambient and Bloom follow it
function applyProjectKey() {
  for (const tr of project.tracks) if (tr.kind !== 'chop' && tr.kind !== 'tape') { tr.st.scale.root = project.key.root; tr.st.scale.mode = project.key.mode; }
  if (typeof scene !== 'undefined' && scene.on) retuneDrone(1.5);
}
function setProjectKey(root, mode) {
  project.key = { root: ((Math.round(root) % 12) + 12) % 12, mode: SCALES[mode] ? mode : 'minor' };
  applyProjectKey();
  if (current && project.view === 'track' && current.kind !== 'chop' && current.kind !== 'tape') { renderKeys(); renderScaleSelects(); updateLabels(); }
}

// ---------------- Song settings: tempo, key, scale, master and click in one place (the BPM chip at the top)
const SS_MODES = ['minor', 'major', 'dorian', 'pentatonic'];
function openSongSettings() {
  const row = (k, label, val) => '<div class="ssrow"><span>' + label + '</span><button class="act alt" data-ss="' + k + '" data-d="-1" aria-label="' + label + ' down">−</button><b id="ss_' + k + '">' + val + '</b><button class="act alt" data-ss="' + k + '" data-d="1" aria-label="' + label + ' up">+</button></div>';
  openModal('<small class="mtag">Song settings</small><h2>' + esc(project.name) + '</h2><div class="sslist">'
    + row('bpm', 'Tempo', clock.bpm + ' BPM') + row('key', 'Key', NOTE[project.key.root]) + row('mode', 'Scale', project.key.mode) + row('master', 'Master', volDb(project.master) + ' dB')
    + '<div class="ssrow"><span>Click</span><button class="act alt" id="ssClick" aria-pressed="' + clock.metro + '">' + (clock.metro ? 'On' : 'Off') + '</button></div></div>'
    + '<div class="mbtns"><button class="act" data-close>Done</button></div>', 'song');
  const M = $('modal');
  M.querySelectorAll('[data-ss]').forEach((b) => b.addEventListener('click', () => {
    const d = +b.dataset.d, k = b.dataset.ss;
    if (k === 'bpm') setBpm(clock.bpm + d);
    if (k === 'key') { allOff(); setProjectKey((project.key.root + d + 12) % 12, project.key.mode); }
    if (k === 'mode') { allOff(); const i = SS_MODES.indexOf(project.key.mode); setProjectKey(project.key.root, SS_MODES[(Math.max(0, i) + d + SS_MODES.length) % SS_MODES.length]); }
    if (k === 'master') { project.master = Math.max(0, Math.min(1, project.master + d * 0.02)); applyMix(); }
    $('ss_bpm').textContent = clock.bpm + ' BPM'; $('ss_key').textContent = NOTE[project.key.root]; $('ss_mode').textContent = project.key.mode; $('ss_master').textContent = volDb(project.master) + ' dB';
    if (project.view !== 'track') renderScreen(); else renderAll();
  }));
  $('ssClick').addEventListener('click', (e) => { clock.metro = !clock.metro; e.currentTarget.setAttribute('aria-pressed', String(clock.metro)); e.currentTarget.textContent = clock.metro ? 'On' : 'Off'; const mt = $('metroBtn'); if (mt) mt.setAttribute('aria-pressed', String(clock.metro)); });
  const f = M.querySelector('[data-ss]'); if (f) f.focus();
}
