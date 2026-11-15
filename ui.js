'use strict';
// Rig preview: ui
const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function polar(a, r) { const t = a * Math.PI / 180; return [36 + r * Math.sin(t), 36 - r * Math.cos(t)]; }
function arc(a0, a1, r) {
  const p0 = polar(a0, r), p1 = polar(a1, r);
  return 'M ' + p0[0].toFixed(1) + ' ' + p0[1].toFixed(1) + ' A ' + r + ' ' + r + ' 0 ' + (a1 - a0 > 180 ? 1 : 0) + ' 1 ' + p1[0].toFixed(1) + ' ' + p1[1].toFixed(1);
}
const pad2 = (n) => String(n).padStart(2, '0');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function trackColors() { return [current.accent, T.pop2, T.signal, T.edge]; }

function renderTabs() {
  const tabs = $('tabs'); tabs.innerHTML = '';
  for (const tr of project.tracks) {
    if (tr !== currentTrack) continue; // only the current track; LT / RT step through the rest, Home and Mix list them all
    const I = byKey(tr.kind), b = document.createElement('button');
    const on = project.view === 'track' && tr === currentTrack;
    b.className = 'tab'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(on));
    b.style.setProperty('--c', I.accent);
    b.innerHTML = '<span class="tn">' + esc(tr.name) + '</span><span class="tk">' + I.name + ' · ' + (project.tracks.indexOf(tr) + 1) + ' of ' + project.tracks.length + '</span>';
    b.title = tr.name + ' · ' + I.name + (tr.mute ? ' · muted' : '');
    if (tr.mute) b.classList.add('muted');
    b.addEventListener('click', () => select(tr.id));
    tabs.appendChild(b);
    if (on) requestAnimationFrame(() => b.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
  }
  const add = el('button', 'tab addtab', '+'); add.setAttribute('aria-label', 'Add a track'); add.setAttribute('aria-selected', String(project.view === 'add')); add.addEventListener('click', () => select('add')); tabs.appendChild(add);
  const tx = $('tabx'); tx.innerHTML = '';
  screenRing().filter((v) => v !== 'track').forEach((v) => { const n = SCREEN_NAMES[v], b = el('button', 'tab navtab' + (v === 'mix' ? ' mixtab' : '') + (v === 'dnb' ? ' guidetab' : ''), n); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(project.view === v)); b.addEventListener('click', () => select(v)); tx.appendChild(b); });
}
function select(key) {
  sfx('select');
  if (SCREENS.includes(key)) { showScreen(key); return; }
  if (key === 'mix') {
    project.view = 'mix'; allOff(); closeAddMenu();
    if (location.hash !== '#mix') history.replaceState(null, '', '#mix');
    renderAll(); return;
  }
  let tr = trackById(key);
  if (!tr) { const k = INSTRUMENTS.find((x) => x.key === key); tr = k ? activeTrack(k.key) : null; }
  if (!tr) tr = project.tracks[0];
  const changed = tr !== currentTrack || project.view !== 'track';
  if (changed) allOff();
  selectTrack(tr);
  const I = byKey(tr.kind);
  current = I;
  if (location.hash !== '#' + tr.id) history.replaceState(null, '', '#' + tr.id);
  renderAll();
  if (changed || !select.once) {
    select.once = true;
    const app = $('app'); app.classList.remove('swap'); void app.offsetWidth; app.classList.add('swap');
    resetParticles(); plateKick(1);
  }
}
const SCREEN_NAMES = { home: 'Home', guides: 'Guides', bloom: 'Bloom', dnb: 'DnB song', song: 'Song', mix: 'Mix', export: 'Export' };
// Song stays hidden until scene launching works
function screenRing() { const r = isGuided() ? ['home', 'track', 'dnb', 'guides', 'mix', 'export'] : ['home', 'track', 'song', 'guides', 'bloom', 'mix', 'export']; return r.filter((k) => (k !== 'bloom' || isUnlocked('Bloom')) && (k !== 'guides' || !opts.hideGuides) && (k !== 'export' || !opts.hideExport)); }
// LB / RB move between screens; the track screen is one stop, showing whichever track you were on
function cycle(d) { navTick('tab'); const ring = screenRing(), v = project.view === 'track' ? 'track' : project.view, i = Math.max(0, ring.indexOf(v)), n = ring[(i + d + ring.length) % ring.length]; select(n === 'track' ? currentTrack.id : n); }
// LT / RT move between tracks
function cycleTrack(d) { navTick('tab'); const ts = project.tracks, i = project.view === 'track' ? ts.indexOf(currentTrack) : ts.indexOf(currentTrack) - d; select(ts[((i + d) % ts.length + ts.length) % ts.length].id); }

// the button hints along the bottom: only what does something on this screen
const FOOT = {
  home: [['L stick', 'Pointer'], ['D-pad', 'Move'], ['A', 'Open · hold: play all'], ['B', 'Back · hold: stop all'], ['View', 'Record'], ['LB RB', 'Screens'], ['Menu', 'Pause']],
  track: [['L stick', 'Pointer'], ['D-pad', 'Move'], ['A', 'Press/play · hold: play all'], ['B', 'Back · hold: stop all'], ['R stick', 'Adjust'], ['L3', 'View back'], ['R3', 'View next (Play / Steps / Sound)'], ['X', 'Mutate'], ['Y', 'Generate'], ['View', 'Record'], ['LB', 'Hold: presets · octave · tempo'], ['LT RT', 'Tap: tracks · hold + A: soft / hard'], ['LB RB', 'Screens'], ['Menu', 'Pause']],
  mix: [['L stick', 'Pointer'], ['D-pad', 'Move'], ['A', 'Press / grab'], ['R stick', 'Adjust'], ['B', 'Back · hold: stop all'], ['LT RT', 'Tracks'], ['LB RB', 'Screens'], ['Menu', 'Pause']],
  bloom: [['L stick', 'Pointer'], ['D-pad', 'Move'], ['A', 'Press'], ['B', 'Back · hold: stop all'], ['Y', 'New bloom'], ['R stick', 'Ring dials'], ['LB RB', 'Screens'], ['Menu', 'Pause']],
  other: [['L stick', 'Pointer'], ['D-pad', 'Move'], ['A', 'Select · hold: play all'], ['B', 'Back · hold: stop all'], ['View', 'Record'], ['LB RB', 'Screens'], ['Menu', 'Pause']]
};
function renderFoot() {
  const f = $('foot'); if (!f) return;
  const v = project.view, split = v === 'track' && PART_KINDS.has(current.key), list = (FOOT[v] || FOOT.other).filter(([k]) => k !== 'R3' || split), sig = v + (v === 'track' ? (current.kind || 'synth') + split : '');
  if (f.dataset.sig === sig) return; f.dataset.sig = sig;
  const pad = (k) => (k === 'R stick' || k === 'R3' || k === 'L stick' ? [k] : k.split(' ')).map((x) => /^[ABXY]$/.test(x) ? '<span class="pad round ' + x.toLowerCase() + '">' + x + '</span>' : '<span class="pad">' + x + '</span>').join('');
  f.innerHTML = list.map(([k, t]) => '<span class="p">' + pad(k) + t + '</span>').join('')
    + (v === 'track' && !current.kind ? '<span class="p">Keys <kbd>Z</kbd>–<kbd>/</kbd> and <kbd>A</kbd>–<kbd>;</kbd> play pads · <kbd>R</kbd> records</span><span class="small">This preview sketches each instrument in browser audio; the real versions run the ported engines. Samples you add stay in this browser and are never uploaded.</span>' : '');
}
// synth tracks have two views: Play (pads, record, your part, the picture) and Sound (models and knobs)
let trackView = 'play'; try { const v = localStorage.getItem('rig-trackview'); if (v === 'sound' || v === 'steps') trackView = v; } catch (e) {}
function setTrackView(v) { trackView = v; try { localStorage.setItem('rig-trackview', v); } catch (e) {} applyTrackView(); sfx('tab'); }
const TRACK_VIEWS = ['play', 'steps', 'sound'];
function toggleTrackView(dir = 1) { if (project.view === 'track' && PART_KINDS.has(current.key)) setTrackView(TRACK_VIEWS[(TRACK_VIEWS.indexOf(trackView) + dir + 3) % 3]); }
function applyTrackView() {
  const split = project.view === 'track' && PART_KINDS.has(current.key);
  document.body.classList.toggle('tv-play', split && trackView === 'play');
  document.body.classList.toggle('tv-sound', split && trackView === 'sound');
  const steps = split && trackView === 'steps', was = document.body.classList.contains('tv-steps');
  document.body.classList.toggle('tv-steps', steps);
  if (steps && (!was || applyTrackView.tr !== currentTrack)) { applyTrackView.tr = currentTrack; renderSeq(); }
  const seg = $('tvSeg'); if (seg) { seg.hidden = !split; seg.querySelectorAll('[data-tv]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tv === trackView))); }
  requestAnimationFrame(() => { try { resize(); } catch (e) {} });
}
function renderAll() {
  const I = current;
  const root = document.documentElement.style;
  root.setProperty('--accent', I.accent); root.setProperty('--accent-rgb', hexRgb(I.accent).join(', '));
  syncTempoKnobs();
  renderTabs();
  renderPartBar(); renderRail(); renderFoot(); applyTrackView(); renderArp();
  const mixing = project.view === 'mix';
  document.body.classList.toggle('mixview', mixing);
  $('mixer').hidden = !mixing;
  if (mixing) { $('giant').textContent = 'Mix'; renderMixer(); renderTransport(); }
  const scr = SCREENS.includes(project.view);
  document.body.classList.toggle('screenview', scr);
  $('screen').hidden = !scr;
  if (scr) { $('giant').textContent = project.view === 'add' ? 'Tracks' : project.view[0].toUpperCase() + project.view.slice(1); renderScreen(); renderTransport(); }
  if (mixing || scr) return;
  $('instName').textContent = currentTrack.name;
  $('instName').title = I.name;
  $('giant').textContent = I.name;
  $('heroHint').textContent = I.hint;
  $('hero').style.cursor = I.kind === 'chop' ? 'pointer' : I.kind === 'tape' ? 'default' : 'crosshair';
  renderPlate(); renderLeft(); renderVoice(); renderPage(); renderKeys(); renderScaleSelects(); updateLabels();
  if (!I.kind) updateCount();
}
function renderPlate() {
  const I = current, s = state[I.key], plate = $('plate');
  if (s.gen) {
    $('presetTag').textContent = (s.gen.mut ? 'Mutated' : 'Generated') + ' · #' + String(s.gen.seed % 1000).padStart(3, '0');
    $('presetName').textContent = s.gen.name;
    plate.classList.add('gen');
  } else {
    $('presetTag').textContent = 'Preset ' + pad2(s.preset + 1) + ' / ' + pad2(I.presets.length);
    $('presetName').textContent = I.presets[s.preset].name;
    plate.classList.remove('gen');
  }
  $('presetName').title = $('presetName').textContent;
}
function flashPlate() { const p = $('plate'); p.classList.remove('flash'); void p.offsetWidth; p.classList.add('flash'); }
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }

function renderLeft() {
  const I = current, s = state[I.key], L = $('leftPanel');
  L.innerHTML = '';
  if (I.kind === 'tape') {
    L.appendChild(el('h2', '', '<span>Record</span><small>' + (tape.rec ? 'recording' : 'into lane ' + (tape.armed + 1)) + '</small>'));
    const src = el('div', 'seg'); src.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
    I.models.forEach((m, i) => { const b = el('button', '', m); b.setAttribute('aria-pressed', String(i === s.model)); b.disabled = !!tape.rec; b.addEventListener('click', () => { s.model = i; renderLeft(); }); src.appendChild(b); });
    L.appendChild(src);
    const lanes = el('div', 'seg lanes4'); lanes.style.gridTemplateColumns = 'repeat(4, minmax(0, 1fr))';
    for (let l = 0; l < LANES; l++) { const b = el('button', '', String(l + 1)); b.setAttribute('aria-label', 'Record into lane ' + (l + 1)); b.setAttribute('aria-pressed', String(l === tape.armed)); b.disabled = !!tape.rec; b.addEventListener('click', () => { tape.armed = l; renderLeft(); }); lanes.appendChild(b); }
    L.appendChild(lanes);
    const rb = el('button', 'transport rec' + (tape.rec ? ' on' : ''), '<span class="ic"></span>' + (tape.rec ? 'Stop recording' : 'Record'));
    rb.addEventListener('click', () => tapeRecord()); L.appendChild(rb);
    L.appendChild(el('div', 'meter', '<i id="recMeter"></i>'));
    const imp = el('button', 'act alt', 'Import audio'); imp.addEventListener('click', () => $('fileTape').click()); L.appendChild(imp);
    L.appendChild(el('p', 'note long', s.model === 1 ? 'The microphone asks for permission the first time. If it is blocked here, record Rig output or import a file.' : 'Rig output records whatever you play on the other tabs, Ambient scenes and Chop songs included.'));
    return;
  }
  if (I.kind === 'ambient') {
    const own = bank.ambient.filter((x) => !x.demo).length;
    L.appendChild(el('h2', '', '<span>Samples</span><small>' + bank.ambient.length + ' / 10' + (own ? '' : ' · demo') + '</small>'));
    const bin = el('div', 'bin');
    if (!bank.ambient.length) bin.appendChild(el('p', 'note', 'No sounds yet. Add up to 10 recordings and they become drifting grains in the scene.'));
    bank.ambient.forEach((it, i) => {
      const row = el('div', 'slot' + (it.on ? ' on' : ''));
      const nb = el('button', 'sname', '<i>' + esc(it.name) + '</i><em>' + (it.data.length / it.sr).toFixed(1) + ' s</em>');
      nb.setAttribute('aria-pressed', String(it.on)); nb.title = it.on ? 'In the scene. Tap to leave out.' : 'Left out. Tap to use.';
      nb.addEventListener('click', () => { it.on = !it.on; renderLeft(); updateLabels(); });
      const del = el('button', 'del', '×'); del.setAttribute('aria-label', 'Remove ' + it.name);
      del.addEventListener('click', () => { bank.ambient.splice(i, 1); renderLeft(); updateLabels(); });
      row.appendChild(nb); row.appendChild(del); bin.appendChild(row);
    });
    L.appendChild(bin);
    const btns = el('div', 'binbtns');
    const add = el('button', 'act', '+ Add samples'); add.addEventListener('click', () => $('fileAmbient').click());
    const demo = el('button', 'act alt', 'Demo sounds'); demo.addEventListener('click', () => { loadDemoAmbient(); renderLeft(); updateLabels(); toast('Demo sounds loaded'); });
    btns.appendChild(add); btns.appendChild(demo); L.appendChild(btns);
    L.appendChild(el('p', 'drop-hint', 'Or drop audio files here. Up to 10; they stay on this device.'));
    return;
  }
  if (I.kind === 'chop') {
    L.appendChild(el('h2', '', '<span>Sample</span>'));
    const it = bank.chop;
    L.appendChild(el('div', 'scard', it ? '<b>' + esc(it.name) + '</b><span>' + (it.data.length / it.sr).toFixed(1) + ' s · ' + chopSlices.length + ' slices</span>' : '<b>No sample</b><span>Load one to start</span>'));
    const btns = el('div', 'binbtns');
    const ld = el('button', 'act', 'Load sample'); ld.addEventListener('click', () => $('fileChop').click());
    const demo = el('button', 'act alt', 'Demo break'); demo.addEventListener('click', () => { loadDemoChop(); remapSong(); renderAll(); toast('Demo break loaded'); });
    btns.appendChild(ld); btns.appendChild(demo); L.appendChild(btns);
    L.appendChild(el('p', 'note', 'Slice by'));
    const seg = el('div', 'seg'); seg.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
    I.models.forEach((m, i) => { const b = el('button', '', m); b.setAttribute('aria-pressed', String(i === s.model)); b.addEventListener('click', () => { s.model = i; recomputeSlices(); remapSong(); renderAll(); }); seg.appendChild(b); });
    L.appendChild(seg);
    L.appendChild(el('p', 'note', '<b id="brushText" style="color:var(--ink)">Brush: slice ' + pad2(brush + 1) + '</b><span class="long"><br>Tap a pad or the waveform to pick a slice, then tap steps in the Song grid to place it.</span>'));
    return;
  }
  const h = document.createElement('h2');
  if (I.panel === 'modal') {
    h.innerHTML = '<span>Exciters</span>'; L.appendChild(h);
    const wrap = el('div', 'faders');
    [['bow', 'Bow'], ['blow', 'Blow'], ['strike', 'Strike']].forEach(([id, label]) => {
      const f = el('div', 'fader', '<b>' + label + '</b><div class="track" role="slider" tabindex="0" aria-label="' + label + ' level"><div class="fill"></div></div><output></output><span></span>');
      const track = f.querySelector('.track');
      const set = (n) => { s.v[id] = clamp01(n); updateFader(f, id); syncKnob(id); if (engine) engine.updateBus(I); updateLabels(); };
      track.addEventListener('pointerdown', (e) => {
        track.setPointerCapture(e.pointerId);
        const move = (ev) => { const r = track.getBoundingClientRect(); set(1 - (ev.clientY - r.top) / r.height); };
        move(e); track.onpointermove = move;
        track.onpointerup = track.onpointercancel = () => { track.onpointermove = null; };
      });
      track.addEventListener('keydown', (e) => { if (e.key === 'ArrowUp') { set(s.v[id] + 0.05); e.preventDefault(); } if (e.key === 'ArrowDown') { set(s.v[id] - 0.05); e.preventDefault(); } });
      f.dataset.id = id; wrap.appendChild(f); updateFader(f, id);
    });
    L.appendChild(wrap);
    L.appendChild(el('p', 'note', 'Mix any of the three. Bow and Blow sustain while you hold a key; Strike rings out.'));
    return;
  }
  h.innerHTML = '<span>Model</span>' + (I.panel === 'shape' ? '<small>' + pad2(s.model + 1) + ' / ' + pad2(I.models.length) + '</small>' : '');
  L.appendChild(h);
  if (I.panel === 'macro') {
    const seg = el('div', 'seg'); seg.style.gridTemplateColumns = 'repeat(3, minmax(0, 1fr))';
    ['Classic', 'Core', 'Drums'].forEach((b) => { const btn = el('button', '', b); btn.setAttribute('aria-pressed', String(b === 'Core')); if (b !== 'Core') { btn.disabled = true; btn.title = 'In the full Macro engine'; } seg.appendChild(btn); });
    L.appendChild(seg);
  }
  const grid = el('div', 'models' + (I.panel === 'shape' ? ' list' : ''));
  I.models.forEach((m, i) => {
    const name = Array.isArray(m) ? m[0] : m, tag = Array.isArray(m) ? m[1] : '';
    const b = el('button', 'model', '<span>' + name + '</span>' + (tag ? '<small>' + tag + '</small>' : ''));
    b.setAttribute('aria-pressed', String(i === s.model));
    b.addEventListener('click', () => { s.model = i; renderLeft(); updateLabels(); burstCenter(18); });
    grid.appendChild(b);
  });
  L.appendChild(grid);
  const sel = grid.querySelector('[aria-pressed="true"]');
  if (sel && I.panel === 'shape') requestAnimationFrame(() => { const top = sel.offsetTop - grid.offsetTop; if (top < grid.scrollTop || top > grid.scrollTop + grid.clientHeight - 40) grid.scrollTop = top - 40; });
  if (I.panel === 'resonator') {
    L.appendChild(el('p', 'note', 'Excite from'));
    const seg = el('div', 'seg', '<button aria-pressed="true">Pads</button><button disabled title="Available inside Live">Track in</button>'); seg.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
    L.appendChild(seg);
  }
}
function updateFader(f, id) {
  const v = state.modal.v[id];
  f.querySelector('.fill').style.height = Math.round(v * 100) + '%';
  f.querySelector('output').textContent = Math.round(v * 100) + '%';
  f.querySelector('.track').setAttribute('aria-valuenow', String(Math.round(v * 100)));
  const t = { bow: 'bowTimbre', blow: 'blowTimbre', strike: 'strikeHard' }[id], tv = state.modal.v[t];
  f.querySelector('span').textContent = id === 'strike' ? (tv < 0.33 ? 'felt mallet' : tv < 0.66 ? 'wood mallet' : 'metal beater') : (tv < 0.5 ? (id === 'bow' ? 'rosin, soft' : 'breath, soft') : (id === 'bow' ? 'rosin, bright' : 'breath, airy'));
  f.style.opacity = v > 0.001 ? '1' : '0.6';
}

function modeSeg(I, s) {
  const seg = el('div', 'seg'); seg.id = 'voiceModes';
  seg.style.gridTemplateColumns = 'repeat(' + I.voiceModes.length + ', minmax(0, 1fr))';
  I.voiceModes.forEach(([name], i) => {
    const b = el('button', '', name); b.setAttribute('aria-pressed', String(i === s.mode));
    b.addEventListener('click', () => { s.mode = i; allOff(); renderVoice(); updateLabels(); });
    seg.appendChild(b);
  });
  return seg;
}
function transportBtn(on, label, onLabel, fn) {
  const b = el('button', 'transport' + (on ? ' on' : ''), '<span class="ic"></span>' + (on ? onLabel : label));
  b.addEventListener('click', fn); return b;
}
function histBlock() { const h = el('div', 'hist', '<h3>Generated</h3><div class="cards" id="histCards"></div>'); return h; }
function renderVoice() {
  const I = current, s = state[I.key], V = $('voicePanel');
  V.innerHTML = '';
  if (I.kind === 'tape') {
    V.appendChild(el('h2', '', '<span>Session</span><small id="posText">' + fmtTime(tapePos()) + '</small>'));
    V.appendChild(transportBtn(isPlayingAny(), 'Play', 'Stop', playToggle));
    const ph = el('button', 'act alt', tape.playing ? 'Stop tape' : 'Play from playhead'); ph.addEventListener('click', () => (tape.playing ? tapeStop() : tapePlay(tape.ph))); V.appendChild(ph);
    const c = selClip(), selTxt = tape.range ? fmtTime(tape.range.a) + ' to ' + fmtTime(tape.range.b) : c ? c.name + ' · ' + fmtTime(c.len / c.rate) : 'nothing';
    V.appendChild(el('div', 'rows', '<div class="row"><span>Selected</span><span>' + esc(selTxt) + '</span></div><div class="row"><span>Clips</span><span>' + tape.clips.length + ' · ' + fmtTime(sessionEnd()) + '</span></div>'));
    const z = el('div', 'seg'); z.style.gridTemplateColumns = 'repeat(3, minmax(0, 1fr))';
    [['Zoom −', () => zoom(1 / 1.5)], ['Fit', () => fitView()], ['Zoom +', () => zoom(1.5)]].forEach(([n, f]) => { const b = el('button', '', n); b.addEventListener('click', f); z.appendChild(b); });
    V.appendChild(z);
    V.appendChild(histBlock());
  } else if (I.kind === 'ambient') {
    V.appendChild(el('h2', '', '<span>Scene</span><small id="sceneTime">' + (scene.on ? 'running' : 'stopped') + '</small>'));
    V.appendChild(transportBtn(isPlayingAny(), 'Play', 'Stop', playToggle));
    const moods = el('div', 'seg moods');
    I.models.forEach((m, i) => { const b = el('button', '', m); b.setAttribute('aria-pressed', String(i === s.model)); b.addEventListener('click', () => { s.model = i; renderVoice(); updateLabels(); if (scene.on) sceneRestart(); }); moods.appendChild(b); });
    V.appendChild(moods);
    V.appendChild(el('p', 'note', 'Keys play'));
    V.appendChild(modeSeg(I, s));
    V.appendChild(histBlock());
  } else if (I.kind === 'chop') {
    V.appendChild(el('h2', '', '<span>Song</span><small id="barText"></small>'));
    V.appendChild(transportBtn(isPlayingAny(), 'Play', 'Stop', playToggle));
    V.appendChild(el('div', 'rows', '<div class="row"><span>Section</span><span id="secText">-</span></div><div class="row"><span>Tempo</span><span id="tempoText"></span></div><div class="row"><span>Pads</span><span id="padsMode"></span></div>'));
    V.appendChild(modeSeg(I, s));
    V.appendChild(histBlock());
  } else {
    V.innerHTML = '<h2><span>Voice</span><small id="voicesChip"></small></h2><button class="env envbtn" id="envEdit" aria-haspopup="dialog" aria-label="Shape the envelope"><svg viewBox="0 0 208 74" preserveAspectRatio="none" aria-hidden="true"><path id="envFill" stroke="none"></path><path id="envPath" fill="none" stroke-width="3" stroke-linejoin="round"></path></svg><span class="envtag" id="envTag"></span></button><div class="envtext" id="envText"></div>';
    { const eb = V.querySelector('#envEdit'); if (eb) eb.addEventListener('click', () => openEnvPanel(I)); }
    V.appendChild(modeSeg(I, s));
    V.appendChild(el('div', 'rows', '')).id = 'voiceRows';
    V.appendChild(histBlock());
  }
  renderHistory();
  updateLabels();
}

let knobEls = {};
function renderPage() {
  const I = current, s = state[I.key], tabs = $('pageTabs'), box = $('pageBody');
  if (s.page >= I.pages.length) s.page = 0;
  tabs.innerHTML = '';
  I.pages.forEach((p, i) => {
    const b = el('button', 'pagetab', p.name);
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(i === s.page));
    b.addEventListener('click', () => { s.page = i; renderPage(); });
    tabs.appendChild(b);
  });
  box.innerHTML = ''; knobEls = {};
  const pg = I.pages[s.page];
  if (pg.tools) { $('pageNote').textContent = 'Pick a tool, then work on the session above. Shift-drag a range to cover every lane.'; renderTools(box); return; }
  if (pg.grid) { $('pageNote').textContent = 'Four tracks cut from one sample. Tap a step to place your brush slice; tap a track name to mute it.'; renderGrid(box); return; }
  $('pageNote').textContent = 'The same eight as the Push 1 encoders. Drag up or down; double-click to reset.';
  const wrap = el('div', 'knobs'); box.appendChild(wrap);
  const ticks = [];
  for (let i = 0; i <= 10; i++) { const a = -135 + 27 * i, p0 = polar(a, 34), p1 = polar(a, i % 5 ? 32 : 30); ticks.push('M' + p0[0].toFixed(1) + ' ' + p0[1].toFixed(1) + 'L' + p1[0].toFixed(1) + ' ' + p1[1].toFixed(1)); }
  for (const k of pg.knobs) {
    const kn = el('div', 'knob');
    kn.setAttribute('role', 'slider'); kn.tabIndex = 0; kn.setAttribute('aria-label', k.label);
    kn.innerHTML = '<svg viewBox="0 0 72 72" aria-hidden="true">'
      + '<path d="' + ticks.join('') + '" stroke="' + T.muted + '" stroke-opacity="0.5" stroke-width="1.5"></path>'
      + '<path class="tr" fill="none" stroke="' + T.guide + '" stroke-width="7"></path>'
      + '<path class="glow" fill="none" stroke-width="12" opacity="' + (T.light ? 0.15 : 0.25) + '"></path>'
      + '<path class="va" fill="none" stroke-width="7"></path>'
      + '<polygon points="36,20 42,36 36,52 30,36" fill="' + (T.light ? '#ffffff' : T.bg) + '" stroke="' + T.guide + '" stroke-width="1.5"></polygon>'
      + '<line class="pt" x1="36" y1="36" stroke="' + T.ink + '" stroke-width="4" stroke-linecap="square"></line></svg><div class="kl"></div><div class="kv"></div>';
    kn.querySelector('.tr').setAttribute('d', arc(-135, 135, 27));
    kn.querySelector('.tr').style.stroke = T.light ? '#d8d5cc' : '';
    kn.querySelector('.kl').textContent = k.label;
    wrap.appendChild(kn);
    knobEls[k.id] = kn;
    drawKnob(k);
    let startY = 0, startX = 0, startV = 0;
    kn.addEventListener('pointerdown', (e) => {
      kn.setPointerCapture(e.pointerId); kn.classList.add('active');
      startY = e.clientY; startX = e.clientX; startV = s.v[k.id];
      kn.onpointermove = (ev) => setKnob(k, startV + ((startY - ev.clientY) + (ev.clientX - startX) * 0.5) / 180);
      kn.onpointerup = kn.onpointercancel = () => { kn.onpointermove = null; kn.classList.remove('active'); };
    });
    kn.addEventListener('dblclick', () => setKnob(k, k.d));
    kn.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 0.1 : 0.02;
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { setKnob(k, s.v[k.id] + step); e.preventDefault(); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { setKnob(k, s.v[k.id] - step); e.preventDefault(); }
    });
  }
}
function renderGrid(box) {
  const s = state.chop; if (!s.song) s.song = emptySong(); const song = s.song, cols = trackColors(), narrow = window.innerWidth <= 980;
  const g = el('div', 'grid');
  song.tracks.forEach((tr, ti) => {
    const th = el('button', 'th' + (tr.mute ? ' mute' : ''), esc(tr.name) + '<small>' + (tr.pitch ? (tr.pitch > 0 ? '+' : '') + tr.pitch + ' st' : '') + (tr.rev ? ' rev' : '') + '</small>');
    th.style.setProperty('--tc', cols[ti]); th.setAttribute('aria-pressed', String(!tr.mute)); th.title = tr.mute ? 'Muted. Tap to unmute.' : 'Tap to mute';
    th.addEventListener('click', () => { tr.mute = !tr.mute; renderPage(); });
    g.appendChild(th);
    for (let st = 0; st < 16; st++) {
      if (narrow && st >= 8) { if (st === 8) { /* second half wraps onto its own row */ g.appendChild(el('span', '', '')); } }
      const v = tr.steps[st];
      const c = el('button', 'cell' + (st % 4 === 0 ? ' beat' : '') + (v >= 0 ? ' on' : ''), v >= 0 ? String(v + 1) : '');
      c.style.setProperty('--tc', cols[ti]); c.dataset.t = ti; c.dataset.s = st;
      c.setAttribute('aria-label', tr.name + ' step ' + (st + 1) + (v >= 0 ? ', slice ' + (v + 1) : ', empty'));
      c.addEventListener('click', () => {
        tr.steps[st] = tr.steps[st] === brush ? -1 : brush;
        if (tr.steps[st] >= 0 && engine) playSlice(engine, brush, engine.ctx.currentTime + 0.005, { pitch: params(byKey('chop')).pitch + tr.pitch, rev: tr.rev, gate: 1, gain: 0.8 });
        renderPage();
      });
      g.appendChild(c);
    }
  });
  box.appendChild(g);
  lastPh = -2;
}
let lastPh = -2;
let canDownload = false;
downloadsP.then((d) => { canDownload = !!d; if (current && current.kind === 'tape' && state.tape.page === 0) renderPage(); });
let tapeMore = false;
function renderTools(box) {
  const wrap = el('div', 'tools'), r1 = el('div', 'toolrow'), seg = el('div', 'seg');
  seg.style.gridTemplateColumns = 'repeat(3, minmax(0, 1fr))';
  ['Move & trim', 'Select range', 'Split'].forEach((n, i) => { const b = el('button', '', n); b.setAttribute('aria-pressed', String(tape.tool === i)); b.addEventListener('click', () => { tape.tool = i; renderPage(); }); seg.appendChild(b); });
  r1.appendChild(seg);
  const snap = el('button', 'act alt', 'Snap to beat'); snap.setAttribute('aria-pressed', String(tape.snap)); snap.addEventListener('click', () => { tape.snap = !tape.snap; renderPage(); }); r1.appendChild(snap);
  const u = el('button', 'act alt', 'Undo'); u.disabled = !tape.undo.length; u.addEventListener('click', undo); r1.appendChild(u);
  if (tapeMore) { const rd = el('button', 'act alt', 'Redo'); rd.disabled = !tape.redo.length; rd.addEventListener('click', redo); r1.appendChild(rd); }
  const r2 = el('div', 'toolrow acts');
  const MAIN = new Set(['split', 'loop', 'remove', 'duplicate']);
  const acts = [['Split at playhead', 'split'], ['Duplicate', 'duplicate'], ['Reverse', 'reverse'], ['Delete', 'remove'], ['Bounce range', 'bounce'], [tape.loop ? 'Loop on' : 'Loop range', 'loop'], ['Send to Chop', 'toChop'], ['Add to Ambient', 'toAmbient']];
  if (canDownload) acts.push(['Save .zip', 'exportZip']);
  acts.filter(([, k]) => MAIN.has(k) || tapeMore).forEach(([n, k]) => { const b = el('button', 'act alt', n); if (k === 'loop') b.setAttribute('aria-pressed', String(tape.loop)); b.addEventListener('click', () => tapeGuard('edit ' + k, () => EDITS[k]())); r2.appendChild(b); });
  const more = el('button', 'act alt', tapeMore ? 'Less ▴' : 'More ▾'); more.addEventListener('click', () => { tapeMore = !tapeMore; renderPage(); const m = [...document.querySelectorAll('.toolrow.acts .act')].pop(); if (m) m.focus(); }); r2.appendChild(more);
  wrap.appendChild(r1); wrap.appendChild(r2); box.appendChild(wrap);
}
function markPlayhead(step) {
  if (step === lastPh) return; lastPh = step;
  document.querySelectorAll('.cell.ph').forEach((c) => c.classList.remove('ph'));
  if (step >= 0) document.querySelectorAll('.cell[data-s="' + step + '"]').forEach((c) => c.classList.add('ph'));
}
function drawKnob(k) {
  const kn = knobEls[k.id]; if (!kn) return;
  const I = current, n = state[I.key].v[k.id], a = -135 + 270 * n, tip = polar(a, 24);
  const d = n > 0.002 ? arc(-135, a, 27) : 'M 0 0';
  const va = kn.querySelector('.va'), gl = kn.querySelector('.glow');
  va.setAttribute('d', d); va.setAttribute('stroke', I.accent);
  gl.setAttribute('d', d); gl.setAttribute('stroke', I.accent);
  const pt = kn.querySelector('.pt'); pt.setAttribute('x2', tip[0].toFixed(1)); pt.setAttribute('y2', tip[1].toFixed(1));
  kn.querySelector('polygon').setAttribute('transform', 'rotate(' + a.toFixed(1) + ' 36 36)');
  const txt = fmtVal(k, mapVal(k, n));
  kn.querySelector('.kv').textContent = txt;
  kn.setAttribute('aria-valuenow', String(Math.round(n * 100))); kn.setAttribute('aria-valuetext', txt);
}
function setKnob(k, n) {
  const I = current, before = I.kind === 'chop' && k.id === 'slices' ? sliceCount() : 0;
  state[I.key].v[k.id] = clamp01(n);
  drawKnob(k);
  if (I.key === 'modal' && ['bow', 'blow', 'strike', 'bowTimbre', 'blowTimbre', 'strikeHard'].includes(k.id)) renderFadersOnly();
  if (engine) engine.updateBus(I);
  if (I.kind === 'ambient') sceneUpdate();
  if (I.kind === 'tape' && /^c(gain|fadein|fadeout|rate)$/.test(k.id)) clipKnobChanged(k.id);
  if (k.id === 'tempo') setBpm(mapVal(k, state[I.key].v.tempo));
  if (I.kind === 'chop' && k.id === 'slices' && sliceCount() !== before) { recomputeSlices(); remapSong(); renderKeys(); renderLeft(); }
  updateLabels();
}
function syncKnob(id) { const k = knobDef(current, id); if (k && knobEls[id]) drawKnob(k); }
function renderFadersOnly() { document.querySelectorAll('.fader').forEach((f) => updateFader(f, f.dataset.id)); }

function renderKeys() {
  const I = current, s = state[I.key], box = $('keys');
  box.innerHTML = '';
  document.querySelector('.strip').classList.toggle('chopstrip', I.kind === 'chop');
  for (let i = 0; i < 16; i++) {
    const b = el('button', 'key'); b.dataset.idx = String(i);
    if (I.kind === 'tape') {
      const st = noteMidi(I, i) - noteMidi(I, 0); b.textContent = st ? '+' + st : '0'; b.setAttribute('aria-label', 'Selected clip, ' + st + ' semitones up');
      if (st % 12 === 0) b.classList.add('root');
    } else if (I.kind === 'chop') {
      b.textContent = String(i + 1); b.setAttribute('aria-label', 'Slice ' + (i + 1));
      if (i >= chopSlices.length) { b.classList.add('off'); b.disabled = true; }
      if (i === brush) b.classList.add('brush');
    } else {
      const midi = noteMidi(I, i), pc = midi % 12;
      b.textContent = NOTE[pc]; b.setAttribute('aria-label', NOTE[pc] + (Math.floor(midi / 12) - 1));
      if (pc === s.scale.root) b.classList.add('root');
    }
    if (held.has(i)) b.classList.add('down');
    box.appendChild(b);
  }
  wireKeySurface(box);
  $('octText').textContent = I.kind === 'chop' ? chopSlices.length + ' slices' : 'Octave ' + s.scale.oct;
  document.querySelector('.scale .sel').style.display = I.kind === 'chop' ? 'none' : '';
  $('octDown').style.visibility = $('octUp').style.visibility = I.kind === 'chop' ? 'hidden' : '';
}
// Every finger is its own voice: each pointer is tracked by id, so chords work on the touchscreen,
// and sliding a finger across the keys plays a run (each key it crosses sounds as it enters).
const keyPtrs = new Map();
function wireKeySurface(box) {
  if (box.dataset.mt) return; box.dataset.mt = '1';
  box.style.touchAction = 'none';
  const keyAt = (x, y) => { const t = document.elementFromPoint(x, y); const k = t && t.closest ? t.closest('.key') : null; return k && !k.disabled && box.contains(k) ? k : null; };
  const velAt = (k, y) => { const r = k.getBoundingClientRect(); return 0.45 + 0.55 * clamp01((y - r.top) / r.height); };
  box.addEventListener('pointerdown', (e) => {
    const k = keyAt(e.clientX, e.clientY); if (!k) return;
    e.preventDefault(); try { box.setPointerCapture(e.pointerId); } catch (err) {}
    const idx = +k.dataset.idx; keyPtrs.set(e.pointerId, idx); noteOn(idx, velAt(k, e.clientY));
  });
  box.addEventListener('pointermove', (e) => {
    if (!keyPtrs.has(e.pointerId)) return;
    const k = keyAt(e.clientX, e.clientY), prev = keyPtrs.get(e.pointerId), idx = k ? +k.dataset.idx : prev;
    if (idx === prev) return;
    // moved onto a new key: the old one lets go unless another finger is still on it
    keyPtrs.set(e.pointerId, idx);
    if (![...keyPtrs.entries()].some(([pid, x]) => pid !== e.pointerId && x === prev)) noteOff(prev);
    if (!held.has(idx)) noteOn(idx, velAt(k, e.clientY));
  });
  const lift = (e) => {
    if (!keyPtrs.has(e.pointerId)) return;
    const idx = keyPtrs.get(e.pointerId); keyPtrs.delete(e.pointerId);
    if (![...keyPtrs.values()].includes(idx)) noteOff(idx);
  };
  box.addEventListener('pointerup', lift); box.addEventListener('pointercancel', lift);
}
function setKeyDown(i, on) { document.querySelectorAll('.key[data-idx="' + i + '"], .gpad[data-gidx="' + i + '"]').forEach((b) => b.classList.toggle('down', on)); }
function renderScaleSelects() {
  const s = state[current.key].scale, r = $('rootSel'), sc = $('scaleSel');
  if (!r.options.length) {
    NOTE.forEach((n, i) => r.add(new Option(n, String(i))));
    Object.keys(SCALES).forEach((k) => sc.add(new Option(k[0].toUpperCase() + k.slice(1), k)));
  }
  r.value = String(s.root); sc.value = s.mode;
}

function updateLabels() {
  const I = current, s = state[I.key], P = params(I);
  const pct = (x) => Math.round(x * 100) + '%';
  if (I.kind === 'tape') {
    $('heroTitle').textContent = 'Session';
    $('heroLine').textContent = tape.clips.length + (tape.clips.length === 1 ? ' clip' : ' clips') + ' · ' + fmtTime(sessionEnd()) + ' · grid ' + Math.round(P.tempo) + ' bpm';
    $('subtitle').textContent = 'Record, play back, edit';
    return;
  }
  if (I.kind === 'ambient') {
    const on = bank.ambient.filter((x) => x.on).length;
    $('heroTitle').textContent = I.models[s.model];
    $('heroLine').textContent = NOTE[s.scale.root] + ' ' + s.scale.mode + ' · chord ' + CHORD_NAMES[scene.chord % 7] + ' · ' + on + (on === 1 ? ' sample' : ' samples') + ' in the air';
    $('subtitle').textContent = 'Generative scene';
    return;
  }
  if (I.kind === 'chop') {
    $('heroTitle').textContent = bank.chop ? bank.chop.name : 'No sample';
    $('heroLine').textContent = Math.round(P.tempo) + ' bpm · ' + chopSlices.length + ' slices by ' + (s.model ? 'transients' : 'equal cuts') + ' · ' + (s.song ? s.song.arr.length : 0) + ' bars';
    $('subtitle').textContent = 'One sample, four tracks';
    if ($('tempoText')) $('tempoText').textContent = Math.round(P.tempo) + ' bpm';
    if ($('padsMode')) $('padsMode').textContent = s.mode === 0 ? 'one at a time' : 'layered';
    return;
  }
  const modelName = I.models.length ? (Array.isArray(I.models[s.model]) ? I.models[s.model][0] : I.models[s.model]) : '';
  const limit = voiceLimit(I), modeName = I.voiceModes[s.mode][0];
  $('voicesChip').textContent = modeName === 'Unison' ? 'unison, 3 layers' : (limit === 1 ? '1 voice' : limit + ' voices');
  let title = modelName, line = '', sub = '', envText = '', rows = [];
  if (I.key === 'macro') {
    sub = 'Core bank · ' + modelName;
    line = 'harmonics ' + pct(P.harmonics) + ' · timbre ' + pct(P.timbre) + ' · morph ' + pct(P.morph);
    envText = 'A ' + fmtVal(knobDef(I, 'attack'), P.attack) + '  D ' + fmtVal(knobDef(I, 'decay'), P.decay) + '  S ' + pct(P.sustain) + '  R ' + fmtVal(knobDef(I, 'release'), P.release);
    rows = [['Glide', fmtVal(knobDef(I, 'glide'), P.glide)], ['Spread', Math.round(P.spread) + ' ct'], ['Vel to timbre', pct(P.velTimbre)]];
  } else if (I.key === 'shape') {
    sub = 'Model ' + (s.model + 1) + ' of ' + I.models.length + ' · ' + modelName;
    line = 'timbre ' + pct(P.timbre) + ' · color ' + pct(P.color) + ' · ' + Math.round(P.bits) + ' bit';
    envText = 'attack ' + fmtVal(knobDef(I, 'attack'), P.attack) + '  decay ' + fmtVal(knobDef(I, 'decay'), P.decay);
    rows = [['Bit depth', Math.round(P.bits) + ' bit'], ['Sample rate', fmtVal(knobDef(I, 'rate'), P.rate)], ['Spread', Math.round(P.spread) + ' ct']];
  } else if (I.key === 'resonator') {
    sub = modelName;
    line = 'structure ' + pct(P.structure) + ' · position ' + pct(P.position) + ' · brightness ' + pct(P.brightness);
    envText = 'strike: ' + (P.mallet < 0.33 ? 'felt' : P.mallet < 0.66 ? 'wood' : 'metal') + '  ring ' + fmtVal(knobDef(I, 'damping'), P.damping);
    rows = [['Strum', Math.round(P.strum) + ' ms'], ['Sympathy', pct(P.sympathy)], ['Detune', Math.round(P.detune) + ' ct']];
  } else if (I.key === 'orbit') {
    const what = [['Sweep ' + pct(P.sweep), 'FM bite ' + pct(P.color)], ['Body/noise ' + pct(P.shape), 'brightness ' + pct(P.color)], ['spacing ' + pct(P.shape), 'brightness ' + pct(P.color)],
      ['ratio ' + (0.5 + P.shape * 3.37).toFixed(2), 'FM depth ' + pct(P.color)], ['ratio ' + ORBIT_RATIOS[Math.min(7, Math.floor(P.shape * 7.99))], 'FM depth ' + pct(P.color)], [ORBIT_CHORD_NAMES[Math.min(7, Math.floor(P.shape * 7.99))] + ' chord', 'brightness ' + pct(P.color)]][s.model] || ['', ''];
    sub = 'Machine ' + (s.model + 1) + ' of 6 · ' + modelName;
    line = what.join(' · ');
    envText = 'decay ' + fmtVal(knobDef(I, 'decay'), P.decay) + '  hold ' + pct(P.contour) + '  punch ' + pct(P.punch);
    rows = [['Sweep', pct(P.sweep)], ['Drive', pct(P.drive)], ['Pitch', (Math.round(P.pitch) >= 0 ? '+' : '') + Math.round(P.pitch) + ' st']];
  } else if (I.key === 'flux') {
    sub = 'Wavetable in motion · ' + modelName;
    line = 'scan ' + pct(P.scan) + ' · motion ' + pct(P.motion) + ' at ' + fmtVal(knobDef(I, 'rate'), P.rate) + ' · bright ' + pct(P.bright);
    envText = 'A ' + fmtVal(knobDef(I, 'attack'), P.attack) + '  D ' + fmtVal(knobDef(I, 'decay'), P.decay) + '  S ' + pct(P.sustain) + '  R ' + fmtVal(knobDef(I, 'release'), P.release);
    rows = [['Shimmer', pct(P.fm)], ['Drive', pct(P.drive)], ['Space', pct(P.space)]];
  } else if (I.key === 'prism') {
    sub = 'Four-operator FM · ' + modelName;
    line = 'FM ' + pct(P.fm) + ' · feedback ' + pct(P.feedback) + ' · ratios 1 : ' + prismRat(state[I.key].v.ratioB) + ' : ' + prismRat(state[I.key].v.ratioC) + ' : ' + prismRat(state[I.key].v.ratioD);
    envText = 'A ' + fmtVal(knobDef(I, 'attack'), P.attack) + '  D ' + fmtVal(knobDef(I, 'decay'), P.decay) + '  S ' + pct(P.sustain) + '  R ' + fmtVal(knobDef(I, 'release'), P.release);
    rows = [['Mod decay', fmtVal(knobDef(I, 'opDecay'), P.opDecay)], ['Vel > FM', pct(P.velFM)], ['Space', pct(P.space)]];
  } else if (I.key === 'drift') {
    sub = 'Warm analog · ' + modelName;
    line = 'cutoff ' + pct(P.cutoff) + ' · resonance ' + pct(P.resonance) + ' · drift ' + pct(P.drift);
    envText = 'A ' + fmtVal(knobDef(I, 'attack'), P.attack) + '  D ' + fmtVal(knobDef(I, 'decay'), P.decay) + '  S ' + pct(P.sustain) + '  R ' + fmtVal(knobDef(I, 'release'), P.release);
    rows = [['Env amount', pct(P.envAmt)], ['Detune', pct(P.detune)], ['Sub', pct(P.sub)]];
  } else if (I.key === 'cipher') {
    const eng = ['wavetable', 'additive partials', 'two-op FM', 'formant / vowel', 'detuned supersaw', 'gritty noise'][s.model] || '';
    sub = 'Engine ' + (s.model + 1) + ' of 6 · ' + modelName + ' (' + eng + ')';
    line = 'wave ' + pct(P.wave) + ' · timbre ' + pct(P.timbre) + ' · shape ' + pct(P.shape) + ' · bright ' + pct(P.bright);
    envText = 'A ' + fmtVal(knobDef(I, 'attack'), P.attack) + '  D ' + fmtVal(knobDef(I, 'decay'), P.decay) + '  S ' + pct(P.sustain) + '  R ' + fmtVal(knobDef(I, 'release'), P.release);
    rows = [['Drive', pct(P.drive)], ['Sub', pct(P.sub)], ['Space', pct(P.space)]];
  } else if (I.key === 'crate') {
    const kit = (typeof bank !== 'undefined' && bank.crate) || [];
    title = 'Kit';
    sub = 'One-shot sampler · ' + (kit.length || 12) + ' sounds';
    line = 'start ' + pct(P.start) + ' · pitch ' + (Math.round(P.pitch) >= 0 ? '+' : '') + Math.round(P.pitch) + ' st · filter ' + pct(P.tone);
    envText = 'decay ' + fmtVal(knobDef(I, 'decay'), P.decay) + ' · punch ' + pct(P.punch);
    rows = [['Space', pct(P.space)], ['Width', pct(P.width)], ['Pads', kit.length ? kit.slice(0, 3).map((x) => x.name).join(', ') + '…' : 'loading']];
  } else {
    const parts = []; if (P.bow > 0.01) parts.push('bow'); if (P.blow > 0.01) parts.push('blow'); if (P.strike > 0.01) parts.push('strike');
    const geo = P.geometry < 0.2 ? 'String' : P.geometry < 0.45 ? 'Plate' : P.geometry < 0.72 ? 'Bell' : 'Bar';
    title = geo;
    sub = (parts.length ? parts.join(' + ') : 'no exciter') + ' into a ' + geo.toLowerCase();
    line = 'geometry ' + pct(P.geometry) + ' · position ' + pct(P.position) + ' · damping ' + fmtVal(knobDef(I, 'damping'), P.damping);
    envText = 'contour: ' + (P.contour < 0.3 ? 'percussive' : P.contour < 0.7 ? 'medium swell' : 'slow swell, long tail');
    rows = [['Space', pct(P.space)], ['Pitch', (Math.round(P.pitch) >= 0 ? '+' : '') + Math.round(P.pitch) + ' st'], ['Brightness', pct(P.brightness)]];
  }
  $('subtitle').textContent = sub;
  $('heroTitle').textContent = title;
  $('heroLine').textContent = line;
  $('envText').textContent = envText;
  { const et = $('envTag'), e = state[I.key] && state[I.key].env; if (et) et.textContent = e && e.mode === 'cycle' && e.cyc && e.cyc.on ? 'Cycling' : (e && e.mode === 'adsr' && e.fenv ? 'Filter env' : ''); }
  $('voiceRows').innerHTML = rows.map(([a, b]) => '<div class="row"><span>' + a + '</span><span>' + b + '</span></div>').join('');
  const d = envelopePath(I, P);
  $('envPath').setAttribute('stroke', I.accent); $('envPath').setAttribute('d', d);
  $('envFill').setAttribute('fill', hexA(I.accent, 0.18)); $('envFill').setAttribute('d', d + ' L 200 74 L 8 74 Z');
}
function envelopePath(I, P) {
  const top = 10, bot = 66;
  if (I.key === 'macro' || I.key === 'shape') {
    const a = P.attack, d = P.decay, s = I.key === 'shape' && [7, 8].includes(state.shape.model) ? 0 : P.sustain, r = P.release;
    const xa = 8 + 40 * Math.sqrt(Math.min(a, 3) / 3), xd = xa + 8 + 46 * Math.sqrt(Math.min(d, 6) / 6), xs = Math.min(150, xd + 36), xr = Math.min(200, xs + 8 + 42 * Math.sqrt(Math.min(r, 6) / 6));
    const ys = bot - (bot - top) * s;
    return 'M 8 ' + bot + ' L ' + xa.toFixed(1) + ' ' + top + ' L ' + xd.toFixed(1) + ' ' + ys.toFixed(1) + ' L ' + xs.toFixed(1) + ' ' + ys.toFixed(1) + ' L ' + xr.toFixed(1) + ' ' + bot;
  }
  if (I.key === 'orbit') {
    const a = 8 + 30 * Math.sqrt(Math.min(1, P.attack)), h = a + 60 * P.contour * Math.sqrt(Math.min(4, P.decay) / 4), e = Math.min(200, h + 12 + 150 * Math.sqrt(Math.min(4, P.decay) / 4));
    return 'M 8 ' + bot + ' L ' + a.toFixed(1) + ' ' + top + ' L ' + h.toFixed(1) + ' ' + top + ' C ' + (h + 10).toFixed(1) + ' ' + (bot - 20) + ' ' + ((h + e) / 2).toFixed(1) + ' ' + (bot - 2) + ' ' + e.toFixed(1) + ' ' + bot;
  }
  if (I.key === 'resonator') {
    const k = Math.sqrt(Math.min(1, P.damping / 12)), x2 = 30 + 170 * k;
    return 'M 8 ' + bot + ' L 12 ' + top + ' C ' + (20 + 40 * k).toFixed(1) + ' ' + (top + 40) + ' ' + (x2 * 0.6).toFixed(1) + ' ' + (bot - 6) + ' ' + x2.toFixed(1) + ' ' + (bot - 1);
  }
  const c = (typeof P.contour === 'number' && isFinite(P.contour)) ? Math.max(0, Math.min(1, P.contour)) : 0.5;
  const ax = 10 + 70 * c, rx = 200 - 50 * (1 - c);
  return 'M 8 ' + bot + ' C ' + (8 + ax * 0.4).toFixed(1) + ' ' + (bot - 4) + ' ' + (ax * 0.7).toFixed(1) + ' ' + top + ' ' + ax.toFixed(1) + ' ' + top + ' L ' + (rx - 40).toFixed(1) + ' ' + (top + 4) + ' C ' + (rx - 20).toFixed(1) + ' ' + (top + 30) + ' ' + (rx - 10).toFixed(1) + ' ' + (bot - 4) + ' ' + rx.toFixed(1) + ' ' + bot;
}
// ---------------- the Envelope panel: ADSR filter sweep, or a looping Cycling modulator ----------------
function envFmt(kind, k, I, v, unit) {
  if (kind === 'knob') { const kd = knobDef(I, k); return kd ? fmtVal(kd, mapVal(kd, v)) : Math.round(v * 100) + '%'; }
  if (k === 'fenv') return (v > 0 ? '+' : '') + Math.round(v * 100) + '%';
  if (k === 'shape') return v < -0.05 ? 'log' : v > 0.05 ? 'exp' : 'linear';
  if (unit === 's') return v < 1 ? Math.round(v * 1000) + ' ms' : v.toFixed(2) + ' s';
  return Math.round(v * 100) + '%';
}
function openEnvPanel(I) {
  const s = state[I.key], env = s.env, hasADSR = ['attack', 'decay', 'sustain', 'release'].every((k) => knobDef(I, k));
  const row = (kind, key, label, min, max, val, unit) => '<label class="fxp"><span>' + label + '</span><input type="range" data-kind="' + kind + '" data-k="' + key + '" min="' + min + '" max="' + max + '" step="' + ((max - min) / 240) + '" value="' + val + '" aria-label="' + label + '"><output>' + envFmt(kind, key, I, +val, unit) + '</output></label>';
  const draw = (focus) => {
    const m = $('modal'), c = env.cyc;
    let h = '<h2 class="fxh">Envelope · ' + esc(I.name) + '</h2>';
    h += '<div class="emodes"><button class="ms emode" data-m="adsr" aria-pressed="' + (env.mode !== 'cycle') + '">ADSR</button><button class="ms emode" data-m="cycle" aria-pressed="' + (env.mode === 'cycle') + '">Cycling</button></div>';
    h += '<p class="fxsub">' + (env.mode === 'cycle' ? 'A looping sweep that runs on its own — rises up, holds, falls back, over and over. Good for movement under pads and drones.' : 'Each note follows attack / decay / sustain / release. The same shape also opens the tone filter, by the Filter amount you dial in.') + '</p>';
    h += '<div class="fxparams envparams">';
    if (env.mode !== 'cycle') {
      if (hasADSR) ['attack', 'decay', 'sustain', 'release'].forEach((k) => { h += row('knob', k, knobDef(I, k).label, 0, 1, s.v[k]); });
      else h += '<p class="fxnote">This voice shapes its amp with a built-in contour, so attack and release live on its own knobs. The filter sweep below still works.</p>';
      h += row('env', 'fenv', 'Filter amt', -1, 1, env.fenv);
      h += row('env', 'hold', 'Hold', 0, 2, env.hold, 's');
    } else {
      h += row('cyc', 'rise', 'Rise', 0.02, 3, c.rise, 's');
      h += row('cyc', 'hold', 'Hold', 0, 2, c.hold, 's');
      h += row('cyc', 'fall', 'Fall', 0.02, 3, c.fall, 's');
      h += row('cyc', 'shape', 'Shape', -1, 1, c.shape);
      h += row('cyc', 'amount', 'Amount', 0, 1, c.amount);
    }
    h += '</div><div class="row end"><button class="btn primary" data-envclose>Done</button></div>';
    m.className = 'modal fxpanel envpanel'; m.innerHTML = '<div class="mcard" role="dialog" aria-modal="true" aria-label="Envelope">' + h + '</div>'; m.hidden = false;
    m.querySelectorAll('.emode').forEach((b) => b.addEventListener('click', () => { env.mode = b.dataset.m === 'cycle' ? 'cycle' : 'adsr'; if (env.mode === 'cycle') env.cyc.on = true; applyEnv(I); if (engine) engine.updateBus(I); updateLabels(); sfx('tab'); draw('.emode[data-m="' + env.mode + '"]'); }));
    m.querySelectorAll('.envparams input').forEach((r) => {
      const kind = r.dataset.kind, k = r.dataset.k, o = r.nextElementSibling;
      r.addEventListener('input', () => {
        const v = +r.value;
        if (kind === 'knob') { s.v[k] = v; if (engine) engine.updateBus(I); }
        else if (kind === 'env') { env[k] = v; if (engine) engine.updateBus(I); }
        else { env.cyc[k] = v; applyEnv(I); }
        if (o) o.textContent = envFmt(kind, k, I, v, r.max > 2 || k === 'hold' ? 's' : '');
        updateLabels();
      });
      r.addEventListener('dblclick', () => { const dv = kind === 'knob' ? knobDef(I, k).d : kind === 'env' ? 0 : defaultEnv().cyc[k]; r.value = dv; r.dispatchEvent(new Event('input', { bubbles: true })); });
    });
    const dn = m.querySelector('[data-envclose]'); if (dn) dn.addEventListener('click', closeModal);
    const f = (focus && m.querySelector(focus)) || m.querySelector('.emode'); if (f) f.focus();
  };
  modalBack = null; draw();
}

// ================================================================ generate, mutate, history
const SKIP = new Set(['level', 'pitch', 'fine', 'tone', 'tempo']);
const ADJ = ['Tidal', 'Velvet', 'Hollow', 'Neon', 'Midnight', 'Paper', 'Silver', 'Drowned', 'Static', 'Amber', 'Fractured', 'Lunar', 'Quiet', 'Electric', 'Glass', 'Ember', 'Feral', 'Ghost', 'Cobalt', 'Woven', 'Shattered', 'Distant', 'Golden', 'Restless'];
const NOUN = ['Hour', 'Mask', 'Tide', 'Signal', 'Lantern', 'Choir', 'Engine', 'Garden', 'Mirror', 'Orbit', 'Bloom', 'Circuit', 'Harbor', 'Comet', 'Arcana', 'Veil', 'Pulse', 'Archive', 'Rain', 'Spire', 'Moth', 'Relay', 'Prism', 'Gate'];
const AMB_NOUN = ['Shore', 'Fog', 'Aurora', 'Cathedral', 'Snowfield', 'Lagoon', 'Horizon', 'Drift', 'Tundra', 'Reverie', 'Hollow', 'Nocturne'];
const ROMAN = ['', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const GEN_MODES = ['minor', 'dorian', 'major', 'pentatonic'];
function rangeFor(I, id, r) {
  const lerp = (a, b) => a + (b - a) * r();
  if (I.kind === 'ambient') switch (id) {
    case 'space': return lerp(0.55, 0.95);
    case 'bells': return r() < 0.4 ? lerp(0, 0.15) : lerp(0.2, 0.65);
    case 'texture': return lerp(0, 0.7);
    case 'samples': return lerp(0.35, 1);
    case 'change': return lerp(0.2, 0.8);
    case 'grain': return lerp(0.3, 0.85);
    case 'bright': return lerp(0.2, 0.75);
    case 'wobble': return lerp(0, 0.6);
    case 'echo': return lerp(0.1, 0.7);
    case 'reverse': return lerp(0, 0.6);
    default: return r();
  }
  switch (id) {
    case 'attack': return r() < 0.6 ? lerp(0, 0.22) : lerp(0.25, 0.75);
    case 'decay': return lerp(0.12, 0.85);
    case 'release': return lerp(0.25, 0.75);
    case 'sustain': return r() < 0.3 ? lerp(0, 0.15) : lerp(0.35, 0.95);
    case 'glide': return r() < 0.7 ? 0 : lerp(0.1, 0.45);
    case 'bits': return r() < 0.5 ? 1 : lerp(0.35, 0.95);
    case 'rate': return r() < 0.5 ? 1 : lerp(0.5, 0.95);
    case 'space': return lerp(0.08, 0.6);
    case 'damping': return lerp(0.25, 0.85);
    case 'excite': case 'velocity': return lerp(0.4, 0.85);
    case 'width': return lerp(0.25, 0.9);
    case 'spread': case 'detune': return lerp(0, 0.45);
    case 'aux': return r() < 0.6 ? 0 : lerp(0.1, 0.5);
    case 'strum': return r() < 0.6 ? lerp(0, 0.15) : lerp(0.2, 0.6);
    case 'tempo': return lerp(0.15, 0.65);
    case 'length': return lerp(0.1, 0.6);
    case 'gate': return lerp(0.55, 1);
    case 'swing': return lerp(0, 0.7);
    case 'reverse': return lerp(0, 0.45);
    case 'stutter': return lerp(0, 0.45);
    case 'humanize': return lerp(0, 0.5);
    case 'variation': return lerp(0.1, 0.65);
    case 'density': return lerp(0.25, 0.85);
    default: return r();
  }
}
function snapshot(I) { const s = state[I.key]; return { v: { ...s.v }, model: s.model, scale: { ...s.scale }, song: s.song ? JSON.parse(JSON.stringify(s.song)) : null, clips: I.kind === 'tape' ? cloneClips() : null }; }
function pushHistory(I) { const s = state[I.key]; s.history.unshift({ ...snapshot(I), gen: { ...s.gen } }); s.history = s.history.slice(0, 8); }
function modelName(I) { const s = state[I.key]; if (!I.models.length) return ''; const m = I.models[s.model]; return Array.isArray(m) ? m[0] : m; }
// Sequential Ambient → Drum & bass: one coordinated workflow that makes two independent, editable
// tracks — an evolving ambient scene, then a fast breakbeat chop "song" at D&B tempo. Opt-in (seqGen).
let seqBusy = false;
function genSequential() {
  if (seqBusy) return; seqBusy = true;
  ensureAudio().then(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    try {
      announce('Generating ambient then drum & bass');
      toast('1 / 2 · Ambient scene…');
      let amb = project.tracks.find((t) => t.kind === 'ambient');
      if (!amb && project.tracks.length < MAX_TRACKS) { addTrack('ambient'); amb = project.tracks.find((t) => t.kind === 'ambient'); }
      if (amb) { select(amb.id); generate(byKey('ambient'), freshSeed()); }
      await wait(1100);
      toast('2 / 2 · Drum & bass…');
      let ch = project.tracks.find((t) => t.kind === 'chop');
      if (!ch && project.tracks.length < MAX_TRACKS) { addTrack('chop'); ch = project.tracks.find((t) => t.kind === 'chop'); }
      if (ch) { setBpm(172); if (!bank.chop) loadDemoChop(); ch.st.song = genSong(freshSeed()); select(ch.id); generate(byKey('chop'), freshSeed()); }
      toast('Ambient + drum & bass ready · play, edit or mix each');
      rumble(180, 0.6); sfx('gen');
    } catch (e) { diagPush && diagPush('seqgen', e.message); }
    seqBusy = false;
  });
}
function generate(I = current, seed = freshSeed()) {
  if (project.view === 'dnb') { dnbNextSound(); return null; }
  if (project.view === 'song') { songFinish(); return null; }
  if (isGuided() && project.view !== 'track') { toast('In a guided song you make each part on the Guide · open a track to generate sounds'); return null; }
  if (project.view !== 'bloom' && project.view !== 'track') { toast('Y makes a new sound on a track, or a new Bloom on the Bloom screen'); sfx('back'); return null; }
  if (project.view === 'bloom') {
    bloomPrev = JSON.parse(JSON.stringify({ rings: bloom.rings, gen: bloom.gen, prog: bloom.prog, mode: bloom.mode, barsPerCycle: bloom.barsPerCycle, barsPerChord: bloom.barsPerChord, key: { ...project.key } }));
    const name = genBloom(seed); renderScreen();
    toast('New bloom: ' + name); burstCenter(60); rumble(160, 0.7); sfx('gen'); if (!clock.playing) transportPlay().then(() => renderScreen());
    return bloom.gen;
  }
  // global instrument randomization: Generate can swap a melodic track to a random instrument (never Tape)
  if (opts.randomInst && currentTrack && project.view === 'track' && PART_KINDS.has(I.key)) {
    if (swapTrackKind(currentTrack, randomKind(I.key))) I = current;
  }
  if (SYNTHS.includes(I.key)) { generateSynth(I, seed); return null; }
  const s = state[I.key], r = mulberry32(seed);
  for (const p of I.pages) for (const k of p.knobs) if (!SKIP.has(k.id) && (I.kind !== 'tape' || REMIX_KNOBS.includes(k.id))) s.v[k.id] = clamp01(rangeFor(I, k.id, r));
  if (I.key === 'modal') {
    const ex = ['bow', 'blow', 'strike'];
    ex.forEach((id) => { s.v[id] = r() < 0.45 ? 0 : r(); });
    const lead = ex[Math.floor(r() * 3)];
    s.v[lead] = Math.max(s.v[lead], 0.5 + 0.45 * r());
    if (s.v.strike > 0.6 && s.v.bow < 0.1 && s.v.blow < 0.1) s.v.contour = r() * 0.3;
  }
  if (I.kind === 'ambient') { const lead = r() < 0.5 ? 'drone' : 'pad'; s.v[lead] = Math.max(s.v[lead], 0.45 + 0.4 * r()); }
  if (I.models.length) s.model = Math.floor(r() * I.models.length);
  let name;
  if (I.kind === 'tape') {
    if (tape.rec) tapeRecStop();
    genTape(seed);
    name = ADJ[Math.floor(r() * ADJ.length)] + ' ' + NOUN[Math.floor(r() * NOUN.length)] + ' Remix';
  } else if (I.kind === 'chop') {
    if (!bank.chop) loadDemoChop();
    recomputeSlices();
    s.song = genSong(seed);
    name = ADJ[Math.floor(r() * ADJ.length)] + ' ' + NOUN[Math.floor(r() * NOUN.length)];
  } else {
    name = ADJ[Math.floor(r() * ADJ.length)] + ' ' + (I.kind === 'ambient' ? AMB_NOUN : NOUN)[Math.floor(r() * (I.kind === 'ambient' ? AMB_NOUN : NOUN).length)];
  }
  s.gen = { name, seed, base: name, mut: 0 };
  pushHistory(I);
  allOff();
  renderAll(); flashPlate();
  if (engine) engine.updateBus(I);
  reveal(I, s.gen);
  burstCenter(140); plateKick(1.4);
  announce('New ' + (I.kind === 'tape' ? 'remix' : I.kind === 'chop' ? 'song' : I.kind === 'ambient' ? 'scene' : 'sound') + ': ' + name);
  if (I.kind === 'ambient') sceneRestart();
  else if (I.kind === 'chop') { songStop(); songStart(); }
  else if (I.kind === 'tape') { tape.playing = false; tapePlay(0); }
  else if (engine && engine.ctx.state === 'running') audition();
  return s.gen;
}
// ---------------- synth Generate: try 4 candidates offline, drop silent or harsh ones, keep the best, match its loudness
const SYNTHS = ['macro', 'shape', 'resonator', 'modal', 'orbit'];
let generating = false;
// Character first: Generate picks a shape (pluck, pad, keys, lead, bell, drone) that sets the envelope
// and the room, then rolls the character knobs with a push toward the edges, where the memorable sounds live.
const GEN_SHAPES = [
  { n: 'pluck', env: { attack: [0, 0.04], decay: [0.12, 0.42], sustain: [0, 0.15], release: [0.15, 0.5] }, space: [0.1, 0.45] },
  { n: 'pad', env: { attack: [0.45, 0.85], decay: [0.5, 0.9], sustain: [0.7, 1], release: [0.5, 0.9] }, space: [0.35, 0.8], width: [0.5, 1] },
  { n: 'keys', env: { attack: [0, 0.08], decay: [0.35, 0.6], sustain: [0.2, 0.5], release: [0.3, 0.6] }, space: [0.15, 0.5] },
  { n: 'lead', env: { attack: [0, 0.12], decay: [0.3, 0.6], sustain: [0.6, 0.9], release: [0.15, 0.4] }, space: [0, 0.3], width: [0, 0.4] },
  { n: 'bell', env: { attack: [0, 0.02], decay: [0.6, 0.95], sustain: [0, 0.05], release: [0.6, 0.95] }, space: [0.3, 0.7] },
  { n: 'drone', env: { attack: [0.6, 0.95], decay: [0.6, 1], sustain: [0.85, 1], release: [0.7, 1] }, space: [0.5, 0.95], width: [0.6, 1] }
];
const GEN_CHAR = new Set(['harmonics', 'timbre', 'morph', 'color', 'scan', 'motion', 'fm', 'drive', 'bright', 'cutoff', 'resonance', 'envAmt', 'drift', 'detune', 'sub', 'structure', 'brightness', 'position', 'excite', 'geometry', 'sweep', 'shape', 'bits', 'rate', 'punch', 'noise', 'feedback', 'ratioB', 'ratioC', 'ratioD']);
function randomizeSynth(I, cand, r) {
  const edge = () => { const x = r(); return r() < 0.5 ? x * x * 0.5 : 1 - x * x * 0.5; }; // pushed toward 0 or 1
  const lerp = (a, b) => a + (b - a) * r();
  const shape = GEN_SHAPES[Math.floor(r() * GEN_SHAPES.length)];
  cand.shape = shape.n;
  for (const p of I.pages) for (const k of p.knobs) if (!SKIP.has(k.id)) cand.v[k.id] = clamp01(GEN_CHAR.has(k.id) && r() < 0.6 ? edge() : rangeFor(I, k.id, r));
  if (!I.kind) {
    for (const [id, range] of Object.entries(shape.env)) if (knobDef(I, id)) cand.v[id] = lerp(range[0], range[1]);
    if (shape.space && knobDef(I, 'space')) cand.v.space = lerp(shape.space[0], shape.space[1]);
    if (shape.width && knobDef(I, 'width')) cand.v.width = lerp(shape.width[0], shape.width[1]);
  }
  if (I.key === 'modal') {
    const ex = ['bow', 'blow', 'strike'];
    ex.forEach((id) => { cand.v[id] = r() < 0.45 ? 0 : r(); });
    const lead = ex[Math.floor(r() * 3)];
    cand.v[lead] = Math.max(cand.v[lead], 0.5 + 0.45 * r());
    if (cand.v.strike > 0.6 && cand.v.bow < 0.1 && cand.v.blow < 0.1) cand.v.contour = r() * 0.3;
  }
  if (I.models.length) cand.model = Math.floor(r() * I.models.length);
}
async function measureCandidate(I, cand) {
  const sr = 24000, ctx = new OfflineAudioContext(1, Math.floor(sr * 1.4), sr), E = new Engine(ctx);
  await E.init();
  const saved = state[I.key];
  state[I.key] = { ...saved, v: cand.v, model: cand.model };
  try {
    const P = params(I), B = E.buses[I.key];
    E.updateBus(I, B);
    const f = midiFreq(noteMidi(I, 4));
    const v = I.key === 'macro' ? macroVoice(E, B, f, 0.8, P, cand.model, 0, null) : I.key === 'shape' ? shapeVoice(E, B, f, 0.8, P, cand.model, 0, null)
      : I.key === 'resonator' ? resonatorVoice(E, B, f, 0.8, P, cand.model, 0) : I.key === 'orbit' ? orbitVoice(E, B, f, 0.8, P, cand.model, 0)
      : I.key === 'flux' ? fluxVoice(E, B, f, 0.8, P, cand.model, 0, null) : I.key === 'drift' ? driftVoice(E, B, f, 0.8, P, cand.model, 0, null) : modalVoice(E, B, f, 0.8, P, 0);
    void v; // held for the whole render: some voices (bowed, blown) only sound while a note is held
  } finally { state[I.key] = saved; }
  const d = (await ctx.startRendering()).getChannelData(0);
  let peak = 0, sum = 0, zc = 0, nan = false;
  for (let i = 0; i < d.length; i++) { const x = d[i]; if (!isFinite(x)) { nan = true; break; } peak = Math.max(peak, Math.abs(x)); sum += x * x; if (i && (x >= 0) !== (d[i - 1] >= 0)) zc++; }
  return { peak, rms: Math.sqrt(sum / d.length), zcr: zc / d.length, nan };
}
function scoreSound(m) {
  if (!m || m.nan || m.peak < 0.004) return -Infinity;      // silent or broken: never pick it
  let s = 0;
  if (m.zcr > 0.16) s -= (m.zcr - 0.16) * 30;               // mostly fizz and noise: harsh
  const body = m.rms / m.peak;
  if (body < 0.06) s -= 2;                                  // only a click
  if (m.peak > 0.95) s -= 1;                                // clipping before the level match
  return s + Math.min(body, 0.4) * 2;
}
async function generateSynth(I, seed) {
  if (generating) return; generating = true;
  const s = state[I.key], track = currentTrack;
  try {
    let best = null, bestS = -Infinity;
    const hist = (generateSynth.hist = generateSynth.hist || {})[I.key] || ((generateSynth.hist[I.key] = []));
    for (let c = 0; c < 4; c++) {
      const sd = (seed + c * 2654435761) >>> 0, cand = { v: { ...s.v }, model: s.model, seed: sd };
      randomizeSynth(I, cand, mulberry32(sd));
      if (c < 2 && I.models.length > 1 && cand.model === s.model) cand.model = (cand.model + 1 + (sd % (I.models.length - 1))) % I.models.length; // half the dice must leave the current model
      try { cand.m = await measureCandidate(I, cand); } catch (e) { cand.m = null; }
      let sc = scoreSound(cand.m);
      if (cand.m) for (const h of hist) { // push away from what Generate just made
        sc -= (cand.model === h.model ? 1.1 : 0) + Math.max(0, 0.9 - Math.abs(cand.m.zcr - h.zcr) * 35) + Math.max(0, 0.7 - Math.abs(cand.m.rms / Math.max(0.001, cand.m.peak) - h.body) * 5) + (cand.shape === h.shape ? 0.8 : 0);
      }
      const lk = knobDef(I, 'level');
      if (cand.m && lk) { const room = lk.max - mapVal(lk, cand.v.level), reach = cand.m.peak * Math.pow(10, room / 20); if (reach < 0.12) sc -= 6; } // too quiet even at full level
      if (!best || sc > bestS) { best = cand; bestS = sc; }
    }
    const k = knobDef(I, 'level');
    if (best.m && best.m.peak > 0.004 && k) {
      const db = mapVal(k, best.v.level), nd = Math.max(k.min, Math.min(k.max, db + 20 * Math.log10(0.16 / best.m.peak)));
      best.v.level = clamp01((nd - k.min) / (k.max - k.min));
    }
    if (currentTrack !== track) return;                     // you moved to another track while it was thinking
    Object.assign(s.v, best.v); s.model = best.model;
    if (best.m) { hist.push({ model: best.model, zcr: best.m.zcr, body: best.m.rms / Math.max(0.001, best.m.peak), shape: best.shape }); if (hist.length > 4) hist.shift(); }
    const r = mulberry32(best.seed);
    const name = ADJ[Math.floor(r() * ADJ.length)] + ' ' + NOUN[Math.floor(r() * NOUN.length)];
    s.gen = { name, seed: best.seed, base: name, mut: 0 };
    pushHistory(I); allOff(); renderAll(); flashPlate();
    if (engine) engine.updateBus(I);
    reveal(I, s.gen); burstCenter(140); plateKick(1.4); rumble(160, 0.7); sfx('gen');
    announce('New sound: ' + name);
    if (engine && engine.ctx.state === 'running') audition();
  } finally { generating = false; }
}
function mutate(I = current, amount = 0.5) {
  if (project.view === 'bloom') { mutateBloom(); renderScreen(); toast('Bloom mutated'); return null; }
  if (project.view !== 'track') return null;
  const s = state[I.key], seed = freshSeed(), r = mulberry32(seed);
  // pick a few knobs and move them far: three bold steps read as a new idea, sixteen timid ones read as mush
  const pool = [];
  for (const p of I.pages) for (const k of p.knobs) if (!SKIP.has(k.id) && k.id !== 'slices' && k.id !== 'length' && (I.kind !== 'tape' || REMIX_KNOBS.includes(k.id))) pool.push(k.id);
  const n = Math.min(pool.length, 2 + Math.floor(r() * 3));
  for (let i = 0; i < n; i++) {
    const id = pool.splice(Math.floor(r() * pool.length), 1)[0];
    const d = (r() < 0.5 ? -1 : 1) * (0.25 + r() * 0.45) * Math.max(0.4, amount * 1.4);
    s.v[id] = clamp01(s.v[id] + d < 0 || s.v[id] + d > 1 ? s.v[id] - d : s.v[id] + d); // bounce off the ends instead of parking there
  }
  if (I.kind === 'tape') mutateTape(r);
  if (I.models.length && !I.kind && amount > 0.4 && r() < 0.4) s.model = (s.model + 1 + Math.floor(r() * (I.models.length - 1))) % I.models.length;
  if (I.kind === 'chop' && s.song) {
    const n = chopSlices.length;
    s.song.tracks.forEach((tr) => { for (let k = 0; k < 2; k++) { const st = Math.floor(r() * 16); if (tr.steps[st] >= 0 && r() < 0.5) tr.steps[st] = -1; else tr.steps[st] = Math.floor(r() * n); } });
    s.song.seed = seed;
  }
  if (I.kind === 'ambient' && scene.on) { scene.chord = [0, 3, 4, 5][Math.floor(r() * 4)]; retuneDrone(2); }
  const base = s.gen ? s.gen.base : I.presets[s.preset].name, m = Math.min(ROMAN.length - 1, (s.gen ? s.gen.mut : 0) + 1);
  s.gen = { name: base + ' ' + ROMAN[m], seed, base, mut: m };
  pushHistory(I);
  renderAll(); flashPlate();
  if (engine) engine.updateBus(I);
  if (I.kind === 'ambient') sceneUpdate();
  toast('Mutated → ' + s.gen.name);
  burstCenter(50); plateKick(0.8);
  announce('Mutated: ' + s.gen.name);
  return s.gen;
}
function restore(I, h) {
  const s = state[I.key];
  Object.assign(s.v, h.v); s.model = h.model; s.scale = { ...h.scale }; s.gen = { ...h.gen };
  if (h.song) { s.song = JSON.parse(JSON.stringify(h.song)); recomputeSlices(); remapSong(); }
  if (h.clips) { pushUndo(); tape.clips = cloneClips(h.clips); tape.sel = null; tape.range = null; if (tape.playing) tapePlay(tapePos()); }
  allOff(); renderAll(); flashPlate(); if (engine) engine.updateBus(I);
  if (I.kind === 'ambient' && scene.on) sceneRestart();
  toast('Back to ' + h.gen.name);
}
function audition() { [0, 2, 4, 7].forEach((idx, i) => { setTimeout(() => { noteOn(idx, 0.7); setTimeout(() => noteOff(idx), 260); }, 380 + i * 150); }); }
function renderHistory() {
  const I = current, s = state[I.key], box = $('histCards'); if (!box) return;
  box.innerHTML = '';
  if (!s.history.length) { box.innerHTML = '<span class="empty">Press Generate to start a run of new ' + (I.kind === 'chop' ? 'songs' : I.kind === 'ambient' ? 'scenes' : 'sounds') + '.</span>'; return; }
  s.history.forEach((h) => {
    const b = el('button'); b.title = h.gen.name; b.setAttribute('aria-label', 'Restore ' + h.gen.name);
    if (s.gen && s.gen.seed === h.gen.seed) b.classList.add('now');
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    drawSigil(c, h.gen.seed, I.accent, false);
    b.appendChild(c); b.addEventListener('click', () => restore(I, h));
    box.appendChild(b);
  });
}
function drawSigil(c, seed, acc, big) {
  const g = c.getContext('2d'), W = c.width, H = c.height, r = mulberry32(seed ^ 0x9e3779b9);
  g.setTransform(1, 0, 0, 1, 0, 0);
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, T.hero1 || '#0a1a7a'); bg.addColorStop(1, T.hero2 || '#040a2b');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const cx = W / 2, cy = H / 2, R = W * 0.36, n = 3 + Math.floor(r() * 6), step = 1 + Math.floor(r() * Math.max(1, (n - 1) / 2)), rot = r() * Math.PI * 2;
  const pts = []; for (let i = 0; i < n; i++) { const a = rot + i / n * Math.PI * 2; pts.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R]); }
  g.strokeStyle = hexA(T.pop2, 0.55); g.lineWidth = Math.max(1, W / 90);
  g.beginPath(); g.arc(cx, cy, R * 1.12, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = acc; g.lineWidth = Math.max(1.5, W / 40);
  g.beginPath(); let i = 0; for (let k = 0; k <= n; k++) { const p = pts[i % n]; k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); i += step; } g.stroke();
  g.fillStyle = T.ink; pts.forEach(([x, y]) => { g.beginPath(); const s = W / 28; g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.fill(); });
  g.save(); g.translate(cx, cy); g.rotate(-0.25 + r() * 0.5);
  g.fillStyle = T.signal; g.fillRect(-W * 0.6, -W * 0.03, W * 1.2, W * 0.06); g.restore();
  if (big) { g.fillStyle = hexA(T.ink, 0.85); g.font = 'italic 400 ' + Math.round(W / 7.5) + 'px "Instrument Serif", Georgia, serif'; g.fillText('#' + (seed % 1000).toString().padStart(3, '0'), W * 0.07, H * 0.93); }
}
let revealTimer = 0;
function reveal(I, gen) {
  const r = $('reveal');
  drawSigil($('revealSigil'), gen.seed, I.accent, true);
  $('revealName').textContent = gen.name;
  const s = state[I.key];
  $('revealLine').textContent = I.kind === 'tape' ? 'Tape remix · ' + tape.clips.length + ' clips · ' + Math.round(params(I).tempo) + ' bpm' : I.kind === 'chop' ? 'Chop · ' + Math.round(params(I).tempo) + ' bpm · ' + s.song.arr.length + ' bars'
    : I.name + (I.models.length ? ' · ' + modelName(I) : '') + ' · ' + NOTE[s.scale.root] + ' ' + s.scale.mode;
  r.classList.remove('on'); void r.offsetWidth; r.classList.add('on');
  clearTimeout(revealTimer); revealTimer = setTimeout(() => r.classList.remove('on'), reduceMotion ? 900 : 2300);
}
let toastTimer = 0;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 1600); }
function announce(msg) { $('srLive').textContent = msg; }

