'use strict';
// Rig preview: the Stage. Adventure's game loop, in the spirit of the classic call-and-response rhythm games.
//   Rehearsal: Echo calls a line (button prompts sliding along a bar), you repeat it in time, and what
//   you play is recorded into a real part of a real Rig song. Each verse is one layer: drums, bass, keys, lead,
//   or the tape. By the end you have made a song by playing a game.
//   Showdown: that song loops while the rival calls phrases built from YOUR parts and you answer them. A sync
//   meter (Silent · Faint · Locked · In sync) decides. Reach In sync and Starforged mode opens: a freestyle
//   round, and the rival steps back.
// Four face buttons only. Keys Z X C V, the on-screen pads, or the controller.

const STG_BTNS = [['A', 'a'], ['B', 'b'], ['X', 'x'], ['Y', 'y']], STG_PAD_IDX = [0, 1, 2, 3], STG_KEYS = ['z', 'x', 'c', 'v'];
const STG_LAYERS = {
  drums: { name: 'Drums', tracks: [['orbit', 0, 'Kick'], ['orbit', 1, 'Snare'], ['orbit', 2, 'Hats'], ['orbit', 3, 'Perc']], hint: 'A kick · B snare · X hats · Y perc' },
  bass: { name: 'Bass', tracks: [['shape', 'sub', 'Bass']], deg: [0, 2, 4, 7], oct: 1, hint: 'A root · B third · X fifth · Y octave · hold for long notes' },
  keys: { name: 'Keys', tracks: [['macro', 4, 'Keys']], deg: [0, 2, 4, 7], oct: 3, hint: 'A B X Y play the chord tones · hold for long notes' },
  lead: { name: 'Lead', tracks: [['macro', 1, 'Lead']], deg: [0, 2, 4, 7], oct: 4, hint: 'A B X Y play the melody · a ~ note wants a roll: press it three times fast' },
  tape: { name: 'Tape', tracks: [['chop', null, 'Tape']], hint: 'A B X Y play four slices of the old tape' }
};
// Lines are 2 bars of 16ths: a letter is a button, "-" holds the note before it, "~" marks a roll (a retrig), "." is a rest.
const STAGES = {
  dock: { rounds: 1, verses: [
    { layer: 'drums', say: 'Watch the ring. When it crosses the line, press A. A pulse on every beat.', lines: ['A.......A.......A.......A.......', 'A...A...A...A...A...A...A...A...', 'A...B...A...B...A...B...A...B...'] }] },
  colony: { rounds: 3, verses: [
    { layer: 'drums', say: 'Lana flies loud and busy. Kick, snare, then the hats.', lines: ['A...B...A...B...A...B...A...B...', 'A...B..XA...B...A..AB...A...B..X', 'A.X.B.X.A.X.B.X.A.X.B.X.A.X.B.XY'] },
    { layer: 'bass', say: 'Now the bass. Hold the button and the note holds with you.', lines: ['A---....A---....X---....A---....', 'A-..A-..X---....A-..A-..B-..X-..'] }] },
  hangar: { rounds: 3, verses: [
    { layer: 'drums', say: 'The Bay flies fast. Push the hats off the beat.', lines: ['A...B.....A.B...A...B.....A.B...', 'A.X.B.X...AXB.X.A.X.B.X...AXB.X.', 'A.X.B.XX..AXB.X.A.X.B.XXY.AXB.XY'] },
    { layer: 'bass', say: 'Bass that bounces: short notes, then one long one.', lines: ['A-..A-..X--.....A-..A-..B--.X-..', 'A-.A-..AX--.....A-.A-..AB-.X-.A-'] },
    { layer: 'keys', say: 'Keys on the off-beats. Let them ring.', lines: ['..Y-..X-..Y-..X-..B-..X-..Y-..A-', '..Y-..X-Y-..X-....B-..X-B-..Y-A-'] }] },
  reach: { rounds: 3, verses: [
    { layer: 'drums', say: 'Sevryn wants it exact. Tight, clean, every hit on purpose.', lines: ['A...B...A.A.B...A...B...A.A.B..X', 'A.X.B.X.A.A.B.X.A.X.B.X.A.A.BXXX'] },
    { layer: 'bass', say: 'A bass line with a question and an answer.', lines: ['A-..X-..B---....A-..X-..Y---....', 'A-..X-..B-..X-..A-..X-..Y---A-..'] },
    { layer: 'lead', say: 'The trick: a roll. When you see the ~, press that button three times, fast.', lines: ['A~..X...A~..B-..A~..X...Y~..B-..', 'A~..X.Y.A~..B-..A~..X.Y.Y~..B---'] }] },
  maw: { rounds: 3, verses: [
    { layer: 'tape', say: 'The Seraphim’s last session. Four slices of it are on your buttons. Cut it up.', lines: ['A...B...X...B...A...B...X.Y.B...', 'A.A.B...X..XB...A...B.A.X.Y.B.Y.'] },
    { layer: 'drums', say: 'Drums under the signal. Keep it simple and heavy.', lines: ['A.......B...A...A.......B.......', 'A...X...B...A.X.A...X...B.X.Y...'] },
    { layer: 'bass', say: 'Low and slow. Make the past sound new.', lines: ['A-------....X---A-------....Y---', 'A---A-..X---....A---A-..Y-..B---'] }] }
};
const CROWD = [[0, 'Silent'], [20, 'Faint'], [45, 'Locked'], [75, 'In sync']];
const stg = { on: false };
// the crowd: a row of paper silhouettes along the bottom. They bob on the beat, and more of them, higher, as the meter rises.
function stgCrowdRow() {
  const cols = ['#111', '#1b1b2b', '#24242c', '#2a1a44', '#3a2a66'], pops = ['#c6ff00', '#ff8be2', '#6ff3ff', '#ffd75e'];
  return '<div class="crowdrow" aria-hidden="true">' + Array.from({ length: 26 }, (_, i) => {
    const h = 54 + ((i * 37) % 40), c = cols[i % cols.length], hat = i % 5 === 0, pop = pops[i % pops.length];
    return '<i style="--h:' + h + 'px;--d:' + ((i * 0.173) % 1).toFixed(2) + ';--c:' + c + ';--p:' + pop + '"' + (hat ? ' class="hat"' : '') + '><b></b><u></u><s></s></i>';
  }).join('') + '</div>';
}
function stgActor(who, cls) { const a = $('adv') && $('adv').querySelector('.actor[data-who="' + who + '"]'); if (!a) return; a.classList.remove(cls); void a.offsetWidth; a.classList.add(cls); clearTimeout(a['_' + cls]); a['_' + cls] = setTimeout(() => a.classList.remove(cls), cls === 'wince' ? 500 : 300); }
function stgCamera(cls) { const sc = $('adv') && $('adv').querySelector('.advscene'); if (!sc || reduceMotion) return; sc.classList.remove('punch', 'shake'); void sc.offsetWidth; sc.classList.add(cls); }
function stgComboSet(n) { stg.combo = n; const c = $('stgCombo'); if (!c) return; c.hidden = n < 3; c.querySelector('b').textContent = n; c.classList.remove('up'); void c.offsetWidth; c.classList.add('up'); if (n > (stg.bestCombo || 0)) stg.bestCombo = n; }

// ---------------- parsing a line into notes { s, b, l, roll }
function stgParse(str) {
  const out = []; let i = 0;
  while (i < str.length) {
    const ch = str[i], b = 'ABXY'.indexOf(ch);
    if (b >= 0) { const n = { s: i, b, l: 1, roll: false }; let j = i + 1; while (j < str.length && (str[j] === '-' || str[j] === '~')) { if (str[j] === '-') n.l++; else n.roll = true; j++; } out.push(n); i = j; }
    else i++;
  }
  return out;
}
// ---------------- the song's tracks, one per layer entry, found by name or made
function stgPreset(tr, pr) { const I = byKey(tr.kind); for (const p of I.pages) for (const k of p.knobs) tr.st.v[k.id] = k.d; Object.assign(tr.st.v, pr.v); if (pr.model !== undefined) tr.st.model = pr.model; if (pr.mode !== undefined) tr.st.mode = pr.mode; }
function stgTrack(layer, i) {
  const [kind, pre, name] = layer.tracks[i];
  let tr = project.tracks.find((t) => t.kind === kind && t.name === name) || (kind === 'chop' ? tracksOf('chop')[0] : null);
  if (!tr) {
    tr = newTrack(kind, null, name);
    if (kind === 'chop') { tr.st.song = genSong(1000); if (!bank.chop) loadDemoChop(); }
    else if (pre === 'sub') stgPreset(tr, DNB_PARTS.sub.choices[1]);
    else if (typeof pre === 'number') stgPreset(tr, byKey(kind).presets[pre]);
    if (layer.oct !== undefined && tr.st.scale) tr.st.scale.oct = layer.oct;
    project.tracks.push(tr); if (!project.active[kind]) project.active[kind] = tr.id;
    if (engine) { engine.makeBus(byKey(kind), tr.id); applyMix(); }
  }
  return tr;
}
function stgTracks(v) { const L = STG_LAYERS[v.layer]; return L.tracks.map((_, i) => stgTrack(L, i)); }
function stgDeg(tr, L, b) { const n = SCALES[tr.st.scale.mode].length; return (L.deg ? L.deg[b] : 0) + n * tr.st.scale.oct; }
function stgSlices() { const n = chopSlices.length || 1; return [0, Math.floor(n / 4), Math.floor(n / 2), Math.floor(n * 3 / 4)].map((x) => x % n); }
// play one button of a layer through the real track
function stgSound(v, b, vel, len) {
  const L = STG_LAYERS[v.layer], trs = stgTracks(v), six = 60 / clock.bpm / 4;
  if (v.layer === 'tape') return playOnTrack(trs[0], 60, vel, len * six, stgSlices()[b]);
  const tr = L.tracks.length > 1 ? trs[b] : trs[0];
  playOnTrack(tr, degMidi(tr, stgDeg(tr, L, b)), vel, len * six * 0.9, 0);
  partRT.lastFlash[tr.id] = performance.now();
}
// write what you played into the part (or the chop steps)
function stgWrite(v, recs) {
  const L = STG_LAYERS[v.layer], trs = stgTracks(v);
  if (v.layer === 'tape') {
    const sl = stgSlices(), song = trs[0].st.song;
    song.tracks.forEach((t) => { t.steps = Array(16).fill(-1); });
    for (const r of recs) song.tracks[r.b].steps[r.s % 16] = sl[r.b];
    return;
  }
  trs.forEach((tr, i) => {
    const p = partOf(tr, true); p.bars = 2;
    p.notes = recs.filter((r) => (L.tracks.length > 1 ? r.b === i : true)).map((r) => { const n = { s: r.s, d: stgDeg(tr, L, r.b), l: Math.max(1, Math.min(8, r.l)), v: r.v, b: r.b }; if (r.roll) n.r = { n: 3, f: 0 }; return n; });
  });
}
function stgMute(v, on) { for (const tr of stgTracks(v)) { if (v.layer === 'tape') { tr.mute = on; applyMix && applyMix(); } else tr.arrMute = on; } }
// the rival's phrase for a round: your own part, read back
function stgPhraseFromSong(v, r) {
  const L = STG_LAYERS[v.layer], trs = stgTracks(v); let notes = [];
  if (v.layer === 'tape') { const sl = stgSlices(), song = trs[0].st.song; song.tracks.forEach((t, b) => t.steps.forEach((x, s) => { if (x >= 0) notes.push({ s, b: sl.indexOf(x) >= 0 ? sl.indexOf(x) : b, l: 1 }); })); }
  else trs.forEach((tr, i) => { const p = partOf(tr); if (!p) return; for (const n of p.notes) if (n.s < 32) notes.push({ s: n.s, b: n.b ?? (L.tracks.length > 1 ? i : Math.max(0, [0, 2, 4].indexOf(((n.d % 7) + 7) % 7))), l: n.l || 1, roll: !!n.r }); });
  notes.sort((a, b) => a.s - b.s); notes = notes.filter((n, i) => !i || n.s !== notes[i - 1].s);
  if (!notes.length) notes = stgParse(v.lines[v.lines.length - 1]);
  const max = 6 + Math.min(2, r); if (notes.length > max) { const stride = notes.length / max; notes = Array.from({ length: max }, (_, i) => notes[Math.floor(i * stride)]); }
  return notes;
}

// ---------------- starting
function stgSongFor(c) {
  // a fresh duel song with every layer's tracks ready and the cards applied (the adventure stays open)
  newProject('blank', { kind: 'orbit' });
  const first = project.tracks[0]; first.name = 'Kick'; stgPreset(first, byKey('orbit').presets[0]);
  project.name = 'Duel: ' + c.foe.name;
  if (c.goal.chop) { bank.chop = makeItem('Seraphim · last signal', hideoutTape(), SR, true); recomputeSlices(); }
  for (const v of STAGES[c.id].verses) stgTracks(v);
  select(first.id);
  const cards = (adv.hand && adv.hand.ch === c.id ? adv.hand.pick : []).slice();
  for (const id of cards) { const k = CARD_POOL.find((x) => x.id === id); if (k && k.apply) k.apply(); }
  advRun = { ch: c.id, projectId: project.id, cards, chop: c.goal.chop ? chopSig() : '' }; lsSet('rig-adv-run', advRun); adv.hand = null;
  saveProject(true);
}
async function stageStart(c, mode) {
  stopEverything();
  const S = STAGES[c.id]; if (!S) return toast('No stage for this chapter yet');
  if (mode === 'rehearsal') stgSongFor(c); else saveProject(true);
  const tone = adv.tone || (advRun && advRun.tone) || 'calm'; if (advRun) { advRun.tone = tone; lsSet('rig-adv-run', advRun); }
  Object.assign(stg, { on: true, mode, c, S, tone, meter: tone === 'cocky' ? 42 : 56, counts: { Perfect: 0, Great: 0, Good: 0, Free: 0, Miss: 0, Off: 0 }, verse: 0, line: 0, retries: 0, round: 0, seg: null, done: [], saint: false, ended: false, bAt: 0, held: new Map(), combo: 0, bestCombo: 0 });
  const s = $('adv'); s.hidden = false; adv.mode = 'showdown'; adv.ch = c;
  const foe = mode === 'rehearsal' ? 'echo' : c.foe.id, foeName = mode === 'rehearsal' ? 'Echo' : c.foe.name;
  s.innerHTML = '<div class="advscene stage place-' + c.place + '">' + advScene(c.place)
    + '<div class="advcast left"><div class="actor" data-who="zara">' + advChar('zara') + '</div></div><div class="advcast right"><div class="actor" data-who="foe">' + advChar(foe) + '</div></div>'
    + '<div class="stghud"><div class="stgverse"><small id="stgTag">' + (mode === 'rehearsal' ? 'Rehearsal' : 'Showdown') + '</small><b id="stgName">Get ready</b><span id="stgLine"></span></div>'
    + '<div class="crowd" aria-label="Sync meter"><small>Sync</small><div class="crowdbar">' + CROWD.map(([, n], i) => '<i class="c' + i + '">' + n + '</i>').join('') + '</div></div></div>'
    + '<div class="stgsay" id="stgSay" hidden><b>' + esc(foeName) + '</b><span id="stgSayText"></span></div>'
    + '<div class="sdpop" id="sdPop"></div>'
    + '<div class="stglane" id="stgLane"><div class="stgtrack" id="stgTrack"></div><i class="stghead" id="stgHead"></i></div>'
    + '<div class="sdpads" id="sdPads">' + STG_BTNS.map(([b, cls], i) => '<button class="sdpad" data-sd="' + i + '"><span class="pad round ' + cls + '">' + b + '</span><small>' + STG_KEYS[i] + '</small></button>').join('') + '</div>'
    + '<div class="stgcombo" id="stgCombo" hidden><b>0</b><small>combo</small></div>'
    + '<div class="sdhint" id="stgHint">hold <span class="pad round b">B</span> to leave</div>' + stgCrowdRow() + '</div>';
  s.querySelectorAll('[data-sd]').forEach((b) => { b.addEventListener('pointerdown', (e) => { e.preventDefault(); stgPress(+b.dataset.sd); }); b.addEventListener('pointerup', () => stgRelease(+b.dataset.sd)); b.addEventListener('pointerleave', () => stgRelease(+b.dataset.sd)); });
  advStage();
  const E = await ensureAudio();
  stg.metroWas = clock.metro; clock.metro = !advScore().drums;
  if (!clock.playing) await playToggle();
  stg.bar = 240 / clock.bpm; stg.six = stg.bar / 16;
  const beat = clockBeat(), nextBar = Math.ceil(beat / 4 + 0.001) + 1;
  stg.t0 = clock.t0 + nextBar * 4 * 60 / clock.bpm;
  stgCrowd();
  stgNextSeg(stg.t0);
  cancelAnimationFrame(stg.raf); stg.raf = requestAnimationFrame(stgFrame);
}
// ---------------- segments: a verse card (1 bar), a line (4 bars: 2 call, 2 answer), a round, or a freestyle
function stgNextSeg(t0) {
  const S = stg.S;
  if (stg.mode === 'rehearsal') {
    const v = S.verses[stg.verse]; if (!v) return stgRehearsalDone(t0);
    if (stg.line === 0 && !stg.carded) { stg.carded = true; return stgSeg({ kind: 'card', t0, bars: 1, verse: v }); }
    const calls = stgParse(v.lines[stg.line]);
    return stgSeg({ kind: 'line', t0, bars: 4, verse: v, calls, hits: [], recs: [], freeN: 0 });
  }
  const r = stg.round; if (r >= S.rounds) return stgFinish();
  const v = S.verses[r % S.verses.length];
  if (stg.meter >= CROWD[3][0] && !stg.saint) { stg.saint = true; stgSaint(); return stgSeg({ kind: 'free', t0, bars: 4, verse: v, calls: [], hits: [], recs: [], freeN: 0 }); }
  return stgSeg({ kind: 'round', t0, bars: 4, verse: v, calls: stgPhraseFromSong(v, r), hits: [], recs: [], freeN: 0 });
}
function stgSeg(seg) {
  stg.seg = seg; seg.end = seg.t0 + seg.bars * stg.bar; const v = seg.verse, L = STG_LAYERS[v.layer];
  const name = $('stgName'), line = $('stgLine'), tag = $('stgTag'), say = $('stgSay');
  if (seg.kind === 'card') {
    stgMute(v, true); // this layer is silent until you have played it
    name.textContent = L.name; tag.textContent = 'Verse ' + (stg.verse + 1) + ' of ' + stg.S.verses.length; line.textContent = L.hint;
    stgCard('Verse ' + (stg.verse + 1), L.name, L.hint); stgSay(v.say); stgDrawLane([]); sfx('tab');
    return;
  }
  if (seg.kind === 'line') { name.textContent = L.name; tag.textContent = 'Verse ' + (stg.verse + 1) + ' of ' + stg.S.verses.length; line.textContent = 'Line ' + (stg.line + 1) + ' of ' + v.lines.length; }
  else if (seg.kind === 'round') { name.textContent = L.name; tag.textContent = 'Round ' + (stg.round + 1) + ' of ' + stg.S.rounds; line.textContent = 'Answer ' + esc(stg.c.foe.name); }
  else { name.textContent = 'Freestyle'; tag.textContent = 'Starforged mode'; line.textContent = 'Anything on the beat counts'; }
  if (say) say.hidden = true;
  stgDrawLane(seg.calls, seg.kind === 'free');
  // the mentor or rival plays the call
  const E = engine;
  for (const n of seg.calls) { const at = seg.t0 + n.s * stg.six; const fire = () => { if (!stg.on || stg.seg !== seg) return; stgSound(v, n.b, 0.85, n.l); if (n.roll) [1, 2].forEach((k) => setTimeout(() => stgSound(v, n.b, 0.7, 0.3), k * stg.six * 330 / 1)); sdTalk('foe'); stgLight(n, 'call'); };
    setTimeout(fire, Math.max(0, (at - E.ctx.currentTime) * 1000)); }
}
function stgCard(small, big, hint) {
  const stage = $('adv').querySelector('.advscene'); if (!stage) return;
  const b = el('div', 'stgcard'); b.innerHTML = '<small>' + esc(small) + '</small><b>' + esc(big) + '</b><span>' + esc(hint) + '</span>'; stage.appendChild(b); setTimeout(() => b.remove(), 2600); rumble(80, 0.4);
}
function stgSay(text) { const s = $('stgSay'), t = $('stgSayText'); if (!s) return; s.hidden = false; t.textContent = text; sdTalk('foe'); let k = 0; clearInterval(stg.typing); t.textContent = ''; stg.typing = setInterval(() => { k += 2; t.textContent = text.slice(0, k); if (k % 4 === 0) advBlip(stg.mode === 'rehearsal' ? 'echo' : stg.c.foe.id); if (k >= text.length) clearInterval(stg.typing); }, 18); }
function stgDrawLane(calls, free) {
  const tk = $('stgTrack'); if (!tk) return;
  const who = stg.mode === 'rehearsal' ? 'Echo' : stg.c.foe.name;
  const pr = (n, half) => '<i class="pr b' + n.b + ' ' + half + (n.roll ? ' roll' : '') + '" data-s="' + n.s + '" style="left:' + ((half === 'call' ? 0 : 50) + n.s / 64 * 100) + '%;--w:' + (n.l > 1 ? (n.l / 64 * 100) + '%' : '0%') + '"><span class="pad round ' + STG_BTNS[n.b][1] + '">' + STG_BTNS[n.b][0] + (n.roll ? '<em>×3</em>' : '') + '</span></i>';
  tk.innerHTML = (free ? '<span class="sdhalf call free">Freestyle · the stage is yours</span>' : '<span class="sdhalf call">' + esc(who) + '</span><span class="sdhalf ans">You</span>')
    + calls.map((n) => pr(n, 'call')).join('') + calls.map((n) => pr(n, 'ans')).join('')
    + Array.from({ length: 9 }, (_, b) => '<b class="sdbar" style="left:' + (b * 12.5) + '%"></b>').join('');
}
function stgLight(n, half, g) { const tk = $('stgTrack'); if (!tk) return; const m = tk.querySelector('[data-s="' + n.s + '"].' + half); if (m) { m.classList.add('got'); if (g) m.classList.add(g.toLowerCase()); } }
function stgCrowd() {
  const bar = $('adv') && $('adv').querySelector('.crowdbar'); if (!bar) return;
  const lvl = stgLevel(); bar.style.setProperty('--m', Math.max(0, Math.min(100, stg.meter)) + '%'); [...bar.children].forEach((i, k) => i.classList.toggle('on', k === lvl));
  bar.dataset.lvl = lvl; const sc = $('adv').querySelector('.advscene'); if (sc) sc.dataset.lvl = lvl;
}
const stgLevel = () => CROWD.reduce((l, [min], i) => (stg.meter >= min ? i : l), 0);
function stgBump(d) { const was = stgLevel(); stg.meter = Math.max(0, Math.min(100, stg.meter + d)); stgCrowd(); const now = stgLevel(); if (now !== was) { sdPop('Sync: ' + CROWD[now][1], now > was ? 'good' : 'off'); if (now > was) sfx('good'); } }

// ---------------- input
function stgWhere(t) { const seg = stg.seg; if (!seg) return null; const rel = (t - seg.t0) / stg.six; return { rel, step: seg.kind === 'free' ? rel : rel - 32 }; }
function stgPress(i) {
  if (!stg.on || stg.ended) return;
  const t = engine ? engine.ctx.currentTime : 0, seg = stg.seg, pad = $('sdPads') && $('sdPads').children[i];
  if (pad) { pad.classList.add('hit'); setTimeout(() => pad.classList.remove('hit'), 120); }
  if (!seg || seg.kind === 'card') return;
  stgSound(seg.verse, i, 0.9, 1); stgActor('zara', 'hit');
  stg.held.set(i, { t, seg });
  const w = stgWhere(t), D = stg.c.id === 'camp' ? DIFFS.easy : advDiff(), tol = D.win16;
  const inAnswer = seg.kind === 'free' ? w.rel >= -0.9 * tol && w.rel < 64 : w.step >= -0.9 * tol && w.step < 32;
  if (!inAnswer) return;
  const step = Math.max(0, Math.min(seg.kind === 'free' ? 63 : 31, Math.round(w.step)));
  // a roll: more presses on a note you already hit
  const rolling = seg.hits.find((h) => h.n.roll && h.n.b === i && Math.abs(w.step - h.n.s) < 1.6);
  if (rolling) { rolling.rec.roll = true; rolling.rolls = (rolling.rolls || 1) + 1; if (rolling.rolls === 3) { sdPop('Roll!', 'perfect'); stgBump(2); } return; }
  let best = null, bd = 99;
  for (const n of seg.calls) { if (seg.hits.some((h) => h.n === n)) continue; const d = Math.abs(w.step - n.s); if (d < bd) { bd = d; best = n; } }
  const rec = { s: step, b: i, l: 1, v: 0.85, roll: false };
  if (best && bd <= 0.9 * D.win16 + 0.3) {
    let g = bd <= 0.28 * D.win16 ? 'Perfect' : bd <= 0.55 * D.win16 ? 'Great' : 'Good';
    const echo = best.b === i; if (!echo && g !== 'Good') g = 'Good';
    rec.s = best.s; rec.v = g === 'Perfect' ? 1 : g === 'Great' ? 0.9 : 0.75;
    seg.hits.push({ n: best, g, rec }); seg.recs.push(rec); stg.counts[g]++;
    stgBump({ Perfect: stg.tone === 'cocky' ? 2.6 : 2, Great: 1.5, Good: 0.5 }[g] + (echo ? 0.5 : -0.5));
    sdPop(g + (echo ? '!' : ''), g.toLowerCase()); rumble(30, g === 'Perfect' ? 0.5 : 0.25); if (g === 'Perfect') { sfx('perfect'); stgCamera('punch'); if (seg.kind !== 'line') stgActor('foe', 'wince'); } stgLight(best, 'ans', g);
    stgComboSet(g === 'Good' ? stg.combo || 0 : (stg.combo || 0) + 1);
    stg.held.get(i).rec = rec;
  } else if (Math.abs(w.step - Math.round(w.step)) < 0.35 && seg.freeN < (seg.kind === 'free' ? 24 : 4)) {
    seg.freeN++; stg.counts.Free++; seg.recs.push(rec); stg.held.get(i).rec = rec; stgBump(seg.kind === 'free' ? 1 : 0.5); sdPop('Freestyle', 'free');
  } else { stg.counts.Off++; stgBump(-1); sdPop('Off', 'off'); stgActor('zara', 'miss'); stgComboSet(0); }
}
function stgRelease(i) {
  const h = stg.held.get(i); if (!h) return; stg.held.delete(i);
  if (h.rec && engine) h.rec.l = Math.max(1, Math.min(8, Math.round((engine.ctx.currentTime - h.t) / stg.six)));
}
function stgPoll(gp, press, down, release) {
  STG_PAD_IDX.forEach((b, i) => { if (press(b)) stgPress(i); if (release(b)) stgRelease(i); });
  if (press(1)) stg.bAt = performance.now(); if (down(1) && stg.bAt && performance.now() - stg.bAt > 700) { stg.bAt = 0; stgQuit(); }
  if (release(1)) stg.bAt = 0;
}
document.addEventListener('keydown', (e) => { if (!stg.on || e.repeat) return; const i = STG_KEYS.indexOf(e.key.toLowerCase()); if (i >= 0) { e.preventDefault(); e.stopImmediatePropagation(); stgPress(i); } if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); stgQuit(); } }, true);
document.addEventListener('keyup', (e) => { if (!stg.on) return; const i = STG_KEYS.indexOf(e.key.toLowerCase()); if (i >= 0) stgRelease(i); }, true);

// ---------------- the frame: playhead, phase, segment ends
function stgFrame() {
  if (!stg.on) return;
  stg.raf = requestAnimationFrame(stgFrame);
  const t = engine ? engine.ctx.currentTime : 0, seg = stg.seg; if (!seg) return;
  const head = $('stgHead'), lane = $('stgLane'), x = (t - seg.t0) / (seg.end - seg.t0);
  if (head) head.style.left = (Math.max(0, Math.min(1, x)) * 100) + '%';
  const answering = seg.kind === 'free' ? x >= 0 : x >= 0.5;
  if (lane) lane.classList.toggle('yours', answering && seg.kind !== 'card');
  if (seg.kind === 'round' && !seg.muted) { seg.muted = true; stgMute(seg.verse, true); }
  if (seg.kind !== 'card' && !seg.phased && answering) { seg.phased = true; if (seg.kind === 'round') stgMute(seg.verse, false); const ln = $('stgLine'); if (ln && seg.kind !== 'free') ln.textContent = (ln.textContent.split(' · ')[0]) + ' · your turn!'; }
  if (t >= seg.end - 0.02 && !seg.closed) { seg.closed = true; stgSegEnd(seg); }
}
function stgSegEnd(seg) {
  if (seg.kind === 'card') return stgNextSeg(seg.end);
  for (const [i] of stg.held) stgRelease(i);
  const miss = seg.calls.length - seg.hits.length, ratio = seg.calls.length ? seg.hits.length / seg.calls.length : 1;
  if (miss) { stg.counts.Miss += miss; stgBump((stg.tone === 'calm' ? -2.2 : -3) * miss); sdPop(miss + ' missed', 'off'); stgActor('zara', 'miss'); stgCamera('shake'); stgComboSet(0); }
  if (seg.kind === 'line') {
    const v = seg.verse; v.played = v.played || []; v.played[stg.line] = { recs: seg.recs, ratio };
    if (ratio < 0.35 && stg.retries < 2) { stg.retries++; stgSay('One more time. Watch the ring, then press on the line.'); sfx('back'); return stgNextSeg(seg.end); }
    stg.line++; stg.retries = 0;
    if (stg.line >= v.lines.length) { // the verse is done: your best line becomes the part
      const last = v.played[v.played.length - 1], best = v.played.reduce((a, b) => (b.ratio > a.ratio ? b : a), v.played[0]);
      stgWrite(v, (last.ratio >= 0.5 ? last : best).recs); stgMute(v, false);
      if (v.layer === 'drums') clock.metro = false;
      stg.verse++; stg.line = 0; stg.carded = false; stgBump(3); burstCenter(80);
      saveProject(true);
    }
    return stgNextSeg(seg.end);
  }
  stg.round++;
  if (stgLevel() === 0 && stg.round < stg.S.rounds) { stg.round = stg.S.rounds; stg.dead = true; }
  return stgNextSeg(seg.end);
}
function stgRehearsalDone(t0) {
  // straight into the showdown, with the rival stepping in
  stg.mode = 'showdown'; stg.round = 0; stg.carded = false; saveProject(true);
  const right = $('adv').querySelector('.advcast.right'); if (right) right.innerHTML = '<div class="actor" data-who="foe">' + advChar(stg.c.foe.id) + '</div>';
  const say = $('stgSay'); if (say) say.querySelector('b').textContent = stg.c.foe.name;
  $('stgTag').textContent = 'Showdown'; stgCard('Showdown', 'Zara vs ' + stg.c.foe.name, 'They play your song back at you. Answer it.'); stgSay(stg.c.taunt || 'Let’s hear it.');
  rumble(200, 0.7); sfx('zone');
  stgSeg({ kind: 'card', t0, bars: 2, verse: stg.S.verses[0] }); stgMute(stg.S.verses[0], false);
}
function stgSaint() {
  const s = $('adv'), stage = s && s.querySelector('.advscene'), ju = s && s.querySelector('.actor[data-who="zara"]'), foe = s && s.querySelector('.actor[data-who="foe"]'); if (!stage) return;
  stage.classList.add('saint'); if (foe) foe.classList.add('back');
  if (ju && !ju.querySelector('.saintwings')) ju.insertAdjacentHTML('afterbegin', SAINT_WINGS);
  const b = el('div', 'saintban'); b.innerHTML = '<small>You are in sync</small><b>STARFORGED</b>'; stage.appendChild(b); setTimeout(() => b.remove(), 2200);
  rumble(260, 0.8); try { burstCenter(160); } catch (e) {}
  if (opts.sfx) { const ctx = sfxCtx(); if (ctx) { const at = ctx.currentTime; [0, 4, 7, 12].forEach((iv, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = 523.25 * Math.pow(2, iv / 12); g.gain.setValueAtTime(0.0001, at + i * 0.06); g.gain.exponentialRampToValueAtTime(0.06, at + i * 0.06 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + i * 0.06 + 0.6); o.connect(g); g.connect(ctx.destination); o.start(at + i * 0.06); o.stop(at + i * 0.06 + 0.7); }); } }
}
function stgStopAll() { stg.on = false; cancelAnimationFrame(stg.raf); clearInterval(stg.typing); clock.metro = stg.metroWas || false; for (const v of stg.S.verses) stgMute(v, false); if (isPlayingAny()) playToggle(); }
function stgQuit() { stgStopAll(); saveProject(true); toast('Stage left · your song is saved'); adv.mode = 'duel'; advDuelCard(stg.c); }
function stgRank(final, flawless) { return flawless ? 'Ace S' : final >= 90 ? 'S' : final >= 75 ? 'A' : final >= 60 ? 'B' : 'C'; }
function stgFinish() {
  stg.ended = true; stgStopAll();
  const c = stg.c, k = stg.counts, song = advSongScore(c), total = k.Perfect + k.Great + k.Good + k.Miss;
  const perf = Math.round(100 * (k.Perfect + k.Great * 0.75 + k.Good * 0.4 + Math.min(6, k.Free) * 0.08) / Math.max(1, total));
  const cards = duelCards(), met = cards.filter((x) => { try { return x.ok(); } catch (e) { return false; } });
  const D = c.id === 'camp' ? DIFFS.easy : advDiff();
  let final = Math.min(100, Math.round(song.total * 0.45 + Math.min(100, perf) * 0.55 + met.length * 4 + (stg.saint ? 5 : 0)));
  if (!song.goalsOk) final = Math.min(final, D.win - 1);
  const flawless = k.Perfect === total && !k.Off && song.goalsOk;
  const rank = stgRank(final, flawless), won = !stg.dead && stgLevel() >= 2 && final >= D.win && song.goalsOk;
  const best = (advSave.ranks || {})[c.id];
  if (won) {
    advSave.ranks = advSave.ranks || {}; const order = ['C', 'B', 'A', 'S', 'Ace S']; if (!best || order.indexOf(rank) > order.indexOf(best)) advSave.ranks[c.id] = rank;
    if (!advSave.done.includes(c.id)) advSave.done.push(c.id);
    if (c.id === 'maw') { advSave.memories = advSave.memories || []; if (!advSave.memories.includes('last-session')) advSave.memories.push('last-session'); }
    if (c.unlock) { advSave.unlocks = advSave.unlocks || []; if (!advSave.unlocks.includes(c.unlock)) advSave.unlocks.push(c.unlock); }
    lsSet('rig-adv', advSave); renderDuelBar();
  }
  const s = $('adv'), stage = s.querySelector('.advscene');
  const res = el('div', 'sdresult' + (won ? ' won' : ''));
  res.innerHTML = '<small>' + (won ? (stg.dead ? '' : 'Duel won') : stg.dead ? 'Sync lost' : 'Not this time') + '</small><div class="rank r' + rank.replace(' ', '') + '">' + rank + '</div>'
    + '<div class="rcols"><div><h4>Your song · ' + song.total + '</h4>' + song.rows.map(([n, v]) => '<p><span>' + n + '</span><i style="--v:' + v + '%"></i><b>' + v + '</b></p>').join('') + '</div>'
    + '<div><h4>Your playing · ' + Math.min(100, perf) + '</h4>' + ['Perfect', 'Great', 'Good', 'Free', 'Miss', 'Off'].map((g) => '<p><span>' + (g === 'Free' ? 'Freestyle' : g) + '</span><b>' + k[g] + '</b></p>').join('')
    + '<p><span>Sync</span><b>' + CROWD[stgLevel()][1] + (stg.saint ? ' · Starforged' : '') + '</b></p><p><span>Best combo</span><b>' + (stg.bestCombo || 0) + '</b></p>'
    + (cards.length ? '<h4>Cards · ' + met.length + ' of ' + cards.length + '</h4>' + cards.map((x) => '<p><span>' + (met.includes(x) ? '✓ ' : '○ ') + x.t + '</span></p>').join('') : '') + '</div></div>'
    + (!song.goalsOk ? '<p class="note">Your song still needs: ' + advGoalState(c).rows.filter((r) => !r[2]).map((r) => r[0] + ' (' + r[1] + ')').join(', ') + '. Fix it in the studio, then Showdown again.</p>' : '')
    + (won && c.unlock ? '<p class="unlock">Unlocked: <b>' + esc(c.unlock) + '</b></p>' : '')
    + '<div class="mbtns"><button class="act" id="sdNext">' + (won ? 'Continue ›' : 'Try the Showdown again') + '</button>' + (won ? '<button class="act alt" id="sdAgain">Showdown again</button>' : '') + '<button class="act alt" id="sdRemix">' + (won ? 'Remix it in the studio' : 'Fix it in the studio') + '</button><button class="act alt" id="sdReh">Rehearse again</button></div>';
  stage.appendChild(res);
  if (won) { burstCenter(300); rumble(400, 1); sfx('zone'); } else sfx('miss');
  $('sdNext').addEventListener('click', () => { if (won) advCutscene(c.win, () => { openAdventure(); toast('Duel won · ' + rank + ' rank'); }, c, false); else stageStart(c, 'showdown'); });
  const ag = $('sdAgain'); if (ag) ag.addEventListener('click', () => stageStart(c, 'showdown'));
  $('sdRemix').addEventListener('click', () => advResumeSong());
  $('sdReh').addEventListener('click', () => { adv.hand = { ch: c.id, cards: [], pick: (advRun && advRun.cards) || [] }; stageStart(c, 'rehearsal'); });
  $('sdNext').focus({ preventScroll: true });
}
