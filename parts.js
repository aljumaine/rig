'use strict';
// Rig preview: parts. Every synth track can hold a loop you play yourself.
// Press Rec, play the pads in time; notes land on the 16th-note grid and loop on the project clock.
// Notes are stored as scale degrees, so a part follows the project key.

const PART_KINDS = new Set(['macro', 'shape', 'resonator', 'modal', 'orbit', 'flux', 'prism', 'drift', 'cipher', 'crate']);
const partRT = { rec: false, trackId: null, open: new Map(), undo: null, cursor: {}, example: null, metroWas: false, countUntil: 0, lastFlash: {}, pre: {}, first: {} };
function partOf(tr, make) { if (tr && !tr.st.part && make) tr.st.part = { bars: 2, notes: [] }; return tr ? tr.st.part : null; }
const partNotes = (tr) => (tr && tr.st.part ? tr.st.part.notes.length : 0);
function degOfIdx(tr, idx) { const sc = tr.st.scale; return idx + SCALES[sc.mode].length * sc.oct; }
function degMidi(tr, deg) { const sc = tr.st.scale, steps = SCALES[sc.mode], n = steps.length, o = Math.floor(deg / n), d = ((deg % n) + n) % n; return 12 + sc.root + steps[d] + 12 * o; }
const pos16 = () => clockBeat() * 4;

// ---------------- recording
function partCanRec() { return (project.view === 'track' || (project.view === 'dnb' && !!document.getElementById('gPads'))) && PART_KINDS.has(current.key) && currentTrack; }
function partRecToggle() { return partRT.rec ? partRecStop() : partRecStart(); }
function partRecStart() {
  if (!partCanRec()) return;
  const tr = currentTrack, p = partOf(tr, true);
  partExampleStop();
  partRT.undo = { trackId: tr.id, notes: p.notes.map((n) => ({ ...n })) };
  partRT.rec = true; partRT.trackId = tr.id; partRT.open.clear();
  partRT.metroWas = clock.metro; clock.metro = true;
  if (!clock.playing) countIn().then(() => transportPlay());
  sfx('select'); renderPartBar(); if (typeof refreshGuidePlay === 'function') refreshGuidePlay();
}
function partRecStop(silent) {
  if (!partRT.rec) return;
  for (const idx of [...partRT.open.keys()]) partNoteOff(idx);
  partRT.rec = false; partRT.countUntil = 0; clock.metro = partRT.metroWas;
  const tr = trackById(partRT.trackId);
  if (!silent && tr) { toast(partNotes(tr) + ' notes in ' + tr.name + '’s part'); sfx('good'); if (partNotes(tr)) { burstCenter(120); rumble(90, 0.5); } }
  renderPartBar(); if (typeof renderRail === 'function') renderRail(); if (typeof refreshGuidePlay === 'function') refreshGuidePlay();
}
// one bar of clicks before recording starts from a stop
function bigCount(n) {
  let o = $('bigCount'); if (!o) { o = el('div', 'bigcount'); o.id = 'bigCount'; o.setAttribute('aria-hidden', 'true'); document.body.appendChild(o); }
  if (!n) { o.classList.remove('on'); return; }
  o.textContent = n; o.classList.remove('on'); void o.offsetWidth; o.classList.add('on'); rumble(30, n === 4 ? 0.5 : 0.25);
}
function countIn() {
  return ensureAudio().then((E) => new Promise((res) => {
    const beat = 60 / clock.bpm, t0 = E.ctx.currentTime + 0.05;
    partRT.countUntil = performance.now() + beat * 4000;
    const lead = Math.max(0, (t0 - E.ctx.currentTime) * 1000);
    for (let i = 0; i < 4; i++) setTimeout(() => bigCount(4 - i), lead + i * beat * 1000);
    setTimeout(() => bigCount(0), lead + 4 * beat * 1000);
    for (let i = 0; i < 4; i++) {
      const t = t0 + i * beat, o = E.ctx.createOscillator(), g = E.ctx.createGain();
      o.frequency.value = i === 0 ? 1760 : 1320;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      o.connect(g); g.connect(E.limiter); o.start(t); o.stop(t + 0.06);
    }
    setTimeout(res, Math.max(0, (t0 + beat * 4 - 0.08 - E.ctx.currentTime) * 1000));
  }));
}
function partNoteOn(idx, vel) {
  if (!partRT.rec || !currentTrack || currentTrack.id !== partRT.trackId || !clock.playing) return;
  const tr = currentTrack, p = partOf(tr, true), loop = p.bars * 16, at = pos16();
  partRT.open.set(idx, { s: ((Math.round(at) % loop) + loop) % loop, t: at, d: degOfIdx(tr, idx), v: Math.round(vel * 100) / 100 });
}
function partNoteOff(idx) {
  const o = partRT.open.get(idx); if (!o) return;
  partRT.open.delete(idx);
  const tr = trackById(partRT.trackId); if (!tr) return;
  const p = partOf(tr, true), loop = p.bars * 16;
  const l = Math.max(1, Math.min(loop, Math.round(pos16() - o.t)));
  p.notes = p.notes.filter((n) => !(n.s === o.s && n.d === o.d));
  p.notes.push({ s: o.s, d: o.d, l, v: o.v });
  p.notes.sort((a, b) => a.s - b.s || a.d - b.d);
  partDrawn++;
}
function partUndo() {
  const u = partRT.undo, tr = u && trackById(u.trackId); if (!tr) return toast('Nothing to undo');
  const now = tr.st.part ? tr.st.part.notes.map((n) => ({ ...n })) : [];
  partOf(tr, true).notes = u.notes; partRT.undo = { trackId: tr.id, notes: now }; partDrawn++;
  renderPartBar(); toast('Undone');
}
function partClear() {
  const tr = currentTrack, p = partOf(tr); if (!p || !p.notes.length) return;
  partRT.undo = { trackId: tr.id, notes: p.notes.map((n) => ({ ...n })) };
  p.notes = []; partDrawn++; renderPartBar(); if (typeof renderRail === 'function') renderRail(); toast('Part cleared · Undo brings it back');
}
function partSetBars(b) {
  const tr = currentTrack, p = partOf(tr, true), old = p.bars;
  if (b === old) return;
  partRT.undo = { trackId: tr.id, notes: p.notes.map((n) => ({ ...n })) };
  if (b > old && p.notes.length) { // a longer loop starts as copies of what you played, like duplicating a clip
    const base = p.notes.filter((n) => n.s < old * 16), out = [];
    for (let k = 0; k < b / old; k++) base.forEach((n) => out.push({ ...n, s: n.s + k * old * 16 }));
    p.notes = out;
  }
  p.bars = b; partDrawn++; renderPartBar();
}

// ---------------- playback on the project clock
function activePart(tr) { return partRT.example && partRT.example.trackId === tr.id ? partRT.example.part : tr.st.part; }
function tickParts(E, now, horizon) {
  if (!clock.playing) { partRT.cursor = {}; return; }
  const sd = 60 / clock.bpm / 4, nowStep = (now - clock.t0) / sd, end = (now + horizon - clock.t0) / sd;
  for (const tr of project.tracks) {
    if (!PART_KINDS.has(tr.kind) || tr.mute || tr.arrMute) continue;
    const p = activePart(tr); if (!p || !p.notes.length) continue;
    let c = partRT.cursor[tr.id];
    const loop = p.bars * 16;
    if (c === undefined || c < nowStep - 2 || c > nowStep + 8) { c = Math.max(0, Math.ceil(nowStep - 0.02)); partRT.first[tr.id] = Math.floor(c / loop); }
    while (c < end) { // steps are scheduled ahead of time, so slightly early (micro-timed) trigs still land on time
      const s = ((c % loop) + loop) % loop, t = clock.t0 + c * sd, loopN = Math.floor(c / loop);
      for (const n of p.notes) if (n.s === s && trigCond(tr, n, loopN)) partFire(E, tr, n, t + (n.m || 0) * sd, sd);
      c++;
    }
    partRT.cursor[tr.id] = c;
  }
}
function partFire(E, tr, n, t, sd) {
  const lock = lockParams(tr, n), v = n.v || 0.8, midi = degMidi(tr, n.d);
  const hit = (at, vel, dur) => setTimeout(() => { playOnTrack(tr, midi, vel, dur, 0, lock); partRT.lastFlash[tr.id] = performance.now(); }, Math.max(0, (at - E.ctx.currentTime) * 1000));
  if (n.r && n.r.n > 1) { // retrig: n hits per step across the note's length, with an optional fade
    const per = sd / n.r.n, hits = Math.max(2, n.r.n * (n.l || 1)), f = n.r.f || 0;
    for (let i = 0; i < hits; i++) { const x = i / (hits - 1), g = f < 0 ? 1 + f * x : 1 - f + f * x; hit(t + i * per, Math.max(0.05, v * g), per * 0.8); }
    return;
  }
  hit(t, v, (n.l || 1) * sd * 0.92);
}
// examples play through your own sound for a few bars and are never written into your part
function partExampleStart(tr, part, bars = 8) {
  if (!tr) return;
  partRecStop(true);
  partRT.example = { trackId: tr.id, part, until: 0 };
  const go = () => { partRT.example.until = clockBeat() + bars * 4; };
  if (!clock.playing) transportPlay().then(go); else go();
  toast('Example through your sound · it is not saved');
}
function partExampleStop() { partRT.example = null; }
function partExampleOn(trId) { return !!(partRT.example && partRT.example.trackId === trId); }

// ---------------- the part bar on track screens
let partDrawn = 0;
function renderPartBar() {
  if (document.body.classList.contains('tv-steps') && !partRT.rec && typeof renderSeq === 'function' && renderPartBar.n !== partNotes(currentTrack)) { renderPartBar.n = partNotes(currentTrack); renderSeq(); }
  if (typeof renderRecState === 'function') renderRecState();
  const bar = $('partbar'); if (!bar) return;
  const show = project.view === 'track' && PART_KINDS.has(current.key) && !!currentTrack;
  bar.hidden = !show; document.body.classList.toggle('haspart', show);
  if (!show) return;
  const p = partOf(currentTrack), n = p ? p.notes.length : 0, bars = p ? p.bars : 2, recHere = partRT.rec && partRT.trackId === currentTrack.id;
  $('pRec').classList.toggle('on', recHere);
  $('pRec').innerHTML = '<span class="dot"></span>' + (recHere ? 'Stop' : 'Rec') + '<small>View</small>';
  bar.querySelectorAll('[data-bars]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.bars === bars)));
  $('pInfo').innerHTML = '<b>Part</b><small>' + (recHere ? (partRT.countUntil > performance.now() ? 'Count-in…' : 'Recording · play the pads') : n ? n + ' notes · loops on Play' : 'Empty · press Rec and play') + '</small>';
  partDrawn++;
}
function drawPartLane() { const c = $('pLane'); if (!c || $('partbar').hidden) return; drawLane(c, currentTrack, 'p'); }
const laneSig = {};
function drawLane(c, tr, key) {
  const p = activePart(tr) || { bars: 2, notes: [] }, w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
  if (!w || !h) return;
  const playing = clock.playing, pos = playing ? pos16() : -1, sig = [w, h, tr.id, p.bars, p.notes.length, partRT.rec, playing ? Math.floor(pos * 2) : -1, T.signal, partExampleOn(tr.id), partDrawn].join('|');
  if (sig === laneSig[key]) return; laneSig[key] = sig;
  if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const loop = p.bars * 16, sx = w / loop;
  g.fillStyle = 'rgba(127,127,127,0.10)'; g.fillRect(0, 0, w, h);
  for (let s = 0; s <= loop; s++) { g.fillStyle = s % 16 === 0 ? 'rgba(127,127,127,0.55)' : s % 4 === 0 ? 'rgba(127,127,127,0.28)' : 'rgba(127,127,127,0.10)'; g.fillRect(Math.round(s * sx), 0, 1, h); }
  if (p.notes.length) {
    let lo = Infinity, hi = -Infinity; p.notes.forEach((n) => { lo = Math.min(lo, n.d); hi = Math.max(hi, n.d); });
    const span = Math.max(7, hi - lo + 1), mid = (lo + hi) / 2, base = mid - span / 2, rh = Math.max(3, (h - 6) / (span + 1));
    g.fillStyle = partExampleOn(tr.id) ? T.signal : current.accent;
    p.notes.forEach((n) => { const y = h - 3 - (n.d - base + 1) * rh; g.globalAlpha = 0.45 + 0.55 * (n.v || 0.8); g.fillRect(n.s * sx + 1, y, Math.max(3, n.l * sx - 2), rh - 1); });
    g.globalAlpha = 1;
  } else {
    g.fillStyle = 'rgba(127,127,127,0.7)'; g.font = '600 12px ' + getComputedStyle(document.body).fontFamily; g.textBaseline = 'middle';
    g.fillText(partExampleOn(tr.id) ? 'Playing an example' : 'Your notes appear here', 10, h / 2);
  }
  if (playing) { const x = ((pos % loop) + loop) % loop * sx; g.fillStyle = partRT.rec ? '#ff3b4a' : T.signal; g.fillRect(x - 1, 0, 2, h); }
}
function partLaneClick(e, canvas) {
  const tr = currentTrack, p = partOf(tr); if (!p || !p.notes.length) return;
  const c = canvas || $('pLane'), r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, loop = p.bars * 16, sx = r.width / loop;
  let lo = Infinity, hi = -Infinity; p.notes.forEach((n) => { lo = Math.min(lo, n.d); hi = Math.max(hi, n.d); });
  const span = Math.max(7, hi - lo + 1), base = (lo + hi) / 2 - span / 2, rh = Math.max(3, (r.height - 6) / (span + 1));
  const hit = p.notes.find((n) => { const y0 = r.height - 3 - (n.d - base + 1) * rh; return x >= n.s * sx - 2 && x <= (n.s + n.l) * sx + 2 && y >= y0 - 3 && y <= y0 + rh + 3; });
  if (!hit) return;
  partRT.undo = { trackId: tr.id, notes: p.notes.map((n) => ({ ...n })) };
  p.notes.splice(p.notes.indexOf(hit), 1); partDrawn++; renderPartBar(); sfx('back');
}
(() => {
  $('pRec').addEventListener('click', partRecToggle);
  $('pUndo').addEventListener('click', partUndo);
  $('pClear').addEventListener('click', partClear);
  $('partbar').querySelectorAll('[data-bars]').forEach((b) => b.addEventListener('click', () => partSetBars(+b.dataset.bars)));
  $('pLane').addEventListener('click', (e) => partLaneClick(e));
})();
