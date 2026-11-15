'use strict';
// Rig preview: the fairy cursor. A small light with fluttering wings that follows the mouse or your finger,
// and flies to whatever the controller has highlighted, so you always know where you are.
// It bursts into sparkles when you press something and circles a knob while you adjust it.
const FAIRY_COLORS = [['look', 'Look', null], ['cyan', 'Cyan', '#6ff3ff'], ['pink', 'Pink', '#ff8be2'], ['gold', 'Gold', '#ffd75e'], ['mint', 'Mint', '#7dffb3'], ['violet', 'Violet', '#b49bff'], ['rainbow', 'Rainbow', null]];
const fairy = { x: innerWidth / 2, y: innerHeight / 2, vx: 0, vy: 0, tx: innerWidth / 2, ty: innerHeight / 2, mouseAt: 0, seen: false, sparks: [], t: 0, last: 0, canvas: null, g: null, dpr: 1 };
function fairyColor(t) {
  const k = opts.fairyColor || 'look';
  if (k === 'rainbow') return 'hsl(' + ((t * 60) % 360).toFixed(0) + ', 100%, 70%)';
  const c = FAIRY_COLORS.find((x) => x[0] === k);
  return (c && c[2]) || (typeof T !== 'undefined' && T.signal) || '#c6ff00';
}
function fairyInit() {
  const c = document.createElement('canvas'); c.id = 'fairy'; c.setAttribute('aria-hidden', 'true'); document.body.appendChild(c);
  fairy.canvas = c; fairy.g = c.getContext('2d');
  const size = () => { fairy.dpr = Math.min(2, window.devicePixelRatio || 1); c.width = innerWidth * fairy.dpr; c.height = innerHeight * fairy.dpr; };
  size(); addEventListener('resize', size);
  addEventListener('pointermove', (e) => { if (typeof stickPtr !== 'undefined') stickPtr.on = false; fairy.tx = e.clientX; fairy.ty = e.clientY; fairy.mouseAt = performance.now(); fairy.seen = true; }, { passive: true });
  addEventListener('pointerdown', (e) => { fairy.tx = e.clientX; fairy.ty = e.clientY; fairy.mouseAt = performance.now(); if (!fairy.seen) { fairy.x = e.clientX; fairy.y = e.clientY; } fairy.seen = true; fairyBurst(e.clientX, e.clientY, 10); }, { passive: true, capture: true });
  fairyApply();
  requestAnimationFrame(fairyFrame);
}
function fairyApply() { document.body.classList.toggle('fairy-on', !!opts.fairy); if (fairy.canvas) fairy.canvas.hidden = !opts.fairy; }
function fairyBurst(x = fairy.x, y = fairy.y, n = 14) {
  if (!opts.fairy || reduceMotion) return;
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 3.2; fairy.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.6, life: 1, size: 1.2 + Math.random() * 2 }); }
}
// where the fairy wants to be: the pointer if it moved recently, otherwise the highlighted element
function fairyTarget(now) {
  const a = document.activeElement, padActive = document.body.classList.contains('padnav');
  if (typeof stickPtr !== 'undefined' && stickPtr.on && !(a && a.classList && a.classList.contains('grabbed'))) return [fairy.tx, fairy.ty];
  if (padActive && a && a !== document.body && a.getBoundingClientRect && (now - fairy.mouseAt > 400)) {
    const r = a.getBoundingClientRect();
    if (r.width && r.height) {
      const grabbed = a.classList.contains('grabbed');
      if (grabbed) { const ang = now / 260, rad = Math.max(r.width, r.height) * 0.55 + 10; return [r.left + r.width / 2 + Math.cos(ang) * rad, r.top + r.height / 2 + Math.sin(ang) * rad * 0.8]; }
      return [Math.min(innerWidth - 12, r.right - Math.min(14, r.width * 0.25)), Math.max(12, r.top + Math.min(10, r.height * 0.3))];
    }
  }
  return [fairy.tx, fairy.ty];
}
function fairyFrame(now) {
  requestAnimationFrame(fairyFrame);
  const g = fairy.g; if (!g) return;
  const dt = Math.min(0.05, (now - (fairy.last || now)) / 1000) || 0.016; fairy.last = now; fairy.t += dt;
  g.setTransform(fairy.dpr, 0, 0, fairy.dpr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);
  if (!opts.fairy || (!fairy.seen && !document.body.classList.contains('padnav'))) return;
  if (document.body.classList.contains('padnav')) fairy.seen = true;
  const [tx, ty] = fairyTarget(now), bob = reduceMotion ? 0 : Math.sin(fairy.t * 3.1) * 2.5;
  // a soft spring: quick, a little floaty
  const k = 70, d = 13;
  fairy.vx += ((tx - fairy.x) * k - fairy.vx * d) * dt; fairy.vy += ((ty + bob - fairy.y) * k - fairy.vy * d) * dt;
  fairy.x += fairy.vx * dt; fairy.y += fairy.vy * dt;
  const col = fairyColor(fairy.t), speed = Math.hypot(fairy.vx, fairy.vy);
  // trail
  if (!reduceMotion && Math.random() < 0.35 + Math.min(0.6, speed / 900)) fairy.sparks.push({ x: fairy.x + (Math.random() - 0.5) * 6, y: fairy.y + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 0.6, vy: 0.3 + Math.random() * 0.6, life: 1, size: 1.2 + Math.random() * 2.2 });
  g.globalCompositeOperation = (typeof T !== 'undefined' && T.light) ? 'source-over' : 'lighter';
  for (let i = fairy.sparks.length - 1; i >= 0; i--) {
    const s = fairy.sparks[i]; s.x += s.vx; s.y += s.vy; s.vy += 0.02; s.vx *= 0.97; s.life -= dt * 1.4;
    if (s.life <= 0) { fairy.sparks.splice(i, 1); continue; }
    g.globalAlpha = s.life * 0.9; g.fillStyle = col;
    const z = s.size * s.life; g.fillRect(s.x - z / 2, s.y - z / 2, z, z);
  }
  if (fairy.sparks.length > 180) fairy.sparks.splice(0, fairy.sparks.length - 180);
  g.globalAlpha = 1;
  // wings: two pairs of soft ellipses that flutter
  const flap = reduceMotion ? 0.6 : 0.45 + 0.55 * Math.abs(Math.sin(fairy.t * 22)), x = fairy.x, y = fairy.y;
  g.fillStyle = col; g.globalAlpha = 0.35;
  for (const sgn of [-1, 1]) {
    g.beginPath(); g.ellipse(x + sgn * 9 * flap, y - 6, 9 * flap + 1.5, 6, sgn * -0.6, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(x + sgn * 6 * flap, y + 4, 6 * flap + 1.5, 3.8, sgn * 0.5, 0, Math.PI * 2); g.fill();
  }
  // glow and core
  const pulse = 1 + (reduceMotion ? 0 : Math.sin(fairy.t * 5) * 0.12), R = 23 * pulse;
  const grd = g.createRadialGradient(x, y, 0, x, y, R);
  grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.18, col); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalAlpha = 0.95; g.fillStyle = grd; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 1; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, 3.4, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = 'source-over';
}
// Settings: on or off, and its colour
function fairySettingsHtml() {
  return '<h3>Fairy cursor</h3><div class="fcolors" role="group" aria-label="Fairy colour">' + FAIRY_COLORS.map(([k, n, c]) => '<button class="fc' + ((opts.fairyColor || 'look') === k ? ' on' : '') + '" data-fc="' + k + '" aria-pressed="' + ((opts.fairyColor || 'look') === k) + '" style="--fc:' + (c || (k === 'rainbow' ? 'conic-gradient(#ff8be2,#ffd75e,#7dffb3,#6ff3ff,#b49bff,#ff8be2)' : 'var(--signal)')) + '"><i></i>' + n + '</button>').join('') + '</div>';
}
function wireFairySettings(root) {
  root.querySelectorAll('[data-fc]').forEach((b) => b.addEventListener('click', () => {
    opts.fairyColor = b.dataset.fc; saveOpts();
    root.querySelectorAll('[data-fc]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
    const r = b.getBoundingClientRect(); fairyBurst(r.left + r.width / 2, r.top + r.height / 2, 20);
  }));
  root.querySelectorAll('[data-opt="fairy"]').forEach((c) => c.addEventListener('change', fairyApply));
}
