'use strict';
// Rig preview: exporting your song. Audio is recorded in real time while the song plays once
// (the song mix, plus one stem per track if you ask), and MIDI is written from the parts you played.
// Everything is saved together as one .zip.

const exp = { running: false, cancel: false, t0: 0, dur: 0, taps: [] };
const expOpts = { song: true, stems: false, midi: true };

function songPlan() {
  if (isGuided()) return dnb.arr.map((s) => ({ name: s.name, bars: s.bars, off: s.off }));
  return [{ name: 'Loop', bars: 8, off: {} }];
}
const planBars = () => songPlan().reduce((a, s) => a + s.bars, 0);
const songSeconds = () => (typeof songBars === 'function' && songBars() ? songBars() : planBars()) * 240 / clock.bpm;
const elemOf = (tr) => (isGuided() ? Object.keys(dnb.tracks).find((e) => dnb.tracks[e] === tr.id) : null);
const fileBase = () => project.name.replace(/[^\w -]+/g, '').trim() || 'rig';

// ---------------- MIDI from your parts and your drum pattern
function partsMidi() {
  const ppq = 480, q = ppq / 4, enc = (n) => { const b = [n & 0x7f]; while ((n >>= 7)) b.unshift((n & 0x7f) | 0x80); return b; };
  const str = (s) => [...s].map((c) => c.charCodeAt(0) & 0x7f), u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  const plan = songPlan(), tempo = Math.round(60000000 / clock.bpm), tracks = [];
  const meta = [0, 0xff, 0x51, 3, (tempo >> 16) & 255, (tempo >> 8) & 255, tempo & 255, 0, 0xff, 0x58, 4, 4, 2, 24, 8];
  let at = 0; plan.forEach((s) => { const t = at * 4 * ppq; meta.push(...enc(t - (meta.lastT || 0)), 0xff, 0x06, s.name.length, ...str(s.name)); meta.lastT = t; at += s.bars; }); // section markers
  meta.push(0, 0xff, 0x2f, 0); tracks.push(meta);
  const write = (name, ev) => {
    ev.sort((a, b) => a[0] - b[0] || (a[1] & 0xf0) - (b[1] & 0xf0));
    const out = [0, 0xff, 0x03, ...enc(name.length), ...str(name)]; let last = 0;
    ev.forEach(([t, s, n, v]) => { out.push(...enc(t - last), s, n, v); last = t; });
    out.push(0, 0xff, 0x2f, 0); tracks.push(out);
  };
  let ch = 0;
  project.tracks.forEach((tr) => {
    const p = tr.st.part; if (!PART_KINDS.has(tr.kind) || !p || !p.notes.length) return;
    const e = elemOf(tr), ev = [], c = ch++ % 9; let bar = 0;
    plan.forEach((s) => {
      for (let b = 0; b < s.bars; b++, bar++) {
        if (e && s.off[e]) continue;
        const lb = bar % p.bars;
        p.notes.forEach((n) => { if (Math.floor(n.s / 16) !== lb) return; const t = (bar * 16 + (n.s % 16)) * q, m = Math.max(0, Math.min(127, degMidi(tr, n.d))), v = Math.max(1, Math.min(127, Math.round((n.v || 0.8) * 127))); ev.push([t, 0x90 | c, m, v], [t + n.l * q - 1, 0x80 | c, m, 0]); });
      }
    });
    write(tr.name, ev);
  });
  const dr = activeTrack('chop');
  if (dr && dr.st.song && bank.chop) {
    const rows = dr.st.song.tracks, gm = [36, 38, 42, 37], ev = []; let bar = 0;
    const e = isGuided() ? 'drums' : null;
    plan.forEach((s) => {
      for (let b = 0; b < s.bars; b++, bar++) {
        if (e && s.off[e]) continue;
        rows.forEach((r, ri) => { if (r.mute) return; r.steps.forEach((v, st) => { if (v < 0) return; const t = (bar * 16 + st) * q; ev.push([t, 0x99, gm[ri], ri === 3 ? 70 : 105], [t + q - 1, 0x89, gm[ri], 0]); }); });
      }
    });
    if (ev.length) write(dr.name, ev);
  }
  const bytes = [...str('MThd'), ...u32(6), 0, 1, 0, tracks.length, (ppq >> 8) & 255, ppq & 255];
  tracks.forEach((t) => bytes.push(...str('MTrk'), ...u32(t.length), ...t));
  return new Uint8Array(bytes);
}

// ---------------- audio: record the song (and stems) while it plays once
function wavStereo(chunks, n, sr) {
  const buf = new ArrayBuffer(44 + n * 4), v = new DataView(buf), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 4, true);
  const out = new Int16Array(buf, 44); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; }
  return new Uint8Array(buf);
}
function tap(E, node, name) {
  const sp = E.ctx.createScriptProcessor(4096, 2, 2), z = E.ctx.createGain(); z.gain.value = 0;
  const t = { name, node, sp, z, chunks: [], n: 0, peak: 0 };
  sp.onaudioprocess = (e) => {
    if (!exp.running) return;
    const L = e.inputBuffer.getChannelData(0), R = e.inputBuffer.getChannelData(1), out = new Int16Array(L.length * 2);
    for (let i = 0; i < L.length; i++) { const l = Math.max(-1, Math.min(1, L[i])), r = Math.max(-1, Math.min(1, R[i])); out[i * 2] = l * 32767; out[i * 2 + 1] = r * 32767; t.peak = Math.max(t.peak, Math.abs(l), Math.abs(r)); }
    t.chunks.push(out); t.n += L.length;
  };
  node.connect(sp); sp.connect(z); z.connect(E.ctx.destination);
  return t;
}
function untap() { exp.taps.forEach((t) => { try { t.node.disconnect(t.sp); t.sp.onaudioprocess = null; t.sp.disconnect(); t.z.disconnect(); } catch (e) {} }); }
async function exportSong() {
  if (exp.running) return;
  const dl = await downloadsP; if (!dl) return toast('Saving files is not available in this view');
  const files = [], base = fileBase();
  if (expOpts.midi) files.push([base + ' parts.mid', partsMidi()]);
  if (expOpts.song || expOpts.stems) {
    const E = await ensureAudio();
    if (dnb.arranging || dnb.looping) dnbStop(); transportStop(); allOff();
    exp.running = true; exp.cancel = false; exp.dur = songSeconds(); exp.t0 = performance.now();
    exp.taps = [tap(E, E.limiter, 'Song')];
    if (expOpts.stems) project.tracks.forEach((tr) => { if (E.tbus[tr.id] && tr.kind !== 'tape') exp.taps.push(tap(E, E.tbus[tr.id].pan, tr.name)); });
    openModal('<small class="mtag">Exporting</small><h2>Recording your song</h2><p>Your song plays once from the top while Rig records it' + (expOpts.stems ? ', with one stem per track' : '') + '. Keep this screen open.</p><div class="eprog"><i id="expBar"></i></div><p class="note" id="expTime"></p><div class="mbtns"><button class="act alt" id="expCancel">Cancel</button></div>', 'exporting');
    $('expCancel').onclick = () => { exp.cancel = true; };
    if (isGuided()) dnbPlay(); else await transportPlay();
    const ok = await new Promise((res) => {
      const iv = setInterval(() => {
        const el = (performance.now() - exp.t0) / 1000, done = isGuided() ? !dnb.arranging && el > 1 : el >= exp.dur;
        const b = $('expBar'); if (b) b.style.width = Math.min(100, el / (exp.dur + 2.5) * 100).toFixed(1) + '%';
        const tt = $('expTime'); if (tt) tt.textContent = Math.floor(el) + ' s of about ' + Math.round(exp.dur + 2.5) + ' s';
        if (exp.cancel) { clearInterval(iv); res(false); return; }
        if (done) { clearInterval(iv); if (!isGuided()) transportStop(); setTimeout(() => res(true), 2500); } // let the echoes ring out
      }, 200);
    });
    exp.running = false; untap(); if (dnb.arranging) dnbStop(); transportStop();
    if (!ok) { closeModal(); toast('Export cancelled'); return; }
    const sr = E.ctx.sampleRate;
    exp.taps.forEach((t, i) => { if (i === 0 && !expOpts.song) return; if (i > 0 && t.peak < 0.0005) return; files.push([(i === 0 ? base : 'stems/' + String(i).padStart(2, '0') + ' ' + t.name.replace(/[^\w -]+/g, '')) + '.wav', wavStereo(t.chunks, t.n, sr)]); });
    exp.taps = [];
    closeModal();
  }
  if (!files.length) return toast('Choose something to export');
  try { await dl.save({ filename: base + (expOpts.song || expOpts.stems ? ' song' : ' midi') + '.zip', data: zipStore(files) }); toast('Saved ' + files.length + (files.length === 1 ? ' file' : ' files')); sfx('good'); }
  catch (e) { toast(e && e.code === 'declined' ? 'Not saved' : 'Could not save the file'); }
}

// ---------------- the Export screen
function renderExport(box) {
  const secs = Math.round(songSeconds()), guided = isGuided(), parts = project.tracks.filter((t) => partNotes(t)).length;
  const rows = [
    ['song', 'Song', 'Your mixed song as a stereo WAV. ' + (guided ? 'Plays your arrangement once: ' : (typeof songBars === 'function' && songBars() ? 'Plays your whole arrangement once: ' : 'Plays 8 bars of everything once (make an arrangement on the Song screen for more): ')) + 'about ' + secs + ' s.'],
    ['stems', 'Stems', 'One stereo WAV per track, all starting at bar 1, so they line up in Ableton or any DAW. Recorded in the same pass.'],
    ['midi', 'MIDI of your parts', parts ? 'The notes you played on ' + parts + (parts === 1 ? ' track' : ' tracks') + ' and your drum pattern' + (guided ? ', laid out across your arrangement with section markers.' : ', 8 bars.') : 'Record a part on a track first. Drums export too.']
  ];
  box.innerHTML = screenHead('Export', esc(project.name) + ' · ' + project.tracks.length + ' tracks · ' + clock.bpm + ' BPM', '#ff9f1c')
    + '<div class="expwrap"><div class="explist">' + rows.map(([k, n, s]) => '<label class="exprow live"><input type="checkbox" data-eo="' + k + '"' + (expOpts[k] ? ' checked' : '') + '><span class="et"><b>' + n + '</b><small>' + s + '</small></span></label>').join('')
    + (bloom.rings.length && !guided ? '<div class="exprow live"><span class="et"><b>Bloom MIDI</b><small>Notes from every Bloom ring, 8 bars.</small></span><button class="act alt" id="expBloom">Save</button></div>' : '')
    + '<div class="expside"><h2>Save</h2><p>Everything you tick is saved together as one .zip. Audio is recorded while your song plays once, so you will hear it.</p><button class="gen-btn" id="expGo">Export</button><p class="note" id="expNote"></p></div></div>'
    + dialBar(dialsFor(project.view), 'A exports');
  wireGo(box);
  box.querySelectorAll('[data-eo]').forEach((c) => c.addEventListener('change', () => { expOpts[c.dataset.eo] = c.checked; }));
  $('expGo').onclick = exportSong;
  const bm = $('expBloom'); if (bm) bm.onclick = async () => { const dl = await downloadsP; if (!dl) return toast('Saving files is not available in this view'); try { await dl.save({ filename: fileBase() + ' bloom.zip', data: zipStore([[fileBase() + ' bloom.mid', bloomMidi(8)]]) }); toast('Bloom MIDI saved'); } catch (e) { toast('Not saved'); } };
}
