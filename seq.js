'use strict';
// Rig preview: the step sequencer, in the spirit of Elektron machines. It edits the same part you record,
// so recorded notes show up as trigs and trigs you place play back like recorded notes.
// Each trig can carry:
//   locks (k)  : knob values for that step only (parameter locks)
//   cond (c)   : a trig condition: A:B (the Ath of every B loops), %, Fill / !Fill, 1st / !1st, Pre / !Pre
//   micro (m)  : fine timing, a fraction of a step early or late
//   retrig (r) : { n: hits per step, f: fade -1..1 } repeats inside the note's length
const sqs = { sel: 0, page: 0, fill: false, lastIdx: 0 };
const CONDS = ['', '1:2', '2:2', '1:3', '2:3', '3:3', '1:4', '2:4', '3:4', '4:4', '25%', '50%', '75%', 'Fill', '!Fill', '1st', '!1st', 'Pre', '!Pre'];
const RETRIGS = [0, 2, 3, 4, 6, 8];
const BUS_KNOBS = new Set(['level', 'space', 'tone', 'width', 'tempo', 'bits', 'rate']); // these act on the whole track, not one note
const lockables = (I) => { const out = []; for (const p of I.pages) for (const k of p.knobs) if (!BUS_KNOBS.has(k.id)) out.push(k); return out.slice(0, 8); };
const seqTr = () => (project.view === 'track' && currentTrack && PART_KINDS.has(currentTrack.kind) ? currentTrack : null);
const stepNotes = (p, s) => (p ? p.notes.filter((n) => n.s === s) : []);

// ---------------- playback rules, called from tickParts / partFire
function trigCond(tr, n, loopN) {
  const c = n.c; if (!c) return true;
  let ok;
  if (c.includes(':')) { const [a, b] = c.split(':').map(Number); ok = loopN % b === a - 1; }
  else if (c.endsWith('%')) ok = Math.random() * 100 < parseFloat(c);
  else if (c === 'Fill') ok = sqs.fill; else if (c === '!Fill') ok = !sqs.fill;
  else if (c === '1st') ok = loopN === (partRT.first[tr.id] ?? loopN); else if (c === '!1st') ok = loopN !== (partRT.first[tr.id] ?? loopN);
  else if (c === 'Pre') return !!partRT.pre[tr.id]; else if (c === '!Pre') return !partRT.pre[tr.id];
  else ok = true;
  partRT.pre[tr.id] = ok;
  return ok;
}
function lockParams(tr, n) {
  if (!n.k) return null;
  const I = byKey(tr.kind), out = {};
  for (const id in n.k) { const k = knobDef(I, id); if (k) out[id] = mapVal(k, n.k[id]); }
  return out;
}

// ---------------- editing
function seqToggle(s) {
  const tr = seqTr(); if (!tr) return;
  const p = partOf(tr, true), have = stepNotes(p, s);
  if (have.length) p.notes = p.notes.filter((n) => n.s !== s);
  else p.notes.push({ s, d: degOfIdx(tr, sqs.lastIdx), l: 1, v: 0.8 });
  sqs.sel = s; sfx(have.length ? 'back' : 'select'); renderSeq();
}
function seqEdit(field, d) {
  const tr = seqTr(); if (!tr) return;
  const p = partOf(tr, true), ns = stepNotes(p, sqs.sel); if (!ns.length) return;
  for (const n of ns) {
    if (field === 'note') n.d += d;
    if (field === 'vel') n.v = Math.max(0.1, Math.min(1, Math.round(((n.v || 0.8) + d * 0.1) * 10) / 10));
    if (field === 'len') n.l = Math.max(1, Math.min(16, (n.l || 1) + d));
    if (field === 'cond') n.c = CONDS[(CONDS.indexOf(n.c || '') + d + CONDS.length) % CONDS.length] || undefined;
    if (field === 'micro') { n.m = Math.max(-11, Math.min(11, Math.round((n.m || 0) * 24) + d)) / 24; if (!n.m) delete n.m; }
    if (field === 'retrig') { const i = RETRIGS.indexOf(n.r ? n.r.n : 0), v = RETRIGS[(i + d + RETRIGS.length) % RETRIGS.length]; if (v) n.r = { n: v, f: n.r ? n.r.f : 0 }; else delete n.r; }
    if (field === 'fade' && n.r) n.r.f = Math.max(-1, Math.min(1, Math.round((n.r.f + d * 0.25) * 4) / 4));
    if (!n.c) delete n.c;
  }
  if (field === 'note' && engine) playOnTrack(tr, degMidi(tr, ns[0].d), 0.8, 0.25);
  renderSeqEditor();
}
function seqLock(id, d) {
  const tr = seqTr(); if (!tr) return;
  const p = partOf(tr, true), ns = stepNotes(p, sqs.sel); if (!ns.length) return;
  for (const n of ns) { n.k = n.k || {}; const base = n.k[id] ?? tr.st.v[id] ?? 0.5; n.k[id] = clamp01(Math.round((base + d * 0.05) * 100) / 100); }
  renderSeqEditor();
}
function seqClearLocks() { const tr = seqTr(); if (!tr) return; for (const n of stepNotes(partOf(tr, true), sqs.sel)) delete n.k; renderSeqEditor(); sfx('back'); }
function seqSetFill(on) {
  if (sqs.fill === on) return; sqs.fill = on;
  document.body.classList.toggle('filling', on);
  const b = $('sqFill'); if (b) b.setAttribute('aria-pressed', String(on));
  let h = $('fillHud'); if (on && !h) { h = el('div', 'fillhud', 'FILL'); h.id = 'fillHud'; document.body.appendChild(h); }
  if (h) h.hidden = !on;
  if (on) rumble(40, 0.3);
}

// ---------------- the Steps view
const condLabel = (c) => c || 'always';
const microLabel = (m) => (m ? (m > 0 ? '+' : '−') + Math.round(Math.abs(m) * 24) + '/24' : 'on grid');
function renderSeq() {
  const box = $('seqbox'), tr = seqTr(); if (!box) return;
  if (!tr) { box.innerHTML = ''; return; }
  const p = partOf(tr, true), pages = p.bars, I = byKey(tr.kind);
  sqs.page = Math.min(sqs.page, pages - 1); if (Math.floor(sqs.sel / 16) !== sqs.page) sqs.sel = sqs.page * 16 + (sqs.sel % 16);
  const steps = Array.from({ length: 16 }, (_, i) => {
    const s = sqs.page * 16 + i, ns = stepNotes(p, s), n = ns[0];
    const marks = n ? (n.k ? '<i class="mk lock" title="Locks">●</i>' : '') + (n.c ? '<i class="mk cond">' + esc(n.c) + '</i>' : '') + (n.m ? '<i class="mk micro">' + (n.m > 0 ? '›' : '‹') + '</i>' : '') + (n.r ? '<i class="mk rtg">×' + n.r.n + '</i>' : '') : '';
    return '<button class="sq' + (ns.length ? ' on' : '') + (i % 4 === 0 ? ' beat' : '') + (s === sqs.sel ? ' sel' : '') + '" data-sq="' + s + '" aria-label="Step ' + (i + 1) + (ns.length ? ', trig ' + noteNm(degMidi(tr, n.d)) : ', empty') + '" aria-pressed="' + !!ns.length + '">'
      + '<span class="sn">' + (i + 1) + '</span>' + (n ? '<b>' + noteNm(degMidi(tr, n.d)) + (ns.length > 1 ? '+' + (ns.length - 1) : '') + '</b>' : '') + '<span class="mks">' + marks + '</span></button>';
  }).join('');
  box.innerHTML = '<div class="sqhead"><b class="sqtitle">Steps</b><small>' + esc(tr.name) + ' · ' + I.name + '</small>'
    + '<div class="seg sqpages" role="group" aria-label="Bar">' + Array.from({ length: pages }, (_, i) => '<button data-pg="' + i + '" aria-pressed="' + (i === sqs.page) + '">Bar ' + (i + 1) + '</button>').join('') + '</div>'
    + '<div class="seg sqbars" role="group" aria-label="Loop length">' + [1, 2, 4, 8].map((b) => '<button data-sbars="' + b + '" aria-pressed="' + (b === pages) + '">' + b + '</button>').join('') + '<span>bars</span></div>'
    + '<button class="act alt" id="sqFill" aria-pressed="' + sqs.fill + '" title="Hold for Fill (or hold RB)">Fill</button><button class="act alt" id="sqUndo">Undo</button><button class="act alt" id="sqClear">Clear</button></div>'
    + '<div class="sqgrid">' + steps + '</div><div class="sqedit" id="sqEdit"></div>';
  box.querySelectorAll('[data-sq]').forEach((b) => {
    b.addEventListener('click', () => seqToggle(+b.dataset.sq));
    b.addEventListener('focus', () => { if (sqs.sel !== +b.dataset.sq) { sqs.sel = +b.dataset.sq; box.querySelectorAll('.sq.sel').forEach((x) => x.classList.remove('sel')); b.classList.add('sel'); renderSeqEditor(); } });
  });
  box.querySelectorAll('[data-pg]').forEach((b) => b.addEventListener('click', () => { sqs.page = +b.dataset.pg; sqs.sel = sqs.page * 16; renderSeq(); }));
  box.querySelectorAll('[data-sbars]').forEach((b) => b.addEventListener('click', () => { partSetBars(+b.dataset.sbars); renderSeq(); }));
  const fb = $('sqFill');
  fb.addEventListener('pointerdown', () => seqSetFill(true)); ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => fb.addEventListener(ev, () => seqSetFill(false)));
  fb.addEventListener('click', (e) => { if (e.detail === 0) { seqSetFill(!sqs.fill); } }); // controller A toggles
  $('sqUndo').addEventListener('click', () => { partUndo(); renderSeq(); });
  $('sqClear').addEventListener('click', (e) => { const b = e.currentTarget; if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Clear all?'; setTimeout(() => { if (b.isConnected) { b.classList.remove('sure'); b.textContent = 'Clear'; } }, 3000); return; } partClear(); renderSeq(); });
  renderSeqEditor();
}
function renderSeqEditor() {
  const ed = $('sqEdit'), tr = seqTr(); if (!ed || !tr) return;
  const p = partOf(tr, true), ns = stepNotes(p, sqs.sel), n = ns[0], I = byKey(tr.kind);
  const cell = $('seqbox').querySelector('[data-sq="' + sqs.sel + '"]');
  if (!n) { ed.innerHTML = '<p class="sqempty"><b>Step ' + (sqs.sel % 16 + 1) + '</b> is empty. Press A (or tap it) to place a trig. New trigs use the last pad you played.</p>'; return; }
  const row = (f, label, val, help) => '<div class="sqrow"><span>' + label + (help ? '<small>' + help + '</small>' : '') + '</span><button class="act alt" data-se="' + f + '" data-d="-1" aria-label="' + label + ' down">−</button><b>' + val + '</b><button class="act alt" data-se="' + f + '" data-d="1" aria-label="' + label + ' up">+</button></div>';
  const locks = lockables(I).map((k) => { const lv = n.k && n.k[k.id] !== undefined; return '<div class="sqrow lk' + (lv ? ' on' : '') + '"><span>' + k.label + '</span><button class="act alt" data-lk="' + k.id + '" data-d="-1" aria-label="Lock ' + k.label + ' down">−</button><b>' + (lv ? fmtVal(k, mapVal(k, n.k[k.id])) : '—') + '</b><button class="act alt" data-lk="' + k.id + '" data-d="1" aria-label="Lock ' + k.label + ' up">+</button></div>'; }).join('');
  ed.innerHTML = '<div class="sqcol"><h4>Trig · step ' + (sqs.sel % 16 + 1) + (ns.length > 1 ? ' · ' + ns.length + ' notes' : '') + '</h4>'
    + row('note', 'Note', noteNm(degMidi(tr, n.d)) + (Math.floor(degMidi(tr, n.d) / 12) - 1))
    + row('vel', 'Velocity', Math.round((n.v || 0.8) * 100))
    + row('len', 'Length', (n.l || 1) + (n.l > 1 ? ' steps' : ' step'))
    + row('cond', 'Condition', condLabel(n.c), 'when it plays')
    + row('micro', 'Timing', microLabel(n.m), 'early or late')
    + row('retrig', 'Retrig', n.r ? '×' + n.r.n : 'off', 'repeats')
    + (n.r ? row('fade', 'Retrig fade', n.r.f ? (n.r.f > 0 ? 'in ' : 'out ') + Math.round(Math.abs(n.r.f) * 100) + '%' : 'flat') : '')
    + '</div><div class="sqcol locks"><h4>Locks <small>knob values for this step only</small></h4>' + locks + (n.k ? '<button class="act alt" id="sqUnlock">Clear locks</button>' : '') + '</div>';
  ed.querySelectorAll('[data-se]').forEach((b) => b.addEventListener('click', () => seqEdit(b.dataset.se, +b.dataset.d)));
  ed.querySelectorAll('[data-lk]').forEach((b) => b.addEventListener('click', () => seqLock(b.dataset.lk, +b.dataset.d)));
  const ul = $('sqUnlock'); if (ul) ul.addEventListener('click', seqClearLocks);
  if (cell) { const html = cell.innerHTML; void html; }
  seqRefreshCell(sqs.sel);
}
function seqRefreshCell(s) {
  const tr = seqTr(), b = $('seqbox') && $('seqbox').querySelector('[data-sq="' + s + '"]'); if (!tr || !b) return;
  const n = stepNotes(partOf(tr, true), s)[0];
  const mk = b.querySelector('.mks'); if (!mk) return;
  mk.innerHTML = n ? (n.k ? '<i class="mk lock">●</i>' : '') + (n.c ? '<i class="mk cond">' + esc(n.c) + '</i>' : '') + (n.m ? '<i class="mk micro">' + (n.m > 0 ? '›' : '‹') + '</i>' : '') + (n.r ? '<i class="mk rtg">×' + n.r.n + '</i>' : '') : '';
  const nb = b.querySelector('b'); if (nb && n) nb.textContent = noteNm(degMidi(tr, n.d));
}
// the playhead on the grid
let seqPh = -1;
function seqFrame() {
  if (!document.body.classList.contains('tv-steps')) return;
  const tr = seqTr(), p = tr && tr.st.part; let s = -1;
  if (tr && p && clock.playing && engine) { const sd = 60 / clock.bpm / 4, c = Math.floor((engine.ctx.currentTime - clock.t0) / sd); s = ((c % (p.bars * 16)) + p.bars * 16) % (p.bars * 16); }
  if (s === seqPh) return; seqPh = s;
  const box = $('seqbox'); if (!box) return;
  box.querySelectorAll('.sq.ph').forEach((b) => b.classList.remove('ph'));
  const b = box.querySelector('[data-sq="' + s + '"]'); if (b) b.classList.add('ph');
}
