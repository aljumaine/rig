'use strict';
// a short celebration when every check on a guide step is ticked
function stepCheer() { sfx('perfect'); rumble(70, 0.45); const r = document.querySelector('.dcard, .railbar:not([hidden])'); if (r) { r.classList.remove('cheer'); void r.offsetWidth; r.classList.add('cheer'); } }
// Rig preview: the DnB guide. A drum & bass / jungle project that walks you through each part on rails.
// The guide explains each part, offers starting sounds to choose from and examples to listen to,
// but never writes your music: you pick the sounds, program the beat, play the parts and arrange it.

const DNB_STYLES = {
  jungle: { name: 'Jungle', bpm: 166, root: 9, prog: [0, 5, 3, 4], bpc: 4, pattern: 'jungle', reese: false, atmos: 3,
    blurb: 'Chopped, re-edited breakbeats, deep sub bass and dub or ragga atmosphere. Busy drums, simple bass.' },
  liquid: { name: 'Liquid', bpm: 174, root: 5, prog: [0, 5, 2, 6], bpc: 2, pattern: 'twostep', reese: false, atmos: 1,
    blurb: 'Smooth, musical drum & bass: rolling two-step drums, warm chords, a round sub and soft atmospheres.' },
  neuro: { name: 'Neurofunk', bpm: 174, root: 2, prog: [0, 0, 5, 4], bpc: 4, pattern: 'twostep', reese: true, atmos: 4,
    blurb: 'Dark and technical: tight, punchy two-step drums and a growling, moving Reese bass carrying the track.' },
  jumpup: { name: 'Jump-up', bpm: 175, root: 7, prog: [0, 0, 3, 4], bpc: 2, pattern: 'bounce', reese: true, atmos: 0,
    blurb: 'Bouncy and playful: a skippy beat and short, wobbling bass riffs that call and answer.' },
  halftime: { name: 'Half-time', bpm: 170, root: 0, prog: [0, 5, 3, 4], bpc: 4, pattern: 'halftime', reese: true, atmos: 2,
    blurb: 'Same tempo, but the snare lands on beat 3, so it feels half as fast: heavy, spacious and slow-moving.' }
};
// suggested beats, shown as outlines on the drum grid; you fill the cells yourself
const DNB_BEATS = {
  twostep: { kick: [0, 10], snare: [4, 12], hats: [0, 2, 4, 6, 8, 10, 12, 14], ghost: [7, 9, 15], name: 'the two-step' },
  jungle: { kick: [0, 2, 10], snare: [4, 7, 12, 15], hats: [0, 2, 4, 6, 8, 10, 12, 14], ghost: [9, 11, 14], name: 'a jungle edit' },
  bounce: { kick: [0, 6, 10], snare: [4, 12], hats: [2, 6, 10, 14], ghost: [3, 15], name: 'the jump-up bounce' },
  halftime: { kick: [0, 3, 10], snare: [8], hats: [0, 4, 8, 12], ghost: [6, 14], name: 'half-time' }
};
const DRUM_ROWS = [['kick', 'Kick', 0], ['snare', 'Snare', 4], ['hats', 'Hats', 2], ['ghost', 'Ghosts', 7]];

// Our own breaks (nothing borrowed): one bar on a 16-step grid, so slice n is step n.
// All three keep the kick on steps 0 and 10, snare on 4 and 12 and a ghost on 7, so the drum rows line up.
const BREAKS = [['Rolling', 'Round kick, crisp snare, steady hats and a ride'], ['Tight', 'Short and punchy, for neuro and jump-up'], ['Dusty', 'Darker and roomier, an old jungle feel']];
function synthBreak(bpm, fl = 0) {
  const st = 60 / bpm / 4;
  return synth(st * 16, (d, sr) => {
    const add = (s, len, fn, g = 1) => { const s0 = Math.floor(s * st * sr); for (let i = 0; i < len * sr && s0 + i < d.length; i++) d[s0 + i] += g * fn(i / sr); };
    const kd = [0.22, 0.13, 0.3][fl], sd = [0.13, 0.08, 0.18][fl], sf = [205, 230, 180][fl];
    const kick = (t) => Math.sin(2 * Math.PI * (48 * t + 110 * 0.035 * (1 - Math.exp(-t / 0.035)))) * Math.exp(-t / kd) * 1.2 + (t < 0.004 ? (Math.random() - 0.5) * (fl === 1 ? 0.9 : 0.6) : 0);
    let n0 = 0; const snare = (t) => { const n = Math.random() * 2 - 1, hp = n - n0 * (fl === 2 ? 0.6 : 1); n0 = n; return hp * 0.75 * Math.exp(-t / sd) + 0.55 * Math.sin(2 * Math.PI * sf * t) * Math.exp(-t / 0.05) + 0.25 * Math.sin(2 * Math.PI * sf * 1.6 * t) * Math.exp(-t / 0.03); };
    let h0 = 0; const hat = (dec) => (t) => { const n = Math.random() * 2 - 1, hp = n - h0; h0 = n; return hp * 0.32 * Math.exp(-t / dec); };
    const ride = (t) => { let s = 0; for (const f of [3150, 4720, 5600, 7400]) s += Math.sign(Math.sin(2 * Math.PI * f * t)); return s * 0.03 * Math.exp(-t / 0.35); };
    [0, 10].forEach((s) => add(s, 0.4, kick));
    [4, 12].forEach((s) => add(s, 0.35, snare));
    [7, 9, 15].forEach((s) => add(s, 0.2, snare, fl === 2 ? 0.4 : 0.32));
    for (let s = 0; s < 16; s += 2) add(s, 0.12, hat(fl === 1 ? 0.012 : 0.02), fl === 2 ? 0.7 : 1);
    [3, 11].forEach((s) => add(s, 0.1, hat(0.015), 0.6));
    add(14, 0.25, hat(0.09), 0.8);
    if (fl !== 1) for (let s = 0; s < 16; s += 4) add(s, 0.6, ride, 0.8);
    if (fl === 2) { let b = 0; for (let i = 0; i < d.length; i++) { b = b * 0.995 + (Math.random() - 0.5) * 0.02; d[i] = Math.tanh(d[i] * 1.4 + b * 0.3) * 0.85; } }
  });
}

// ---------------- the parts you choose and play
const DNB_PARTS = {
  sub: { kind: 'shape', name: 'Sub', oct: 1, choices: [
    { name: 'Pure sub', desc: 'A clean sine you feel more than hear', model: 4, mode: 1, v: { timbre: 0, color: 0.08, attack: 0.05, decay: 0.85, bits: 1, rate: 1, sustain: 1, release: 0.22, glide: 0, spread: 0, width: 0, space: 0, velTimbre: 0, level: 0.92, pitch: 0.5 } },
    { name: 'Round sub', desc: 'Warmer, and it slides between notes', model: 4, mode: 1, v: { timbre: 0.18, color: 0.22, attack: 0.04, decay: 0.9, bits: 1, rate: 1, sustain: 1, release: 0.25, glide: 0.35, spread: 0, width: 0, space: 0, velTimbre: 0.1, level: 0.9, pitch: 0.5 } },
    { name: 'Gritty sub', desc: 'Extra harmonics, so it cuts through small speakers', model: 0, mode: 1, v: { timbre: 0.12, color: 0.12, attack: 0.02, decay: 0.8, bits: 1, rate: 1, sustain: 0.9, release: 0.18, glide: 0.1, spread: 0, width: 0, space: 0, velTimbre: 0.2, level: 0.8, pitch: 0.5 } }] },
  reese: { kind: 'macro', name: 'Reese', oct: 2, choices: [
    { name: 'Classic Reese', desc: 'Two detuned saws beating against each other', model: 0, mode: 2, v: { harmonics: 0.15, timbre: 0.62, morph: 0.7, decay: 0.85, color: 0.3, aux: 0.25, attack: 0.08, sustain: 0.9, release: 0.3, glide: 0.3, spread: 0.85, width: 0.8, space: 0.05, level: 0.72, pitch: 0.5 } },
    { name: 'Neuro growl', desc: 'Folded and gnarly, for neurofunk', model: 1, mode: 2, v: { harmonics: 0.3, timbre: 0.75, morph: 0.55, decay: 0.85, color: 0.55, aux: 0.4, attack: 0.03, sustain: 0.85, release: 0.2, glide: 0.2, spread: 0.6, width: 0.7, space: 0.05, level: 0.66, pitch: 0.5 } },
    { name: 'Hollow Reese', desc: 'Softer and rounder, sits under chords', model: 0, mode: 2, v: { harmonics: 0.4, timbre: 0.4, morph: 0.3, decay: 0.85, color: 0.2, aux: 0.1, attack: 0.1, sustain: 0.9, release: 0.35, glide: 0.25, spread: 0.5, width: 0.7, space: 0.1, level: 0.72, pitch: 0.5 } }] },
  chords: { kind: 'macro', name: 'Chords', oct: 3, choices: [
    { name: 'Warm pad', desc: 'Slow and soft, the liquid sound', model: 5, mode: 0, v: { harmonics: 0.55, timbre: 0.35, morph: 0.55, decay: 0.9, color: 0.45, aux: 0.1, attack: 0.72, sustain: 0.9, release: 0.75, spread: 0.3, width: 0.8, space: 0.6, level: 0.66, pitch: 0.5 } },
    { name: 'Choir pad', desc: 'Airy voices for breakdowns', preset: 3 },
    { name: 'Chord stab', desc: 'Short and punchy; one pad plays a whole chord', preset: 4 }] },
  lead: { kind: 'resonator', name: 'Lead', oct: 4, choices: [
    { name: 'Bell stab', desc: 'Bright plucked chords with a dub tail', model: 4, v: { structure: 0.2, brightness: 0.62, damping: 0.25, position: 0.4, excite: 0.7, mallet: 0.55, space: 0.45, level: 0.7, pitch: 0.5 } },
    { name: 'Koto pluck', desc: 'Short, woody and melodic', preset: 1 },
    { name: 'Glass harp', desc: 'Shimmering and soft, for liquid', preset: 0 }] },
  atmos: { kind: 'ambient', name: 'Atmos', oct: 3, choices: [0, 1, 2, 3, 4, 5].map((m) => ({ name: ['Drone', 'Slow pads', 'Glacier', 'Night field', 'Tape memory', 'Soundscape'][m], desc: ['One deep held tone', 'Chords that drift', 'Cold and high', 'Insects and distance', 'Wobbly old cassette', 'Everything at once'][m], model: m,
    v: { drone: 0.55, pad: 0.3, bells: 0.12, texture: 0.4, samples: 0.35, evolve: 0.4, bright: 0.38, space: 0.85, density: 0.3, level: 0.6 } })) }
};
const DNB_STEPS = [
  { id: 'tempo', name: 'Tempo, key & chords', what: 'Drum & bass lives between 160 and 180 BPM, and most of it is in a minor key over a few repeating chords.', why: 'Choosing these first means everything you play later locks together.',
    how: ['Pick a tempo. The style’s usual tempo is marked.', 'Pick a key. Every part you play will stay in it.', 'Choose four chords; the pads will light them up later.'] },
  { id: 'drums', name: 'Drums', what: 'The drums are a break: a short drum loop cut into 16 slices you rearrange.', why: 'Kick on the 1, snare on beats 2 and 4, with hats and ghost notes in between: that is the groove everything dances around.',
    how: ['Choose a break to cut up, or load your own.', 'Tap the grid to place kicks, snares, hats and ghosts. The outlines show a classic pattern if you want a starting point.', 'Press Play to loop it while you edit.'] },
  { id: 'sub', name: 'Sub bass', elem: 'sub', what: 'A pure, low bass that carries the weight of the track.', why: 'Keep it simple: long notes on the root of each chord, mostly where the kick isn’t.',
    how: ['Pick a starting sound below.', 'Press Play your part. On the track, press Rec and play the low pads in time with the drums.', 'Hold notes for a beat or two. Try two notes per bar.'] },
  { id: 'reese', name: 'Reese bass', elem: 'reese', optional: true, what: 'Detuned saws growling against each other: the mid-bass of neurofunk and half-time.', why: 'It sits above the sub and gives movement and attitude. Softer styles skip it.',
    how: ['Pick a growl below, or skip this part.', 'Record a short riff that answers the drums: a few notes, lots of space.', 'On the track, sweep Timbre while it plays.'] },
  { id: 'chords', name: 'Chords', elem: 'chords', what: 'Long chords that change every two or four bars.', why: 'They set the mood and tell the bass where to go.',
    how: ['Pick a pad or stab sound.', 'Hold three pads that skip one in between (1, 3 and 5) to make a chord.', 'Change chord every bar or two. Chord stab plays a full chord from one pad.'] },
  { id: 'lead', name: 'Stabs & lead', elem: 'lead', what: 'Short notes or chords that punctuate the groove, often off the beat.', why: 'Hooks between the drums. Fewer notes is more.',
    how: ['Pick a stab or pluck.', 'Record two or three notes per bar, higher up the pads.', 'Leave gaps so the drums can breathe.'] },
  { id: 'atmos', name: 'Atmosphere', elem: 'atmos', what: 'Drones and textures underneath everything.', why: 'Intros and breakdowns live on atmosphere: it keeps the energy while the drums rest.',
    how: ['Pick a mood. It starts playing so you can hear it.', 'Open the track to add your own recordings as textures.'] },
  { id: 'arrange', name: 'Arrange', what: 'A drum & bass track runs in sections: intro, build, drop, breakdown, second drop, outro.', why: 'The drop is where your drums and bass hit together. Holding parts back before it makes it land harder.',
    how: ['Right now everything plays in every section. Tap cells to turn parts off and shape the song.', 'The outlines show a classic layout.', 'Press Play song and listen through to the drop.'] }
];
const DNB_SECTIONS = [
  { name: 'Intro', bars: 8, on: ['atmos', 'chords'] },
  { name: 'Build', bars: 8, on: ['atmos', 'chords', 'drums', 'lead'], riser: true },
  { name: 'Drop', bars: 16, on: ['drums', 'sub', 'reese', 'lead', 'chords'] },
  { name: 'Breakdown', bars: 8, on: ['atmos', 'chords', 'lead'] },
  { name: 'Drop 2', bars: 16, on: ['drums', 'sub', 'reese', 'lead', 'chords', 'atmos'] },
  { name: 'Outro', bars: 8, on: ['drums', 'chords', 'atmos'] }
];
const DNB_ELEMS = [['drums', 'Drums', 'chop'], ['sub', 'Sub', 'shape'], ['reese', 'Reese', 'macro'], ['chords', 'Chords', 'macro'], ['lead', 'Lead', 'resonator'], ['atmos', 'Atmos', 'ambient']];
const dnb = { style: 'liquid', sel: 0, tracks: {}, sound: {}, skipped: {}, breakPick: -1, keyPicked: false, heard: false, completed: false, prog: [0, 5, 3, 4], bpc: 2, arr: null, arranging: false, looping: false, lastSec: -1 };
function dnbFreshArr() { return DNB_SECTIONS.map((s) => ({ name: s.name, bars: s.bars, riser: !!s.riser, off: {} })); }
function dnbSave() { const { arranging, looping, lastSec, ...rest } = dnb; return JSON.parse(JSON.stringify(rest)); }
function dnbLoad(o) { const st = DNB_STYLES[(o && o.style) || 'liquid']; Object.assign(dnb, { style: 'liquid', sel: 0, tracks: {}, sound: {}, skipped: {}, breakPick: -1, keyPicked: false, heard: false, completed: false, prog: st.prog.slice(), bpc: st.bpc, edits: 0, rowSlice: {}, arr: dnbFreshArr(), arranging: false, looping: false, lastSec: -1 }, o || {}); if (!dnb.arr) dnb.arr = dnbFreshArr(); if (o) syncBloomChords(); }
dnbLoad();
const dnbStyle = () => DNB_STYLES[dnb.style];
const dnbTr = (e) => trackById(dnb.tracks[e]);
const isGuided = () => !!(project.guide && project.guide.kind === 'dnb');

// ---------------- tracks and sounds (made only when you choose a sound)
function dnbEnsureTrack(elem, kind) {
  let tr = dnbTr(elem);
  if (tr && tr.kind !== kind) { const old = tr; dnb.tracks[elem] = null; tr = null; quietDelete(old); }
  if (!tr) {
    if (SINGLE.has(kind) && tracksOf(kind).length) tr = tracksOf(kind)[0];
    else {
      if (project.tracks.length >= MAX_TRACKS) { toast('16 tracks is the limit'); return null; }
      tr = newTrack(kind, null, DNB_PARTS[elem] ? DNB_PARTS[elem].name : KIND_NAMES[kind]);
      project.tracks.push(tr); if (!project.active[kind]) project.active[kind] = tr.id;
      if (engine) { engine.makeBus(byKey(kind), tr.id); applyMix(); }
    }
    dnb.tracks[elem] = tr.id; applyProjectKey(); bindBuses();
  }
  return tr;
}
function quietDelete(tr) {
  const i = project.tracks.indexOf(tr); if (i < 0 || project.tracks.length <= 1) return;
  if (engine && engine.tbus[tr.id]) engine.tbus[tr.id].chan.gain.setTargetAtTime(0, engine.ctx.currentTime, 0.02);
  project.tracks.splice(i, 1);
  if (project.active[tr.kind] === tr.id) { const n = tracksOf(tr.kind)[0]; if (n) project.active[tr.kind] = n.id; else delete project.active[tr.kind]; }
  if (currentTrack === tr) currentTrack = project.tracks[0];
  bindBuses();
}
function applyChoice(tr, c, oct) {
  const I = byKey(tr.kind), s = tr.st;
  for (const p of I.pages) for (const k of p.knobs) s.v[k.id] = k.d;
  if (c.preset !== undefined) { const pr = I.presets[c.preset]; Object.assign(s.v, pr.v); if (pr.model !== undefined) s.model = pr.model; s.preset = c.preset; }
  else { if (c.model !== undefined) s.model = c.model; if (c.mode !== undefined) s.mode = c.mode; Object.assign(s.v, c.v || {}); }
  s.gen = { name: c.name, seed: 0, base: c.name, mut: 0 };
  if (oct !== undefined && tr.kind !== 'ambient') s.scale.oct = oct;
  if (engine && engine.tbus[tr.id]) { const saved = state[I.key]; state[I.key] = s; engine.updateBus(I, engine.tbus[tr.id]); state[I.key] = saved; }
}
function dnbPickSound(elem, i) {
  const P = DNB_PARTS[elem], c = P.choices[i]; if (!c) return;
  const tr = dnbEnsureTrack(elem, P.kind); if (!tr) return;
  applyChoice(tr, c, P.oct); dnb.sound[elem] = i; delete dnb.skipped[elem];
  ensureAudio().then(() => {
    if (elem === 'atmos') { project.active.ambient = tr.id; bindBuses(); if (scene.on) sceneRestart(); else sceneStart(); if (!clock.playing && !dnb.arranging) setTimeout(() => { if (!clock.playing && !dnb.arranging && project.view === 'dnb') sceneStop(2); }, 7000); }
    else { const root = degMidi(tr, SCALES[project.key.mode].length * tr.st.scale.oct); [0, 2, 4].forEach((d, k) => setTimeout(() => playOnTrack(tr, elem === 'chords' && c.preset !== 4 ? root + [0, 3, 7][k] : root, 0.8, elem === 'chords' ? 1.2 : 0.45), elem === 'chords' ? 0 : k * 260)); }
  });
  toast(c.name + ' on ' + tr.name); sfx('select');
  renderScreen();
}
function dnbNextSound() {
  const st = DNB_STEPS[dnb.sel], P = st.elem && DNB_PARTS[st.elem];
  if (!P) return toast('Pick sounds on the Sub, Reese, Chords, Lead or Atmosphere steps');
  dnbPickSound(st.elem, ((dnb.sound[st.elem] ?? -1) + 1) % P.choices.length);
}

// ---------------- drums
function dnbDrums() { return activeTrack('chop'); }
function dnbPickBreak(i) {
  const tr = dnbDrums(); if (!tr) return;
  bank.chop = makeItem(BREAKS[i][0] + ' break', synthBreak(dnbStyle().bpm, i), SR, true);
  dnb.breakPick = i;
  Object.assign(tr.st.v, { slices: 1, gate: 1 }); tr.st.model = 0; bindBuses(); chopRoles = null; recomputeSlices();
  if (!tr.st.song) tr.st.song = emptySong();
  tr.st.song.arr = [{ name: 'Full', mask: [1, 1, 1, 1] }];
  if (dnb.rows) delete dnb.rows;
  previewBreak(); renderScreen(); sfx('select');
}
function previewBreak() {
  ensureAudio().then((E) => { if (clock.playing || !bank.chop) return; const src = E.ctx.createBufferSource(); src.buffer = sampleBuffer(E.ctx, bank.chop); src.connect(E.buses.chop ? E.buses.chop.input : E.limiter); src.start(); });
}
function rowSlice(r) { const s = dnb.rowSlice || (dnb.rowSlice = {}); return s[r] ?? DRUM_ROWS.find((x) => x[0] === r)[2]; }
function drumSteps(ri) { const tr = dnbDrums(); return tr && tr.st.song ? tr.st.song.tracks[ri].steps : null; }
function dnbToggleCell(ri, step) {
  const tr = dnbDrums(); if (!tr || !bank.chop) return toast('Choose a break first');
  if (!tr.st.song) tr.st.song = emptySong();
  const steps = tr.st.song.tracks[ri].steps, sl = Math.min(rowSlice(DRUM_ROWS[ri][0]), Math.max(0, chopSlices.length - 1));
  steps[step] = steps[step] >= 0 ? -1 : sl;
  if (steps[step] >= 0 && engine && !clock.playing) playSlice(engine, sl, engine.ctx.currentTime + 0.01, { gain: 0.9, gate: 1 });
  refreshDrumGrid();
}
function dnbRowSlice(ri, d) {
  const r = DRUM_ROWS[ri][0], n = Math.max(1, chopSlices.length), s = dnb.rowSlice || (dnb.rowSlice = {});
  s[r] = ((rowSlice(r) + d) % n + n) % n;
  const steps = drumSteps(ri); if (steps) for (let i = 0; i < 16; i++) if (steps[i] >= 0) steps[i] = s[r];
  if (engine) ensureAudio().then((E) => playSlice(E, s[r], E.ctx.currentTime + 0.01, { gain: 0.9, gate: 1 }));
  renderScreen();
}
const EDITS_LEVELS = [['None', 0, 0, 0], ['A few', 0.25, 0.3, 0.12], ['Lots', 0.55, 0.6, 0.35]];
function dnbEdits(i) { const tr = dnbDrums(); if (!tr) return; const [, va, fi, stu] = EDITS_LEVELS[i]; Object.assign(tr.st.v, { variation: va, fills: fi, stutter: stu }); dnb.edits = i; renderScreen(); }

// ---------------- examples: what a part could sound like, through your own sound, never saved
function dnbExample(elem) {
  const S = dnbStyle(), tr = dnbTr(elem); if (!tr) return null;
  const n = SCALES[project.key.mode].length, base = n * tr.st.scale.oct, bars = Math.min(8, dnb.prog.length * dnb.bpc), notes = [], half = S.pattern === 'halftime';
  for (let b = 0; b < bars; b++) {
    const deg = dnb.prog[Math.floor(b / dnb.bpc) % dnb.prog.length] + base, s0 = b * 16;
    if (elem === 'sub') (half ? [[0, 12]] : [[0, 6], [10, 4]]).forEach(([s, l]) => notes.push({ s: s0 + s, d: deg, l, v: 0.85 }));
    else if (elem === 'reese') [[0, 3, 0], [3, 3, 0], [8, 2, 2], [10, 4, 0], [14, 2, -1]].forEach(([s, l, o]) => notes.push({ s: s0 + s, d: deg + o, l, v: 0.8 }));
    else if (elem === 'chords' && b % dnb.bpc === 0) (tr.st.preset === 4 && tr.st.gen && tr.st.gen.name === 'Chord stab' ? [0] : [0, 2, 4]).forEach((o) => notes.push({ s: s0, d: deg + o, l: Math.min(dnb.bpc, 8 - b) * 16 - 1, v: 0.6 }));
    else if (elem === 'lead') [[2, 2, 4], [7, 2, 2], [10, 3, 0]].forEach(([s, l, o]) => notes.push({ s: s0 + s, d: deg + o, l, v: 0.75 }));
  }
  return notes.length ? { bars, notes } : null;
}
function dnbPlayExample(elem) {
  const tr = dnbTr(elem), part = dnbExample(elem); if (!tr || !part) return toast('Pick a sound first');
  partExampleStart(tr, part, part.bars * 2); if (project.view === 'dnb') renderScreen(); else renderRail();
}

// ---------------- checks: each step is done when you have done the thing, not when the app has
function dnbChecks(id) {
  const S = dnbStyle(), tr = (e) => dnbTr(e), notes = (e) => partNotes(tr(e));
  const drums = drumSteps(0), snr = drumSteps(1), hats = drumSteps(2), gh = drumSteps(3);
  const bb = S.pattern === 'halftime' ? [8] : [4, 12];
  switch (id) {
    case 'tempo': return [['Tempo between 160 and 180', clock.bpm >= 160 && clock.bpm <= 180], ['Key chosen', dnb.keyPicked]];
    case 'drums': return [['Break chosen', !!bank.chop && dnb.breakPick !== -1 || (!!bank.chop && !bank.chop.demo)], ['Kick on the 1', !!drums && drums[0] >= 0], ['Snare on the backbeat', !!snr && bb.every((s) => snr[s] >= 0)], ['Hats or ghosts for movement', !!hats && hats.concat(gh).filter((v) => v >= 0).length >= 4]];
    case 'sub': case 'reese': case 'lead': {
      const t = tr(DNB_STEPS.find((x) => x.id === id).elem), low = id === 'sub' && t && t.st.part ? t.st.part.notes.every((n) => degMidi(t, n.d) < 50) : true;
      return [['Sound picked', !!t], ['Your part: 2 or more notes', notes(id === 'sub' ? 'sub' : id) >= 2]].concat(id === 'sub' ? [['Sitting low (below D3)', !!t && notes('sub') > 0 && low]] : []);
    }
    case 'chords': {
      const t = tr('chords'), p = t && t.st.part, stab = t && t.st.gen && t.st.gen.name === 'Chord stab';
      const stacked = !!p && (stab ? p.notes.length >= 2 : p.notes.some((n) => p.notes.filter((m) => m.s === n.s).length >= 2));
      return [['Sound picked', !!t], ['Your part: 3 or more notes', notes('chords') >= 3], [stab ? 'Two or more chords' : 'Notes stacked into chords', stacked]];
    }
    case 'atmos': return [['Mood picked', !!tr('atmos')]];
    case 'arrange': {
      const on = (sec, e) => !!tr(e) && !sec.off[e], d = dnb.arr[2], intro = dnb.arr[0], cnt = (sec) => DNB_ELEMS.filter(([e]) => on(sec, e)).length;
      return [['Drop has drums and bass', on(d, 'drums') && (on(d, 'sub') || on(d, 'reese'))], ['Intro is lighter than the drop', cnt(intro) < cnt(d)], ['Listened to the drop', dnb.heard]];
    }
  }
  return [];
}
function stepDone(st) { if (st.optional && dnb.skipped[st.elem]) return true; return dnbChecks(st.id).every((c) => c[1]); }

// ---------------- playing: a loop of everything, or the whole song
function dnbLoop() {
  if (dnb.looping || dnb.arranging) return dnbStop();
  if (!bank.chop && !project.tracks.some((t) => partNotes(t))) return toast('Nothing to play yet: choose a break or record a part');
  dnb.looping = true; ensureAudio().then(() => { if (dnbTr('atmos')) { project.active.ambient = dnb.tracks.atmos; bindBuses(); if (!scene.on) sceneStart(); } transportPlay().then(() => renderScreen()); });
}
function dnbTotalBars() { return dnb.arr.reduce((s, x) => s + x.bars, 0); }
function dnbSection() {
  let bar = Math.floor(clockBeat() / 4), acc = 0;
  for (let i = 0; i < dnb.arr.length; i++) { const s = dnb.arr[i]; if (bar < acc + s.bars) return { ...s, i, barIn: bar - acc }; acc += s.bars; }
  return null;
}
function dnbPlay() {
  transportStop(); dnb.looping = false;
  dnb.arranging = true; dnb.lastSec = -1;
  ensureAudio().then(() => { if (dnbTr('atmos')) { project.active.ambient = dnb.tracks.atmos; bindBuses(); sceneStart(); } transportPlay().then(() => { if (project.view === 'dnb') renderScreen(); }); });
  sfx('select');
}
function dnbStop() { const was = dnb.arranging || dnb.looping; dnb.arranging = false; dnb.looping = false; try { sceneStop(1.5); } catch (e) {} project.tracks.forEach((t) => { t.arrMute = false; }); applyMix(); perfSet({ hpN: 0 }); partExampleStop(); transportStop(); if (was && project.view === 'dnb') renderScreen(); }
function tickDnb() {
  if (partRT.example && partRT.example.until && clock.playing && clockBeat() > partRT.example.until) { partExampleStop(); if (project.view === 'dnb') renderScreen(); else renderRail(); }
  if (dnb.looping && !clock.playing) { dnb.looping = false; if (project.view === 'dnb') renderScreen(); }
  if (!dnb.arranging) return;
  if (!clock.playing) { dnb.arranging = false; project.tracks.forEach((t) => { t.arrMute = false; }); applyMix(); return; }
  const sec = dnbSection();
  if (!sec) { dnbStop(); toast('That’s your track · record it with Perform, or export it'); return; }
  if (sec.i !== dnb.lastSec) {
    dnb.lastSec = sec.i;
    DNB_ELEMS.forEach(([e]) => { const tr = dnbTr(e); if (tr) tr.arrMute = !!sec.off[e]; });
    applyMix();
    if (!sec.riser) perfSet({ hpN: 0 });
    if (sec.name.startsWith('Drop')) { burstCenter(200); rumble(300, 0.9); if (sec.name === 'Drop') dnb.heard = true; }
    if (project.view === 'dnb') renderScreen();
    toast(sec.name);
  }
  if (sec.riser) { const p = (sec.barIn + (clockBeat() % 4) / 4) / sec.bars; perfSet({ hpN: Math.pow(p, 2) * 0.85 }); }
}

// ---------------- chords: you choose the progression; every pad area lights the current chord's notes
const CH_ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const FLATS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
function noteNm(pc) { return ([2, 7, 0, 5, 10, 3].includes(project.key.root) ? FLATS : NOTE)[((pc % 12) + 12) % 12]; }
function dnbChordName(deg) { const nm = chordName(deg), root = keyMidi(deg, 0) % 12; return noteNm(root) + nm.replace(/^[A-G]#?/, ''); }
function chordRoman(deg) { const nm = chordName(deg), r = CH_ROMAN[((deg % 7) + 7) % 7]; return /dim$/.test(nm) ? r.toLowerCase() + '°' : /m$/.test(nm) ? r.toLowerCase() : r; }
function dnbChordIdx() { const bar = Math.floor(clockBeat() / 4); return Math.floor(bar / dnb.bpc) % dnb.prog.length; }
function dnbChordDeg() { return dnb.prog[clock.playing ? dnbChordIdx() : 0]; }
function syncBloomChords() { bloom.prog = dnb.prog.slice(); bloom.barsPerChord = dnb.bpc; }
const CHORD_CHOICES = [0, 2, 3, 4, 5, 6];
function chordEditor() {
  return '<div class="progedit">' + dnb.prog.map((d, i) => '<button class="chip prog" data-slot="' + i + '"><b>' + dnbChordName(d) + '</b><em>' + chordRoman(d) + '</em></button>').join('')
    + '<span class="chipnote">every</span>' + [1, 2, 4].map((b) => '<button class="chip" data-bpc="' + b + '" aria-pressed="' + (dnb.bpc === b) + '">' + b + (b === 1 ? ' bar' : ' bars') + '</button>').join('')
    + '<button class="chip" id="dProgReset">Style’s chords</button></div><p class="note">Tap a chord to change it. Every part you play later will show these chords on the pads.</p>';
}
function chordStrip() {
  const ci = clock.playing ? dnbChordIdx() : 0;
  return '<div class="chordstrip" id="chordStrip"><small>Chords</small>' + dnb.prog.map((d, i) => '<span class="cchip' + (i === ci ? ' now' : '') + '" data-ci="' + i + '"><b>' + dnbChordName(d) + '</b><em>' + chordRoman(d) + '</em></span>').join('') + '<small>' + dnb.bpc + (dnb.bpc === 1 ? ' bar' : ' bars') + ' each</small></div>';
}

// ---------------- the play area: pads, Rec and your part, right inside the step
function guideBind(elem) {
  const tr = dnbTr(elem); if (!tr || !PART_KINDS.has(tr.kind)) return null;
  if (currentTrack !== tr) { allOff(); currentTrack = tr; current = byKey(tr.kind); project.active[tr.kind] = tr.id; bindBuses(); document.documentElement.style.setProperty('--accent', current.accent); }
  return tr;
}
function padTone(tr, i, deg) { const n = SCALES[tr.st.scale.mode].length, d = ((i % n) + n) % n, r = ((deg % n) + n) % n; return d === r ? 'root' : d === (r + 2) % n || d === (r + 4) % n ? 'tone' : ''; }
function playArea(tr, elem) {
  const I = byKey(tr.kind), deg = dnbChordDeg(), recHere = partRT.rec && partRT.trackId === tr.id, p = partOf(tr), bars = p ? p.bars : 2;
  const pads = Array.from({ length: 15 }, (_, i) => { const m = noteMidi(I, i); return '<button class="gpad ' + padTone(tr, i, deg) + '" data-gidx="' + i + '" aria-label="Pad ' + (i + 1) + ', ' + noteNm(m) + '"><b>' + noteNm(m) + '</b><small>' + (i < 10 ? 'zxcvbnm,./'[i] : 'ghjkl'[i - 10]) + '</small></button>'; }).join('');
  return '<div class="playarea">' + chordStrip()
    + '<div class="gpads" id="gPads">' + pads + '</div>'
    + '<div class="grec"><button class="prec' + (recHere ? ' on' : '') + '" id="gRec"><span class="dot"></span>' + (recHere ? 'Stop' : 'Rec') + '<small>View · R</small></button>'
    + '<div class="seg pbars" role="group" aria-label="Loop length">' + [1, 2, 4, 8].map((b) => '<button data-gbars="' + b + '" aria-pressed="' + (b === bars) + '">' + b + '</button>').join('') + '<span>bars</span></div>'
    + '<canvas id="gLane" aria-label="Your part. Tap a note to remove it."></canvas>'
    + '<button class="act alt" id="gUndo">Undo</button><button class="act alt" id="gClear">Clear</button></div>'
    + '<div class="dbtns"><button class="act alt" id="dEx" aria-pressed="' + partExampleOn(tr.id) + '">' + (partExampleOn(tr.id) ? 'Stop example' : 'Hear an example') + '</button><button class="act alt" id="dShape">Shape the sound on the full track →</button>'
    + '<span class="chipnote">' + (recHere ? 'Recording: play in time, press Rec again to stop.' : 'Lit pads are the notes of the current chord; the brightest is its root. Rec gives you a one-bar count-in.') + '</span></div></div>';
}
function wirePlayArea(box, tr, elem) {
  box.querySelectorAll('.gpad').forEach((b) => {
    const i = +b.dataset.gidx;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); noteOn(i, 0.85); });
    const up = () => noteOff(i); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    b.addEventListener('click', (e) => { if (e.detail === 0) { noteOn(i, 0.85); setTimeout(() => noteOff(i), 260); } }); // keyboard or controller press
  });
  $('gRec').onclick = () => { partRecToggle(); refreshGuidePlay(); };
  box.querySelectorAll('[data-gbars]').forEach((b) => b.addEventListener('click', () => { partSetBars(+b.dataset.gbars); renderScreen(); }));
  $('gUndo').onclick = () => { partUndo(); renderScreen(); };
  $('gClear').onclick = () => { partClear(); renderScreen(); };
  $('gLane').addEventListener('click', (e) => { partLaneClick(e, $('gLane')); refreshGuideChecks(); });
  $('dEx').onclick = () => { if (partExampleOn(tr.id)) { partExampleStop(); renderScreen(); } else dnbPlayExample(elem); };
  $('dShape').onclick = () => { partExampleStop(); select(tr.id); };
}
function refreshGuidePlay() {
  const g = $('gRec'); if (!g || !currentTrack) return;
  const on = partRT.rec && partRT.trackId === currentTrack.id;
  g.classList.toggle('on', on); g.innerHTML = '<span class="dot"></span>' + (on ? 'Stop' : 'Rec') + '<small>View · R</small>';
  const n = document.querySelector('.playarea .dbtns .chipnote'); if (n) n.textContent = on ? (partRT.countUntil > performance.now() ? 'Count-in… get ready.' : 'Recording: play in time, press Rec again to stop.') : 'Lit pads are the notes of the current chord; the brightest is its root. Rec gives you a one-bar count-in.';
  refreshGuideChecks();
}
function refreshGuideChecks() {
  const st = DNB_STEPS[dnb.sel], f = document.querySelector('.dfoot .checks'); if (f) f.outerHTML = checkList(st.id);
  const nx = $('dNext'); if (nx) { const ok = stepDone(st); nx.textContent = ok ? 'Next step ›' : 'Skip ›'; nx.classList.toggle('alt', !ok); nx.classList.toggle('ready', ok); if (ok && !nx.dataset.cheered) { nx.dataset.cheered = '1'; stepCheer(); } }
  const l = document.querySelector('.dsteps'); if (l) { l.outerHTML = dnbStepList(); wireStepList($('screen')); }
  const y = $('yourTrack'); if (y) { y.outerHTML = yourTrack(); wireYourTrack($('screen')); }
}
// called every frame: chord highlight, playheads, play button state
let gLastChord = -1, gLastStep = -1, gLastPlay = null;
function guideFrame() {
  if (project.view !== 'dnb' || !isGuided()) return;
  const playing = clock.playing, ci = playing ? dnbChordIdx() : 0;
  if (ci !== gLastChord) {
    gLastChord = ci;
    document.querySelectorAll('#chordStrip .cchip').forEach((c) => c.classList.toggle('now', +c.dataset.ci === ci));
    if (currentTrack && $('gPads')) { const deg = dnb.prog[ci]; document.querySelectorAll('.gpad').forEach((b) => { b.classList.remove('root', 'tone'); const t = padTone(currentTrack, +b.dataset.gidx, deg); if (t) b.classList.add(t); }); }
  }
  const step = playing ? Math.floor(clockBeat() * 4) % 16 : -1;
  if (step !== gLastStep) { gLastStep = step; document.querySelectorAll('#drumGrid .dcell').forEach((c) => c.classList.toggle('ph', +c.dataset.s === step)); }
  const pl = dnb.looping || dnb.arranging;
  if (pl !== gLastPlay) { gLastPlay = pl; const b = $('dLoop'); if (b) { b.classList.toggle('on', pl); b.innerHTML = '<span class="ic"></span>' + (pl ? 'Stop' : 'Play loop'); } }
  const lane = $('gLane'); if (lane && currentTrack) drawLane(lane, currentTrack, 'g');
  if (partRT.countUntil && performance.now() > partRT.countUntil - 30) refreshGuidePlay();
  if (!dnb.completed && DNB_STEPS.every(stepDone)) { dnb.completed = true; setTimeout(showComplete, 500); }
}
function showComplete() {
  const parts = DNB_ELEMS.filter(([e]) => dnbTr(e)).length, notes = project.tracks.reduce((n, t) => n + partNotes(t), 0), secs = Math.round(dnbTotalBars() * 240 / clock.bpm);
  openModal('<small class="mtag">Track complete</small><h2>' + esc(project.name) + '</h2><div class="dchips"><span>' + dnbStyle().name + '</span><span>' + clock.bpm + ' BPM</span><span>' + NOTE[project.key.root] + ' ' + project.key.mode + '</span><span>' + parts + ' parts · ' + notes + ' notes you played</span><span>' + Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0') + '</span></div>'
    + '<p>Every part in this track is yours: you chose the sounds, programmed the beat, played the bass and chords, and arranged it.</p>'
    + '<div class="mbtns"><button class="gen-btn" id="cPlay">Play it from the top</button><button class="act" id="cPerf">Perform it</button><button class="act" id="cExp">Export it</button><button class="act alt" id="cNew">Start another</button></div>', 'complete');
  burstCenter(260); sfx('zone'); rumble(400, 1);
  $('cPlay').onclick = () => { closeModal(); dnbPlay(); };
  $('cPerf').onclick = () => { closeModal(); dnbPlay(); performStart(); };
  $('cExp').onclick = () => { closeModal(); select('export'); };
  $('cNew').onclick = () => { closeModal(); openTitle('new'); };
}

// ---------------- the guide screen: one step at a time
function dnbStepList() {
  return '<ol class="dsteps">' + DNB_STEPS.map((s, i) => {
    const done = stepDone(s), skipped = s.optional && dnb.skipped[s.elem];
    return '<li><button class="dstep' + (i === dnb.sel ? ' on' : '') + (done ? ' done' : '') + '" data-i="' + i + '"><span class="dnum">' + (done ? '✓' : i + 1) + '</span><span class="dname">' + s.name + '</span><span class="dstat">' + (skipped ? 'skipped' : done ? 'done' : s.optional ? 'optional' : '') + '</span></button></li>';
  }).join('') + '</ol>';
}
function checkList(id) { return '<ul class="checks">' + dnbChecks(id).map(([t, ok]) => '<li class="' + (ok ? 'ok' : '') + '"><span>' + (ok ? '✓' : '○') + '</span>' + esc(t) + '</li>').join('') + '</ul>'; }
function choiceCards(elem) {
  const P = DNB_PARTS[elem], picked = dnbTr(elem) ? dnb.sound[elem] : -1;
  return '<div class="choices">' + P.choices.map((c, i) => '<button class="choice" data-choice="' + i + '" aria-pressed="' + (i === picked) + '"><b>' + esc(c.name) + '</b><small>' + esc(c.desc) + '</small></button>').join('') + '</div>';
}
function drumGrid() {
  const S = dnbStyle(), beat = DNB_BEATS[S.pattern], n = chopSlices.length;
  return '<div class="dgridwrap"><div class="drumgrid" id="drumGrid">' + DRUM_ROWS.map(([r, name], ri) => {
    const steps = drumSteps(ri) || Array(16).fill(-1);
    return '<span class="drow"><b>' + name + '</b><span class="dslice"><button class="mini" data-rs="' + ri + '" data-d="-1" aria-label="Previous slice for ' + name + '">‹</button><small>slice ' + (Math.min(rowSlice(r), Math.max(0, n - 1)) + 1) + '</small><button class="mini" data-rs="' + ri + '" data-d="1" aria-label="Next slice for ' + name + '">›</button></span></span>'
      + steps.map((v, s) => '<button class="dcell' + (v >= 0 ? ' on' : '') + (beat[r].includes(s) ? ' hint' : '') + (s % 4 === 0 ? ' beat' : '') + '" data-r="' + ri + '" data-s="' + s + '" aria-label="' + name + ' step ' + (s + 1) + '" aria-pressed="' + (v >= 0) + '"></button>').join('');
  }).join('') + '</div></div>';
}
function refreshDrumGrid() {
  document.querySelectorAll('#drumGrid .dcell').forEach((b) => { const v = (drumSteps(+b.dataset.r) || [])[+b.dataset.s] >= 0; b.classList.toggle('on', v); b.setAttribute('aria-pressed', String(v)); });
  refreshGuideChecks();
}
function arrGrid(edit) {
  const cur = dnb.arranging ? dnbSection() : null, elems = DNB_ELEMS.filter(([e]) => dnbTr(e));
  if (!elems.length) return '<p class="note">Your parts appear here as you make them.</p>';
  return '<div class="dgrid" style="grid-template-columns:minmax(96px,1.3fr) repeat(' + elems.length + ',minmax(0,1fr))"><span></span>' + elems.map(([, n]) => '<span class="dcol">' + n + '</span>').join('')
    + dnb.arr.map((s, i) => (edit ? '<button class="dsec' + (cur && cur.i === i ? ' now' : '') + '" data-len="' + i + '" title="Tap to change the length"><b>' + s.name + '</b><small>' + s.bars + ' bars ↻' + (s.riser ? ' · rise' : '') + '</small></button>' : '<span class="dsec' + (cur && cur.i === i ? ' now' : '') + '"><b>' + s.name + '</b><small>' + s.bars + ' bars</small></span>')
      + elems.map(([e, n, k]) => { const on = !s.off[e], sug = DNB_SECTIONS[i].on.includes(e); return edit ? '<button class="ddot' + (on ? ' on' : '') + (sug ? ' hint' : '') + '" data-sec="' + i + '" data-e="' + e + '" aria-pressed="' + on + '" aria-label="' + n + ' in ' + s.name + '" style="--c:' + byKey(k).accent + '"></button>' : '<span class="ddot' + (on ? ' on' : '') + '" style="--c:' + byKey(k).accent + '"></span>'; }).join('')).join('') + '</div>';
}
function yourTrack() {
  return '<div class="yourtrack" id="yourTrack"><small>Your track</small>' + DNB_ELEMS.map(([e, n, k]) => {
    const tr = dnbTr(e), stepI = DNB_STEPS.findIndex((x) => x.id === e || x.elem === e);
    const what = !tr ? (e === 'reese' && dnb.skipped.reese ? 'skipped' : '—') : e === 'drums' ? (bank.chop ? [0, 1, 2, 3].reduce((a, r) => a + drumSteps(r).filter((v) => v >= 0).length, 0) + ' hits' : 'no break') : e === 'atmos' ? DNB_PARTS.atmos.choices[dnb.sound.atmos || 0].name : partNotes(tr) + ' notes';
    return '<button class="ytpart' + (tr && (e === 'drums' ? bank.chop : true) ? ' has' : '') + '" data-step="' + stepI + '" style="--c:' + byKey(k).accent + '"><b>' + n + '</b><small>' + esc(what) + '</small></button>';
  }).join('') + '</div>';
}
function wireYourTrack(box) { box.querySelectorAll('.ytpart').forEach((b) => b.addEventListener('click', () => { dnb.sel = +b.dataset.step; partExampleStop(); renderScreen(); })); }
function wireStepList(box) { box.querySelectorAll('.dstep').forEach((b) => b.addEventListener('click', () => { dnb.sel = +b.dataset.i; partExampleStop(); partRecStop(true); renderScreen(); })); }
function renderDnb(box) {
  if (!isGuided()) {
    box.innerHTML = screenHead('DnB guide', 'The drum & bass guide lives in its own project, so it never changes this one.', 'var(--signal)')
      + '<div class="dnbintro"><p>Start a guided drum & bass or jungle song. It walks you through each part, and you choose and play every sound yourself.</p><div class="dnbstyles">'
      + Object.entries(DNB_STYLES).map(([k, s]) => '<button class="dstyle" data-new="' + k + '"><b>' + s.name + '</b><small>' + s.bpm + ' BPM</small></button>').join('') + '</div></div>' + dialBar(dialsFor(project.view), 'Pick a style to start a new guided song');
    box.querySelectorAll('[data-new]').forEach((b) => b.addEventListener('click', () => newProject('dnb', { style: b.dataset.new })));
    return;
  }
  const S = dnbStyle(), st = DNB_STEPS[dnb.sel], playing = dnb.looping || dnb.arranging, cur = dnb.arranging ? dnbSection() : null;
  const doneN = DNB_STEPS.filter(stepDone).length, tr = st.elem ? guideBind(st.elem) : null;
  let body = '';
  if (st.id === 'tempo') {
    const bpms = [160, 165, 170, 172, 174, 175, 176, 180];
    body = '<h4>Tempo</h4><div class="chips">' + bpms.map((b) => '<button class="chip" data-bpm="' + b + '" aria-pressed="' + (clock.bpm === b) + '">' + b + (b === S.bpm ? '<em>' + S.name + '</em>' : '') + '</button>').join('') + '<button class="chip" id="dClick" aria-pressed="' + (clock.metro && clock.playing) + '">Click</button></div>'
      + '<h4>Key</h4><div class="chips">' + NOTE.map((n, i) => '<button class="chip" data-root="' + i + '" aria-pressed="' + (dnb.keyPicked && project.key.root === i) + '">' + n + (i === S.root ? '<em>usual</em>' : '') + '</button>').join('')
      + ['minor', 'dorian'].map((m) => '<button class="chip" data-mode="' + m + '" aria-pressed="' + (project.key.mode === m) + '">' + m + '</button>').join('') + '</div>'
      + '<h4>Chords</h4>' + chordEditor();
  } else if (st.id === 'drums') {
    body = '<h4>1 · Choose a break</h4><div class="choices four">' + BREAKS.map(([n, d], i) => '<button class="choice" data-break="' + i + '" aria-pressed="' + (dnb.breakPick === i) + '"><b>' + n + '</b><small>' + d + '</small></button>').join('')
      + '<button class="choice" id="dOwn" aria-pressed="' + (!!bank.chop && !bank.chop.demo) + '"><b>Your own</b><small>' + (bank.chop && !bank.chop.demo ? esc(bank.chop.name) : 'Load a drum loop') + '</small></button></div>'
      + (bank.chop ? '<h4>2 · Program the beat <span class="h4note">Dashed outlines show ' + DNB_BEATS[S.pattern].name + '. Tap to place a hit, tap again to remove.</span></h4>' + drumGrid()
        + '<div class="chips"><span class="chipnote">Edits</span>' + EDITS_LEVELS.map(([n], i) => '<button class="chip" data-edits="' + i + '" aria-pressed="' + ((dnb.edits || 0) === i) + '">' + n + '</button>').join('') + '<span class="chipnote">re-cut your beat on the fly: swapped slices, stutters and fills.</span></div>' : '');
  } else if (st.elem && st.elem !== 'atmos') {
    body = '<h4>1 · Pick a starting sound</h4>' + choiceCards(st.elem)
      + (tr ? '<h4>2 · Play your part <span class="h4note">' + esc(st.how[2] || '') + '</span></h4>' + playArea(tr, st.elem) : '')
      + (st.optional ? '<div class="dbtns"><button class="act alt" id="dSkip">' + (dnb.skipped[st.elem] ? 'Skipped · undo' : 'Skip this part') + '</button></div>' : '');
  } else if (st.id === 'atmos') {
    body = '<h4>Pick a mood</h4>' + choiceCards('atmos') + (dnbTr('atmos') ? '<div class="dbtns"><button class="act alt" id="dOpenAtmos">Open the track to add your own textures</button></div>' : '');
  } else if (st.id === 'arrange') {
    body = '<h4>Your arrangement · ' + dnbTotalBars() + ' bars, about ' + Math.round(dnbTotalBars() * 240 / clock.bpm) + ' s <span class="h4note">Tap cells to turn parts on and off; tap a section name to change its length.</span></h4>' + arrGrid(true)
      + '<div class="dbtns"><button class="transport' + (dnb.arranging ? ' on' : '') + '" id="dSong"><span class="ic"></span>' + (dnb.arranging ? 'Stop song' : 'Play song') + '</button><button class="act alt" id="dPerf">Perform it</button><button class="act alt" data-go="export">Export</button>'
      + (cur ? '<span class="chipnote">Now: <b>' + cur.name + '</b>, bar ' + (cur.barIn + 1) + ' of ' + cur.bars + '</span>' : '') + '</div>';
  }
  box.innerHTML = '<div class="schead"><button class="back" data-go="home">‹ Home</button><h1 class="sctitle" style="text-shadow: 4px 4px 0 var(--signal)">DnB guide</h1><p class="scsub">' + clock.bpm + ' BPM · ' + NOTE[project.key.root] + ' ' + project.key.mode + ' · ' + doneN + ' of ' + DNB_STEPS.length + ' steps done</p><span class="grow"></span>'
    + '<button class="chip stylechip" id="dStyle" title="' + esc(S.blurb) + '">Style: <b>' + S.name + '</b> ↻</button><button class="transport' + (playing ? ' on' : '') + '" id="dLoop"><span class="ic"></span>' + (playing ? 'Stop' : 'Play loop') + '</button></div>'
    + '<div class="dnb2">' + dnbStepList()
    + '<div class="dcard"><div class="dtop"><small class="mtag">Step ' + (dnb.sel + 1) + ' of ' + DNB_STEPS.length + '</small><h2>' + st.name + '</h2><p>' + esc(st.what) + ' <span class="muted">' + esc(st.why) + '</span></p></div>'
    + '<div class="dbody">' + body + '</div>'
    + '<div class="dfoot">' + checkList(st.id) + '<span class="grow"></span>' + (dnb.sel > 0 ? '<button class="act alt" id="dPrev">‹ Back</button>' : '') + (dnb.sel < DNB_STEPS.length - 1 ? '<button class="act' + (stepDone(st) ? ' ready' : ' alt') + '" id="dNext"' + (stepDone(st) ? ' data-cheered="1"' : '') + '>' + (stepDone(st) ? 'Next step ›' : 'Skip ›') + '</button>' : '') + '</div></div>'
    + '</div>' + yourTrack();
  gLastChord = -1; gLastStep = -1; gLastPlay = playing;
  wireGo(box); wireStepList(box); wireYourTrack(box);
  $('dStyle').onclick = () => { const ks = Object.keys(DNB_STYLES); dnb.style = ks[(ks.indexOf(dnb.style) + 1) % ks.length]; renderScreen(); toast(dnbStyle().name + ': ' + dnbStyle().blurb); };
  box.querySelectorAll('[data-bpm]').forEach((b) => b.addEventListener('click', () => { setBpm(+b.dataset.bpm); renderScreen(); }));
  box.querySelectorAll('[data-root]').forEach((b) => b.addEventListener('click', () => { dnb.keyPicked = true; setProjectKey(+b.dataset.root, project.key.mode); renderScreen(); }));
  box.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { setProjectKey(project.key.root, b.dataset.mode); renderScreen(); }));
  box.querySelectorAll('[data-slot]').forEach((b) => b.addEventListener('click', () => { const i = +b.dataset.slot, c = CHORD_CHOICES; dnb.prog[i] = c[(c.indexOf(dnb.prog[i]) + 1) % c.length]; syncBloomChords(); renderScreen(); sfx('move'); }));
  box.querySelectorAll('[data-bpc]').forEach((b) => b.addEventListener('click', () => { dnb.bpc = +b.dataset.bpc; syncBloomChords(); renderScreen(); }));
  const pr = $('dProgReset'); if (pr) pr.onclick = () => { dnb.prog = S.prog.slice(); dnb.bpc = S.bpc; syncBloomChords(); renderScreen(); };
  const ck = $('dClick'); if (ck) ck.onclick = () => { if (clock.playing && clock.metro) { clock.metro = false; dnbStop(); renderScreen(); } else { clock.metro = true; (clock.playing ? Promise.resolve() : transportPlay()).then(() => renderScreen()); } };
  box.querySelectorAll('[data-break]').forEach((b) => b.addEventListener('click', () => dnbPickBreak(+b.dataset.break)));
  const own = $('dOwn'); if (own) own.onclick = () => $('fileChop').click();
  box.querySelectorAll('.dcell').forEach((b) => b.addEventListener('click', () => dnbToggleCell(+b.dataset.r, +b.dataset.s)));
  box.querySelectorAll('[data-rs]').forEach((b) => b.addEventListener('click', () => dnbRowSlice(+b.dataset.rs, +b.dataset.d)));
  box.querySelectorAll('[data-edits]').forEach((b) => b.addEventListener('click', () => dnbEdits(+b.dataset.edits)));
  box.querySelectorAll('[data-choice]').forEach((b) => b.addEventListener('click', () => dnbPickSound(st.elem, +b.dataset.choice)));
  if (tr && $('gPads')) wirePlayArea(box, tr, st.elem);
  const sk = $('dSkip'); if (sk) sk.onclick = () => { if (dnb.skipped[st.elem]) delete dnb.skipped[st.elem]; else { dnb.skipped[st.elem] = true; if (dnb.sel < DNB_STEPS.length - 1) dnb.sel++; } renderScreen(); };
  const oa = $('dOpenAtmos'); if (oa) oa.onclick = () => select(dnb.tracks.atmos);
  box.querySelectorAll('[data-sec]').forEach((b) => b.addEventListener('click', () => { const s = dnb.arr[+b.dataset.sec], e = b.dataset.e; if (s.off[e]) delete s.off[e]; else s.off[e] = true; if (dnb.arranging) dnb.lastSec = -1; renderScreen(); }));
  box.querySelectorAll('[data-len]').forEach((b) => b.addEventListener('click', () => { const s = dnb.arr[+b.dataset.len], L = [4, 8, 16]; s.bars = L[(L.indexOf(s.bars) + 1) % L.length]; renderScreen(); }));
  const sg = $('dSong'); if (sg) sg.onclick = () => (dnb.arranging ? dnbStop() : dnbPlay());
  const pf = $('dPerf'); if (pf) pf.onclick = () => { if (!dnb.arranging) dnbPlay(); performStart(); };
  $('dLoop').onclick = dnbLoop;
  const pv = $('dPrev'); if (pv) pv.onclick = () => { dnb.sel--; partExampleStop(); partRecStop(true); renderScreen(); };
  const nx = $('dNext'); if (nx) nx.onclick = () => { dnb.sel++; partExampleStop(); partRecStop(true); renderScreen(); sfx('good'); window.scrollTo(0, 0); };
}

// ---------------- the rail: a slim guide bar on the track screens of a guided project
function renderRail() {
  const bar = $('railbar'); if (!bar) return;
  if (typeof igRail === 'function' && igRail()) return;
  const elem = isGuided() && project.view === 'track' && currentTrack ? Object.keys(dnb.tracks).find((e) => dnb.tracks[e] === currentTrack.id) : null;
  const st = elem && DNB_STEPS.find((s) => s.elem === elem || (elem === 'drums' && s.id === 'drums'));
  bar.hidden = !st; document.body.classList.toggle('hasrail', !!st);
  if (!st) return;
  const checks = dnbChecks(st.id), next = checks.find((c) => !c[1]), i = DNB_STEPS.indexOf(st), recHere = partRT.rec && partRT.trackId === currentTrack.id;
  const tip = elem === 'drums' ? 'Program the beat on the guide screen; here you can shape the break’s sound.' : recHere ? 'Recording. Play the pads in time; press Rec again to stop.' : partNotes(currentTrack) ? st.how[2] || st.how[1] : 'Press Rec (or View on the controller), then play the pads in time with the beat.';
  bar.innerHTML = '<span class="rtag">DnB guide · step ' + (i + 1) + '</span><b class="rname">' + st.name + '</b><span class="rtip">' + esc(tip) + '</span>'
    + '<span class="rchecks">' + checks.map(([t, ok]) => '<span class="' + (ok ? 'ok' : '') + '" title="' + esc(t) + '">' + (ok ? '✓ ' : '○ ') + esc(t) + '</span>').join('') + '</span>'
    + (st.elem && st.elem !== 'atmos' ? '<button class="act alt" id="rEx">' + (partExampleOn(currentTrack.id) ? 'Stop example' : 'Hear an example') + '</button>' : '')
    + '<button class="act alt" id="rBack">‹ Guide</button><button class="act' + (next ? ' alt' : ' ready') + '" id="rNext">' + (next ? 'Skip ›' : 'Next step ›') + '</button>';
  const ex = $('rEx'); if (ex) ex.onclick = () => { if (partExampleOn(currentTrack.id)) { partExampleStop(); renderRail(); } else dnbPlayExample(elem); };
  $('rBack').onclick = () => { dnb.sel = i; select('dnb'); };
  $('rNext').onclick = () => { partRecStop(true); dnb.sel = Math.min(DNB_STEPS.length - 1, i + 1); select('dnb'); sfx('good'); };
}
