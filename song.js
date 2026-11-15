'use strict';
// Rig preview: Song. Turns loops into a track.
//   Sections: a timeline of named sections (Intro, Build, Drop...), each a few bars long, with every track
//   switched on or off, a master filter position and an optional riser (the filter opens across the section).
//   Finish Song: writes a whole arrangement from your loops in one press. Edit it after.
//   Mix effects: Echo send per track (tempo-synced), and a master Filter and Drive.
//   Export: Song mode renders the whole arrangement, not 8 bars.
const SONG_NAMES = ['Intro', 'Build', 'Drop', 'Break', 'Verse', 'Bridge', 'Outro'];
const songRT = { sec: -1, was: false, timer: 0, head: null };
function songOf(make) { if (!project.song && make) project.song = { sections: [], mode: 'loop', fx: { filter: 0, drive: 0 } }; return project.song; }
function songBars() { const s = project.song; return s && s.mode === 'song' && s.sections.length ? s.sections.reduce((n, x) => n + x.bars, 0) : 0; }
function songTotalBars() { const s = project.song; return s ? s.sections.reduce((n, x) => n + x.bars, 0) : 0; }
function songHasContent(tr) { return partNotes(tr) > 0 || (tr.kind === 'chop' && tr.st.song && tr.st.song.tracks.some((t) => t.steps.some((x) => x >= 0))) || tr.kind === 'ambient' || (tr.kind === 'tape' && tape.clips.length > 0); }
// what each track is for, so Finish Song knows what to drop out
function songRole(tr) {
  const n = tr.name.toLowerCase();
  if (tr.kind === 'orbit' && tr.st.model === 0 || /kick/.test(n)) return 'kick';
  if (tr.kind === 'orbit' && [1, 2, 3].includes(tr.st.model) || /snare|hat|perc|clap/.test(n)) return 'drums';
  if (tr.kind === 'chop' || tr.kind === 'crate' || /drum|beat|break/.test(n)) return 'kick';
  if (tr.kind === 'shape' || /bass|sub/.test(n)) return 'bass';
  if (tr.kind === 'ambient' || /pad|air|scene/.test(n)) return 'pad';
  return 'melody';
}
// ---------------- Finish Song: one press writes an arrangement from the loops you have
function songFinish() {
  const s = songOf(true), trs = project.tracks.filter(songHasContent);
  if (!trs.length) return toast('Record a part first, then Finish Song can arrange it');
  const roles = {}; for (const tr of trs) roles[tr.id] = songRole(tr);
  const has = (r) => trs.some((t) => roles[t.id] === r);
  const on = (keep) => { const o = {}; for (const t of trs) if (keep(roles[t.id], t)) o[t.id] = true; return o; };
  const all = on(() => true);
  const plan = [
    ['Intro', 4, on((r) => r === 'pad' || r === 'melody' || (!has('melody') && !has('pad') && r === 'bass')), -0.45, false],
    ['Build', 4, on((r) => r !== 'kick'), -0.25, true],
    ['Drop', 8, all, 0, false],
    ['Break', 4, on((r) => r !== 'kick' && r !== 'drums'), -0.35, false],
    ['Build', 4, on((r) => r === 'drums' || r === 'bass' || r === 'kick'), 0.3, true],
    ['Drop', 8, all, 0, false],
    ['Outro', 4, on((r) => r === 'pad' || r === 'melody' || r === 'bass'), -0.55, false]
  ].map(([name, bars, o, filter, riser]) => ({ name, bars, on: Object.keys(o).length ? o : all, filter, riser }));
  s.sections = plan; s.mode = 'song'; songRT.sec = -1;
  saveProject(true); toast('Song finished · ' + songTotalBars() + ' bars. Play it, then tweak the sections.'); sfx('gen'); burstCenter(140); rumble(120, 0.6);
  if (project.view === 'song') renderScreen();
}
function songAddSection(after) {
  const s = songOf(true), src = s.sections[after] || s.sections[s.sections.length - 1];
  const sec = src ? JSON.parse(JSON.stringify(src)) : { name: 'Drop', bars: 4, on: Object.fromEntries(project.tracks.map((t) => [t.id, true])), filter: 0, riser: false };
  sec.name = SONG_NAMES[(SONG_NAMES.indexOf(sec.name) + 1) % SONG_NAMES.length];
  s.sections.splice(after + 1, 0, sec); if (s.mode !== 'song') s.mode = 'song';
  saveProject(true); renderScreen(); sfx('select');
}
// ---------------- playback: as the clock passes each section, tracks switch and the filter moves
function songWhere() {
  const s = project.song; if (!s || s.mode !== 'song' || !s.sections.length) return null;
  const total = songTotalBars(), bar = Math.floor(clockBeat() / 4) % total; let acc = 0;
  for (let i = 0; i < s.sections.length; i++) { const sec = s.sections[i]; if (bar < acc + sec.bars) return { i, sec, bar, into: bar - acc, k: (clockBeat() / 4 - Math.floor(clockBeat() / 4) + bar - acc) / sec.bars, total }; acc += sec.bars; }
  return null;
}
function songFrame() {
  const E = engine, w = E && clock.playing && !(typeof dnb !== 'undefined' && dnb.arranging) && !(typeof stg !== 'undefined' && stg.on) ? songWhere() : null;
  if (!w) {
    if (songRT.was) { songRT.was = false; songRT.sec = -1; for (const t of project.tracks) t.arrMute = false; applyMix(); songFilter(project.song ? project.song.fx.filter : 0); if (project.view === 'song') songHeadDraw(null); }
    return;
  }
  songRT.was = true;
  if (songRT.sec !== w.i) { songRT.sec = w.i; for (const t of project.tracks) t.arrMute = !w.sec.on[t.id]; applyMix(); if (project.view === 'song') songMarkLive(w.i); if (w.i === 0 && w.into === 0 && typeof burstCenter === 'function') void 0; }
  const f = w.sec.riser ? w.sec.filter + (0 - w.sec.filter) * Math.min(1, w.k * 1.05) : w.sec.filter;
  songFilter(f + (project.song.fx.filter || 0));
  if (project.view === 'song') songHeadDraw(w);
}
songRT.timer = setInterval(() => { try { songFrame(); } catch (e) { diagPush('song', e.message); } }, 40);
// ---------------- the master chain: Filter (one knob, low-pass to the left, high-pass to the right) and Drive
function songFx(E) {
  if (E.mfx) return E.mfx;
  const ctx = E.ctx, lp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter(), ws = ctx.createWaveShaper(), g = ctx.createGain();
  lp.type = 'lowpass'; lp.frequency.value = 20000; lp.Q.value = 0.9; hp.type = 'highpass'; hp.frequency.value = 20; hp.Q.value = 0.8;
  ws.curve = songDriveCurve(0); ws.oversample = '2x'; g.gain.value = 1;
  // a gentle glue compressor: barely works on a quiet mix, holds a loud one together
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -15; comp.knee.value = 18; comp.ratio.value = 2.4; comp.attack.value = 0.012; comp.release.value = 0.22;
  try { E.master.disconnect(E.limiter); } catch (e) {}
  E.master.connect(hp); hp.connect(lp); lp.connect(ws); ws.connect(g); g.connect(comp); comp.connect(E.limiter);
  // echo: one tempo-synced delay every track can send to
  const dl = ctx.createDelay(2), fb = ctx.createGain(), tone = ctx.createBiquadFilter(), out = ctx.createGain();
  fb.gain.value = 0.42; tone.type = 'lowpass'; tone.frequency.value = 3200; out.gain.value = 0.9;
  dl.connect(tone); tone.connect(fb); fb.connect(dl); tone.connect(out); out.connect(E.master);
  E.mfx = { lp, hp, ws, g, dl, fb, tone, out, drive: 0 };
  songEchoTime(E);
  return E.mfx;
}
function songDriveCurve(k) { const n = 512, c = new Float32Array(n), a = 1 + k * 14; for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(a * x) / Math.tanh(a); } return c; }
function songEchoTime(E) { const fx = E.mfx; if (!fx) return; fx.dl.delayTime.setTargetAtTime(Math.min(1.9, 60 / clock.bpm * 0.75), E.ctx.currentTime, 0.05); }
function songFilter(f) {
  const E = engine; if (!E) return; const fx = songFx(E), t = E.ctx.currentTime; f = Math.max(-1, Math.min(1, f));
  fx.lp.frequency.setTargetAtTime(f < 0 ? 20000 * Math.pow(2, f * 7) : 20000, t, 0.03);
  fx.hp.frequency.setTargetAtTime(f > 0 ? 20 * Math.pow(2, f * 8) : 20, t, 0.03);
}
function songApplyFx() {
  const E = engine; if (!E) return; const fx = songFx(E), s = project.song, t = E.ctx.currentTime;
  const d = s ? s.fx.drive || 0 : 0; if (fx.drive !== d) { fx.drive = d; fx.ws.curve = songDriveCurve(d); fx.g.gain.setTargetAtTime(1 - d * 0.35, t, 0.05); }
  if (!songRT.was) songFilter(s ? s.fx.filter || 0 : 0);
  songEchoTime(E);
  for (const tr of project.tracks) {
    const B = E.tbus[tr.id]; if (!B) continue;
    if (!B.echo) { B.echo = E.ctx.createGain(); B.echo.gain.value = 0; B.pan.connect(B.echo); B.echo.connect(fx.dl); }
    const audible = !tr.mute && !tr.arrMute;
    B.echo.gain.setTargetAtTime(audible ? (tr.echo || 0) * 0.7 : 0, t, 0.03);
  }
}
const _applyMixRaw = applyMix;
applyMix = function () { _applyMixRaw(); try { songApplyFx(); } catch (e) {} }; // eslint-disable-line no-func-assign

// ---------------- the Song screen
function songMarkLive(i) { document.querySelectorAll('.ssec').forEach((e, k) => e.classList.toggle('live', k === i)); }
function songHeadDraw(w) {
  const h = $('songHead'); if (!h) return;
  if (!w) { h.hidden = true; const p = $('songPos'); if (p) p.textContent = project.song && project.song.mode === 'song' ? 'Stopped' : 'Loop mode'; return; }
  h.hidden = false; const total = w.total, before = project.song.sections.slice(0, w.i).reduce((n, x) => n + x.bars, 0);
  const g = h.parentElement.querySelector('.songgrid'), gw = g ? g.scrollWidth - 154 : 600;
  h.style.left = (154 + (before + w.k * w.sec.bars) / total * gw).toFixed(1) + 'px';
  const p = $('songPos'); if (p) p.textContent = w.sec.name + ' · bar ' + (w.into + 1) + ' of ' + w.sec.bars + ' · ' + (w.bar + 1) + ' / ' + total;
}
function renderSong(box) { // eslint-disable-line no-unused-vars
  const s = songOf(true), total = songTotalBars(), trs = project.tracks;
  const secs = s.sections;
  const head = '<div class="schead"><button class="back" data-go="home">‹ Home</button><h1 class="sctitle" style="text-shadow: 4px 4px 0 var(--pop2)">Song</h1><p class="scsub">Loops become a track. Switch tracks on and off per section, add risers, then export the whole thing.</p><span class="grow"></span>'
    + '<div class="seg smode" role="group" aria-label="Play mode"><button data-mode="loop" aria-pressed="' + (s.mode !== 'song') + '" title="Everything loops, as on the track screens">Loop</button><button data-mode="song" aria-pressed="' + (s.mode === 'song') + '" title="Play the sections in order">Song</button></div>'
    + '<button class="gen-btn" id="songFinish" title="Write an arrangement from your loops"><span class="pad round y">Y</span>' + (secs.length ? 'Finish again' : 'Finish song') + '</button></div>';
  let grid = '';
  if (!secs.length) grid = '<div class="songempty"><b>No sections yet.</b><span>Press <em>Finish song</em> and Rig writes an intro, builds, drops and an outro from the loops you have. Or add sections by hand.</span><button class="act" id="songAdd0">+ Add a section</button></div>';
  else {
    const cols = secs.map((x) => 'minmax(0, ' + x.bars + 'fr)').join(' ');
    grid = '<div class="songwrap"><div class="songgrid" style="grid-template-columns: 150px ' + cols + '"><span class="corner"><small id="songPos">' + (s.mode === 'song' ? 'Stopped' : 'Loop mode') + '</small></span>'
      + secs.map((x, i) => '<div class="ssec" data-sec="' + i + '"><button class="sname" data-rename="' + i + '" title="Rename">' + esc(x.name) + '</button><span class="sbars"><button data-bars="' + i + '" data-d="-1" aria-label="Shorter">−</button><b>' + x.bars + '</b><button data-bars="' + i + '" data-d="1" aria-label="Longer">+</button></span>'
        + '<label class="sfilt" title="Filter: left closes it down, right thins it out"><input type="range" min="-1" max="1" step="0.05" value="' + x.filter + '" data-filter="' + i + '" aria-label="' + esc(x.name) + ' filter"></label>'
        + '<span class="srow2"><button class="sriser" data-riser="' + i + '" aria-pressed="' + !!x.riser + '" title="Riser: the filter opens across the section">Riser</button><button class="sadd" data-add="' + i + '" title="Add a section after this one">+</button><button class="sdel" data-del="' + i + '" aria-label="Delete section">×</button></span></div>').join('')
      + trs.map((tr) => { const I = byKey(tr.kind); return '<div class="sgh" style="--c:' + I.accent + '"><b>' + esc(tr.name) + '</b><small>' + (songHasContent(tr) ? I.name : 'empty') + '</small></div>' + secs.map((x, i) => '<button class="scell' + (x.on[tr.id] ? ' on' : '') + '" data-cell="' + i + '" data-tr="' + tr.id + '" style="--c:' + I.accent + '" aria-pressed="' + !!x.on[tr.id] + '" aria-label="' + esc(tr.name) + ' in ' + esc(x.name) + '"><i></i></button>').join(''); }).join('')
      + '</div><i class="songhead" id="songHead" hidden></i></div>';
  }
  const fx = '<div class="songfx"><b>Master</b><label><span>Filter</span><input type="range" min="-1" max="1" step="0.02" value="' + (s.fx.filter || 0) + '" id="songFilter"><small>' + songFilterText(s.fx.filter || 0) + '</small></label><label><span>Drive</span><input type="range" min="0" max="1" step="0.02" value="' + (s.fx.drive || 0) + '" id="songDrive"><small>' + Math.round((s.fx.drive || 0) * 100) + '%</small></label>'
    + '<span class="note">Echo per track lives on the Mix screen. ' + (total ? total + ' bars · about ' + Math.round(total * 240 / clock.bpm) + ' s. Export renders the whole song.' : '') + '</span>'
    + '<button class="act" id="songPlay">' + (clock.playing ? 'Stop' : 'Play song') + '</button><button class="act alt" data-go="export">Export ›</button></div>';
  box.innerHTML = head + grid + fx + dialBar(dialsFor(project.view), 'A toggles a track in a section · Y finishes the song · hold B stops');
  wireGo(box);
  box.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { s.mode = b.dataset.mode; if (s.mode === 'song' && !secs.length) return songFinish(); songRT.sec = -1; saveProject(true); renderScreen(); sfx('select'); }));
  $('songFinish').addEventListener('click', songFinish);
  const a0 = $('songAdd0'); if (a0) a0.addEventListener('click', () => songAddSection(-1));
  box.querySelectorAll('[data-cell]').forEach((b) => b.addEventListener('click', () => { const x = secs[+b.dataset.cell]; if (x.on[b.dataset.tr]) delete x.on[b.dataset.tr]; else x.on[b.dataset.tr] = true; b.classList.toggle('on'); b.setAttribute('aria-pressed', String(!!x.on[b.dataset.tr])); songRT.sec = -1; saveProject(true); sfx('move'); }));
  box.querySelectorAll('[data-bars]').forEach((b) => b.addEventListener('click', () => { const x = secs[+b.dataset.bars]; x.bars = Math.max(1, Math.min(32, x.bars + +b.dataset.d * (x.bars >= 4 ? 2 : 1))); saveProject(true); renderScreen(); sfx('move'); }));
  box.querySelectorAll('[data-filter]').forEach((r) => r.addEventListener('input', () => { secs[+r.dataset.filter].filter = +r.value; if (songRT.sec === +r.dataset.filter) songFilter(+r.value); saveProject(true); }));
  box.querySelectorAll('[data-riser]').forEach((b) => b.addEventListener('click', () => { const x = secs[+b.dataset.riser]; x.riser = !x.riser; b.setAttribute('aria-pressed', String(x.riser)); saveProject(true); sfx('select'); }));
  box.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => songAddSection(+b.dataset.add)));
  box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => { secs.splice(+b.dataset.del, 1); if (!secs.length) s.mode = 'loop'; songRT.sec = -1; saveProject(true); renderScreen(); sfx('back'); }));
  box.querySelectorAll('[data-rename]').forEach((b) => b.addEventListener('click', () => { const x = secs[+b.dataset.rename]; x.name = SONG_NAMES[(SONG_NAMES.indexOf(x.name) + 1) % SONG_NAMES.length]; b.textContent = x.name; saveProject(true); sfx('move'); }));
  $('songFilter').addEventListener('input', (e) => { s.fx.filter = +e.target.value; e.target.nextElementSibling.textContent = songFilterText(s.fx.filter); applyMix(); });
  $('songFilter').addEventListener('dblclick', (e) => { s.fx.filter = 0; e.target.value = '0'; e.target.nextElementSibling.textContent = songFilterText(0); applyMix(); });
  $('songDrive').addEventListener('input', (e) => { s.fx.drive = +e.target.value; e.target.nextElementSibling.textContent = Math.round(s.fx.drive * 100) + '%'; applyMix(); });
  $('songPlay').addEventListener('click', () => { if (s.mode !== 'song' && secs.length) s.mode = 'song'; playToggle(); setTimeout(renderScreen, 60); });
  const w = songWhere(); if (w && clock.playing) { songMarkLive(w.i); songHeadDraw(w); }
}
function songFilterText(f) { return Math.abs(f) < 0.03 ? 'Open' : f < 0 ? 'Low-pass ' + Math.round(-f * 100) + '%' : 'High-pass ' + Math.round(f * 100) + '%'; }
