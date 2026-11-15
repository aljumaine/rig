'use strict';
// Rig preview: controls
// ================================================================ other controls
function stepPreset(d) {
  if (project.view === 'bloom') { const r = bloom.rings[bloom.sel]; if (r) { ringNudge(r, 'hits', d); renderScreen(); } return; }
  if (project.view === 'home') { homeSel = (homeSel + (d > 0 ? 1 : homeItems().length - 1)) % homeItems().length; renderScreen(); return; }
  if (project.view !== 'track') return;
  if (current.kind === 'tape') { const t = Math.max(0, tapePos() + d * beat() * 4); if (tape.playing) tapePlay(t); else tape.ph = t; return; }
  const I = current, n = I.presets.length, s = state[I.key];
  applyPreset(I, s.gen ? s.preset : (s.preset + d + n) % n);
  if (I.kind === 'chop') { recomputeSlices(); state.chop.song = genSong(1000 + state.chop.preset * 17); renderAll(); }
  if (I.kind === 'ambient') { if (scene.on) sceneRestart(); }
  flashPlate(); plateKick(0.8);
}
function stepOct(d) { if (project.view === 'bloom') { bloom.sel = (bloom.sel - d + bloom.rings.length) % Math.max(1, bloom.rings.length); renderScreen(); return; } if (project.view === 'home') return stepPreset(-d); if (project.view !== 'track') return; if (current.kind === 'tape') return zoom(d > 0 ? 1.5 : 1 / 1.5); if (current.kind === 'chop') return; const s = state[current.key].scale; s.oct = Math.max(0, Math.min(6, s.oct + d)); allOff(); renderKeys(); toast('Octave ' + s.oct); if (current.kind === 'ambient' && scene.on) retuneDrone(1); }
function stopEverything() { if (clock.playing) transportStop(); partRecStop(); partExampleStop(); if (dnb.looping || dnb.arranging) dnbStop(); allOff(); sceneStop(); songStop(); if (tape.rec) tapeRecStop(); if (tape.playing) tapeStop(); }
function primary() {
  if (project.view === 'dnb') return dnb.arranging ? dnbStop() : dnbLoop();
  if (project.view === 'home') { const it = homeItems()[homeSel] || homeItems()[0]; return goHome(it[2]); }
  if (project.view === 'add') { addTrack(addSel); return; }
  return playToggle(); // everywhere else A (with nothing highlighted) is the one Play button
}
$('presetPrev').addEventListener('click', () => stepPreset(-1));
$('presetNext').addEventListener('click', () => stepPreset(1));
$('octDown').addEventListener('click', () => stepOct(-1));
$('octUp').addEventListener('click', () => stepOct(1));
$('rootSel').addEventListener('change', (e) => { allOff(); setProjectKey(+e.target.value, project.key.mode); toast('Project key: ' + NOTE[project.key.root] + ' ' + project.key.mode); });
$('scaleSel').addEventListener('change', (e) => { allOff(); setProjectKey(project.key.root, e.target.value); toast('Project key: ' + NOTE[project.key.root] + ' ' + project.key.mode); });
$('genBtn').addEventListener('click', () => { ensureAudio(); generate(); });
$('mutateBtn').addEventListener('click', () => mutate());
$('fileAmbient').addEventListener('change', (e) => { if (e.target.files.length) addAmbientFiles(e.target.files); e.target.value = ''; });
$('fileTape').addEventListener('change', (e) => { if (e.target.files.length) importToTape(e.target.files); e.target.value = ''; });
$('fileChop').addEventListener('change', (e) => { if (e.target.files[0]) setChopFile(e.target.files[0]); e.target.value = ''; });
['dragover', 'drop'].forEach((ev) => document.addEventListener(ev, (e) => {
  if (!current.kind) return;
  e.preventDefault();
  if (ev === 'drop' && e.dataTransfer && e.dataTransfer.files.length) { if (current.kind === 'ambient') addAmbientFiles(e.dataTransfer.files); else if (current.kind === 'tape') importToTape(e.dataTransfer.files); else setChopFile(e.dataTransfer.files[0]); }
}));

const KEYMAP = {};
'zxcvbnm,./'.split('').forEach((c, i) => { KEYMAP[c] = i; });
"asdfghjkl;".split('').forEach((c, i) => { KEYMAP[c] = i + 6; });
window.addEventListener('keydown', (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'SELECT' || tag === 'INPUT') return;
  if (e.key.toLowerCase() === 'r') { recTrack(); return; }
  if (e.key === ' ' && (current.kind || project.view !== 'track') && tag !== 'BUTTON') { primary(); e.preventDefault(); return; }
  if (current.kind === 'tape' && (e.key === 'Delete' || e.key === 'Backspace')) { EDITS.remove(); e.preventDefault(); return; }
  if (current.kind === 'tape' && e.key.toLowerCase() === 'z' && (e.metaKey || e.ctrlKey)) return;
  const guidePads = project.view === 'dnb' && !!document.getElementById('gPads');
  if (project.view !== 'track' && !guidePads) return;
  const idx = KEYMAP[e.key.toLowerCase()];
  if (idx !== undefined) { noteOn(idx, e.shiftKey ? 1 : e.altKey ? 0.4 : 0.8); e.preventDefault(); }
});
window.addEventListener('keyup', (e) => { const idx = KEYMAP[e.key.toLowerCase()]; if (idx !== undefined) noteOff(idx); });
window.addEventListener('blur', allOff);
window.addEventListener('hashchange', () => { if ($('title').hidden) select(location.hash.slice(1)); });
window.addEventListener('keydown', (e) => { if (current.kind === 'tape' && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); } });
window.addEventListener('resize', () => { if (current.kind === 'chop' && state.chop.page === 0) renderPage(); });

// ================================================================ controller (Ally X in gamepad mode)
// Xbox-style menus everywhere: D-pad or left stick moves between everything on screen, A presses it,
// B goes back (hold B to stop everything). A on a knob, fader or dial grabs it: then the D-pad or stick
// changes it, and A or B lets go. The right stick adjusts whatever is highlighted without grabbing.
// LB / RB (screens), LT / RT (tracks), X, Y, View, Menu, L3 and R3 work as before.
// Standard mapping: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 View, 9 Menu, 10 L3, 11 R3, 12 up, 13 down, 14 left, 15 right.
let padPrev = [], padSeen = false, padGrab = null, aHeld = null, bDownAt = 0, bHoldDone = false, rsNext = 0, aDownAt = 0, aHoldDone = false;
const NAV = { dir: null, next: 0 };
const lb = { at: 0, used: false, next: 0 }, rb = { at: 0 };
function padDirD(gp) { const d = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed); return d(12) ? 'up' : d(13) ? 'down' : d(14) ? 'left' : d(15) ? 'right' : null; }
// the Shift panel shown while LB is held
function shiftHud(on) {
  let h = $('shiftHud');
  if (!on) { if (h) h.hidden = true; return; }
  if (!h) { h = el('div', 'shifthud'); h.id = 'shiftHud'; h.setAttribute('role', 'status'); document.body.appendChild(h); }
  const I = current, s = state[I.key], tr = project.view === 'track';
  const preset = tr ? (s.gen ? s.gen.name : (I.presets[s.preset] || {}).name || '') : project.view === 'bloom' ? 'ring hits' : '';
  const oct = tr && s.scale && I.kind !== 'chop' ? 'Octave ' + s.scale.oct : project.view === 'bloom' ? 'ring' : '—';
  h.innerHTML = '<span class="pad">LB</span><b>Shift</b>'
    + '<span><span class="pad">D-pad ←→</span>' + (tr ? 'Preset' : project.view === 'bloom' ? 'Hits' : 'Preset') + (preset ? ' <em>' + esc(preset) + '</em>' : '') + '</span>'
    + '<span><span class="pad">D-pad ↑↓</span>' + (project.view === 'bloom' ? 'Ring' : 'Octave') + ' <em>' + esc(oct) + '</em></span>'
    + '<span><span class="pad">L stick ←→</span>Tempo <em>' + clock.bpm + '</em></span>'
    + '<span><span class="pad">L stick ↑↓</span>Master <em>' + volDb(project.master) + ' dB</em></span>';
  h.hidden = false;
}
function padDir(gp) {
  const d = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
  if (d(12)) return 'up'; if (d(13)) return 'down'; if (d(14)) return 'left'; if (d(15)) return 'right';
  const x = gp.axes[0] || 0, y = gp.axes[1] || 0;
  if (Math.max(Math.abs(x), Math.abs(y)) < 0.55) return null;
  return Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up');
}
// one step on press, then auto-repeat while held (faster while adjusting something)
function dirTick(gp, dpadOnly) {
  const d = dpadOnly ? padDirD(gp) : padDir(gp), now = performance.now();
  if (!d) { NAV.dir = null; return null; }
  if (d !== NAV.dir) { NAV.dir = d; NAV.next = now + 380; return d; }
  if (now >= NAV.next) { NAV.next = now + (padGrab ? 70 : 120); return d; }
  return null;
}
function navRoot() {
  const av = $('adv'); if (av && !av.hidden) return av;
  const td = $('tdoors'); if (td && !td.hidden && !$('title').hidden) return td;
  if (!$('title').hidden) return $('title');
  if (!$('modal').hidden) return $('modal');
  const am = $('addMenu'); if (am && !am.hidden) return am;
  return $('app');
}
const isAdjustable = (e) => !!e && (e.getAttribute('role') === 'slider' || (e.tagName === 'INPUT' && e.type === 'range') || e.tagName === 'SELECT' || e.id === 'hero');
const focusedIn = (root) => { const a = document.activeElement; return a && a !== document.body && root.contains(a) && a.offsetParent !== null ? a : null; };
// where the highlight starts on each screen
function startFocus(root) {
  if (root !== $('app')) return focusables(root)[0] || null;
  if (project.view === 'track') { const gp = document.querySelector('#keys .key.root:not([disabled])') || document.querySelector('#keys .key:not([disabled])'); if (gp) return gp; }
  const sc = $('screen'); if (sc && !sc.hidden) { const g = sc.querySelector('.gpad.root, .hitem.on, .gcard, .tcard'); return g && g.offsetParent ? g : (focusables(sc)[0] || null); }
  if (project.view === 'mix') return document.querySelector('#strips .vfader');
  return null;
}
function padMove(dir) {
  const root = navRoot(); document.body.classList.add('padnav');
  if (!focusedIn(root)) { const f = startFocus(root) || focusables(root)[0]; if (f) { f.focus({ preventScroll: true }); f.scrollIntoView({ block: 'nearest', inline: 'nearest' }); sfx('move'); } return; }
  navFocus(dir, root);
}
function adjust(e, dx, dy) {
  if (e.id === 'hero') { const I = current, xy = I.xy, s = state[I.key]; if (xy) setXY(s.v[xy[0]] + dx * 0.04, s.v[xy[1]] + dy * 0.04); return; }
  const v = dy || dx; if (!v) return;
  if (e.tagName === 'INPUT') { v > 0 ? e.stepUp(3) : e.stepDown(3); e.dispatchEvent(new Event('input', { bubbles: true })); return; }
  if (e.tagName === 'SELECT') { const n = e.options.length; e.selectedIndex = (e.selectedIndex + (v > 0 ? 1 : -1) + n) % n; e.dispatchEvent(new Event('change', { bubbles: true })); return; }
  e.dispatchEvent(new KeyboardEvent('keydown', { key: v > 0 ? 'ArrowUp' : 'ArrowDown', bubbles: true }));
}
function grab(e) { padGrab = e; e.classList.add('grabbed'); sfx('select'); rumble(25, 0.2); toast('Adjusting · D-pad or stick to change, A or B when done'); }
function ungrab() { if (padGrab) { padGrab.classList.remove('grabbed'); padGrab = null; sfx('back'); } }
// B: back to the previous screen
const navStack = []; let navBacking = false;
const navKey = () => (project.view === 'track' ? (currentTrack && currentTrack.id) : project.view);
const _selectBase = select;
select = function (key) { // eslint-disable-line no-func-assign
  const before = navKey(), r = _selectBase(key), after = navKey();
  if (!navBacking && before && after !== before) { navStack.push(before); if (navStack.length > 30) navStack.shift(); }
  return r;
};
function goBack() {
  partRecStop(true);
  while (navStack.length) {
    const k = navStack.pop();
    if (k === navKey() || !(trackById(k) || SCREENS.includes(k) || k === 'mix')) continue;
    navBacking = true; try { select(k); } finally { navBacking = false; }
    sfx('back'); document.activeElement && document.activeElement.blur && document.activeElement.blur(); return true;
  }
  if (navKey() !== 'home') { navBacking = true; try { select('home'); } finally { navBacking = false; } sfx('back'); return true; }
  return false;
}
function anythingPlaying() { return clock.playing || scene.on || seq.on || tape.playing || tape.rec || partRT.rec || dnb.looping || dnb.arranging; }
const trig = { lt: 0, rt: 0, used: false };
let padVelNow = 0.8;
function pressFocused(el) {
  { const r = el.getBoundingClientRect(); fairyBurst(r.left + r.width / 2, r.top + r.height / 2, 12); }
  if (el.classList.contains('key') || el.classList.contains('gpad')) { aHeld = +(el.dataset.idx ?? el.dataset.gidx); ensureAudio(); if (padVelNow !== 0.8) trig.used = true; noteOn(aHeld, padVelNow); return; }
  if (isAdjustable(el)) return grab(el);
  sfx('select'); el.click();
}
// the left stick steers the fairy like a pointer; whatever is under it is highlighted, and A presses it
const stickPtr = { on: false, x: 0, y: 0, last: 0 };
const FOCUSABLE_SEL = 'button:not([disabled]), input, select, [role="slider"], [tabindex="0"]';
function stickPointer(gp, root) {
  const now = performance.now(), dt = Math.min(0.05, (now - (stickPtr.last || now)) / 1000); stickPtr.last = now;
  const x = gp.axes[0] || 0, y = gp.axes[1] || 0, m = Math.hypot(x, y);
  if (m < 0.18) return;
  if (!stickPtr.on) { stickPtr.on = true; stickPtr.x = fairy.x; stickPtr.y = fairy.y; }
  const mm = (m - 0.18) / 0.82, speed = 160 + 1250 * mm * mm;
  stickPtr.x = Math.max(4, Math.min(innerWidth - 4, stickPtr.x + (x / m) * speed * dt));
  stickPtr.y = Math.max(4, Math.min(innerHeight - 4, stickPtr.y + (y / m) * speed * dt));
  fairy.tx = stickPtr.x; fairy.ty = stickPtr.y; fairy.mouseAt = now; fairy.seen = true;
  document.body.classList.add('padnav');
  // near the top or bottom edge, scroll whatever can scroll
  const edge = 40, sc = root === $('app') ? document.scrollingElement : root;
  if (stickPtr.y > innerHeight - edge && y > 0.3) sc.scrollTop += speed * dt; else if (stickPtr.y < edge && y < -0.3) sc.scrollTop -= speed * dt;
  const hit = document.elementFromPoint(stickPtr.x, stickPtr.y), f = hit && hit.closest && hit.closest(FOCUSABLE_SEL);
  const a = document.activeElement;
  if (f && root.contains(f) && f !== a) { f.focus({ preventScroll: true }); sfx('move'); }
  else if (!f && a && a !== document.body && root.contains(a)) a.blur();
}
function pollPad() {
  const list = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null; for (const p of list) if (p && p.connected) { gp = p; break; }
  if (!gp) { if (padSeen) { padSeen = false; $('status').classList.remove('gp'); } return; }
  if (!padSeen) { padSeen = true; $('status').classList.add('gp'); toast('Controller ready'); }
  const down = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
  const press = (i) => down(i) && !padPrev[i];
  const release = (i) => !down(i) && padPrev[i];
  const done = () => { padPrev = gp.buttons.map((b) => b.pressed); };
  if (release(0) && aHeld !== null) { noteOff(aHeld); aHeld = null; }
  if (typeof stg !== 'undefined' && stg.on) { stgPoll(gp, press, down, release); return done(); }
  if (typeof sd !== 'undefined' && sd.on) { sdPoll(gp, press, down, release); return done(); }
  if (perf.on) {
    if (press(1) || press(9)) performStop();
    if (press(0)) primary(); if (press(2)) perfSceneToggle();
    if (press(4) && sceneReady()) { sceneMorph(0); sfx('tab'); } if (press(5) && sceneReady()) { sceneMorph(1); sfx('tab'); } if (press(3)) { genBloom(freshSeed()); if (!clock.playing) transportPlay(); renderPerform(); }
    performPad(gp); return done();
  }
  const root = navRoot(), overlay = root !== $('app');
  // holding something (a knob, fader, dial or the picture): D-pad and stick change it
  if (padGrab && (!padGrab.isConnected || padGrab.offsetParent === null || overlay)) { padGrab.classList.remove('grabbed'); padGrab = null; }
  if (padGrab) {
    const d = dirTick(gp); if (d) adjust(padGrab, d === 'left' ? -1 : d === 'right' ? 1 : 0, d === 'up' ? 1 : d === 'down' ? -1 : 0);
    if (padGrab.id === 'hero') { const ax = gp.axes[2] || 0, ay = gp.axes[3] || 0; if (Math.abs(ax) > 0.15 || Math.abs(ay) > 0.15) { const I = current, s = state[I.key]; setXY(s.v[I.xy[0]] + ax * 0.012, s.v[I.xy[1]] - ay * 0.012); } }
    if (press(0) || press(1)) ungrab();
    if (press(1)) bHoldDone = true; // this B only let go
    return done();
  }
  // LB is also Shift: tap = previous screen; hold + D-pad = presets (←→) and octave (↑↓); hold + left stick = tempo (←→) and master (↑↓)
  if (press(4)) { lb.at = performance.now(); lb.used = false; }
  if (down(4) && lb.at) {
    const now = performance.now();
    if (now - lb.at > 220) shiftHud(true);
    const dd = dirTick(gp, true);
    if (dd) { lb.used = true; if (dd === 'left' || dd === 'right') stepPreset(dd === 'left' ? -1 : 1); else stepOct(dd === 'up' ? 1 : -1); shiftHud(true); }
    const x = gp.axes[0] || 0, y = gp.axes[1] || 0;
    if ((Math.abs(x) > 0.5 || Math.abs(y) > 0.5) && now >= lb.next) {
      lb.used = true; lb.next = now + (Math.max(Math.abs(x), Math.abs(y)) > 0.9 ? 60 : 130);
      if (Math.abs(x) >= Math.abs(y)) setBpm(clock.bpm + Math.sign(x));
      else { project.master = Math.max(0, Math.min(1, project.master - Math.sign(y) * 0.02)); applyMix(); }
      shiftHud(true);
    }
    if (press(0) || press(1)) { lb.used = true; }
    return done();
  }
  if (release(4)) { shiftHud(false); if (!lb.used) { cycle(-1); blurNav(); } lb.at = 0; return done(); }
  const d = dirTick(gp, true); if (d) { stickPtr.on = false; padMove(d); } // D-pad: jump from item to item
  stickPointer(gp, root);                                                     // left stick: steer the fairy freely
  if (press(0)) { aDownAt = performance.now(); aHoldDone = false; const f = focusedIn(root); if (f) pressFocused(f); else if (stickPtr.on) { sfx('back'); } else if (!overlay) { if (current.kind || project.view !== 'track') primary(); else { aHeld = 0; if (padVelNow !== 0.8) trig.used = true; noteOn(0, padVelNow); } } }
  if (overlay) {
    if (press(1)) { const av = $('adv'); if (av && !av.hidden && $('modal').hidden) advBack(); else if (!$('title').hidden) titleBack(); else if (!$('modal').hidden) modalGoBack(); else closeAddMenu(); }
    if (press(9) && !$('modal').hidden) closeModal();
    return done();
  }
  // B: tap = back, hold = stop everything
  if (press(1)) { bDownAt = performance.now(); bHoldDone = false; }
  if (down(1) && bDownAt && !bHoldDone && performance.now() - bDownAt > 450) { bHoldDone = true; stopEverything(); toast('Stopped everything'); rumble(120, 0.6); sfx('back'); }
  if (release(1)) { if (!bHoldDone) { if (!goBack()) { if (anythingPlaying()) { stopEverything(); toast('Stopped · press B again for the menu'); } else openPause(); } } bDownAt = 0; bHoldDone = false; }
  // A: hold = play every track (universal). Guarded so it never fires while a pad note is sounding
  // (aHeld), and the overlay early-return above means activating a menu card won't trigger it.
  if (down(0) && aDownAt && !aHoldDone && aHeld === null && performance.now() - aDownAt > 480) { aHoldDone = true; ensureAudio(); if (!clock.playing && !scene.on && !seq.on && !tape.playing) { transportPlay(); toast('Playing all tracks'); sfx('tab'); rumble(100, 0.4); } }
  if (release(0)) { aDownAt = 0; aHoldDone = false; }
  if (press(9)) { openPause(); return done(); }
  if (press(5)) rb.at = performance.now();
  if (down(5) && rb.at && performance.now() - rb.at > 220) seqSetFill(true);
  if (release(5)) { if (!sqs.fill) { cycle(1); blurNav(); } seqSetFill(false); rb.at = 0; }
  const trigVal = (i) => (gp.buttons[i] ? gp.buttons[i].value || (gp.buttons[i].pressed ? 1 : 0) : 0);
  if (press(6)) { trig.lt = performance.now(); trig.used = false; } if (press(7)) { trig.rt = performance.now(); trig.used = false; }
  if (release(6)) { if (!trig.used && performance.now() - trig.lt < 380) { cycleTrack(-1); blurNav(); } trig.lt = 0; }
  if (release(7)) { if (!trig.used && performance.now() - trig.rt < 380) { cycleTrack(1); blurNav(); } trig.rt = 0; }
  padVelNow = 0.8; { const lt = trigVal(6), rt = trigVal(7); if (lt > 0.08 || rt > 0.08) { padVelNow = Math.max(0.25, Math.min(1, 0.8 - lt * 0.55 + rt * 0.3)); } }
  if (press(3)) { ensureAudio(); generate(); }
  if (press(2)) mutate();
  if (press(8)) recTrack();
  // the two stick-clicks are a pair on a track: R3 steps the view forward (Play → Steps → Sound), L3 steps it back
  if (press(10)) { if (project.view === 'track' && PART_KINDS.has(current.key)) toggleTrackView(-1); }
  if (press(11)) { if (project.view === 'track' && PART_KINDS.has(current.key)) toggleTrackView(1); else collectCurrent(); }
  // right stick: adjusts the highlighted knob, fader or dial; otherwise the picture, the tape view or the screen dials
  const f = focusedIn(root), rx = gp.axes[2] || 0, ry = gp.axes[3] || 0, now = performance.now();
  if (f && isAdjustable(f) && f.id !== 'hero') {
    if ((Math.abs(rx) > 0.45 || Math.abs(ry) > 0.45) && now >= rsNext) { rsNext = now + (Math.max(Math.abs(rx), Math.abs(ry)) > 0.85 ? 45 : 110); adjust(f, Math.abs(rx) > Math.abs(ry) ? Math.sign(rx) : 0, Math.abs(ry) >= Math.abs(rx) ? -Math.sign(ry) : 0); }
    return done();
  }
  if (SCREENS.includes(project.view)) { stickDials(gp); return done(); }
  if (current.kind === 'tape' && Math.abs(rx) > 0.2) tape.view.start = Math.max(0, tape.view.start + rx * 8 / tape.view.pps);
  else if (project.view === 'track' && (!current.kind || current.kind === 'ambient') && (Math.abs(rx) > 0.15 || Math.abs(ry) > 0.15)) { const I = current, [kx, ky] = I.xy, s = state[I.key]; setXY(s.v[kx] + rx * 0.012, s.v[ky] - ry * 0.012); }
  done();
}
// after LB / RB / LT / RT the highlight starts fresh on the new screen
function blurNav() { const a = document.activeElement; if (a && a !== document.body && a.closest && !a.closest('.switcher')) a.blur(); else if (a && a.blur) a.blur(); }
document.addEventListener('pointerdown', () => { document.body.classList.remove('padnav'); if (padGrab) { padGrab.classList.remove('grabbed'); padGrab = null; } }, true);

(() => {
  if (reduceMotion) return;
  const box = $('shards');
  for (let i = 0; i < 12; i++) {
    const s = el('div', 'shard'), z = 6 + Math.random() * 18;
    s.style.cssText = 'left:' + (Math.random() * 100).toFixed(1) + '%;width:' + z.toFixed(0) + 'px;height:' + (z * 1.8).toFixed(0) + 'px;animation-duration:' + (16 + Math.random() * 22).toFixed(1) + 's;animation-delay:-' + (Math.random() * 30).toFixed(1) + 's';
    box.appendChild(s);
  }
})();

// Test hooks
window.__rigTest = async (key, model, seconds = 2.5) => {
  const ctx = new OfflineAudioContext(2, Math.floor(48000 * seconds), 48000);
  const E = new Engine(ctx); await E.init();
  const I = byKey(key), P = params(I), B = E.buses[key];
  const f = midiFreq(noteMidi(I, 4));
  if (key === 'macro') macroVoice(E, B, f, 0.8, P, model, 0, null);
  else if (key === 'shape') shapeVoice(E, B, f, 0.8, P, model, 0, null);
  else if (key === 'resonator') resonatorVoice(E, B, f, 0.8, P, model, 0);
  else if (key === 'ambient') ambientVoice(E, B, f, 0.8, P, model, 0);
  else if (key === 'orbit') orbitVoice(E, B, f, 0.8, P, model, 0);
  else modalVoice(E, B, f, 0.8, P, 0);
  const buf = await ctx.startRendering();
  const d = buf.getChannelData(0); let peak = 0, sum = 0, nan = false;
  for (let i = 0; i < d.length; i++) { if (!isFinite(d[i])) nan = true; peak = Math.max(peak, Math.abs(d[i])); sum += d[i] * d[i]; }
  return { peak, rms: Math.sqrt(sum / d.length), nan, worklets: E.worklets };
};
window.__rig = {
  generate: (seed) => generate(current, seed), mutate: () => mutate(current), state, current: () => current.key, select, bank, scene, seq, look: (k) => applyLook(k, false),
  project, clock, bloom, bloomMidi, transportPlay, transportStop, addTrack, select, setBpm,
  meter: (key) => { if (!engine) return null; const an = (engine.tbus[key] || engine.buses[key]).analyser, b = new Float32Array(2048); an.getFloatTimeDomainData(b); let p = 0, s = 0; for (const v of b) { p = Math.max(p, Math.abs(v)); s += v * v; } return { peak: p, rms: Math.sqrt(s / b.length) }; },
  sceneStart, sceneStop, songStart, songStop, slices: () => chopSlices.length, tape, tapePlay, tapeStop, tapeRecord, EDITS, undo
};

// ---------------------------------------------------------------- start
setTimeout(() => { try { synthWarmAll(); } catch (e) {} }, 1200);
(async () => { try {
  await synthWarm('break'); // light (~90ms); the Chop demo needs it right away
  if (!bank.chop) loadDemoChop();
  if (!state.chop.song || !state.chop.song.tracks.some((t) => t.steps.some((x) => x >= 0))) state.chop.song = genSong(1000);
  await synthWarm('glass'); // light; seedTape needs it
  if (!tape.clips.length) { seedTape(); if (current && current.kind === 'tape') { tapeChanged(); renderAll(); } }
  // the ambient bank includes the heavy choir — warm it off-thread only; if that isn't possible
  // it loads lazily the first time an ambient track is opened, so the main thread never stalls here
  await synthWarm('ambient', false);
  if (synthMem.ambient && !bank.ambient.length) loadDemoAmbient();
} catch (e) { if (!state.chop.song) state.chop.song = genSong(1000); } })();
document.fonts && document.fonts.ready.then(() => { renderHistory(); });
applyLook(look, false);
fairyInit();
setInterval(() => { try { renderDuelBar(); } catch (e) {} }, 700);
$('brandBtn').addEventListener('click', () => openPause());
$('helpBtn').addEventListener('click', () => showGuide());
$('jamBtn').addEventListener('click', (e) => { e.stopPropagation(); jamToggle(); });
$('collectBtn').addEventListener('click', (e) => { e.stopPropagation(); collectCurrent(); });
['jamBtn', 'collectBtn'].forEach((id) => $(id).addEventListener('pointerdown', (e) => e.stopPropagation()));
$('dailyChip').addEventListener('click', () => finishDaily(false));
window.addEventListener('keydown', (e) => { if ((e.key === '?' || e.key === 'F1') && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); showGuide(); } });
$('gPlay').addEventListener('click', playToggle);
$('gRec').addEventListener('click', () => recTrack());
$('gBpm').addEventListener('click', openSongSettings);
$('tvSeg').querySelectorAll('[data-tv]').forEach((b) => b.addEventListener('click', () => setTrackView(b.dataset.tv)));
$('mPlay').addEventListener('click', playToggle);
$('bpmIn').addEventListener('change', (e) => setBpm(+e.target.value || clock.bpm));
$('bpmDown').addEventListener('click', () => setBpm(clock.bpm - 1));
$('bpmUp').addEventListener('click', () => setBpm(clock.bpm + 1));
$('metroBtn').addEventListener('click', (e) => { clock.metro = !clock.metro; e.currentTarget.setAttribute('aria-pressed', String(clock.metro)); });
setBpm(clock.bpm);
applyProjectKey();
select('home');
openTitle();
requestAnimationFrame(draw);

// keyboard: Esc pauses (or backs out of the title), arrows move through the title's menus
window.addEventListener('keydown', (e) => {
  { const av = $('adv'); if (av && !av.hidden && $('modal').hidden) { const d = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key]; if (d) { e.preventDefault(); navFocus(d, av); } if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); e.stopImmediatePropagation(); advBack(); } return; } }
  if (!$('title').hidden) {
    const d = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key];
    if (d && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); navFocus(d, $('title')); }
    if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); titleBack(); }
    return;
  }
  if (e.key === 'Escape' && $('modal').hidden && !perf.on && !e.defaultPrevented) { const m = $('addMenu'); if (m && !m.hidden) return; e.preventDefault(); e.stopImmediatePropagation(); openPause(); }
}, true);
