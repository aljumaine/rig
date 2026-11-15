'use strict';
// Rig preview: Diagnostics. Loaded first so it catches every error from every other file.
// Pause menu → Diagnostics, Settings → Diagnostics, or Ctrl+Shift+D. Shows errors, window size, audio,
// controller (live), storage and what Rig is doing, with Copy, Save and Test-sound buttons.
const RIG_BUILD = 'preview 59 · 2026-11-13';
// colour helpers and the tiny seeded RNG, here because files that load early need them
function hexRgb(hex) { const n = parseInt(hex.replace('#', '').slice(0, 6), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function hexA(hex, a) { if (!hex || hex[0] !== '#') return hex; const [r, g, b] = hexRgb(hex); return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')'; }
// tiny seeded RNG + seed maker, here because files that load early (play.js rebuilds kept looks) need them
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function freshSeed() { try { return crypto.getRandomValues(new Uint32Array(1))[0]; } catch (e) { return (Math.random() * 4294967296) >>> 0; } }

const diagErrors = [];
let diagWarned = false;
function diagPush(kind, msg, where) {
  diagErrors.push({ t: new Date().toLocaleTimeString(), kind, msg: String(msg).slice(0, 300), where: where || '' });
  if (diagErrors.length > 40) diagErrors.shift();
  if (!diagWarned) { diagWarned = true; setTimeout(() => { try { diagBadge(); } catch (e) {} }, 400); }
}
window.addEventListener('error', (e) => diagPush('error', e.message, (e.filename || '').split('/').pop() + ':' + (e.lineno || '') + ':' + (e.colno || '')));
window.addEventListener('unhandledrejection', (e) => diagPush('promise', e.reason && (e.reason.message || e.reason), e.reason && e.reason.stack ? String(e.reason.stack).split('\n')[1] : ''));
{ const ce = console.error.bind(console); console.error = (...a) => { try { diagPush('console', a.map((x) => (x && x.message) || x).join(' '), a[0] && a[0].stack ? String(a[0].stack).split('\n')[1] : ''); } catch (e) {} ce(...a); }; }
// a rolling frame-rate sampler so Diagnostics can report real FPS and the worst frame (a slowdown
// shows up here as a low FPS and a high worst-frame time, which tells a render stall from an audio one)
const _fps = { last: 0, times: [], worst: 0 };
(function fpsLoop(t) {
  requestAnimationFrame(fpsLoop);
  if (_fps.last) { const dt = t - _fps.last; _fps.times.push(dt); if (_fps.times.length > 90) _fps.times.shift(); if (dt > _fps.worst) _fps.worst = dt; }
  _fps.last = t;
})(0);
setInterval(() => { _fps.worst = Math.max(0, _fps.worst * 0.6); }, 2000); // let the worst-frame mark decay
function fpsNow() {
  const t = _fps.times; if (t.length < 5) return 'warming up';
  const avg = t.reduce((a, b) => a + b, 0) / t.length, sorted = [...t].sort((a, b) => a - b), p95 = sorted[Math.floor(sorted.length * 0.95)];
  return Math.round(1000 / avg) + ' fps (avg ' + avg.toFixed(1) + ' ms/frame · 95th ' + Math.round(p95) + ' ms · worst ' + Math.round(_fps.worst) + ' ms)';
}
// a small badge, once, when something has gone wrong
function diagBadge() {
  if (document.getElementById('diagBadge')) return;
  const b = document.createElement('button'); b.id = 'diagBadge'; b.className = 'diagbadge'; b.textContent = '⚠ Something went wrong · open Diagnostics';
  b.addEventListener('click', () => { b.remove(); openDiagnostics(); });
  document.body.appendChild(b); setTimeout(() => b.remove(), 12000);
}
function diagSafe(f) { try { return f(); } catch (e) { return 'unavailable (' + e.name + ')'; } }
function diagInfo() {
  const gp = diagSafe(() => [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(Boolean));
  const pads = Array.isArray(gp) ? (gp.length ? gp.map((p) => p.id.slice(0, 60) + ' · ' + (p.mapping || 'non-standard') + ' · ' + p.buttons.length + ' buttons') : ['none detected — press any button on the controller']) : [gp];
  const E = typeof engine !== 'undefined' ? engine : null;
  return {
    Build: RIG_BUILD,
    Window: innerWidth + ' × ' + innerHeight + ' · pixel ratio ' + (window.devicePixelRatio || 1) + ' · ' + (matchMedia('(pointer: fine)').matches ? 'mouse' : 'touch') + ' · touch points ' + (navigator.maxTouchPoints || 0) + (window.top !== window ? ' · inside a frame' : '') + (location.protocol === 'file:' ? ' · Windows app' : ''),
    Browser: navigator.userAgent.replace(/\s*\(KHTML, like Gecko\)/, '').slice(0, 150),
    Audio: E ? E.ctx.state + ' · ' + E.ctx.sampleRate + ' Hz · latency ' + Math.round(((E.ctx.baseLatency || 0) + (E.ctx.outputLatency || 0)) * 1000) + ' ms' : 'not started yet (play a pad to start it)',
    'Frame rate': diagSafe(() => fpsNow()) + (typeof synthMem !== 'undefined' ? ' · sounds ' + ['break', 'choir', 'glass', 'crate', 'ambient', 'dream', 'hideout'].filter((n) => synthMem[n]).length + '/7 warm' + (typeof _workerDead !== 'undefined' && _workerDead ? ' · worker OFF (building on main thread)' : '') : ''),
    Controller: pads.join(' | '),
    Storage: 'local ' + diagSafe(() => { localStorage.setItem('rig-diag', '1'); localStorage.removeItem('rig-diag'); return 'ok'; }) + ' · saved songs ' + diagSafe(() => (window.indexedDB ? 'ok' : 'missing')) + ' · files ' + (typeof downloadsP !== 'undefined' ? 'ready' : 'n/a'),
    Now: diagSafe(() => 'screen ' + project.view + (currentTrack ? ' · track ' + currentTrack.name + ' (' + currentTrack.kind + ')' : '') + ' · song "' + project.name + '" · ' + project.tracks.length + ' tracks · ' + (clock.playing ? 'playing' : 'stopped') + ' · ' + clock.bpm + ' BPM' + (document.getElementById('adv') && !document.getElementById('adv').hidden ? ' · Adventure open' : '') + (!document.getElementById('title').hidden ? ' · title open' : '')),
    Errors: diagErrors.length ? diagErrors.length + ' since loading' : 'none'
  };
}
function diagReport() {
  const i = diagInfo();
  return 'Rig diagnostics\n' + Object.entries(i).map(([k, v]) => k + ': ' + v).join('\n')
    + (diagErrors.length ? '\n\nErrors (latest last):\n' + diagErrors.map((e) => e.t + ' [' + e.kind + '] ' + e.msg + (e.where ? '  @ ' + e.where : '')).join('\n') : '');
}
let diagTimer = 0;
function openDiagnostics() {
  const bd = document.getElementById('diagBadge'); if (bd) bd.remove();
  const i = diagInfo();
  openModal('<small class="mtag">Diagnostics</small><h2>Is everything working?</h2>'
    + '<div class="diaglist">' + Object.entries(i).map(([k, v]) => '<div class="drow"><b>' + k + '</b><span' + (k === 'Controller' ? ' id="diagPad"' : '') + '>' + esc(String(v)) + '</span></div>').join('')
    + '<div class="drow"><b>Buttons</b><span id="diagBtns" class="dbtns">Press buttons or move the sticks to see them light up here.</span></div></div>'
    + (diagErrors.length ? '<h3>Errors</h3><ol class="derrs">' + diagErrors.slice(-12).map((e) => '<li><em>' + e.t + '</em> ' + esc(e.msg) + (e.where ? ' <small>' + esc(e.where) + '</small>' : '') + '</li>').join('') + '</ol>' : '<p class="note">No errors since Rig loaded.</p>')
    + '<textarea id="diagText" class="diagtext" readonly aria-label="Report to copy">' + esc(diagReport()) + '</textarea>'
    + '<div class="mbtns"><button class="act" id="diagCopy">Copy report</button><button class="act alt" id="diagSave">Save as file</button><button class="act alt" id="diagBeep">Test sound</button><button class="act alt" data-close>Close</button></div>', 'diag');
  $('diagCopy').addEventListener('click', async () => {
    const t = $('diagText'); t.value = diagReport();
    try { await navigator.clipboard.writeText(t.value); toast('Report copied · paste it to Claude'); }
    catch (e) { t.focus(); t.select(); try { document.execCommand('copy'); toast('Report copied · paste it to Claude'); } catch (e2) { toast('Copy is blocked here · the text is selected, press Ctrl+C'); } }
  });
  $('diagSave').addEventListener('click', async () => {
    const dl = typeof downloadsP !== 'undefined' ? await downloadsP : null;
    if (!dl) return toast('Saving files is not available here · use Copy instead');
    try { await dl.save({ filename: 'rig-diagnostics.txt', data: new Blob([diagReport()], { type: 'text/plain' }), mimeType: 'text/plain' }); } catch (e) { toast('Could not save: ' + e.message); }
  });
  $('diagBeep').addEventListener('click', async () => {
    try { await ensureAudio(); const c = engine.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.value = 660; g.gain.setValueAtTime(0.25, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.5); o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + 0.5); toast('You should hear a beep · audio ' + c.state); }
    catch (e) { toast('Sound failed: ' + e.message); diagPush('test', e.message); }
  });
  // live controller read-out
  clearInterval(diagTimer);
  diagTimer = setInterval(() => {
    const b = $('diagBtns'); if (!b || $('modal').hidden) { clearInterval(diagTimer); return; }
    const gp = diagSafe(() => [...navigator.getGamepads()].find(Boolean));
    if (!gp || typeof gp === 'string') { b.textContent = typeof gp === 'string' ? 'Controller ' + gp : 'No controller seen yet. Press any button on it.'; return; }
    const names = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '↑', '↓', '←', '→'];
    b.innerHTML = gp.buttons.slice(0, 16).map((x, k) => '<i class="' + (x.pressed ? 'on' : '') + '">' + (names[k] || k) + '</i>').join('') + '<em>L ' + gp.axes.slice(0, 2).map((v) => v.toFixed(2)).join(', ') + ' · R ' + gp.axes.slice(2, 4).map((v) => v.toFixed(2)).join(', ') + '</em>';
    const pd = $('diagPad'); if (pd) pd.textContent = gp.id.slice(0, 60) + ' · ' + (gp.mapping || 'non-standard');
  }, 120);
  const f = $('diagCopy'); if (f) f.focus();
}
document.addEventListener('keydown', (e) => { if (e.ctrlKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) { e.preventDefault(); openDiagnostics(); } }, true);
