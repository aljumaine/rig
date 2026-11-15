'use strict';
// Rig preview: the title screen (main menu) and the pause menu.
// Title: Continue, New track, Load, Play, Collection, Learn, Settings. Pause (Menu button): Resume, Save, Guide, Quit to title.
// Everything here is plain buttons, so touch, mouse, keyboard and the controller's D-pad all move through it the same way.

const TITLE_ITEMS = [
  ['continue', 'Continue', 'Back to your last project'],
  ['new', 'New song', 'Start fresh, from a guide, or from a surprise'],
  ['adventure', 'Adventure', 'Story mode: win duels across the frontier with your songs'],
  ['load', 'Load', 'Your saved projects'],
  ['play', 'Play', 'Perform, Jam and the Daily Bloom'],
  ['collection', 'Collection', 'Your sound cards'],
  ['learn', 'Guides', 'Tutorial, instrument guides and controls'],
  ['settings', 'Settings', 'Looks, sounds and rumble']
];
const titleSt = { item: 'new', open: false, sub: null, confirmDel: null };

// ---------------- spatial focus for the D-pad: works on any overlay or screen
function focusables(root) {
  return [...root.querySelectorAll('button:not([disabled]), input, select, [role="slider"], [tabindex="0"]')].filter((e) => e.offsetParent !== null && !e.closest('[hidden]') && getComputedStyle(e).visibility !== 'hidden');
}
function navFocus(dir, root) {
  const list = focusables(root); if (!list.length) return;
  const a = document.activeElement;
  if (!a || !root.contains(a) || a === document.body) { list[0].focus(); return; }
  const r = a.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
  let best = null, bs = Infinity;
  for (const cone of [1.0, 1.7, Infinity]) { // straight ahead, then wider, then anything that way
    for (const e of list) {
      if (e === a) continue;
      const q = e.getBoundingClientRect(), ex = q.left + q.width / 2, ey = q.top + q.height / 2, vx = ex - cx, vy = ey - cy;
      const along = vx * dx + vy * dy; if (along <= 4) continue;
      const across = Math.abs(vx * dy - vy * dx); if (across > along * cone + 24) continue;
      const s = along + across * 2.2;
      if (s < bs) { bs = s; best = e; }
    }
    if (best) break;
  }
  if (!best) { // nothing that way: wrap round to the far end of the same row or column, like a console menu
    let far = 0;
    for (const e of list) {
      if (e === a) continue;
      const q = e.getBoundingClientRect(), ex = q.left + q.width / 2, ey = q.top + q.height / 2, vx = ex - cx, vy = ey - cy;
      const along = vx * dx + vy * dy, across = Math.abs(vx * dy - vy * dx), band = dx ? Math.max(r.height, q.height) * 0.6 : Math.max(r.width, q.width) * 0.6;
      if (along < -4 && across <= band && -along > far) { far = -along; best = e; }
    }
    if (best) sfx('tab');
  }
  if (best) { best.focus({ preventScroll: false }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (best.matches('.titem, .hitem')) navTick('move'); else sfx('move'); }
}

// ---------------- title
function openTitle(item) {
  if (typeof closeAdventure === 'function') closeAdventure();
  if (project.id) saveProject(true);
  hardStop();
  titleSt.open = true; titleSt.sub = null; titleSt.confirmDel = null;
  titleSt.item = item || (lastProjectId() ? 'continue' : 'new');
  $('title').hidden = false; document.body.classList.add('titling');
  renderTitle(true); titleAnim();
}
function closeTitle() { titleSt.open = false; $('title').hidden = true; document.body.classList.remove('titling'); }
function renderTitle(focusMenu) {
  const first = !lsGet('rig-welcomed', false), lockOf = { continue: 'Studio', new: 'Studio', load: 'Studio', collection: 'Collect & Daily' };
  $('tmenu').innerHTML = TITLE_ITEMS.map(([k, n, s], i) => { const lk = lockOf[k] && !isUnlocked(lockOf[k]); return '<button class="titem' + (k === titleSt.item ? ' on' : '') + (lk ? ' locked' : '') + '" data-t="' + k + '" style="--i:' + i + '"' + (k === 'continue' && !lastProjectId() || lk ? ' disabled' : '') + '><span class="tedge"></span><span class="tt"><b>' + n + '</b><small>' + (lk ? '🔒 ' + unlockHint(lockOf[k]) : s) + '</small></span></button>'; }).join('')
    + (first ? '<button class="tfirst" id="tFirst"><small>New here?</small><b>Start the 3-minute tutorial</b></button>' : '');
  $('tmenu').querySelectorAll('.titem').forEach((b) => {
    b.addEventListener('focus', () => { if (titleSt.item !== b.dataset.t) { titleSt.item = b.dataset.t; titleSt.sub = null; markTitle(); renderTPanel(); } });
    b.addEventListener('pointerenter', () => { if (document.activeElement && $('tpanel').contains(document.activeElement)) return; if (document.activeElement !== b && !b.disabled) sfx('move'); b.focus({ preventScroll: true }); });
    b.addEventListener('click', () => { titleSt.item = b.dataset.t; titleSt.sub = null; markTitle(); renderTPanel(); enterPanel(); });
  });
  const tf = $('tFirst'); if (tf) tf.onclick = () => startTutorial();
  renderTPanel();
  if (focusMenu) { const b = $('tmenu').querySelector('.titem.on:not([disabled])') || $('tmenu').querySelector('.titem:not([disabled])'); if (b) b.focus({ preventScroll: true }); }
  if (first && !titleSt.doors) renderDoors();
}
function markTitle() { $('tmenu').querySelectorAll('.titem').forEach((b) => b.classList.toggle('on', b.dataset.t === titleSt.item)); }
function enterPanel() { const f = focusables($('tpanel'))[0]; if (f) { f.focus(); sfx('select'); } }
function titleBack() {
  if (titleSt.sub) { titleSt.sub = null; renderTPanel(); enterPanel(); sfx('back'); return; }
  if ($('tpanel').contains(document.activeElement)) { const b = $('tmenu').querySelector('[data-t="' + titleSt.item + '"]'); if (b) b.focus(); sfx('back'); return; }
  if (project.id) { closeTitle(); select(project.view === 'track' ? currentTrack.id : project.view); sfx('back'); }
}
function card(id, title, sub, extra, attrs = '', lock) { const lk = lock && !isUnlocked(lock); return '<button class="tcard' + (lk ? ' locked' : '') + '" ' + attrs + (lk ? ' disabled' : '') + ' data-id="' + id + '"><b>' + title + '</b><small>' + (lk ? '🔒 ' + unlockHint(lock) : sub) + '</small>' + (lk ? '' : extra || '') + '</button>'; }
function projCard(p, opts = '') {
  const kinds = (p.kinds || []).map((k) => '<i style="background:' + byKey(k).accent + '"></i>').join('');
  return '<div class="pcard"><canvas width="88" height="88" data-seed="' + projSeed(p.id) + '"></canvas><div class="pinfo"><b>' + esc(p.name) + '</b><small>' + p.bpm + ' BPM · ' + NOTE[(p.key || {}).root || 0] + ' ' + ((p.key || {}).mode || 'minor') + (p.guide ? ' · DnB guide' : '') + '</small><small>Edited ' + ago(p.updated) + '</small><span class="kinds">' + kinds + '</span></div><div class="pbtns">' + opts + '</div></div>';
}
function renderTPanel() {
  const P = $('tpanel'), it = titleSt.item, idx = projIndex();
  let h = '';
  if (it === 'continue') {
    const p = idx.find((x) => x.id === lastProjectId());
    h = '<h2>Continue</h2>' + (p ? projCard(p, '<button class="gen-btn" data-open="' + p.id + '">Open</button>') + '<p class="note">Everything saves as you go. You can also save from the pause menu (Menu button).</p>' : '<p class="note">Nothing saved yet. Start a new track.</p>');
  } else if (it === 'new' && !titleSt.sub) {
    h = '<h2>New song</h2><div class="tcards">'
      + card('blank', 'Blank', 'One empty track. Choose an instrument and play.', '<em>Start fresh</em>')
      + card('dnb', 'Drum & bass', 'A guide walks you through drums, bass, chords and arrangement. You make every part.', '<em>Guided</em>', '', 'DnB Lab')
      + card('surprise', 'Surprise me', 'Rig writes a Bloom from seven instruments to start from.', '', '', 'Bloom')
      + card('daily', 'Daily Bloom', 'Today’s seed and rule, the same for everyone.', daily.rec.streak ? '<em>' + daily.rec.streak + '-day streak</em>' : '', '', 'Collect & Daily')
      + card('demo', 'Demo song', 'The example project with every instrument.') + '</div>';
  } else if (it === 'new' && titleSt.sub === 'blank') {
    h = '<h2>Blank · pick your first instrument</h2><p class="note">You can add more tracks any time (up to 16).</p><div class="tcards inst">' + INSTRUMENTS.filter((I) => I.key !== 'tape').map((I) => card(I.key, I.name, I.hint || '', '', 'style="--c:' + I.accent + '" data-kind="' + I.key + '"')).join('') + '</div>';
  } else if (it === 'new' && titleSt.sub === 'dnb') {
    h = '<h2>Drum & bass · pick a style</h2><p class="note">The style sets the suggestions (tempo, beat, which parts). You choose and play everything.</p><div class="tcards">' + Object.entries(DNB_STYLES).map(([k, s]) => card(k, s.name, s.blurb, '<em>' + s.bpm + ' BPM</em>', 'data-style="' + k + '"')).join('') + '</div>';
  } else if (it === 'load') {
    h = '<h2>Load</h2>' + (idx.length ? '<div class="plist">' + idx.map((p) => projCard(p, '<button class="act" data-open="' + p.id + '">Open</button><button class="act alt" data-copy="' + p.id + '">Copy</button><button class="act alt' + (titleSt.confirmDel === p.id ? ' danger' : '') + '" data-del="' + p.id + '">' + (titleSt.confirmDel === p.id ? 'Delete for good?' : 'Delete') + '</button>')).join('') + '</div>' : '<p class="note">No saved projects yet.</p>');
  } else if (it === 'play') {
    h = '<h2>Play</h2><div class="tcards">'
      + card('perform', 'Perform', 'Full-screen filters and echo over your last project. Records to Tape.', '', '', 'Perform')
      + card('jam', 'Jam', 'Play pads in time with the beat and build Flow.', jam.best ? '<em>best combo ' + jam.best + '</em>' : '')
      + card('daily', 'Daily Bloom', 'Today’s seed and rule: ' + esc(DAILY_RULES[dailyInfo().rule][0]), daily.rec.streak ? '<em>' + daily.rec.streak + '-day streak</em>' : '', '', 'Collect & Daily') + '</div>';
  } else if (it === 'adventure') {
    const n = advSave.done.filter((id) => { const ch = ADV_CHAPTERS.find((x) => x.id === id); return ch && ch.n > 0; }).length;
    h = '<h2>Adventure</h2><p class="note">Eclipse of the Eternal Stars. A mech-anime story: meet each pilot and win every sync duel by playing your song into being, line by line. ' + n + ' of ' + ADV_CHAPTERS.filter((x) => x.n > 0).length + ' duels won.</p><div class="tcards">' + card('map', advRun ? 'Back to your duel' : n ? 'Continue the story' : 'Start the story', 'Open the map and fly to the next place.', '<em>' + (n ? 'Chapter ' + Math.min(3, n + 1) : 'Chapter 1 · Ferrous Dome') + '</em>') + '</div>';
  } else if (it === 'collection') {
    const n = (r) => collection.filter((c) => c.rarity === r).length;
    h = '<h2>Collection</h2><p class="note">' + collection.length + ' cards · ' + n('Rare') + ' rare · ' + n('Mythic') + ' mythic. Collect sounds from a track with ♥ Collect (R3); load them from the pause menu inside a project.</p>'
      + (collection.length ? '<div class="colgrid small">' + collection.slice(0, 24).map((c) => '<div class="ccard ' + c.rarity.toLowerCase() + '" style="--c:' + byKey(c.kind).accent + '"><canvas width="72" height="72" data-sig="' + c.seed + '" data-kind="' + c.kind + '"></canvas><b>' + esc(c.name) + '</b><small>' + byKey(c.kind).name + ' · ' + c.rarity + '</small></div>').join('') + '</div>' : '<p class="note">No cards yet.</p>');
  } else if (it === 'learn') {
    h = '<h2>Guides</h2><div class="tcards">'
      + card('tutorial', 'Tutorial', 'Three minutes on the demo song: Bloom, tracks, recording a part and the mix.', '<em>Start here</em>')
      + card('guides', 'Instrument guides', 'Short hands-on guides for Macro, Shape, Resonator, Modal voice, Ambient, Chop and Tape.')
      + card('dnbguide', 'Drum & bass guide', 'Make a full DnB or jungle track, one part at a time.')
      + card('controls', 'Controls', 'What every button does.') + '</div>'
      + (titleSt.sub === 'controls' ? padMapHtml() : '');
  } else if (it === 'settings') {
    h = '<h2>Settings</h2><div class="optlist">' + OPT_LIST.map(([k, n]) => '<label class="opt"><input type="checkbox" data-opt="' + k + '"' + (opts[k] ? ' checked' : '') + '><span>' + n + '</span></label>').join('') + '</div>'
      + fairySettingsHtml() + '<h3>Look</h3><div class="looks tlooks"><span>Look</span></div><div class="mbtns"><button class="act alt" id="tDiag">Diagnostics</button><button class="act alt" id="tForget">Forget Keep choices and kept looks</button></div>';
  }
  P.innerHTML = h;
  P.querySelectorAll('canvas[data-seed]').forEach((c) => drawSigil(c, +c.dataset.seed, T.signal, false));
  P.querySelectorAll('canvas[data-sig]').forEach((c) => drawSigil(c, +c.dataset.sig, byKey(c.dataset.kind).accent, false));
  if (it === 'settings') { const td = $('tDiag'); if (td) td.addEventListener('click', openDiagnostics); renderLooks(); P.querySelectorAll('[data-opt]').forEach((c) => c.addEventListener('change', () => { opts[c.dataset.opt] = c.checked; saveOpts(); })); wireFairySettings(P); $('tForget').onclick = () => { taste = []; keptLooks = []; lsSet('rig-taste', []); lsSet('rig-looks', []); renderLooks(); toast('Forgotten'); }; }
  P.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => openSaved(b.dataset.open)));
  P.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => { await copyProject(b.dataset.copy); renderTPanel(); toast('Copied'); }));
  P.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.del;
    if (titleSt.confirmDel !== id) { titleSt.confirmDel = id; renderTPanel(); const again = P.querySelector('[data-del="' + id + '"]'); if (again) again.focus(); return; }
    titleSt.confirmDel = null; await deleteProject(id); if (project.id === id) project.id = null; renderTitle(); enterPanel(); toast('Deleted');
  }));
  P.querySelectorAll('.tcard').forEach((b) => b.addEventListener('click', () => titleAction(it, b)));
}
function padMapHtml() { return '<div class="padmap">' + PAD_MAP.map(([k, d]) => '<span class="pk">' + k + '</span><span>' + d + '</span>').join('') + '</div>'; }
function titleAction(it, b) {
  const id = b.dataset.id; lsSet('rig-welcomed', true);
  if (it === 'new') {
    if (titleSt.sub === 'blank') return startFrom(() => newProject('blank', { kind: b.dataset.kind }));
    if (titleSt.sub === 'dnb') return startFrom(() => newProject('dnb', { style: b.dataset.style }));
    if (id === 'blank' || id === 'dnb') { titleSt.sub = id; renderTPanel(); enterPanel(); return; }
    return startFrom(() => newProject(id));
  }
  if (it === 'play') {
    if (id === 'daily') return startFrom(() => newProject('daily'));
    return withProject(() => { if (id === 'perform') performStart(); else { const t = project.tracks.find((x) => PART_KINDS.has(x.kind)) || project.tracks[0]; select(t.id); jamToggle(true); } });
  }
  if (it === 'adventure') return openAdventure();
  if (it === 'learn') {
    if (id === 'tutorial') return startTutorial();
    if (id === 'guides') return withProject(() => select('guides'));
    if (id === 'dnbguide') { titleSt.item = 'new'; titleSt.sub = 'dnb'; markTitle(); renderTPanel(); enterPanel(); return; }
    if (id === 'controls') { titleSt.sub = titleSt.sub === 'controls' ? null : 'controls'; renderTPanel(); const c = $('tpanel').querySelector('[data-id="controls"]'); if (c) c.focus(); }
  }
}
function startFrom(fn) { closeTitle(); ensureAudio(); fn(); sfx('gen'); rumble(140, 0.5); }
async function openSaved(id) { closeTitle(); const ok = await loadProject(id); if (!ok) return openTitle('load'); select(project.guide ? 'dnb' : 'home'); toast('Opened ' + project.name); sfx('select'); }
async function withProject(fn) {
  const id = lastProjectId();
  closeTitle();
  if (!id || !(await loadProject(id))) newProject('demo');
  else select('home');
  fn();
}
// ---------------- the first time: three doors
function renderDoors() {
  titleSt.doors = true;
  let d = $('tdoors'); if (!d) { d = el('section', 'tdoors'); d.id = 'tdoors'; $('title').appendChild(d); }
  d.hidden = false;
  d.innerHTML = '<div class="doorsin"><small>Welcome to Rig</small><h2>How do you want to start?</h2><div class="doors">'
    + '<button class="door" data-door="story"><em>Recommended</em><b>Play the story</b><span>A three-minute first chapter teaches you to make a beat by playing a game. The studio opens up as you win duels.</span><i>Adventure · Chapter 0</i></button>'
    + '<button class="door" data-door="studio"><b>Straight to the studio</b><span>Every instrument and screen, right away. For people who already make music.</span><i>New song</i></button>'
    + '<button class="door" data-door="jam"><b>Quick jam</b><span>Rig writes a song from seven instruments. Mess with it.</span><i>Surprise me</i></button>'
    + '</div><p class="note">You can change your mind any time: Settings has a "Show everything" switch.</p></div>';
  d.querySelectorAll('[data-door]').forEach((b) => b.addEventListener('click', () => chooseDoor(b.dataset.door)));
  const f = d.querySelector('.door'); if (f) f.focus({ preventScroll: true });
}
function chooseDoor(k) {
  lsSet('rig-welcomed', true); const d = $('tdoors'); if (d) d.hidden = true; titleSt.doors = false;
  if (k === 'story') { advSave.gated = true; advSave.unlocks = advSave.unlocks || []; lsSet('rig-adv', advSave); sfx('gen'); openAdventure(); adv.sel = 0; renderAdvMap(); setTimeout(() => advGo(), 500); return; }
  advSave.gated = false; lsSet('rig-adv', advSave);
  if (k === 'jam') return startFrom(() => newProject('surprise'));
  titleSt.item = 'new'; titleSt.sub = 'blank'; renderTitle(); renderTPanel(); enterPanel();
}
function startTutorial() { lsSet('rig-welcomed', true); startFrom(() => { newProject('demo'); tutStart(); }); }

// title background: slow rings and the logo's light
let titleRaf = 0;
function titleAnim() {
  cancelAnimationFrame(titleRaf);
  const c = $('titleCanvas');
  const frame = (ms) => {
    if (!titleSt.open) return;
    const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext('2d'), t = ms / 1000; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const cx = w * 0.72, cy = h * 0.52, R = Math.min(w, h) * 0.5, cols = [T.signal, T.pop2, T.edge, current.accent];
    for (let i = 0; i < 6; i++) {
      const r = R * (0.35 + i * 0.13), n = [16, 12, 10, 7, 16, 5][i], hits = [5, 7, 4, 3, 9, 2][i], col = cols[i % cols.length], rot = t * (0.05 + i * 0.018) * (i % 2 ? -1 : 1);
      g.strokeStyle = hexA(col, 0.18); g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
      for (let k = 0; k < n; k++) {
        const on = euclid(n, hits, 0)[k], a = rot + k / n * Math.PI * 2 - Math.PI / 2, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        const pulse = on ? 0.5 + 0.5 * Math.max(0, Math.sin(t * 2.2 - k * 0.7 + i)) : 0;
        g.fillStyle = hexA(col, on ? 0.35 + pulse * 0.6 : 0.2); const s = on ? 4 + pulse * 5 : 2;
        g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-s / 2, -s / 2, s, s); g.restore();
      }
    }
    const sweep = t * 0.6; g.strokeStyle = hexA(T.ink || '#fff', 0.25); g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(sweep) * R * 1.05, cy + Math.sin(sweep) * R * 1.05); g.stroke();
    titleRaf = requestAnimationFrame(frame);
  };
  if (!reduceMotion) titleRaf = requestAnimationFrame(frame); else frame(0);
}

// ---------------- pause menu (Menu button, Esc, or the ☰ button)
function openPause() {
  if (!$('title').hidden) return;
  partRecStop(true);
  const saved = projSavedAt ? 'Saved ' + ago(projSavedAt) : 'Not saved yet';
  openModal('<small class="mtag">Paused · ' + esc(saved) + '</small><h2>' + esc(project.name) + '</h2><div class="pmenu">'
    + [['resume', 'Resume', 'B'], ['save', 'Save now', ''], ['guides', 'Guides', ''], ['perform', 'Perform', isUnlocked('Perform') ? '' : '🔒 ' + unlockHint('Perform')], ['guide', 'Help', '?'], ['settings', 'Settings', ''], ['diag', 'Diagnostics', 'if something is wrong'], ['project', 'Project…', 'rename, copy, cards'], ['quit', 'Quit to title', '']]
      .map(([k, n, h]) => '<button class="pitem" data-p="' + k + '"><span>' + n + '</span>' + (h ? '<small>' + h + '</small>' : '') + '</button>').join('') + '</div>', 'pause');
  $('modal').querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => pauseAction(b.dataset.p)));
  if (!isUnlocked('Perform')) { const pb = $('modal').querySelector('[data-p="perform"]'); if (pb) pb.disabled = true; }
}
function pauseAction(k) {
  if (k === 'resume') return closeModal();
  if (k === 'save') { closeModal(); saveProject(false); return; }
  if (k === 'copy') { closeModal(); saveCopy(); return; }
  if (k === 'diag') { openDiagnostics(); modalBack = { kind: 'diag', fn: openPause }; return; }
  if (k === 'project') {
    openModal('<small class="mtag">Project</small><h2>' + esc(project.name) + '</h2><div class="pmenu">' + [['rename', 'Rename'], ['copy', 'Save a copy'], ['collection', 'Collection (sound cards)'], ['back', '‹ Back']].map(([kk, n]) => '<button class="pitem" data-p="' + kk + '"><span>' + n + '</span></button>').join('') + '</div>', 'pause');
    $('modal').querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => (b.dataset.p === 'back' ? openPause() : pauseAction(b.dataset.p))));
    const f = $('modal').querySelector('.pitem'); if (f) f.focus();
    modalBack = { kind: 'pause', fn: openPause };
    return;
  }
  if (k === 'rename') {
    openModal('<small class="mtag">Rename</small><h2>Project name</h2><input class="rname-in" id="renameIn" maxlength="28" value="' + esc(project.name) + '"><div class="mbtns"><button class="gen-btn" id="renameOk">Save name</button><button class="act alt" data-close>Cancel</button></div>');
    const i = $('renameIn'); i.focus(); i.select(); modalBack = { kind: 'pause', fn: () => pauseAction('project') };
    const ok = () => { project.name = i.value.trim() || project.name; closeModal(); saveProject(true); renderAll(); toast('Renamed to ' + project.name); };
    $('renameOk').onclick = ok; i.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
    return;
  }
  closeModal();
  if (k === 'guide') { showGuide(); modalBack = { kind: 'guide', fn: openPause }; }
  if (k === 'guides') { closeModal(); select('guides'); }
  else if (k === 'perform') performStart();
  else if (k === 'collection') select('collection');
  else if (k === 'settings') { showGuide('opts'); modalBack = { kind: 'guide', fn: openPause }; }
  else if (k === 'quit') openTitle();
}
