'use strict';
// Rig preview: tape
// ================================================================ UI
const $ = (id) => document.getElementById(id);
// ================================================================ Tape: record, play back and edit a session
const LANES = 4;
const heroEl = $('hero');
const tape = { clips: [], sel: null, range: null, ph: 0, view: { start: 0, pps: 40 }, tool: 0, snap: true, playing: false, loop: false, playT0: 0, playFrom: 0, srcs: [], loopTimer: 0,
  rec: null, armed: 0, undo: [], redo: [], nextId: 1, scrubAt: 0 };
const tapeI = () => byKey('tape');
const dbLin = (db) => Math.pow(10, db / 20);
function clipEnd(c) { return c.start + c.len / c.rate; }
function newClip(o) { return Object.assign({ id: tape.nextId++, lane: 0, start: 0, item: null, off: 0, len: 1, rate: 1, gain: 0, fin: 0.005, fout: 0.01, rev: false, name: 'Clip' }, o); }
function clipById(id) { return tape.clips.find((c) => c.id === id) || null; }
function selClip() { return clipById(tape.sel); }
function sessionEnd() { return tape.clips.reduce((m, c) => Math.max(m, clipEnd(c)), 0); }
function cloneClips(list = tape.clips) { return list.map((c) => ({ ...c })); }
function pushUndo() { tape.undo.push(cloneClips()); if (tape.undo.length > 40) tape.undo.shift(); tape.redo = []; }
function undo() { if (!tape.undo.length) return toast('Nothing to undo'); tape.redo.push(cloneClips()); tape.clips = tape.undo.pop(); if (!selClip()) tape.sel = null; tapeChanged(); toast('Undone'); }
function redo() { if (!tape.redo.length) return toast('Nothing to redo'); tape.undo.push(cloneClips()); tape.clips = tape.redo.pop(); tapeChanged(); toast('Redone'); }
function tapeChanged() { if (current.kind === 'tape') { renderVoice(); if (state.tape.page === 0) renderPage(); syncClipKnobs(); } if (tape.playing) tapePlay(tapePos()); }
function beat() { return 60 / params(tapeI()).tempo; }
function snapT(t) { if (!tape.snap) return Math.max(0, t); const q = beat() / 4; return Math.max(0, Math.round(t / q) * q); }
function fmtTime(t) { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); }
// Any error inside a tape edit or drag is caught here: it is logged to Diagnostics
// (Ctrl+Shift+D / pause → Diagnostics) and shown as a gentle toast, instead of
// taking the whole app down. Lets an on-device cut crash surface its exact stack.
function tapeGuard(label, fn) {
  try { return fn(); }
  catch (e) {
    try { diagPush('tape', label + ': ' + (e && e.message), e && e.stack ? String(e.stack).split('\n')[1] : ''); } catch (e2) {}
    try { toast('That edit hit a snag — open Diagnostics to copy the details'); } catch (e3) {}
  }
}
function seedTape() {
  const br = makeItem('Demo break', synthGet('break'), SR, true), gl = makeItem('Glass bells', synthGet('glass'), SR, true);
  tape.clips = [newClip({ lane: 0, start: 0, item: br, len: br.data.length / SR, name: 'Demo break', gain: -5 }), newClip({ lane: 0, start: br.data.length / SR, item: br, len: br.data.length / SR, name: 'Demo break', gain: -5 }),
    newClip({ lane: 1, start: 1.25, item: gl, off: 0, len: 4, name: 'Glass bells', fout: 0.8 })];
  tape.view = { start: 0, pps: 40 };
}

// ---------------- playback
function tapePos() { return tape.playing && engine ? tape.playFrom + (engine.ctx.currentTime - tape.playT0) : tape.ph; }
function tapeStopSources() {
  clearTimeout(tape.loopTimer);
  const t = engine ? engine.ctx.currentTime : 0;
  for (const s of tape.srcs) {
    // null onended so it won't double-fire, fade out, stop, then GUARANTEE disconnection shortly after
    // — a source scheduled in the future but stopped before it starts may never fire onended, so we
    // must not rely on it to release the nodes (that was leaking nodes into the audio graph).
    try { s.src.onended = null; s.g.gain.cancelScheduledValues(t); s.g.gain.setTargetAtTime(0, t, 0.01); s.src.stop(t + 0.05); } catch (e) {}
    const src = s.src, g = s.g; setTimeout(() => { try { src.disconnect(); } catch (e) {} try { g.disconnect(); } catch (e) {} }, 90);
  }
  tape.srcs = [];
}
function scheduleClip(ctx, dest, c, from, to, base, list) {
  const cs = c.start, ce = clipEnd(c), a = Math.max(from, cs), b = Math.min(ce, to);
  if (b - a < 0.002) return;
  const when = base + (a - from), srcOff = (a - cs) * c.rate, dur = (b - a) * c.rate, itemLen = c.item.data.length / c.item.sr;
  const src = ctx.createBufferSource();
  src.buffer = c.rev ? reversedBuffer(ctx, c.item) : sampleBuffer(ctx, c.item);
  src.playbackRate.value = c.rate;
  const off = c.rev ? itemLen - c.off - c.len + srcOff : c.off + srcOff;
  const g = ctx.createGain(), G = dbLin(c.gain), fin = Math.max(0.003, c.fin), fout = Math.max(0.005, c.fout);
  const envAt = (t) => G * Math.min(1, (t - cs) / fin, (ce - t) / fout);
  g.gain.setValueAtTime(Math.max(0, envAt(a)), when);
  if (a < cs + fin) g.gain.linearRampToValueAtTime(G, when + (cs + fin - a));
  if (ce - fout > a) g.gain.setValueAtTime(G, base + (Math.max(a, ce - fout) - from));
  g.gain.linearRampToValueAtTime(Math.max(0, envAt(b)), base + (b - from));
  src.connect(g); g.connect(dest);
  src.start(Math.max(ctx.currentTime, when), Math.max(0, off), dur + 0.005);
  src.onended = () => { try { src.disconnect(); g.disconnect(); } catch (e) {} };
  if (list) list.push({ src, g });
}
// Tape plays through a LOOKAHEAD scheduler (tickTape), like every other instrument: it schedules
// only the clips whose start falls inside the next ~200 ms, not all of them up front. Scheduling
// every clip as a BufferSource at once (dozens for a dense remix) and doing it again on each replay
// piled live nodes into the audio graph until it overloaded and the app crawled/crashed.
function tapePlay(from = tape.ph, when) {
  return ensureAudio().then((E) => {
    tapeStopSources();
    const ctx = E.ctx, B = E.buses.tape;
    E.updateBus(tapeI(), B);
    tape.playing = true; tape.playT0 = when || ctx.currentTime + 0.05; tape.playFrom = from; tape.schedTo = from;
    const loopOn = tape.loop && tape.range && tape.range.b - tape.range.a > 0.05;
    tape.loopEnd = loopOn ? tape.range.b : Infinity; tape.loopA = loopOn ? tape.range.a : 0;
    // only the clips already sounding at `from` are scheduled now; tickTape schedules the rest as they approach
    for (const c of tape.clips) {
      if (tape.rec && c.lane === tape.rec.lane && clipEnd(c) > tape.rec.start) continue;
      if (c.start <= from && clipEnd(c) > from) scheduleClip(ctx, B.input, c, from, tape.loopEnd, tape.playT0, tape.srcs);
    }
    if (current.kind === 'tape') renderVoice();
    return E;
  });
}
// scheduler tick: advance tape playback, scheduling clips that enter the lookahead horizon
function tickTape(E, now, horizon) {
  if (!tape.playing || tape.schedTo === undefined) return;
  const ctx = E.ctx, B = E.buses.tape, end = tape.loopEnd === undefined ? Infinity : tape.loopEnd;
  const tlNow = tape.playFrom + (now - tape.playT0), tlHorizon = tlNow + horizon;
  if (!tape.rec && end !== Infinity && tlNow >= end - 0.01) { tapePlay(tape.loopA); return; } // loop round
  if (end === Infinity) { const se = sessionEnd(); if (se > 0 && tlNow > se + 0.2) { tape.playing = false; tape.ph = se; tapeStopSources(); if (current.kind === 'tape') renderVoice(); return; } }
  // never schedule more than ~0.4 s of clips per tick — a timing hiccup must not dump the whole
  // timeline into the audio graph at once (that was the source of the crash under repeated play)
  const to = Math.min(tlHorizon, tape.schedTo + 0.4, end);
  for (const c of tape.clips) {
    if (tape.rec && c.lane === tape.rec.lane && clipEnd(c) > tape.rec.start) continue;
    if (c.start > tape.schedTo && c.start <= to) scheduleClip(ctx, B.input, c, tape.playFrom, end, tape.playT0, tape.srcs);
  }
  tape.schedTo = Math.max(tape.schedTo, to);
}
function tapeStop() {
  if (tape.rec) tapeRecStop();
  if (tape.playing) { tape.ph = tapePos(); tapeStopSources(); tape.playing = false; }
  else tape.ph = tape.range ? tape.range.a : 0; // stop twice returns to the start
  if (current.kind === 'tape') renderVoice();
}
function scrubAt(t) {
  if (!engine) return;
  const now = performance.now(); if (now - tape.scrubAt < 45) return; tape.scrubAt = now;
  const ctx = engine.ctx, P = params(tapeI()), len = P.scrub;
  for (const c of tape.clips) {
    if (t < c.start || t >= clipEnd(c)) continue;
    const p = (t - c.start) * c.rate, L = Math.min(len * c.rate, c.len - p);
    if (L < 0.005) continue;
    const sub = Object.assign({}, c, { start: t, len: L, off: c.rev ? c.off + c.len - p - L : c.off + p, fin: L / c.rate / 3, fout: L / c.rate / 3 });
    scheduleClip(ctx, engine.buses.tape.input, sub, t, t + L / c.rate, ctx.currentTime + 0.01, null);
  }
}

// ---------------- recording
async function tapeRecord() {
  if (tape.rec) return tapeRecStop();
  const E = await ensureAudio(), ctx = E.ctx, mic = state.tape.model === 1;
  let stream = null, inputs = [];
  if (mic) {
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch (e) { toast('Microphone not available here'); announce('The microphone is not available in this view. Record Rig output or import a file instead.'); return; }
    inputs = [ctx.createMediaStreamSource(stream)];
  } else {
    inputs = Object.values(E.tbus).filter((B) => B.kind !== 'tape').map((B) => B.pan).concat([E.reverbOut]);
  }
  const proc = ctx.createScriptProcessor(4096, 2, 1), sink = ctx.createGain(); sink.gain.value = 0;
  proc.connect(sink); sink.connect(ctx.destination);
  inputs.forEach((n) => n.connect(proc));
  const rec = { chunks: [], n: 0, sr: ctx.sampleRate, start: snapT(tape.ph), lane: tape.armed, peaks: [], proc, inputs, stream, sink, level: 0 };
  proc.onaudioprocess = (e) => {
    if (tape.rec !== rec) return;
    const ib = e.inputBuffer, L = ib.getChannelData(0), R = ib.numberOfChannels > 1 ? ib.getChannelData(1) : L, m = new Float32Array(L.length);
    let pk = 0;
    for (let i = 0; i < L.length; i++) { m[i] = (L[i] + R[i]) * 0.5; pk = Math.max(pk, Math.abs(m[i])); }
    for (let i = 0; i < m.length; i += 1024) { let lo = 0, hi = 0; for (let j = i; j < i + 1024 && j < m.length; j++) { if (m[j] < lo) lo = m[j]; if (m[j] > hi) hi = m[j]; } rec.peaks.push(lo, hi); }
    rec.chunks.push(m); rec.n += m.length; rec.level = Math.max(pk, rec.level * 0.8);
  };
  tape.rec = rec; tape.ph = rec.start; setTimeout(renderRecState, 0);
  tapePlay(rec.start);
  toast((mic ? 'Recording microphone' : 'Recording Rig output') + ' into lane ' + (rec.lane + 1));
  renderLeft();
}
function tapeRecStop() {
  const rec = tape.rec; if (!rec) return;
  tape.rec = null; setTimeout(renderRecState, 0);
  try { rec.inputs.forEach((n) => { try { n.disconnect(rec.proc); } catch (e) {} }); rec.proc.disconnect(); rec.sink.disconnect(); } catch (e) {}
  if (rec.stream) rec.stream.getTracks().forEach((t) => t.stop());
  if (rec.n < rec.sr * 0.15) { toast('Take too short, not kept'); renderLeft(); return; }
  const data = new Float32Array(rec.n); let o = 0; for (const c of rec.chunks) { data.set(c, o); o += c.length; }
  let pk = 0; for (let i = 0; i < data.length; i++) pk = Math.max(pk, Math.abs(data[i]));
  if (pk < 1e-4) toast('That take is silent. Play something while recording.');
  const takes = tape.clips.filter((c) => /^Take /.test(c.name)).length + 1;
  const item = makeItem('Take ' + takes, data, rec.sr, false);
  pushUndo();
  const c = newClip({ lane: rec.lane, start: rec.start, item, len: data.length / rec.sr, name: item.name, fout: 0.02 });
  tape.clips.push(c); tape.sel = c.id;
  if (tape.playing) { tape.ph = tapePos(); tapeStopSources(); tape.playing = false; }
  toast('Kept ' + item.name + ' · ' + fmtTime(c.len));
  tapeChanged(); renderLeft();
}

// ---------------- editing
function splitClip(c, t) {
  const ce = clipEnd(c); if (t <= c.start + 0.01 || t >= ce - 0.01) return null;
  const p = (t - c.start) * c.rate;
  const right = newClip({ ...c, id: tape.nextId++, start: t, fin: 0.005 });
  if (c.rev) { right.off = c.off; right.len = c.len - p; c.off = c.off + c.len - p; c.len = p; }
  else { right.off = c.off + p; right.len = c.len - p; c.len = p; }
  c.fout = 0.005;
  tape.clips.push(right);
  return right;
}
function rangeLanes() { return tape.range.lane < 0 ? [0, 1, 2, 3] : [tape.range.lane]; }
function piecesInRange() {
  const { a, b } = tape.range, lanes = rangeLanes();
  for (const c of [...tape.clips]) if (lanes.includes(c.lane) && c.start < b && clipEnd(c) > a) { splitClip(c, a); }
  for (const c of [...tape.clips]) if (lanes.includes(c.lane) && c.start < b && clipEnd(c) > a) { splitClip(c, b); }
  return tape.clips.filter((c) => lanes.includes(c.lane) && c.start >= a - 0.001 && clipEnd(c) <= b + 0.001);
}
const EDITS = {
  split() {
    const t = tapePos(), c = selClip(), list = c ? [c] : tape.clips.filter((x) => x.lane === tape.armed && t > x.start && t < clipEnd(x));
    if (!list.length) return toast('Put the playhead over a clip to split it');
    pushUndo(); list.forEach((x) => splitClip(x, t)); tapeChanged(); toast('Split at ' + fmtTime(t));
  },
  duplicate() {
    const c = selClip(); if (!c) return toast('Select a clip first');
    pushUndo(); const d = newClip({ ...c, id: tape.nextId++, start: clipEnd(c) }); tape.clips.push(d); tape.sel = d.id; tapeChanged(); toast('Duplicated');
  },
  reverse() {
    if (tape.range) { pushUndo(); piecesInRange().forEach((c) => { c.rev = !c.rev; }); tapeChanged(); return toast('Range reversed'); }
    const c = selClip(); if (!c) return toast('Select a clip or a range');
    pushUndo(); c.rev = !c.rev; tapeChanged(); toast(c.rev ? 'Reversed' : 'Forwards again');
  },
  remove() {
    if (tape.range) { pushUndo(); const ids = new Set(piecesInRange().map((c) => c.id)); tape.clips = tape.clips.filter((c) => !ids.has(c.id)); tape.range = null; tapeChanged(); return toast('Range cut out'); }
    const c = selClip(); if (!c) return toast('Select a clip or a range');
    pushUndo(); tape.clips = tape.clips.filter((x) => x !== c); tape.sel = null; tapeChanged(); toast('Clip deleted');
  },
  async bounce() {
    if (!tape.range) return toast('Select a range first');
    const { a, b } = tape.range, lanes = rangeLanes(), item = await renderTape(a, b, lanes, 'Bounce');
    if (!item) return toast('Nothing in that range');
    pushUndo();
    let lane = [0, 1, 2, 3].find((l) => !tape.clips.some((c) => c.lane === l && c.start < b && clipEnd(c) > a));
    const start = lane === undefined ? sessionEnd() : a; if (lane === undefined) lane = lanes[0];
    const c = newClip({ lane, start, item, len: b - a, name: item.name }); tape.clips.push(c); tape.sel = c.id; tapeChanged(); toast('Bounced to lane ' + (lane + 1));
  },
  loop() { if (!tape.range) return toast('Select a range to loop'); tape.loop = !tape.loop; toast(tape.loop ? 'Looping the range' : 'Loop off'); tapeChanged(); },
  toChop() {
    const it = selectionItem(); if (!it) return toast('Select a clip or a range');
    it.then((x) => { bank.chop = x; recomputeSlices(); remapSong(); toast('Sent to Chop'); });
  },
  toAmbient() {
    const it = selectionItem(); if (!it) return toast('Select a clip or a range');
    it.then((x) => { if (bank.ambient.filter((y) => !y.demo).length === 0) bank.ambient = []; if (bank.ambient.length >= 10) return toast('The Ambient bin is full'); bank.ambient.push(x); toast('Added to the Ambient bin'); });
  },
  async exportZip() {
    const dl = await downloadsP; if (!dl) return toast('Saving files is not available here');
    const end = sessionEnd(); if (end <= 0) return toast('Nothing to export');
    const mix = await renderTape(0, end, [0, 1, 2, 3], 'Session mix');
    const files = [['session-mix.wav', wavBytes(mix.data, mix.sr)]];
    const seen = new Set();
    tape.clips.forEach((c) => { if (!c.item.demo && !seen.has(c.item)) { seen.add(c.item); files.push([c.item.name.replace(/[^\w -]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() + '.wav', wavBytes(c.item.data, c.item.sr)]); } });
    try { await dl.save({ filename: 'rig-session.zip', data: new Blob([zipStore(files)]) }); toast('Saved'); }
    catch (e) { toast(e && e.code === 'declined' ? 'Not saved' : 'Could not save the file'); }
  }
};
function selectionItem() {
  if (tape.range) return renderTape(tape.range.a, tape.range.b, rangeLanes(), 'Range');
  const c = selClip(); if (!c) return null;
  return renderTape(c.start, clipEnd(c), [c.lane], c.name, c.id);
}
async function renderTape(a, b, lanes, name, onlyId) {
  const sr = SR, n = Math.max(1, Math.ceil((b - a) * sr));
  const list = tape.clips.filter((c) => lanes.includes(c.lane) && (!onlyId || c.id === onlyId) && c.start < b && clipEnd(c) > a);
  if (!list.length) return null;
  const off = new OfflineAudioContext(1, n, sr);
  list.forEach((c) => scheduleClip(off, off.destination, c, a, b, 0, null));
  const buf = await off.startRendering();
  list.forEach((c) => { c.item.buf = null; c.item.rev = null; }); // drop buffers made for the offline context
  return makeItem(name, new Float32Array(buf.getChannelData(0)), sr, false);
}
function wavBytes(data, sr) {
  const n = data.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, data[i])) * 32767, true);
  return new Uint8Array(buf);
}
const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipStore(files) {
  // A plain (uncompressed) zip: WAV barely compresses anyway.
  const enc = new TextEncoder(), parts = [], central = []; let offset = 0;
  for (const [name, bytes] of files) {
    const nb = enc.encode(name), crc = crc32(bytes), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint32(14, crc, true); h.setUint32(18, bytes.length, true); h.setUint32(22, bytes.length, true); h.setUint16(26, nb.length, true);
    parts.push(new Uint8Array(h.buffer), nb, bytes);
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint32(16, crc, true); cd.setUint32(20, bytes.length, true); cd.setUint32(24, bytes.length, true); cd.setUint16(28, nb.length, true); cd.setUint32(42, offset, true);
    central.push(new Uint8Array(cd.buffer), nb);
    offset += 30 + nb.length + bytes.length;
  }
  const cdSize = central.reduce((s, p) => s + p.length, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)]);
}
// Saving files: inside Claude the page asks for the downloads capability; anywhere else (the Windows app,
// a normal browser) it falls back to an ordinary download into the Downloads folder.
const browserDownloads = { save({ filename, data, mimeType }) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mimeType || 'application/octet-stream' });
  const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = filename; a.style.display = 'none';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  toast('Saved ' + filename + ' to Downloads'); return Promise.resolve();
} };
const downloadsP = (window.claude && window.claude.use) ? window.claude.use('downloads').then((d) => d || browserDownloads).catch(() => browserDownloads) : Promise.resolve(browserDownloads);
async function importToTape(files) {
  let added = 0;
  for (const f of [...files]) {
    try {
      const it = await decodeFile(f);
      pushUndo();
      const lane = tape.armed, start = tape.clips.filter((c) => c.lane === lane).reduce((m, c) => Math.max(m, clipEnd(c)), 0);
      const c = newClip({ lane, start, item: it, len: it.data.length / it.sr, name: it.name }); tape.clips.push(c); tape.sel = c.id; added++;
    } catch (e) { toast('Could not read ' + f.name); }
  }
  if (added) { toast(added === 1 ? 'Imported into lane ' + (tape.armed + 1) : added + ' files imported'); tapeChanged(); }
}

// ---------------- remix (Generate) and nudge (Mutate)
const REMIX_KNOBS = ['tempo', 'density', 'cut', 'reverse', 'scatter', 'length', 'fades', 'lanes'];
function genTape(seed) {
  const r = mulberry32(seed), P = params(tapeI()), pick = (a) => a[Math.floor(r() * a.length)];
  let sources = [...new Set(tape.clips.map((c) => c.item))];
  // no clips to remix: fall back to demo sounds. These items are built ONCE and reused across every
  // Generate — makeItem's AudioBuffer is cached on the item, so recreating the items each time would
  // allocate a fresh buffer in the audio renderer on every play, piling up until the app crashes.
  // (break/glass are cheap to build if not warm; choir only when already cached — it is slow.)
  if (!sources.length) {
    if (!tapeDemoItems) {
      const second = synthMem.choir ? makeItem('Choir hum', synthMem.choir, SR, true) : makeItem('Glass bells', synthGet('glass'), SR, true);
      tapeDemoItems = [makeItem('Demo break', synthGet('break'), SR, true), second];
    }
    sources = tapeDemoItems;
  }
  const bt = 60 / P.tempo, bars = Math.max(2, Math.round(P.length)), total = bars * 4 * bt, lanesUsed = 1 + Math.round(P.lanes * 3);
  const cuts = [0.25, 0.5, 1, 2, 4], out = [];
  for (let lane = 0; lane < lanesUsed; lane++) {
    const it = pick(sources), itemLen = it.data.length / it.sr;
    let t = 0;
    while (t < total - 0.01) {
      if (r() < P.density * (lane === 0 ? 1 : 0.75)) {
        const ci = Math.max(0, Math.min(4, Math.round(P.cut * 4 + (r() - 0.5) * 2))), frag = cuts[ci] * bt;
        const rate = r() < P.scatter ? pick([0.5, 0.75, 1.5, 2]) : 1, len = Math.min(frag * rate, itemLen * 0.95);
        const off = r() * Math.max(0, itemLen - len), fd = P.fades * Math.min(0.4, frag / 3);
        out.push(newClip({ lane, start: t, item: it, off, len, rate, rev: r() < P.reverse, gain: -3 - r() * 6 + (lane === 0 ? 2 : 0), fin: fd || 0.005, fout: fd || 0.01, name: it.name }));
        t += frag;
      } else t += bt * pick([0.5, 1, 2]);
    }
  }
  pushUndo();
  tape.clips = out; tape.sel = null; tape.range = null; tape.ph = 0; tape.view.start = 0;
  fitView();
}
function mutateTape(r) {
  pushUndo();
  const bt = beat();
  tape.clips.forEach((c) => {
    if (r() < 0.3) c.start = Math.max(0, c.start + (r() < 0.5 ? -1 : 1) * bt / 2);
    if (r() < 0.15) c.rev = !c.rev;
    if (r() < 0.3) c.gain = Math.max(-24, Math.min(6, c.gain + (r() - 0.5) * 6));
  });
}
function fitView() { const end = Math.max(8, sessionEnd() + 1); tape.view.start = 0; tape.view.pps = Math.max(4, (cw - 32) / end); }
function zoom(f, at) { const v = tape.view, t = at === undefined ? tapePos() : at, x = (t - v.start) * v.pps; v.pps = Math.max(4, Math.min(600, v.pps * f)); v.start = Math.max(0, t - x / v.pps); }

// ---------------- clip knobs follow the selected clip
function syncClipKnobs() {
  const c = selClip(), v = state.tape.v; if (!c) return;
  v.cgain = (c.gain + 24) / 30; v.cfadein = Math.min(1, c.fin / 2); v.cfadeout = Math.min(1, c.fout / 2); v.crate = (Math.round(12 * Math.log2(c.rate)) + 12) / 24;
  for (const id of ['cgain', 'cfadein', 'cfadeout', 'crate']) syncKnob(id);
}
function clipKnobChanged(id) {
  const c = selClip(); if (!c) { toast('Select a clip to edit it'); return; }
  const P = params(tapeI());
  if (id === 'cgain') c.gain = P.cgain;
  if (id === 'cfadein') c.fin = Math.max(0.005, P.cfadein);
  if (id === 'cfadeout') c.fout = Math.max(0.005, P.cfadeout);
  if (id === 'crate') c.rate = Math.pow(2, Math.round(P.crate) / 12);
}

// ---------------- the session view (drawn into the hero)
const tapeGeom = () => { const top = 66, ruler = 22, lt = top + ruler + 4, lb = ch - 30; return { x0: 16, x1: cw - 16, top, ruler, lt, lb, lh: (lb - lt) / LANES }; };
const tx = (t) => 16 + (t - tape.view.start) * tape.view.pps;
// The static layer (ruler + lanes + clip waveforms) is expensive to draw — each clip's waveform
// is rasterised pixel by pixel. Redrawing it every frame crawls on weaker GPUs, so we render the
// WHOLE timeline into an offscreen canvas once and cache it, keyed on everything that affects it.
// During playback only the playhead and the scroll change, so we just blit a different slice.
const tapeWave = { oc: null, key: '', fullW: 0 };
function tapeWaveKey(G, cols) {
  let s = tape.view.pps.toFixed(2) + '|' + look + '|' + cw + 'x' + ch + '|' + tape.sel + '|' + tape.armed + '|' + cols.join(',');
  for (const c of tape.clips) s += '|' + c.id + ':' + c.start.toFixed(3) + ',' + c.len.toFixed(3) + ',' + c.lane + ',' + c.off.toFixed(3) + ',' + c.rate.toFixed(3) + ',' + c.gain.toFixed(1) + ',' + c.fin.toFixed(2) + ',' + c.fout.toFixed(2) + ',' + (c.rev ? 'r' : '') + c.name;
  return s;
}
// draws ruler + lanes + clips for the full timeline into the offscreen canvas, at absolute x (start = 0)
function buildTapeWave(G, cols) {
  const v = tape.view, end = Math.max(sessionEnd(), beat() * 4);
  const fullW = Math.ceil(16 + end * v.pps + 48);
  if (fullW > 16000) return false; // too wide to cache (extreme zoom) — caller falls back to live draw
  const oc = tapeWave.oc || (tapeWave.oc = document.createElement('canvas'));
  oc.width = fullW; oc.height = ch; tapeWave.fullW = fullW;
  const g2 = oc.getContext('2d'), ax = (t) => 16 + t * v.pps, X1 = fullW - 16;
  g2.clearRect(0, 0, fullW, ch);
  // ruler
  g2.fillStyle = T.light ? 'rgba(13,13,13,0.06)' : 'rgba(0,0,0,0.3)'; g2.fillRect(16, G.top, X1 - 16, G.ruler);
  const bt = beat(), barLen = bt * 4, barPx = barLen * v.pps, every = barPx < 26 ? Math.ceil(26 / barPx) * barLen : barLen;
  g2.font = '600 11px "Instrument Sans", system-ui, sans-serif';
  for (let b = 0; ax(b) < X1; b += every) {
    const x = ax(b);
    g2.fillStyle = hexA(T.ink, 0.5); g2.fillRect(x, G.top + 10, 1, G.ruler - 10);
    g2.fillStyle = T.muted; g2.fillText(String(Math.round(b / barLen) + 1), x + 3, G.top + 11);
    g2.fillStyle = T.guide; g2.fillRect(x, G.lt, 1, G.lb - G.lt);
    if (barPx > 60) for (let q = 1; q < 4; q++) { const xq = ax(b + q * bt); g2.fillStyle = hexA(T.ink, 0.06); g2.fillRect(xq, G.lt, 1, G.lb - G.lt); }
  }
  // lanes
  for (let l = 0; l < LANES; l++) {
    const y = G.lt + l * G.lh;
    g2.fillStyle = l % 2 ? (T.light ? 'rgba(13,13,13,0.03)' : 'rgba(255,255,255,0.025)') : 'rgba(0,0,0,0)'; g2.fillRect(16, y, X1 - 16, G.lh);
    g2.fillStyle = cols[l]; g2.fillRect(16, y + 3, 4, G.lh - 6);
    if (l === tape.armed) { g2.fillStyle = tape.rec ? '#ff2d2d' : hexA('#ff2d2d', 0.6); g2.beginPath(); g2.arc(30, y + 12, 4, 0, 7); g2.fill(); }
  }
  // clips
  for (const c of tape.clips) {
    const a = ax(c.start), b = ax(clipEnd(c)); if (b < 0 || a > fullW) continue;
    const y = G.lt + c.lane * G.lh + 3, hh = G.lh - 6, col = cols[c.lane], sel = c.id === tape.sel;
    g2.save(); g2.beginPath(); g2.rect(Math.max(16, a), y, Math.min(X1, b) - Math.max(16, a), hh); g2.clip();
    g2.fillStyle = hexA(col, T.light ? 0.18 : 0.22); g2.fillRect(a, y, b - a, hh);
    g2.fillStyle = col; g2.fillRect(a, y, b - a, 14);
    const pk = peaksOf(c.item, Math.max(200, Math.round(c.item.data.length / c.item.sr * 150))), itemLen = c.item.data.length / c.item.sr;
    const mid = y + 14 + (hh - 14) / 2, amp = (hh - 18) / 2 * Math.min(2, dbLin(c.gain));
    g2.fillStyle = hexA(T.ink, T.light ? 0.6 : 0.75);
    for (let x = Math.max(a, 16); x < Math.min(b, X1); x += 1.5) {
      const p = (x - a) / v.pps * c.rate, s = c.rev ? c.off + c.len - p : c.off + p, ci = Math.floor(s / itemLen * pk.cols);
      if (ci < 0 || ci >= pk.cols) continue;
      const tl = (x - a) / v.pps, env = Math.min(1, tl / Math.max(0.003, c.fin), (clipEnd(c) - c.start - tl) / Math.max(0.005, c.fout));
      g2.fillRect(x, mid + pk.mn[ci] * amp * env, 1.2, Math.max(1, (pk.mx[ci] - pk.mn[ci]) * amp * env));
    }
    if (c.fin > 0.05) { g2.strokeStyle = hexA(T.ink, 0.6); g2.beginPath(); g2.moveTo(a, y + hh); g2.lineTo(ax(c.start + c.fin), y + 14); g2.stroke(); }
    if (c.fout > 0.05) { g2.strokeStyle = hexA(T.ink, 0.6); g2.beginPath(); g2.moveTo(ax(clipEnd(c) - c.fout), y + 14); g2.lineTo(b, y + hh); g2.stroke(); }
    g2.fillStyle = LOOKS[look].on; g2.font = 'italic condensed 700 12px "Instrument Sans", sans-serif';
    g2.fillText((c.rev ? '◂ ' : '') + c.name + (c.rate !== 1 ? '  ' + (Math.round(12 * Math.log2(c.rate)) > 0 ? '+' : '') + Math.round(12 * Math.log2(c.rate)) + ' st' : ''), a + 6, y + 11);
    g2.restore();
    if (sel) { g2.strokeStyle = T.ink; g2.lineWidth = 2; g2.strokeRect(a + 1, y + 1, b - a - 2, hh - 2); g2.fillStyle = T.ink; g2.fillRect(a, y + hh / 2 - 10, 4, 20); g2.fillRect(b - 4, y + hh / 2 - 10, 4, 20); }
  }
  return true;
}
const xt = (x) => tape.view.start + (x - 16) / tape.view.pps;
function laneColors() { return [current.accent, T.pop2, T.signal, T.edge]; }
function drawSession(w, h, t) {
  const G = tapeGeom(), cols = laneColors(), pos = tapePos(), v = tape.view;
  if (tape.playing && !tape.rec) {
    // end-of-tape is handled by tickTape now (so it stops even when this view isn't drawn); here we only auto-scroll
    const x = tx(pos); if (x > G.x1 - 40) v.start = pos - 40 / v.pps; if (x < G.x0) v.start = Math.max(0, pos - 20 / v.pps);
  }
  if (tape.rec) { const x = tx(pos); if (x > G.x1 - 40) v.start = pos - (G.x1 - G.x0) * 0.5 / v.pps; }
  const bt = beat();
  // static layer (ruler + lanes + clips) from the cache — rebuilt only when it actually changes
  const key = tapeWaveKey(G, cols);
  let cached = true;
  if (key !== tapeWave.key) { cached = buildTapeWave(G, cols); if (cached) tapeWave.key = key; else tapeWave.key = ''; }
  if (cached && tapeWave.oc) {
    const off = v.start * v.pps, sw = Math.min(G.x1 - G.x0, tapeWave.fullW - (G.x0 + off));
    if (sw > 0) g2.drawImage(tapeWave.oc, G.x0 + off, G.top, sw, G.lb - G.top, G.x0, G.top, sw, G.lb - G.top);
  }
  // range (live, over the static layer)
  if (tape.range) {
    const a = tx(tape.range.a), b = tx(tape.range.b), ls = rangeLanes(), y0 = G.lt + Math.min(...ls) * G.lh, y1 = G.lt + (Math.max(...ls) + 1) * G.lh;
    g2.fillStyle = hexA(T.signal, T.light ? 0.3 : 0.18); g2.fillRect(a, y0, b - a, y1 - y0);
    g2.fillStyle = T.signal; g2.fillRect(a, G.top, b - a, 4); g2.fillRect(a - 1, y0, 2, y1 - y0); g2.fillRect(b - 1, y0, 2, y1 - y0);
    if (tape.loop) { g2.fillStyle = T.signal; g2.font = 'italic condensed 700 12px "Instrument Sans", sans-serif'; g2.fillText('LOOP', a + 4, G.top + G.ruler - 4); }
  }
  // the take being recorded
  if (tape.rec) {
    const rec = tape.rec, a = tx(rec.start), dur = rec.n / rec.sr, b = tx(rec.start + dur), y = G.lt + rec.lane * G.lh + 3, hh = G.lh - 6;
    const pulse = 0.5 + 0.5 * Math.sin(t * 6);
    g2.fillStyle = hexA('#ff2d2d', 0.18 + 0.1 * pulse); g2.fillRect(a, y, b - a, hh);
    g2.fillStyle = '#ff2d2d'; g2.fillRect(a, y, b - a, 14);
    g2.fillStyle = '#ffffff'; g2.font = 'italic condensed 700 12px "Instrument Sans", sans-serif'; g2.fillText('● REC ' + fmtTime(dur), a + 6, y + 11);
    const mid = y + 14 + (hh - 14) / 2, amp = (hh - 18) / 2, n = rec.peaks.length / 2, perPx = (1024 / rec.sr) * v.pps;
    g2.fillStyle = hexA(T.ink, 0.8);
    for (let i = 0; i < n; i++) { const x = a + i * perPx; if (x < G.x0 || x > G.x1) continue; g2.fillRect(x, mid + rec.peaks[2 * i] * amp, Math.max(1, perPx), Math.max(1, (rec.peaks[2 * i + 1] - rec.peaks[2 * i]) * amp)); }
    const m = $('recMeter'); if (m) m.style.width = Math.min(100, rec.level * 140) + '%';
  }
  // playhead
  const px = tx(pos);
  if (px >= G.x0 && px <= G.x1) {
    g2.fillStyle = tape.rec ? '#ff2d2d' : T.ink; g2.fillRect(px - 1, G.top, 2, G.lb - G.top);
    g2.beginPath(); g2.moveTo(px - 7, G.top); g2.lineTo(px + 7, G.top); g2.lineTo(px, G.top + 10); g2.fill();
    if (tape.playing && Math.random() < 0.3) spawn(px, G.lt + Math.random() * (G.lb - G.lt), 1 + Math.random(), -0.5 - Math.random(), 30, 2, current.accent);
  }
  if (!tape.clips.length && !tape.rec) centerText('Record or import to start', 'Takes land on the armed lane at the playhead', w, h);
  const pt = $('posText'); if (pt) pt.textContent = fmtTime(pos);
  setCount('<em>' + fmtTime(pos) + '</em>');
}
let tapeDrag = null;
let tapeDemoItems = null; // the persistent demo fallback items for Generate (built once, reused)
function tapePointerDown(e) {
  const r = heroEl.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, G = tapeGeom();
  try { heroEl.setPointerCapture(e.pointerId); } catch (err) {}
  if (y < G.lt) { // ruler: scrub
    tapeDrag = { mode: 'scrub', wasPlaying: tape.playing };
    if (tape.playing) { tapeStopSources(); tape.playing = false; }
    tape.ph = Math.max(0, xt(x)); ensureAudio().then(() => scrubAt(tape.ph));
  } else {
    const lane = Math.max(0, Math.min(LANES - 1, Math.floor((y - G.lt) / G.lh))), t = xt(x);
    const hit = tape.clips.filter((c) => c.lane === lane && t >= c.start && t <= clipEnd(c)).pop();
    if (tape.tool === 2) {
      if (hit) { pushUndo(); splitClip(hit, snapT(t)); tapeChanged(); toast('Split'); }
      tapeDrag = null; return;
    }
    if (tape.tool === 1) { const a = snapT(t); tape.range = { a, b: a, lane: e.shiftKey ? -1 : lane }; tapeDrag = { mode: 'range', a }; tape.sel = null; }
    else if (hit) {
      tape.sel = hit.id; syncClipKnobs();
      const ex = 10 / tape.view.pps, mode = t - hit.start < ex ? 'trimL' : clipEnd(hit) - t < ex ? 'trimR' : 'move';
      tapeDrag = { mode, c: hit, t0: t, start0: hit.start, off0: hit.off, len0: hit.len, lane0: hit.lane, moved: false };
    } else { tape.sel = null; tape.range = null; tape.ph = Math.max(0, t); tapeDrag = { mode: 'pan', x0: x, s0: tape.view.start }; }
    renderVoice();
  }
  const move = (ev) => {
    const xx = ev.clientX - r.left, yy = ev.clientY - r.top, tt = xt(xx), d = tapeDrag; if (!d) return;
    if (d.mode === 'scrub') { tape.ph = Math.max(0, tt); scrubAt(tape.ph); }
    else if (d.mode === 'pan') { tape.view.start = Math.max(0, d.s0 - (xx - d.x0) / tape.view.pps); }
    else if (d.mode === 'range') { const b = snapT(tt); tape.range.a = Math.min(d.a, b); tape.range.b = Math.max(d.a, b); }
    else {
      if (!d.moved) { pushUndo(); d.moved = true; const c2 = clipById(d.c.id); d.c = c2 || d.c; }
      const c = d.c, dt = tt - d.t0;
      if (d.mode === 'move') { c.start = snapT(d.start0 + dt); c.lane = Math.max(0, Math.min(LANES - 1, Math.floor((yy - G.lt) / G.lh))); }
      else if (d.mode === 'trimL') {
        const maxIn = d.len0 / c.rate - 0.02, minIn = c.rev ? -((c.item.data.length / c.item.sr) - d.off0 - d.len0) / c.rate : -d.off0 / c.rate;
        const ds = Math.max(minIn, Math.min(maxIn, snapT(d.start0 + dt) - d.start0));
        c.start = d.start0 + ds; c.len = d.len0 - ds * c.rate; if (!c.rev) c.off = d.off0 + ds * c.rate;
      } else {
        const itemLen = c.item.data.length / c.item.sr, room = c.rev ? d.off0 : itemLen - d.off0 - d.len0;
        const newEnd = Math.max(d.start0 + 0.02, Math.min(d.start0 + (d.len0 + room) / c.rate, snapT(d.start0 + d.len0 / c.rate + dt)));
        const nl = (newEnd - d.start0) * c.rate; if (c.rev) c.off = d.off0 - (nl - d.len0); c.len = nl;
      }
    }
  };
  heroEl.onpointermove = (ev) => tapeGuard('session drag', () => move(ev));
  heroEl.onpointerup = heroEl.onpointercancel = () => tapeGuard('session release', () => {
    heroEl.onpointermove = null;
    const d = tapeDrag; tapeDrag = null;
    if (!d) return;
    if (d.mode === 'range' && tape.range && tape.range.b - tape.range.a < 0.02) tape.range = null;
    if (d.mode === 'scrub' && d.wasPlaying) tapePlay(tape.ph);
    if (d.moved || d.mode === 'range') tapeChanged();
  });
}
heroEl.addEventListener('wheel', (e) => {
  if (current.kind !== 'tape') return;
  e.preventDefault();
  if (e.ctrlKey || e.metaKey) { const r = heroEl.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, xt(e.clientX - r.left)); }
  else tape.view.start = Math.max(0, tape.view.start + (e.deltaX || e.deltaY) / tape.view.pps);
}, { passive: false });

// pads play the selected clip like a sampler: the first pad is its own pitch
function tapeVoice(E, idx, vel) {
  const c = selClip(); if (!c) { toast('Select a clip to play it on the pads'); return null; }
  const ctx = E.ctx, semis = noteMidi(tapeI(), idx) - noteMidi(tapeI(), 0), rate = c.rate * Math.pow(2, semis / 12), itemLen = c.item.data.length / c.item.sr;
  const src = ctx.createBufferSource(); src.buffer = c.rev ? reversedBuffer(ctx, c.item) : sampleBuffer(ctx, c.item); src.playbackRate.value = rate;
  const g = ctx.createGain(), t = ctx.currentTime + 0.005, G = dbLin(c.gain) * (0.5 + vel * 0.6);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(G, t + 0.005);
  src.connect(g); g.connect(E.buses.tape.input);
  src.start(t, c.rev ? itemLen - c.off - c.len : c.off, c.len);
  src.onended = () => { try { src.disconnect(); g.disconnect(); } catch (e) {} };
  return { stop() { const n = ctx.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, 0.04); src.stop(n + 0.3); }, kill() { this.stop(); } };
}

