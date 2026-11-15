'use strict';
// Rig preview: projects. Save, load, autosave and the different ways to start a new track.
// A project is plain JSON (tracks, settings, parts, Bloom, guide progress) kept in IndexedDB,
// with its audio (break, atmosphere samples, Tape clips) stored alongside as raw sample data.
// The real app writes the same thing as a project folder on disk.

const PROJ_INDEX = 'rig-projects', PROJ_LAST = 'rig-last';
const itemAid = new WeakMap(); const savedAids = {};
let projDirty = '', projSavedAt = 0;

// ---------------- IndexedDB
let dbP = null;
function rigDb() {
  if (!dbP) dbP = new Promise((res, rej) => {
    const r = indexedDB.open('rig', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('projects'); r.result.createObjectStore('audio'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return dbP;
}
function idb(store, mode, fn) {
  return rigDb().then((d) => new Promise((res, rej) => {
    const tx = d.transaction(store, mode), out = fn(tx.objectStore(store));
    tx.oncomplete = () => res(out && typeof out === 'object' && 'result' in out ? out.result : out);
    tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
  }));
}
const projIndex = () => lsGet(PROJ_INDEX, []);
const lastProjectId = () => { const id = lsGet(PROJ_LAST, null); return projIndex().some((p) => p.id === id) ? id : null; };
const newProjectId = () => 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
const projSeed = (id) => { let h = 7; for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 2654435761) >>> 0; return h; };

// ---------------- serialize
function serializeProject() {
  const audio = new Map();
  const ref = (it) => {
    if (!it || !it.data) return null;
    let aid = itemAid.get(it);
    if (!aid) { aid = 'a' + Math.random().toString(36).slice(2, 9); itemAid.set(it, aid); }
    audio.set(aid, it);
    return { aid, name: it.name, sr: it.sr, demo: it.demo, on: it.on !== false };
  };
  const data = {
    v: 1, id: project.id, name: project.name, created: project.created || Date.now(), bpm: clock.bpm, key: { ...project.key }, master: project.master, song: project.song || null,
    nextId: project.nextId, guide: project.guide ? { ...project.guide, dnb: dnbSave() } : null,
    tracks: project.tracks.map((t) => ({ id: t.id, kind: t.kind, name: t.name, vol: t.vol, pan: t.pan, mute: t.mute, solo: t.solo, echo: t.echo || 0, filter: t.filter || 0, verb: t.verb || 'plate', fx: (t.fx || []).map((x) => ({ type: x.type, on: x.on !== false, p: Object.assign({}, x.p) })), st: JSON.parse(JSON.stringify(t.st)) })),
    bloom: { enabled: bloom.enabled, mode: bloom.mode, barsPerCycle: bloom.barsPerCycle, barsPerChord: bloom.barsPerChord, prog: bloom.prog.slice(), gen: bloom.gen,
      rings: bloom.rings.map(({ k, nextT, center, ...r }) => r) },
    audio: { chop: ref(bank.chop), ambient: bank.ambient.map(ref), tape: tape.clips.map((c) => ({ ...c, item: ref(c.item) })), tapeNextId: tape.nextId }
  };
  return { data, audio };
}
function projectMeta(d) {
  return { id: d.id, name: d.name, updated: Date.now(), created: d.created, bpm: d.bpm, key: d.key, kinds: d.tracks.map((t) => t.kind), guide: d.guide ? d.guide.kind : null,
    parts: d.tracks.reduce((n, t) => n + (t.st.part && t.st.part.notes ? t.st.part.notes.length : 0), 0) };
}
function savedFlash() { let b = $('savedFlash'); if (!b) { b = el('div', 'savedflash', '✓ Saved'); b.id = 'savedFlash'; b.setAttribute('aria-hidden', 'true'); document.body.appendChild(b); } b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); }
async function saveProject(quiet = true) {
  if (!project.id) return false;
  const { data, audio } = serializeProject();
  const sig = JSON.stringify({ ...data, created: 0 });
  const saved = savedAids[project.id] || (savedAids[project.id] = new Set());
  try {
    const fresh = [...audio].filter(([aid]) => !saved.has(aid));
    if (fresh.length) await idb('audio', 'readwrite', (st) => { fresh.forEach(([aid, it]) => st.put(it.data, project.id + ':' + aid)); });
    fresh.forEach(([aid]) => saved.add(aid));
    data.updated = Date.now();
    await idb('projects', 'readwrite', (st) => st.put(data, project.id));
    const idx = projIndex().filter((p) => p.id !== project.id); idx.unshift(projectMeta(data)); lsSet(PROJ_INDEX, idx.slice(0, 60));
    lsSet(PROJ_LAST, project.id);
    projDirty = sig; projSavedAt = Date.now();
    if (!quiet) toast('Saved ' + project.name); else savedFlash();
    return true;
  } catch (e) { if (!quiet) toast('Could not save here: browser storage is unavailable'); return false; }
}
// autosave: every few seconds, only when something changed
setInterval(() => {
  if (!project.id || !$('title').hidden || tape.rec) return;
  let sig; try { const { data } = serializeProject(); sig = JSON.stringify({ ...data, created: 0 }); } catch (e) { return; }
  if (sig !== projDirty) saveProject(true);
}, 4000);
window.addEventListener('pagehide', () => { if (project.id) saveProject(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && project.id) saveProject(true); });

// ---------------- load / reset
function mergeState(kind, st) {
  const base = makeState(byKey(kind));
  if (!st) return base;
  return { ...base, ...st, v: { ...base.v, ...(st.v || {}) }, scale: { ...base.scale, ...(st.scale || {}) }, history: st.history || [], env: mergeEnv(st.env) };
}
function hardStop() {
  try { if (dnb.arranging) dnbStop(); } catch (e) {}
  try { if (perf.on) performStop(); } catch (e) {}
  if (jam.on) { jam.on = false; renderJam(); }
  if (tut.on) tutStop(false);
  partRecStop(true); partExampleStop();
  allOff();
  try { sceneStop(0.2); } catch (e) {}
  if (seq.on) songStop();
  if (tape.rec) tapeRecStop();
  if (tape.playing) tapeStop();
  transportStop();
  daily.info = null; $('dailyChip').hidden = true;
}
function resetProject(d, items = {}) {
  hardStop();
  if (engine) {
    for (const id in engine.tbus) { const B = engine.tbus[id]; try { B.voices.forEach((x) => x.v && x.v.kill && x.v.kill()); B.chan.gain.value = 0; B.pan.disconnect(); B.send.disconnect(); } catch (e) {} }
    engine.tbus = {}; engine.buses = {};
  }
  Object.assign(project, { id: d.id, name: d.name || 'Untitled song', created: d.created || Date.now(), master: d.master ?? 0.8, nextId: d.nextId || d.tracks.length + 1, key: d.key || { root: 0, mode: 'minor' }, guide: d.guide || null, song: d.song || null, active: {} });
  project.tracks = d.tracks.map((t) => ({ id: t.id, kind: t.kind, name: t.name || KIND_NAMES[t.kind], vol: t.vol ?? 0.8, pan: t.pan || 0, mute: !!t.mute, solo: !!t.solo, echo: t.echo || 0, filter: t.filter || 0, verb: t.verb || 'plate', fx: Array.isArray(t.fx) ? t.fx.filter((x) => x && FX_DEFS[x.type]).map((x) => ({ type: x.type, on: x.on !== false, p: Object.assign(fxDefaults(x.type), x.p || {}) })) : [], arrMute: false, st: mergeState(t.kind, t.st) }));
  for (const t of project.tracks) if (!project.active[t.kind]) project.active[t.kind] = t.id;
  for (const I of INSTRUMENTS) state[I.key] = activeTrack(I.key) ? activeTrack(I.key).st : makeState(I);
  // audio
  const item = (r) => { if (!r) return null; if (items[r.aid]) return items[r.aid]; const it = makeItem(r.name, items['data:' + r.aid] || new Float32Array(64), r.sr || SR, r.demo); it.on = r.on !== false; itemAid.set(it, r.aid); items[r.aid] = it; return it; };
  const A = d.audio || {};
  bank.chop = item(A.chop); bank.ambient = (A.ambient || []).map(item).filter(Boolean);
  Object.assign(tape, { clips: (A.tape || []).map((c) => newClip({ ...c, item: item(c.item) })).filter((c) => c.item), sel: null, range: null, ph: 0, undo: [], redo: [], view: { start: 0, pps: 40 } });
  tape.nextId = Math.max(A.tapeNextId || 1, ...tape.clips.map((c) => c.id + 1));
  // bloom
  const b = d.bloom || {};
  Object.assign(bloom, { enabled: b.enabled !== false, mode: b.mode || 0, barsPerCycle: b.barsPerCycle || 1, barsPerChord: b.barsPerChord || 2, prog: b.prog || [0, 5, 3, 4], gen: b.gen || null, sel: 0, hits: [], chordIdx: 0,
    rings: (b.rings || []).filter((r) => trackById(r.trackId)).map((r) => ({ ...r, k: 0, nextT: 0 })) });
  dnbLoad(d.guide && d.guide.dnb);
  clock.metro = false;
  setBpm(d.bpm || 120);
  if (engine) { for (const t of project.tracks) engine.makeBus(byKey(t.kind), t.id); }
  bindBuses(); rebuildAllFx(); applyEnvAll(); applyMix();
  chopRoles = null; recomputeSlices();
  if (state.chop && !state.chop.song) state.chop.song = emptySong();
  currentTrack = project.tracks[0]; current = byKey(currentTrack.kind);
  applyProjectKey();
  projDirty = ''; homeSel = 0; project.view = 'home'; if (typeof ig !== 'undefined') ig.on = false; if (typeof closeAdventure === 'function' && adv.mode !== 'showdown') closeAdventure(); if (typeof navStack !== 'undefined') navStack.length = 0;
  renderAll();
}
async function loadProject(id) {
  let d;
  try { d = await idb('projects', 'readonly', (st) => st.get(id)); } catch (e) { d = null; }
  if (!d) { toast('That project could not be opened'); return false; }
  const A = d.audio || {}, refs = [A.chop, ...(A.ambient || []), ...(A.tape || []).map((c) => c.item)].filter(Boolean), items = {};
  const aids = [...new Set(refs.map((r) => r.aid))];
  try { await idb('audio', 'readonly', (st) => { aids.forEach((aid) => { const r = st.get(id + ':' + aid); r.onsuccess = () => { if (r.result) items['data:' + aid] = r.result; }; }); }); } catch (e) {}
  savedAids[id] = new Set(aids.filter((a) => items['data:' + a]));
  resetProject(d, items);
  lsSet(PROJ_LAST, id);
  projDirty = JSON.stringify({ ...serializeProject().data, created: 0 });
  return true;
}
async function deleteProject(id) {
  try {
    await idb('projects', 'readwrite', (st) => st.delete(id));
    await idb('audio', 'readwrite', (st) => st.delete(IDBKeyRange.bound(id + ':', id + ':￿')));
  } catch (e) {}
  lsSet(PROJ_INDEX, projIndex().filter((p) => p.id !== id));
  if (lsGet(PROJ_LAST, null) === id) lsSet(PROJ_LAST, null);
}
async function copyProject(id, name) {
  const d = await idb('projects', 'readonly', (st) => st.get(id)); if (!d) return null;
  const nid = newProjectId(), keys = await idb('audio', 'readonly', (st) => st.getAllKeys(IDBKeyRange.bound(id + ':', id + ':￿')));
  const vals = {}; await idb('audio', 'readonly', (st) => { keys.forEach((k) => { const r = st.get(k); r.onsuccess = () => { vals[k] = r.result; }; }); });
  await idb('audio', 'readwrite', (st) => { keys.forEach((k) => st.put(vals[k], nid + k.slice(id.length))); });
  const nd = { ...d, id: nid, name: name || d.name + ' copy', created: Date.now(), updated: Date.now() };
  await idb('projects', 'readwrite', (st) => st.put(nd, nid));
  const idx = projIndex(); idx.unshift(projectMeta(nd)); lsSet(PROJ_INDEX, idx);
  return nid;
}
async function saveCopy() {
  await saveProject(true);
  const nid = await copyProject(project.id, project.name + ' copy');
  if (nid) { await loadProject(nid); select('home'); toast('Now working on ' + project.name); }
}

// ---------------- the ways to start
function untitledName() { const n = projIndex().filter((p) => /^Untitled \d+$/.test(p.name)).length + 1; return 'Untitled ' + n; }
function baseData(name, kinds, bpm = 120) {
  return { v: 1, id: newProjectId(), name, created: Date.now(), bpm, key: { root: 0, mode: 'minor' }, master: 0.8, nextId: kinds.length + 1, guide: null,
    tracks: kinds.map((k, i) => ({ id: 't' + (i + 1), kind: k, name: KIND_NAMES[k], vol: 0.8, pan: 0, mute: false, solo: false, st: null })), bloom: { rings: [] }, audio: {} };
}
const ALL_KINDS = INSTRUMENTS.map((I) => I.key);
function loadDemoContent() {
  loadDemoAmbient(); loadDemoChop(); bindBuses(); recomputeSlices();
  if (activeTrack('chop')) state.chop.song = genSong(1000);
  if (activeTrack('tape')) seedTape();
}
function newProject(type, opt = {}) {
  let d;
  if (type === 'blank') {
    d = baseData(opt.name || untitledName(), [opt.kind || 'macro']);
    resetProject(d);
    if (opt.kind === 'chop') { state.chop.song = emptySong(); if (!bank.chop) loadDemoChop(); }
    if (opt.kind === 'crate' && !bank.crate) loadCrateKit();
    select(project.tracks[0].id);
    toast('New project · play the pads, then press ● Rec to record a part');
  } else if (type === 'demo') {
    d = baseData('Demo song', ALL_KINDS, 100); resetProject(d); loadDemoContent(); defaultRings(); select('home');
  } else if (type === 'surprise') {
    d = baseData(untitledName(), ALL_KINDS, 110); resetProject(d); loadDemoContent();
    const name = genBloom(freshSeed()); project.name = name || project.name; select('bloom');
    transportPlay().then(() => renderScreen());
  } else if (type === 'daily') {
    const info = dailyInfo(); d = baseData('Daily · ' + info.name, ALL_KINDS, info.bpm); resetProject(d); loadDemoContent(); startDaily(info);
  } else if (type === 'dnb') {
    const S = DNB_STYLES[opt.style || 'liquid'];
    d = baseData(S.name + ' track', ['chop'], S.bpm);
    d.tracks[0].name = 'Drums'; d.key = { root: S.root, mode: 'minor' }; d.guide = { kind: 'dnb', dnb: { style: opt.style || 'liquid' } };
    resetProject(d);
    state.chop.song = emptySong(); Object.assign(state.chop.v, { variation: 0, fills: 0, stutter: 0, reverse: 0, humanize: 0.1, swing: 0, gate: 1 });
    dnb.tracks.drums = project.tracks[0].id;
    select('dnb');
  }
  saveProject(true);
}

// ---------------- little helpers the menus use
function ago(t) {
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 50) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' h ago';
  const d = Math.round(s / 86400); return d === 1 ? 'yesterday' : d + ' days ago';
}
