'use strict';
// Rig preview: the Adventure duel, as a game.
//   1. The Draw: pick 3 of 5 duel cards (bonus rules for your song), and a difficulty.
//   2. The Build: make the song in the normal studio; the duel bar ticks off goals and cards.
//   3. The Showdown: your song loops while the rival plays a 2-bar phrase and you answer it on
//      8 buttons (A B X Y and the D-pad, keys Z to comma, or the on-screen pads). Three rounds.
// The result mixes how good the song is (scored on the music, weighted by the rival's taste) with how
// well you played, into a rank from C to S (Ace S for a flawless run).

const DIFFS = { easy: { name: 'Easy', win: 40, win16: 1.6, notes: [3, 4, 4], grid: 4 }, normal: { name: 'Normal', win: 55, win16: 1, notes: [4, 5, 6], grid: 2 }, outlaw: { name: 'Outlaw', win: 70, win16: 0.7, notes: [5, 6, 7], grid: 1 } };
const CARD_POOL = [
  { id: 'slow', x: 'fast', t: 'Slow burn', d: 'Under 100 BPM', apply: () => setBpm(Math.min(clock.bpm, 92)), ok: () => clock.bpm < 100 },
  { id: 'fast', x: 'slow', t: 'Burner', d: '160 BPM or faster', apply: () => setBpm(Math.max(clock.bpm, 165)), ok: () => clock.bpm >= 160 },
  { id: 'em', t: 'Dust minor', d: 'Key of E minor', apply: () => setProjectKey(4, 'minor'), ok: () => project.key.root === 4 && project.key.mode === 'minor' },
  { id: 'arp', t: 'Arp it', d: 'Turn the arpeggiator on for a part', ok: () => project.tracks.some((t) => t.st.arp && t.st.arp.on && partNotes(t)) },
  { id: 'lock', t: 'Lock a step', d: 'One parameter lock in Steps', ok: () => project.tracks.some((t) => t.st.part && t.st.part.notes.some((n) => n.k)) },
  { id: 'cond', t: 'Sometimes', d: 'One trig condition, like 1:2', ok: () => project.tracks.some((t) => t.st.part && t.st.part.notes.some((n) => n.c)) },
  { id: 'roll', t: 'Roll it', d: 'One retrig', ok: () => project.tracks.some((t) => t.st.part && t.st.part.notes.some((n) => n.r)) },
  { id: 'band', x: 'less', t: 'Full band', d: 'Four parts or more', ok: () => project.tracks.filter((t) => partNotes(t)).length >= 4 },
  { id: 'less', x: 'band', t: 'Less is more', d: 'Exactly two parts, 24+ notes', ok: () => { const p = project.tracks.filter((t) => partNotes(t)); return p.length === 2 && p.reduce((n, t) => n + partNotes(t), 0) >= 24; } },
  { id: 'deep', t: 'Bass and drums', d: 'An Orbit part and a Shape part', ok: () => project.tracks.some((t) => t.kind === 'orbit' && partNotes(t)) && project.tracks.some((t) => t.kind === 'shape' && partNotes(t)) }
];
const RIVAL_TASTE = { lana: { energy: 2, text: 'Lana loves a busy, loud groove' }, kaelen: { swing: 2, text: 'Kaelen flies on swing and offbeats' }, sevryn: { feature: 2, variety: 1.5, text: 'Sevryn demands detail and precision' }, maw: { variety: 2, text: 'The Maw echoes you: keep changing' } };
const advDiff = () => DIFFS[advSave.diff || 'normal'];

// ---------------- the Draw: a card picker inside the duel screen
function duelDrawHtml(c) {
  if (!adv.hand || adv.hand.ch !== c.id) { const pool = CARD_POOL.slice().sort(() => Math.random() - 0.5); adv.hand = { ch: c.id, cards: pool.slice(0, 5).map((x) => x.id), pick: [] }; }
  const taste = RIVAL_TASTE[c.foe.id];
  return '<div class="duelcards"><h4>The Draw <small>pick 3 bonus rules for your song · each one met is worth points</small></h4><div class="dcards">'
    + adv.hand.cards.map((id) => { const k = CARD_POOL.find((x) => x.id === id), on = adv.hand.pick.includes(id); return '<button class="dcardx' + (on ? ' on' : '') + '" data-card="' + id + '" aria-pressed="' + on + '"><b>' + k.t + '</b><small>' + k.d + '</small></button>'; }).join('')
    + '</div><div class="duelopts"><span>Difficulty</span><div class="seg" role="group" aria-label="Difficulty">' + Object.entries(DIFFS).map(([k, d]) => '<button data-diff="' + k + '" aria-pressed="' + ((advSave.diff || 'normal') === k) + '">' + d.name + '</button>').join('') + '</div>'
    + (taste ? '<em>' + esc(taste.text) + '</em>' : '') + '</div></div>';
}
function wireDuelDraw(c, rerender) {
  const s = $('adv');
  s.querySelectorAll('[data-card]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.card, p = adv.hand.pick, i = p.indexOf(id);
    const k = CARD_POOL.find((x) => x.id === id);
    if (i < 0 && k.x && p.includes(k.x)) { toast(k.t + ' and ' + CARD_POOL.find((x) => x.id === k.x).t + ' cancel each other out'); sfx('back'); return; }
    if (i >= 0) p.splice(i, 1); else if (p.length < 3) p.push(id); else { toast('Three cards at most · tap one to put it back'); sfx('back'); return; }
    sfx('select'); rerender('[data-card="' + id + '"]');
  }));
  s.querySelectorAll('[data-diff]').forEach((b) => b.addEventListener('click', () => { advSave.diff = b.dataset.diff; lsSet('rig-adv', advSave); sfx('select'); rerender('[data-diff="' + b.dataset.diff + '"]'); }));
}
function duelCards() { return (advRun && advRun.cards || []).map((id) => CARD_POOL.find((x) => x.id === id)).filter(Boolean); }

// ---------------- scoring the music itself
function advSongScore(c) {
  const parts = project.tracks.filter((t) => partNotes(t) > 0), notes = parts.flatMap((t) => t.st.part.notes.map((n) => ({ ...n, bars: t.st.part.bars, kind: t.kind })));
  const g = c.goal, n = notes.length, taste = RIVAL_TASTE[c.foe.id] || {};
  const pct = (x) => Math.max(0, Math.min(100, Math.round(x)));
  const onGrid = n ? notes.filter((x) => x.s % 2 === 0).length / n : 0, off = n ? notes.filter((x) => x.s % 2 === 1 || x.s % 4 === 2).length / n : 0;
  const bars = parts.reduce((m, t) => Math.max(m, t.st.part.bars), 1), dens = n / Math.max(1, bars) / Math.max(1, parts.length);
  const degs = new Set(notes.map((x) => ((x.d % 7) + 7) % 7)).size, rhythms = new Set(parts.map((t) => t.st.part.notes.map((x) => x.s % 16).sort((a, b) => a - b).join(','))).size;
  const sc = advScore(), feature = (!g.drums || sc.drums) && (!g.tricks || sc.tricks) && (!g.chop || sc.chopped) ? 100 : 0;
  const rows = [
    ['Parts', pct(parts.length / Math.max(1, g.parts || 2) * 100), 1],
    ['Groove', pct(onGrid * 100), 1],
    ['Swing', pct(off * 160), taste.swing || 0.5],
    ['Energy', pct(dens / 6 * 100), taste.energy || 1],
    ['Variety', pct((Math.min(degs, 6) / 6 * 60) + (Math.min(rhythms, 3) / 3 * 40)), taste.variety || 1],
    ['Chapter goal', feature, taste.feature || 1]
  ];
  const wsum = rows.reduce((a, r) => a + r[2], 0), total = Math.round(rows.reduce((a, r) => a + r[1] * r[2], 0) / wsum);
  return { total, rows, goalsOk: advGoalState(c).ok };
}

// ---------------- the Showdown
const sd = { on: false };
const SD_BTNS = [['A', 'a'], ['B', 'b'], ['X', 'x'], ['Y', 'y'], ['↑', 'dp'], ['→', 'dp'], ['↓', 'dp'], ['←', 'dp']]; // 8 buttons = 8 notes of the scale
const SD_PAD_IDX = [0, 1, 2, 3, 12, 15, 13, 14];                                        // gamepad buttons for them
const SD_KEYS = ['z', 'x', 'c', 'v', 'b', 'n', 'm', ','];
const RIVAL_VOICE = { lana: { model: 3, shape: 0.25, color: 0.5, decay: 0.3 }, kaelen: { model: 4, shape: 0.62, color: 0.55, decay: 0.35 }, sevryn: { model: 4, shape: 0.85, color: 0.4, decay: 0.45 }, maw: { model: 4, shape: 0.1, color: 0.7, decay: 0.5 } };
function sdVoice(deg, vel, rival) {
  const E = engine; if (!E) return;
  const sc = project.key, steps = SCALES[sc.mode] || SCALES.minor, nn = steps.length, o = Math.floor(deg / nn), d = ((deg % nn) + nn) % nn;
  const midi = 12 * 5 + sc.root + steps[d] + 12 * o, f = midiFreq(midi);
  const base = { pitch: 0, decay: 0.32, color: 0.45, shape: 0.5, sweep: 0.08, contour: 0.25, punch: 0.25, drive: 0.15, noise: 0.15, velColor: 0.3, attack: 0.001, spread: 8, width: 0.2 };
  const P = rival ? { ...base, ...(RIVAL_VOICE[rival] || {}) } : { ...base, shape: 0.4, color: 0.35, decay: 0.38 };
  orbitVoice(E, E.buses.orbit, f, vel, P, P.model ?? 4, rival ? 0.35 : -0.35);
}
function sdPhrase(r) {
  const D = advDiff(), count = D.notes[Math.min(r, 2)], grid = D.grid, slots = [];
  for (let s = 0; s < 32; s += grid) slots.push(s);
  const pick = slots.sort(() => Math.random() - 0.5).slice(0, count).sort((a, b) => a - b);
  if (!pick.includes(0)) pick[0] = 0; // always start on the one
  let deg = Math.floor(Math.random() * 3);
  return [...new Set(pick)].sort((a, b) => a - b).map((s) => { deg = Math.max(0, Math.min(7, deg + [-2, -1, 1, 2, 0][Math.floor(Math.random() * 5)])); return { s, deg }; });
}
async function sdStart(c) {
  stopEverything(); saveProject(true);
  const song = advSongScore(c);
  Object.assign(sd, { on: true, c, song, r: 0, rounds: [0, 1, 2].map(sdPhrase), hits: [[], [], []], counts: { Perfect: 0, Great: 0, Good: 0, Miss: 0, Free: 0, Off: 0 }, meter: 20 + song.total * 0.4, style: [0, 0, 0], prev: [], free: [0, 0, 0], ended: false, saint: false });
  const s = $('adv'); s.hidden = false; adv.mode = 'showdown'; adv.ch = c;
  s.innerHTML = '<div class="advscene showdown place-' + c.place + '">' + advScene(c.place)
    + '<div class="advcast left"><div class="actor" data-who="zara">' + advChar('zara') + '</div></div><div class="advcast right"><div class="actor" data-who="foe">' + advChar(c.foe.id) + '</div></div>'
    + '<div class="sdhud"><small id="sdRound">Showdown · get ready</small><b>Zara <i>vs</i> ' + esc(c.foe.name) + '</b><div class="sdmeter"><i id="sdFill"></i><span class="sdwin" style="left:' + advDiff().win + '%"></span></div><span id="sdText">Song power ' + song.total + ' · listen to ' + esc(c.foe.name) + ', then answer</span></div>'
    + '<div class="sdpop" id="sdPop"></div>'
    + '<div class="sdlane" id="sdLane"><div class="sdtrack" id="sdTrack"></div><i class="sdhead" id="sdHead"></i></div>'
    + '<div class="sdpads" id="sdPads">' + SD_BTNS.map(([b, cls], i) => '<button class="sdpad" data-sd="' + i + '"><span class="pad round ' + (cls === 'dp' ? '' : cls) + '">' + b + '</span><small>' + SD_KEYS[i] + '</small></button>').join('') + '</div>'
    + '<div class="sdhint"><span class="pad">LT</span><span class="pad">RT</span> style move once a round · hold <span class="pad round b">B</span> to leave</div></div>';
  s.querySelectorAll('[data-sd]').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); sdPress(+b.dataset.sd); }));
  const E = await ensureAudio();
  if (!clock.playing) await playToggle();
  const hasDrums = advScore().drums; sd.metro = clock.metro; if (!hasDrums) clock.metro = true;
  const bar = 240 / clock.bpm, beat = clockBeat(), nextBar = Math.ceil(beat / 4 + 0.001) + 1;
  sd.bar = bar; sd.six = bar / 16; sd.t0 = clock.t0 + nextBar * 4 * 60 / clock.bpm;
  // the rival's calls, scheduled on the song's clock
  sd.rounds.forEach((ph, r) => ph.forEach((n) => { const at = sd.t0 + r * 4 * bar + n.s * sd.six; setTimeout(() => { if (sd.on) { sdVoice(n.deg, 0.85, c.foe.id); sdTalk('foe'); } }, Math.max(0, (at - E.ctx.currentTime) * 1000)); }));
  cancelAnimationFrame(sd.raf); sd.raf = requestAnimationFrame(sdFrame);
  sdMeter();
}
// the final round: Starforged mode. Wings of light open behind Zara, the stage flares, and the sync climbs
const SAINT_WINGS = '<svg class="saintwings" viewBox="0 0 400 300" aria-hidden="true"><g stroke="#111" stroke-width="5" stroke-linejoin="round">'
  + [0, 1, 2, 3].map((i) => '<path d="M200 170 L' + (40 - i * 8) + ' ' + (40 + i * 46) + ' L' + (110 - i * 4) + ' ' + (92 + i * 34) + ' Z" fill="' + ['#fff7d6', '#c6ff00', '#ffe066', '#fff'][i] + '"/><path d="M200 170 L' + (360 + i * 8) + ' ' + (40 + i * 46) + ' L' + (290 + i * 4) + ' ' + (92 + i * 34) + ' Z" fill="' + ['#fff7d6', '#c6ff00', '#ffe066', '#fff'][i] + '"/>').join('') + '</g></svg>';
function sdSaint() {
  sd.saint = true; sd.meter += 4; sdMeter();
  const s = $('adv'), stage = s && s.querySelector('.advscene'), ju = s && s.querySelector('.actor[data-who="zara"]'); if (!stage) return;
  stage.classList.add('saint');
  if (ju && !ju.querySelector('.saintwings')) ju.insertAdjacentHTML('afterbegin', SAINT_WINGS);
  const b = el('div', 'saintban'); b.innerHTML = '<small>Final round</small><b>STARFORGED</b>'; stage.appendChild(b); setTimeout(() => b.remove(), 2200);
  rumble(260, 0.8); try { burstCenter(160); } catch (e) {}
  if (opts.sfx) { const ctx = sfxCtx(); if (ctx) { const at = ctx.currentTime; [0, 4, 7, 12].forEach((iv, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = 523.25 * Math.pow(2, iv / 12); g.gain.setValueAtTime(0.0001, at + i * 0.06); g.gain.exponentialRampToValueAtTime(0.06, at + i * 0.06 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + i * 0.06 + 0.6); o.connect(g); g.connect(ctx.destination); o.start(at + i * 0.06); o.stop(at + i * 0.06 + 0.7); }); } }
}
function sdTalk(who) { const a = $('adv').querySelector('.actor[data-who="' + who + '"]'); if (!a) return; a.classList.add('talk'); clearTimeout(a._t); a._t = setTimeout(() => a.classList.remove('talk'), 220); }
function sdPop(text, cls) { const p = $('sdPop'); if (!p) return; p.textContent = text; p.className = 'sdpop on ' + (cls || ''); void p.offsetWidth; p.classList.add('go'); }
function sdMeter() { const f = $('sdFill'); if (f) f.style.width = Math.max(0, Math.min(100, sd.meter)).toFixed(1) + '%'; }
function sdNow() { return engine ? engine.ctx.currentTime : 0; }
// where we are: round, and whether the rival is calling or you are answering
function sdWhere(t) { const rel = (t - sd.t0) / sd.bar; if (rel < 0) return { r: -1, phase: 'ready', x: rel }; const r = Math.floor(rel / 4), inR = rel - r * 4; return { r, phase: inR < 2 ? 'call' : 'answer', x: inR < 2 ? inR / 2 : (inR - 2) / 2 }; }
function sdPress(i) {
  if (!sd.on || sd.ended) return;
  const t = sdNow(), w = sdWhere(t), pad = $('sdPads') && $('sdPads').children[i];
  if (pad) { pad.classList.add('hit'); setTimeout(() => pad.classList.remove('hit'), 120); }
  sdVoice(i, 0.85, null); sdTalk('zara');
  let early = 0;
  if (w.phase === 'call' && w.r <= 2 && w.x * 32 > 32 - 0.9 * advDiff().win16) early = 1; // just before your turn starts
  if ((w.phase !== 'answer' && !early) || w.r > 2) return;
  const r = w.r, step = early ? w.x * 32 - 32 : w.x * 32, D = advDiff(), call = sd.rounds[r], used = sd.hits[r];
  let best = null, bd = 99;
  for (const n of call) { if (used.includes(n)) continue; const d = Math.abs(step - n.s); if (d < bd) { bd = d; best = n; } }
  const tol = D.win16;
  if (best && bd <= 0.9 * tol + 0.3) {
    used.push(best);
    let g = bd <= 0.28 * tol ? 'Perfect' : bd <= 0.55 * tol ? 'Great' : 'Good';
    const echo = best.deg === i;
    if (!echo && g === 'Perfect') g = 'Great';
    sd.counts[g]++; sd.meter += { Perfect: 4, Great: 3, Good: 1.5 }[g] + (echo ? 1 : 0);
    sdPop(g + (echo ? '!' : ''), g.toLowerCase()); rumble(30, g === 'Perfect' ? 0.5 : 0.25); if (g === 'Perfect') sfx('perfect');
    sdMarkHit(r, best, g);
  } else if (Math.abs(step - Math.round(step)) < 0.3 && sd.free[r] < 4) { sd.free[r]++; sd.counts.Free++; sd.meter += 1; sdPop('Freestyle', 'free'); }
  else { sd.counts.Off++; sd.meter -= 1; sdPop('Off', 'off'); }
  sdMeter();
}
function sdStyle(which) {
  const w = sdWhere(sdNow()); if (!sd.on || w.r < 0 || w.r > 2 || sd.style[w.r]) return;
  sd.style[w.r] = 1; sd.meter += 2; sdMeter(); sdPop(which === 'lt' ? 'Eclipse!' : 'Supernova!', 'style');
  const s = $('adv').querySelector('.advscene'); if (s) { s.classList.remove('flash', 'dark'); void s.offsetWidth; s.classList.add(which === 'lt' ? 'dark' : 'flash'); }
  rumble(160, 0.8); burstCenter(120);
}
function sdMarkHit(r, n, g) { const tk = $('sdTrack'); if (!tk || sd.drawR !== r) return; const m = tk.querySelector('[data-s="' + n.s + '"].ans'); if (m) { m.classList.add('got', g.toLowerCase()); } }
function sdDrawRound(r) {
  const tk = $('sdTrack'); if (!tk) return; sd.drawR = r;
  const call = sd.rounds[r] || [];
  tk.innerHTML = '<span class="sdhalf call">' + esc(sd.c.foe.name) + '</span><span class="sdhalf ans">You</span>'
    + call.map((n) => '<i class="sdn call" data-s="' + n.s + '" style="left:' + (n.s / 64 * 100) + '%">' + SD_BTNS[n.deg][0] + '</i>').join('')
    + call.map((n) => '<i class="sdn ans" data-s="' + n.s + '" style="left:' + (50 + n.s / 64 * 100) + '%">' + SD_BTNS[n.deg][0] + '</i>').join('')
    + Array.from({ length: 9 }, (_, b) => '<b class="sdbar" style="left:' + (b * 12.5) + '%"></b>').join('');
}
function sdFrame() {
  if (!sd.on) return;
  sd.raf = requestAnimationFrame(sdFrame);
  const t = sdNow(), w = sdWhere(t), head = $('sdHead'), lab = $('sdRound');
  if (w.r >= 0 && w.r <= 2 && sd.drawR !== w.r) sdDrawRound(w.r);
  if (!advCam.raf) advStage();
  if (w.r === 2 && !sd.saint) sdSaint();
  if (head) head.style.left = (w.r < 0 ? 0 : (w.phase === 'call' ? w.x * 50 : 50 + w.x * 50)) + '%';
  if (lab) lab.textContent = w.r < 0 ? 'Showdown · get ready · ' + Math.ceil(-w.x) : w.r > 2 ? 'Showdown · the crowd decides' : 'Round ' + (w.r + 1) + ' of 3 · ' + (w.phase === 'call' ? 'listen' : 'your turn!');
  const lane = $('sdLane'); if (lane) lane.classList.toggle('yours', w.phase === 'answer' && w.r <= 2);
  // a round just ended: anything you didn't answer is a miss
  for (let r = 0; r < 3; r++) if (!sd.prev[r] && t > sd.t0 + (r * 4 + 4) * sd.bar + 0.08) { sd.prev[r] = 1; const miss = sd.rounds[r].length - sd.hits[r].length; sd.counts.Miss += miss; sd.meter -= miss * 3; sdMeter(); if (miss) sdPop(miss + ' missed', 'off'); }
  if (!sd.ended && t > sd.t0 + 12 * sd.bar + 0.3) sdFinish();
}
function sdPoll(gp, press, down, release) {
  SD_PAD_IDX.forEach((b, i) => { if (press(b)) sdPress(i); });
  if (press(6)) sdStyle('lt'); if (press(7)) sdStyle('rt');
  if (press(1)) sd.bAt = performance.now(); if (down(1) && sd.bAt && performance.now() - sd.bAt > 700) { sd.bAt = 0; sdQuit(); }
  if (release(1)) sd.bAt = 0;
}
document.addEventListener('keydown', (e) => { if (!sd.on || e.repeat) return; const i = SD_KEYS.indexOf(e.key.toLowerCase()); if (i >= 0) { e.preventDefault(); e.stopImmediatePropagation(); sdPress(i); } if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); sdQuit(); } }, true);
function sdStopAll() { sd.on = false; cancelAnimationFrame(sd.raf); clock.metro = sd.metro || false; if (isPlayingAny()) playToggle(); }
function sdQuit() { sdStopAll(); toast('Showdown left · your song is saved'); advResumeSong(); }
function sdRank(final, flawless) { return flawless ? 'Ace S' : final >= 90 ? 'S' : final >= 75 ? 'A' : final >= 60 ? 'B' : 'C'; }
function sdFinish() {
  sd.ended = true; sdStopAll();
  const c = sd.c, k = sd.counts, total = sd.rounds.reduce((a, p) => a + p.length, 0);
  const perf = Math.round(100 * (k.Perfect + k.Great * 0.75 + k.Good * 0.4 + Math.min(4, k.Free) * 0.1) / Math.max(1, total));
  const cards = duelCards(), met = cards.filter((x) => { try { return x.ok(); } catch (e) { return false; } });
  let final = Math.min(100, Math.round(sd.song.total * 0.5 + Math.min(100, perf) * 0.5 + met.length * 4 + sd.style.reduce((a, b) => a + b, 0)));
  if (!sd.song.goalsOk) final = Math.min(final, advDiff().win - 1);
  const flawless = k.Perfect === total && !k.Off && sd.song.goalsOk;
  const rank = sdRank(final, flawless), won = final >= advDiff().win && sd.song.goalsOk;
  const best = (advSave.ranks || {})[c.id];
  if (won) { advSave.ranks = advSave.ranks || {}; const order = ['C', 'B', 'A', 'S', 'Ace S']; if (!best || order.indexOf(rank) > order.indexOf(best)) advSave.ranks[c.id] = rank; if (!advSave.done.includes(c.id)) advSave.done.push(c.id); if (c.id === 'maw') { advSave.memories = advSave.memories || []; if (!advSave.memories.includes('last-session')) advSave.memories.push('last-session'); } lsSet('rig-adv', advSave); advRun = null; lsSet('rig-adv-run', null); renderDuelBar(); }
  const s = $('adv'), stage = s.querySelector('.advscene');
  const res = el('div', 'sdresult' + (won ? ' won' : ''));
  res.innerHTML = '<small>' + (won ? 'Duel won' : 'Not this time') + '</small><div class="rank r' + rank.replace(' ', '') + '">' + rank + '</div>'
    + '<div class="rcols"><div><h4>Your song · ' + sd.song.total + '</h4>' + sd.song.rows.map(([n, v]) => '<p><span>' + n + '</span><i style="--v:' + v + '%"></i><b>' + v + '</b></p>').join('') + '</div>'
    + '<div><h4>Your playing · ' + Math.min(100, perf) + '</h4>' + ['Perfect', 'Great', 'Good', 'Free', 'Miss', 'Off'].map((g) => '<p><span>' + (g === 'Free' ? 'Freestyle' : g) + '</span><b>' + k[g] + '</b></p>').join('')
    + '<h4>Cards · ' + met.length + ' of ' + cards.length + '</h4>' + (cards.length ? cards.map((x) => '<p><span>' + (met.includes(x) ? '✓ ' : '○ ') + x.t + '</span></p>').join('') : '<p><span>none drawn</span></p>') + '</div></div>'
    + (!sd.song.goalsOk ? '<p class="note">Your song still needs: ' + advGoalState(c).rows.filter((r) => !r[2]).map((r) => r[0] + ' (' + r[1] + ')').join(', ') + '.</p>' : '')
    + '<div class="mbtns"><button class="act" id="sdNext">' + (won ? 'Continue ›' : 'Back to my song ›') + '</button><button class="act alt" id="sdAgain">Showdown again</button></div>';
  stage.appendChild(res);
  if (won) { burstCenter(300); rumble(400, 1); sfx('zone'); } else sfx('miss');
  $('sdNext').addEventListener('click', () => { if (won) advCutscene(c.win, () => { openAdventure(); toast('Duel won · ' + rank + ' rank · new place unlocked'); }, c, false); else advCutscene(c.lose, () => advResumeSong(), c, false); });
  $('sdAgain').addEventListener('click', () => { if (won) { advRun = { ch: c.id, projectId: project.id, cards: cards.map((x) => x.id) }; lsSet('rig-adv-run', advRun); } sdStart(c); });
  $('sdNext').focus({ preventScroll: true });
}
