'use strict';
// Rig preview: hero
// ================================================================ hero picture and particles
const canvas = $('heroCanvas'), g2 = canvas.getContext('2d');
let dpr = 1, cw = 0, ch = 0, levelS = 0, levelV = 0, ghosts = [];
function resize() {
  dpr = window.devicePixelRatio || 1;
  const r = canvas.getBoundingClientRect(); cw = r.width; ch = r.height;
  canvas.width = Math.max(1, Math.round(cw * dpr)); canvas.height = Math.max(1, Math.round(ch * dpr));
}
new ResizeObserver(resize).observe(canvas);
resize();
const timeBuf = new Float32Array(2048), freqBuf = new Uint8Array(1024);
const MAXP = reduceMotion ? 80 : 700;
const parts = [];
function spawn(x, y, vx, vy, life, size, col) {
  if (parts.length >= MAXP) parts.shift();
  parts.push({ x, y, vx, vy, life, max: life, size, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.3, col });
}
function resetParticles() { parts.length = 0; ghosts = []; caps.fill(0); }
function burst(x, y, n, speed, col) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, sp = speed * (0.3 + Math.random()); spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp - speed * 0.3, 40 + Math.random() * 40, 2 + Math.random() * 5, col); } }
function burstCenter(n) { burst(cw / 2, ch / 2, reduceMotion ? Math.min(n, 10) : n, 6, Math.random() < 0.5 ? current.accent : T.signal); }
function stepParticles() {
  g2.save(); g2.globalCompositeOperation = T.blend;
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.x += p.vx; p.y += p.vy; p.vx *= 0.96; p.vy = p.vy * 0.96 + 0.05; p.rot += p.vr; p.life--;
    if (p.life <= 0) { parts.splice(i, 1); continue; }
    const a = p.life / p.max, s = p.size * (0.4 + 0.6 * a);
    g2.globalAlpha = a; g2.fillStyle = p.col;
    g2.setTransform(dpr, 0, 0, dpr, p.x * dpr, p.y * dpr); g2.rotate(p.rot);
    g2.beginPath(); g2.moveTo(0, -s * 1.6); g2.lineTo(s * 0.6, 0); g2.lineTo(0, s * 1.6); g2.lineTo(-s * 0.6, 0); g2.closePath(); g2.fill();
  }
  g2.restore(); g2.setTransform(dpr, 0, 0, dpr, 0, 0); g2.globalAlpha = 1;
}
const GRAINS = reduceMotion ? 900 : 2600;
const gx = new Float32Array(GRAINS), gy = new Float32Array(GRAINS);
for (let i = 0; i < GRAINS; i++) { gx[i] = Math.random(); gy[i] = Math.random(); }
let plateEnergy = 1;
function plateKick(e) { plateEnergy = Math.max(plateEnergy, e); }
function stepSand(P, X0, Y0, W, H, acc) {
  const n = 1 + Math.round(P.geometry * 5), m = n + 1 + Math.round(P.position * 4), PI = Math.PI;
  const shake = 0.0012 + 0.02 * plateEnergy + 0.006 * levelV;
  g2.save(); g2.globalCompositeOperation = T.blend;
  const c1 = hexA(acc, 0.9), c2 = hexA(T.ink, T.light ? 0.5 : 0.75);
  for (let i = 0; i < GRAINS; i++) {
    g2.fillStyle = i % 5 ? c1 : c2;
    const x = gx[i], y = gy[i];
    const cnx = Math.cos(n * PI * x), cmy = Math.cos(m * PI * y), cmx = Math.cos(m * PI * x), cny = Math.cos(n * PI * y);
    const f = cnx * cmy - cmx * cny;
    const fx = -n * PI * Math.sin(n * PI * x) * cmy + m * PI * Math.sin(m * PI * x) * cny;
    const fy = -m * PI * cnx * Math.sin(m * PI * y) + n * PI * cmx * Math.sin(n * PI * y);
    let dx = -2 * f * fx * 0.00012, dy = -2 * f * fy * 0.00012;
    const L = Math.hypot(dx, dy); if (L > 0.008) { dx *= 0.008 / L; dy *= 0.008 / L; }
    let nx = x + dx + (Math.random() - 0.5) * shake, ny = y + dy + (Math.random() - 0.5) * shake;
    if (nx < 0 || nx > 1 || ny < 0 || ny > 1) { nx = Math.random(); ny = Math.random(); }
    gx[i] = nx; gy[i] = ny;
    g2.fillRect(X0 + nx * W - 1, Y0 + ny * H - 1, 2, 2);
  }
  g2.restore();
  plateEnergy *= 0.94;
}
const caps = new Float32Array(64);
const STARS = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), p: Math.random() * 6.28, s: Math.random() < 0.15 ? 2.2 : 1.2 }));
function noteHook(idx, vel) {
  const acc = current.accent;
  plateKick(0.6 + vel * 0.6);
  if (!cw) return;
  if (current.hero === 'strings') {
    const P = params(current), top = 84, bottom = ch - 38, s = idx % 6;
    const y = top + 10 + s * ((bottom - top - 20) / 5), x = 24 + ((P.position - 0.02) / 0.48) * (cw - 48) * 0.5;
    burst(x, y, 26 + vel * 20, 5, acc); burst(x, y, 8, 3, T.ink);
  } else if (current.hero === 'scope' || current.hero === 'aurora') burst(cw * (0.2 + 0.6 * (idx % 16) / 15), ch / 2, 18 + vel * 18, 5, acc);
  else if (current.hero === 'spectrum') burst(cw * (0.1 + 0.8 * Math.random()), ch - 40, 20, 6, acc);
  else if (current.hero === 'plate') burst(cw / 2, ch / 2 + 6, 14, 4, T.ink);
  else if (current.hero === 'orbit') orbitHit(idx, vel);
}
function backdrop(w, h, t) {
  g2.save(); g2.strokeStyle = T.guide; g2.lineWidth = 1; g2.globalAlpha = 0.5;
  const off = (t * 12) % 40;
  for (let x = -h; x < w + h; x += 40) { g2.beginPath(); g2.moveTo(x + off, h); g2.lineTo(x + off + h * 0.25, 0); g2.stroke(); }
  g2.restore();
}
function centerText(txt, sub, w, h) {
  g2.textAlign = 'center'; g2.fillStyle = hexA(T.ink, 0.85); g2.font = 'italic 400 40px "Instrument Serif", Georgia, serif';
  g2.fillText(txt, w / 2, h / 2 + 4); g2.font = '500 14px "Instrument Sans", system-ui, sans-serif'; g2.fillStyle = T.muted; g2.fillText(sub, w / 2, h / 2 + 28); g2.textAlign = 'left';
}
let lastCountText = '';
function setCount(html) { if (html !== lastCountText) { lastCountText = html; $('heroCount').innerHTML = html; } }

function drawAurora(P, acc, w, h, t, top, bottom) {
  const now = engine ? engine.ctx.currentTime : 0;
  g2.save(); g2.globalCompositeOperation = T.blend;
  for (const s of STARS) { const a = 0.15 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.3 + s.p)); g2.fillStyle = hexA(T.ink, T.light ? a * 0.4 : a); g2.fillRect(s.x * w, s.y * h * 0.7, s.s, s.s); }
  const energy = scene.on ? 0.45 + levelV * 0.7 : 0.18;
  const cols = [acc, T.pop2, T.signal];
  for (let r = 0; r < 3; r++) {
    const base = h * (0.42 + 0.11 * r), amp = h * (0.07 + 0.03 * r) * (0.5 + energy), band = h * 0.22;
    const ys = []; for (let i = 0; i <= 80; i++) { const x = i / 80 * w; ys.push(base + Math.sin(x * 0.006 + t * (0.18 + r * 0.07) + r * 2) * amp + Math.sin(x * 0.017 - t * 0.31 + r) * amp * 0.4); }
    const gr = g2.createLinearGradient(0, base - amp - 10, 0, base + band);
    gr.addColorStop(0, hexA(cols[r], (T.light ? 0.28 : 0.4) * energy)); gr.addColorStop(1, hexA(cols[r], 0));
    g2.fillStyle = gr; g2.beginPath(); ys.forEach((y, i) => (i ? g2.lineTo(i / 80 * w, y) : g2.moveTo(0, y))); g2.lineTo(w, h); g2.lineTo(0, h); g2.closePath(); g2.fill();
    g2.strokeStyle = hexA(cols[r], 0.5 + 0.4 * energy); g2.lineWidth = r === 0 ? 2.5 : 1.5;
    g2.beginPath(); ys.forEach((y, i) => (i ? g2.lineTo(i / 80 * w, y) : g2.moveTo(0, y))); g2.stroke();
  }
  // grains from your samples rise as glowing motes: across = where in the sample, height = pitch
  let live = 0;
  for (let i = scene.motes.length - 1; i >= 0; i--) {
    const m = scene.motes[i], p = (now - m.t) / m.D;
    if (p > 1.4) { scene.motes.splice(i, 1); continue; }
    if (p < 0) continue;
    live++;
    const x = 24 + m.x * (w - 48), y = (top + bottom) / 2 - Math.log2(m.rate) * (bottom - top) * 0.35 - p * 26;
    const a = Math.max(0, Math.sin(Math.min(1, p) * Math.PI)), r = 2 + 5 * a;
    g2.fillStyle = hexA(m.rev ? T.signal : acc, (T.light ? 0.7 : 0.9) * a);
    g2.beginPath(); g2.moveTo(x, y - r * 1.6); g2.lineTo(x + r * 0.7, y); g2.lineTo(x, y + r * 1.6); g2.lineTo(x - r * 0.7, y); g2.fill();
    if (Math.random() < 0.04) spawn(x, y, (Math.random() - 0.5), -0.6 - Math.random(), 40, 1.5 + Math.random() * 2, acc);
  }
  for (let i = scene.ripples.length - 1; i >= 0; i--) {
    const rp = scene.ripples[i], p = (now - rp.t) / rp.life;
    if (p > 1) { scene.ripples.splice(i, 1); continue; }
    if (p < 0) continue;
    if (rp.kind === 'bell') {
      const x = rp.x * w, y = top + rp.y * (bottom - top), R = 8 + p * 90;
      g2.strokeStyle = hexA(T.ink, (1 - p) * 0.7); g2.lineWidth = 1.5;
      g2.beginPath(); g2.moveTo(x, y - R); g2.lineTo(x + R, y); g2.lineTo(x, y + R); g2.lineTo(x - R, y); g2.closePath(); g2.stroke();
    } else if (rp.kind === 'shift') {
      g2.fillStyle = hexA(T.signal, 0.25 * (1 - p)); g2.fillRect(0, h * (0.2 + 0.6 * p), w, 3);
    } else {
      const a = Math.sin(p * Math.PI) * 0.12; g2.fillStyle = hexA(acc, a); g2.fillRect(0, top, w, bottom - top);
    }
  }
  g2.restore();
  if (scene.on) { const el2 = Math.floor(now - scene.t0); const st = $('sceneTime'); if (st) st.textContent = Math.floor(el2 / 60) + ':' + pad2(el2 % 60); }
  setCount('<em>' + live + '</em> grains');
  if (!scene.on) { g2.save(); g2.translate(0, h * 0.18); centerText('Press Play', 'A drifting scene builds itself from drones, pads, bells and your samples', w, h); g2.restore(); }
}
function drawWave(P, acc, w, h, t, top, bottom) {
  const it = bank.chop, now = engine ? engine.ctx.currentTime : 0;
  if (!it || !chopSlices.length) { centerText('Load a sample', 'Or use the demo break to try it', w, h); setCount(''); return; }
  const x0 = 24, x1 = w - 24, W = x1 - x0, N = it.data.length, mid = (top + bottom) / 2 + 8, span = (bottom - top) / 2 - 6;
  const cols = Math.max(100, Math.min(900, Math.floor(W / 1.5))), pk = peaksOf(it, cols);
  const sx = (smp) => x0 + smp / N * W;
  chopSlices.forEach((sl, i) => {
    const a = sx(sl.a), b = sx(sl.b);
    g2.fillStyle = i === brush ? hexA(acc, T.light ? 0.16 : 0.2) : (i % 2 ? hexA(T.ink, T.light ? 0.04 : 0.035) : 'rgba(0,0,0,0)');
    g2.fillRect(a, top + 18, b - a, bottom - top - 18);
    g2.fillStyle = i === brush ? acc : T.muted; g2.font = 'italic condensed 700 14px "Instrument Sans", sans-serif';
    if (b - a > 16) g2.fillText(String(i + 1), a + 4, top + 32);
    g2.fillStyle = hexA(T.ink, 0.4); g2.fillRect(a, top + 18, 1.5, bottom - top - 18);
  });
  const active = [];
  for (let i = seq.hits.length - 1; i >= 0; i--) { const hi = seq.hits[i], p = (now - hi.t) / hi.real; if (p > 1.2) { seq.hits.splice(i, 1); continue; } if (p >= 0 && p <= 1) active.push([hi, p]); }
  const lit = new Set(active.map(([hi]) => hi.idx));
  const bw = W / cols;
  for (let c = 0; c < cols; c++) {
    const x = x0 + c * bw, smp = c / cols * N;
    let si = 0; while (si + 1 < chopSlices.length && chopSlices[si + 1].a <= smp) si++;
    g2.fillStyle = lit.has(si) ? acc : hexA(T.ink, T.light ? 0.55 : 0.65);
    const yTop = mid - pk.mx[c] * span, yBot = mid - pk.mn[c] * span;
    g2.fillRect(x, yTop, Math.max(1, bw - 0.4), Math.max(1, yBot - yTop));
  }
  for (const [hi, p] of active) {
    const sl = chopSlices[hi.idx]; if (!sl) continue;
    const a = sx(sl.a), b = sx(sl.b), x = hi.rev ? b - (b - a) * p : a + (b - a) * p;
    g2.fillStyle = hexA(acc, 0.22 * (1 - p)); g2.fillRect(a, top + 18, b - a, bottom - top - 18);
    g2.fillStyle = T.ink; g2.fillRect(x - 1, top + 18, 2, bottom - top - 18);
    if (Math.random() < 0.5) spawn(x, mid + (Math.random() - 0.5) * span, (Math.random() - 0.5) * 2, -1 - Math.random() * 2, 35, 2 + Math.random() * 2, acc);
  }
  const song = state.chop.song; let cur = null;
  if (seq.on && song) { for (let i = seq.marks.length - 1; i >= 0; i--) if (seq.marks[i].t <= now) { cur = seq.marks[i]; break; } }
  markPlayhead(cur ? cur.step : -1);
  if (song) {
    const bars = song.arr.length, yb = bottom + 6, bwid = W / bars;
    song.arr.forEach((b, i) => { g2.fillStyle = cur && cur.bar === i ? acc : (b.name === 'Drop' ? hexA(T.edge, 0.5) : hexA(T.ink, b.name === 'Full' ? 0.35 : 0.18)); g2.fillRect(x0 + i * bwid + 1, yb, bwid - 2, 4); });
    if (cur) { const bt = $('barText'), sc = $('secText'); if (bt) bt.textContent = 'bar ' + (cur.bar + 1) + ' / ' + bars; if (sc) sc.textContent = song.arr[cur.bar].name; }
    setCount(cur ? '<em>' + (cur.bar + 1) + '</em> / ' + bars : '<em>' + bars + '</em> bars');
  }
}

// one frame; a drawing error never stops the controller or the rest of the app
function draw(now) {
  requestAnimationFrame(draw);
  try { drawFrame(now); } catch (e) { if (!draw.warned) { draw.warned = true; console.error(e); } }
  frameTail(now / 1000); // controls + per-frame housekeeping, always, even when the hero canvas is hidden or not drawn
}
// Everything that must tick every frame regardless of the hero canvas. pollPad (the controller) runs first and
// on its own try/catch, so input can never be stopped by a later draw error — this is what keeps Xbox control alive.
function frameTail(t) {
  try { pollPad(); } catch (e) {}
  try {
    updateMeters();
    if (project.view === 'bloom') drawBloom(t);
    updateHomeMeters();
    gameFrame();
    drawPartLane();
    guideFrame();
    igFrame(performance.now());
    seqFrame();
    if (partRT.countUntil && performance.now() > partRT.countUntil) { partRT.countUntil = 0; renderPartBar(); }
    if (clock.playing) { const gp = $('gPos'); if (gp) gp.textContent = posText(); const mp = $('posBig'); if (mp) mp.textContent = posText(); }
  } catch (e) { if (!frameTail.warned) { frameTail.warned = true; console.error(e); } }
}
function drawFrame(now) {
  const I = current, P = params(I), acc = I.accent, w = cw, h = ch;
  g2.setTransform(dpr, 0, 0, dpr, 0, 0);
  g2.clearRect(0, 0, w, h);
  if (w < 60 || h < 60) return; // canvas not laid out yet — skip rather than draw with negative radii/rects
  let live = false, level = 0;
  if (engine) {
    const an = engine.buses[I.key].analyser;
    an.getFloatTimeDomainData(timeBuf); an.getByteFrequencyData(freqBuf);
    let sum = 0; for (let i = 0; i < timeBuf.length; i++) sum += timeBuf[i] * timeBuf[i];
    level = Math.sqrt(sum / timeBuf.length); live = level > 0.0005;
  }
  levelS += (Math.min(1, level * 6) - levelS) * 0.15;
  levelV += (Math.min(1, level * 25) - levelV) * 0.2;
  const t = now / 1000;
  const top = 64, bottom = h - 38, mid = (top + bottom) / 2, span = (bottom - top) / 2;
  if (I.kind !== 'tape') backdrop(w, h, t);

  if (I.hero === 'orbit') drawOrbitHero(P, acc, w, h, t, top, bottom, live);
  else if (I.hero === 'session') drawSession(w, h, t);
  else if (I.hero === 'aurora') drawAurora(P, acc, w, h, t, top, bottom);
  else if (I.hero === 'wave') drawWave(P, acc, w, h, t, top, bottom);
  else if (I.hero === 'scope') {
    let pts = [];
    if (live) {
      let start = 0; for (let i = 1; i < 1024; i++) if (timeBuf[i - 1] < 0 && timeBuf[i] >= 0) { start = i; break; }
      const n = 900; let mx = 1e-6; for (let i = 0; i < n; i++) mx = Math.max(mx, Math.abs(timeBuf[start + i]));
      for (let i = 0; i < n; i += 3) pts.push([24 + (i / n) * (w - 48), mid - (timeBuf[start + i] / mx) * span * 0.85]);
    } else {
      for (let i = 0; i <= 240; i++) { const x = i / 240, ph = x * Math.PI * 4 + t * 0.8; const y = Math.sin(ph) + P.morph * 0.5 * Math.sin(3 * ph + 0.6) + (1 - P.morph) * 0.35 * Math.sin(2 * ph) + P.timbre * 0.22 * Math.sin(5 * ph); pts.push([24 + x * (w - 48), mid - y * span * 0.45]); }
    }
    g2.fillStyle = T.guide; g2.fillRect(24, mid, w - 48, 1);
    ghosts.unshift(pts); ghosts = ghosts.slice(0, 4);
    for (let gi = ghosts.length - 1; gi >= 0; gi--) {
      const p = ghosts[gi], dx = gi * 6, dy = gi * 4;
      const path = () => { g2.beginPath(); p.forEach(([x, y], i) => (i ? g2.lineTo(x + dx, y + dy) : g2.moveTo(x + dx, y + dy))); };
      g2.lineJoin = 'round';
      if (gi === 0) {
        g2.strokeStyle = hexA(acc, 0.28); g2.lineWidth = 10; path(); g2.stroke();
        g2.strokeStyle = acc; g2.lineWidth = 4; path(); g2.stroke();
        g2.strokeStyle = T.light ? T.ink : '#ffffff'; g2.lineWidth = 1.5; path(); g2.stroke();
      } else { g2.strokeStyle = gi === 1 ? hexA(T.pop2, 0.35) : hexA(acc, 0.12); g2.lineWidth = 2; path(); g2.stroke(); }
    }
    const emit = live ? Math.round(levelS * 5) : (Math.random() < 0.15 ? 1 : 0);
    for (let e = 0; e < emit && pts.length; e++) { const p = pts[Math.floor(Math.random() * pts.length)]; spawn(p[0], p[1], (Math.random() - 0.5) * 2, -1 - Math.random() * 2.5, 50, 2 + Math.random() * 3, Math.random() < 0.3 ? T.ink : acc); }
  } else if (I.hero === 'spectrum') {
    const bars = 40, gap = 6, skew = 10, bw = (w - 48 - skew - gap * (bars - 1)) / bars, sr = engine ? engine.ctx.sampleRate : 48000;
    for (let b = 0; b < bars; b++) {
      let v;
      if (live) {
        const f0 = 60 * Math.pow(12000 / 60, b / bars), f1 = 60 * Math.pow(12000 / 60, (b + 1) / bars);
        const i0 = Math.floor(f0 / (sr / 2) * freqBuf.length), i1 = Math.max(i0 + 1, Math.floor(f1 / (sr / 2) * freqBuf.length));
        let m = 0; for (let i = i0; i < i1 && i < freqBuf.length; i++) m = Math.max(m, freqBuf[i]); v = m / 255;
      } else {
        const i = b + 1, c = 3.5 + (P.timbre ?? P.color ?? 0.5) * 12;
        v = Math.min(1, 0.12 * Math.exp(-i / 30) + 0.8 * Math.exp(-Math.pow((i - c) / 2.2, 2)) + 0.55 * Math.exp(-Math.pow((i - c * 2.6) / 3, 2)) + 0.32 * Math.exp(-Math.pow((i - c * 4.2) / 3.6, 2)));
        v *= 0.82 + 0.18 * Math.sin(t * 2 + b * 0.5);
      }
      const bh = Math.max(4, v * (bottom - top)), x = 24 + b * (bw + gap), k = skew * (bh / (bottom - top));
      const gr = g2.createLinearGradient(0, bottom, 0, bottom - bh); gr.addColorStop(0, hexA(T.pop2, T.light ? 0.9 : 0.6)); gr.addColorStop(1, acc);
      g2.fillStyle = gr;
      g2.beginPath(); g2.moveTo(x, bottom); g2.lineTo(x + bw, bottom); g2.lineTo(x + bw + k, bottom - bh); g2.lineTo(x + k, bottom - bh); g2.closePath(); g2.fill();
      g2.fillStyle = hexA(acc, 0.12); g2.fillRect(x, bottom + 3, bw, Math.min(26, bh * 0.25));
      const capY = bottom - bh;
      if (!caps[b] || capY < caps[b]) { if (caps[b] && caps[b] - capY > 14 && live) spawn(x + k + bw / 2, capY, (Math.random() - 0.5) * 2, -2 - Math.random() * 3, 40, 2 + Math.random() * 2.5, T.ink); caps[b] = capY; }
      else caps[b] = Math.min(bottom - 4, caps[b] + 0.9);
      g2.fillStyle = T.ink; g2.fillRect(x + skew * ((bottom - caps[b]) / (bottom - top)), caps[b] - 5, bw, 3);
    }
    g2.fillStyle = hexA(T.pop2, 0.5); g2.fillRect(24, bottom, w - 48, 2);
  } else if (I.hero === 'strings') {
    const top = 84, posX = 24 + ((P.position - 0.02) / 0.48) * (w - 48) * 0.5;
    g2.fillStyle = hexA(acc, 0.12); g2.beginPath(); g2.moveTo(posX - 16, top); g2.lineTo(posX + 4, top); g2.lineTo(posX + 16, bottom); g2.lineTo(posX - 4, bottom); g2.fill();
    g2.fillStyle = T.muted; g2.font = '600 12px "Instrument Sans", system-ui, sans-serif'; g2.fillText('PLUCK POINT', posX + 10, top - 4);
    const amp = live ? Math.max(0.05, levelV) : 0.16;
    for (let s = 0; s < 6; s++) {
      const y = top + 20 + s * ((bottom - top - 30) / 5), a = (30 - s * 4) * amp * (live ? Math.sin(t * (9 + s * 3.3) + s) : Math.sin(t * 1.5 + s));
      const path = () => { g2.beginPath(); for (let i = 0; i <= 120; i++) { const x = i / 120, shape = Math.sin(Math.PI * x) * (1 + 0.35 * Math.sin(Math.PI * (2 + s) * x)); const X = 24 + x * (w - 48), Y = y - a * shape; i ? g2.lineTo(X, Y) : g2.moveTo(X, Y); } };
      g2.strokeStyle = hexA(acc, 0.22); g2.lineWidth = 9; path(); g2.stroke();
      g2.strokeStyle = s % 2 ? acc : T.ink; g2.lineWidth = s < 2 ? 3 : 2.2; path(); g2.stroke();
      g2.fillStyle = T.muted; [24, w - 24].forEach((X) => { g2.beginPath(); g2.moveTo(X, y - 6); g2.lineTo(X + 5, y); g2.lineTo(X, y + 6); g2.lineTo(X - 5, y); g2.fill(); });
      if (live && Math.random() < levelV * 0.25) spawn(24 + Math.random() * (w - 48), y, (Math.random() - 0.5) * 1.5, -0.5 - Math.random() * 1.5, 45, 1.5 + Math.random() * 2, acc);
    }
  } else {
    const side = bottom - top - 4, X0 = 24, Y0 = top + 2, c = 18, PW = w - 48;
    { const gl = g2.createRadialGradient(w / 2, (top + bottom) / 2, 10, w / 2, (top + bottom) / 2, PW * 0.6); gl.addColorStop(0, hexA(acc, (T.light ? 0.08 : 0.14) + plateEnergy * 0.1)); gl.addColorStop(1, hexA(acc, 0)); g2.fillStyle = gl; g2.fillRect(X0, Y0, PW, side); }
    g2.save(); g2.strokeStyle = hexA(acc, 0.35 + plateEnergy * 0.4); g2.lineWidth = 2;
    g2.beginPath(); g2.moveTo(X0, Y0); g2.lineTo(X0 + PW - c, Y0); g2.lineTo(X0 + PW, Y0 + c); g2.lineTo(X0 + PW, Y0 + side); g2.lineTo(X0 + c, Y0 + side); g2.lineTo(X0, Y0 + side - c); g2.closePath(); g2.stroke();
    g2.fillStyle = T.light ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.35)'; g2.fill(); g2.restore();
    stepSand(P, X0 + 4, Y0 + 4, PW - 8, side - 8, acc);
    const n = 1 + Math.round(P.geometry * 5), m = n + 1 + Math.round(P.position * 4);
    g2.fillStyle = T.muted; g2.font = '600 12px "Instrument Sans", system-ui, sans-serif'; g2.fillText('MODE ' + n + ':' + m, X0 + PW - 70, Y0 + side - 10);
    if (live && Math.random() < levelV * 0.5) spawn(X0 + Math.random() * PW, Y0 + Math.random() * side, 0, -1 - Math.random(), 40, 2, T.ink);
  }
  stepParticles();
  if (I.kind !== 'chop' && I.kind !== 'tape') {
    const [kx, ky] = I.xy, nx = state[I.key].v[kx], ny = state[I.key].v[ky];
    const X = 12 + nx * (w - 24), Y = 12 + (1 - ny) * (h - 24);
    g2.strokeStyle = hexA(T.ink, 0.16); g2.lineWidth = 1;
    g2.beginPath(); g2.moveTo(X, 0); g2.lineTo(X, Y - 18); g2.moveTo(X, Y + 18); g2.lineTo(X, h); g2.moveTo(0, Y); g2.lineTo(X - 18, Y); g2.moveTo(X + 18, Y); g2.lineTo(w, Y); g2.stroke();
    g2.save(); g2.translate(X, Y); g2.rotate(Math.PI / 4 + (reduceMotion ? 0 : t * 0.6));
    g2.strokeStyle = T.ink; g2.lineWidth = 2.5; g2.strokeRect(-9, -9, 18, 18);
    g2.fillStyle = acc; g2.fillRect(-3.5, -3.5, 7, 7);
    g2.restore();
    const lab = knobDef(I, kx).label.toUpperCase() + ' ' + Math.round(nx * 100) + '  /  ' + knobDef(I, ky).label.toUpperCase() + ' ' + Math.round(ny * 100);
    g2.font = 'italic condensed 700 15px "Instrument Sans", sans-serif';
    const tw = g2.measureText(lab).width, lx = Math.min(w - tw - 22, X + 18), ly = Y < 90 ? Y + 34 : Y - 18;
    g2.fillStyle = T.light ? '#0d0d0d' : 'rgba(0,0,0,0.6)'; g2.beginPath(); g2.moveTo(lx - 6, ly - 15); g2.lineTo(lx + tw + 12, ly - 15); g2.lineTo(lx + tw + 6, ly + 5); g2.lineTo(lx - 12, ly + 5); g2.fill();
    g2.fillStyle = '#ffffff'; g2.fillText(lab, lx, ly);
  }
}

// Hero: XY pad for synths and Ambient; a tappable waveform for Chop
function setXY(nx, ny) {
  const I = current, [kx, ky] = I.xy;
  state[I.key].v[kx] = clamp01(nx); state[I.key].v[ky] = clamp01(ny);
  syncKnob(kx); syncKnob(ky);
  if (I.key === 'modal') renderFadersOnly();
  if (engine) engine.updateBus(I);
  if (I.kind === 'ambient') sceneUpdate();
  updateLabels();
}
heroEl.addEventListener('pointerdown', (e) => {
  if (current.kind === 'tape') return tapeGuard('session pointer', () => tapePointerDown(e));
  const r0 = heroEl.getBoundingClientRect();
  if (current.kind === 'chop') {
    if (!bank.chop || !chopSlices.length) return;
    const frac = (e.clientX - r0.left - 24) / (r0.width - 48), smp = clamp01(frac) * bank.chop.data.length;
    let si = 0; while (si + 1 < chopSlices.length && chopSlices[si + 1].a <= smp) si++;
    chopBrush(si); renderKeys();
    ensureAudio().then((E) => playSlice(E, si, E.ctx.currentTime + 0.005, { pitch: params(current).pitch, gate: 1, gain: 0.9 }));
    burst(e.clientX - r0.left, e.clientY - r0.top, 14, 4, current.accent);
    return;
  }
  heroEl.setPointerCapture(e.pointerId);
  let lastSpark = 0;
  const move = (ev) => {
    const r = heroEl.getBoundingClientRect();
    setXY((ev.clientX - r.left) / r.width, 1 - (ev.clientY - r.top) / r.height);
    const nw = performance.now(); if (nw - lastSpark > 40) { lastSpark = nw; spawn(ev.clientX - r.left, ev.clientY - r.top, (Math.random() - 0.5) * 3, -1 - Math.random() * 2, 30, 2.5, current.accent); }
    plateKick(0.3);
  };
  move(e);
  heroEl.onpointermove = move;
  heroEl.onpointerup = heroEl.onpointercancel = () => { heroEl.onpointermove = null; };
});


// ---------------- Orbit's picture: a small star system that answers each machine differently
//   Kick: the star swells and throws shockwave rings · Snare: a crown of sparks · Metal: glints across the sky
//   Perc: moons kicked round their orbits · Tone and Chord: satellites with light trails, one per chord note
const orbitFx = { waves: [], glints: [], moons: [], sats: [], swell: 0 };
function orbitHit(idx, vel) {
  const s = state.orbit, m = s.model, now = performance.now();
  if (m === 0) { orbitFx.swell = Math.min(1.6, orbitFx.swell + 0.9 * vel); orbitFx.waves.push({ t0: now, v: vel, w: 10 }); }
  else if (m === 1) { orbitFx.waves.push({ t0: now, v: vel, w: 3, spark: true }); orbitFx.swell += 0.3 * vel; }
  else if (m === 2) { for (let i = 0; i < 3 + Math.round(vel * 4); i++) orbitFx.glints.push({ x: Math.random(), y: Math.random() * 0.85, t0: now, s: 6 + Math.random() * 12 * vel }); }
  else if (m === 3) { orbitFx.moons.push({ a: Math.random() * 6.28, r: 0.45 + (idx % 5) * 0.11, sp: 2.5 + vel * 4, t0: now }); orbitFx.swell += 0.2; }
  else { const n = m === 5 ? (ORBIT_CHORDS[Math.min(7, Math.floor(s.v.shape * 7.99))] || [0]).length : 1; for (let i = 0; i < n; i++) orbitFx.sats.push({ a: (i / n) * 6.28 + Math.random() * 0.3, r: 0.5 + i * 0.13, t0: now, life: 1.2 + params(current).decay * 1.5 }); }
  orbitFx.waves = orbitFx.waves.slice(-14); orbitFx.glints = orbitFx.glints.slice(-60); orbitFx.moons = orbitFx.moons.slice(-12); orbitFx.sats = orbitFx.sats.slice(-24);
}
function drawOrbitHero(P, acc, w, h, t, top, bottom, live) {
  if (bottom - top < 24 || w < 60) return; // too small to draw (hidden or squeezed)
  const now = performance.now(), cx = w * 0.5, cy = (top + bottom) / 2 + 6, R0 = w * 0.38, tilt = Math.min(0.2 + P.shape * 0.3, ((bottom - top) * 0.5) / (R0 * 0.98)), m = state.orbit.model;
  g2.save(); g2.globalCompositeOperation = T.blend;
  // sky
  for (const s of STARS) { const a = 0.12 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.1 + s.p)); g2.fillStyle = hexA(T.ink, T.light ? a * 0.4 : a); g2.fillRect(s.x * w, top - 30 + s.y * (bottom - top + 40), s.s, s.s); }
  // orbit guides
  for (let k = 1; k <= 3; k++) { g2.strokeStyle = hexA(acc, 0.12 + 0.05 * k); g2.lineWidth = 1; g2.beginPath(); g2.ellipse(cx, cy, R0 * (0.32 + k * 0.22), R0 * (0.32 + k * 0.22) * tilt, 0, 0, Math.PI * 2); g2.stroke(); }
  // shockwaves and spark crowns
  orbitFx.waves = orbitFx.waves.filter((wv) => now - wv.t0 < 1400);
  for (const wv of orbitFx.waves) {
    const k = (now - wv.t0) / 1400, rr = R0 * (0.06 + k * 1.05), a = (1 - k) * (0.5 + wv.v * 0.5);
    if (wv.spark) { for (let i = 0; i < 28; i++) { const an = i / 28 * Math.PI * 2 + wv.t0, x = cx + Math.cos(an) * rr, y = cy + Math.sin(an) * rr * tilt; g2.fillStyle = hexA(i % 3 ? acc : T.ink, a); g2.fillRect(x - 1.5, y - 1.5, 3 + (1 - k) * 2, 3 + (1 - k) * 2); } }
    else { g2.strokeStyle = hexA(acc, a); g2.lineWidth = wv.w * (1 - k) + 1; g2.beginPath(); g2.ellipse(cx, cy, rr, rr * tilt, 0, 0, Math.PI * 2); g2.stroke(); }
  }
  // metal glints: four-point stars that flash and fade
  orbitFx.glints = orbitFx.glints.filter((gl) => now - gl.t0 < 700);
  for (const gl of orbitFx.glints) { const k = (now - gl.t0) / 700, s = gl.s * (1 - k * 0.6), x = gl.x * w, y = top + gl.y * (bottom - top); g2.fillStyle = hexA(k < 0.15 ? '#ffffff' : acc, 1 - k); g2.beginPath(); g2.moveTo(x, y - s); g2.lineTo(x + s * 0.18, y); g2.lineTo(x, y + s); g2.lineTo(x - s * 0.18, y); g2.closePath(); g2.moveTo(x - s, y); g2.lineTo(x, y + s * 0.18); g2.lineTo(x + s, y); g2.lineTo(x, y - s * 0.18); g2.closePath(); g2.fill(); }
  // perc moons and tone satellites, with trails
  const orbiters = [];
  orbitFx.moons = orbitFx.moons.filter((mo) => now - mo.t0 < 2600);
  for (const mo of orbitFx.moons) { const k = (now - mo.t0) / 1000, sp = mo.sp * Math.exp(-k * 1.2); mo.a += sp * 0.016; orbiters.push([mo.a, mo.r, 1 - k / 2.6, 6, 6]); }
  orbitFx.sats = orbitFx.sats.filter((sa) => (now - sa.t0) / 1000 < sa.life);
  for (const sa of orbitFx.sats) { const k = (now - sa.t0) / 1000; sa.a += 0.035; orbiters.push([sa.a, sa.r, 1 - k / sa.life, 4.5, 26]); }
  for (const [a, r, life, size, tail] of orbiters) {
    for (let j = tail; j >= 0; j--) { const aa = a - j * 0.04, x = cx + Math.cos(aa) * R0 * r, y = cy + Math.sin(aa) * R0 * r * tilt; g2.fillStyle = hexA(j ? acc : '#ffffff', life * (1 - j / (tail + 1))); const s = size * (1 - j / (tail + 2)); g2.beginPath(); g2.arc(x, y, s, 0, Math.PI * 2); g2.fill(); }
  }
  // the star: swells with kicks and with what you hear
  orbitFx.swell *= 0.9;
  const R = (bottom - top) * (0.13 + 0.05 * levelV + 0.06 * orbitFx.swell) * (m === 0 ? 1.25 : 1);
  const cor = g2.createRadialGradient(cx, cy, R * 0.3, cx, cy, R * 3.4); cor.addColorStop(0, hexA(acc, 0.55 + 0.3 * levelV)); cor.addColorStop(1, hexA(acc, 0)); g2.fillStyle = cor; g2.beginPath(); g2.arc(cx, cy, R * 3.4, 0, Math.PI * 2); g2.fill();
  const core = g2.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R); core.addColorStop(0, '#ffffff'); core.addColorStop(0.55, acc); core.addColorStop(1, hexA(acc, 0.5)); g2.fillStyle = core; g2.beginPath(); g2.arc(cx, cy, R, 0, Math.PI * 2); g2.fill();
  g2.restore();
  // which machine, written small under the star
  g2.fillStyle = T.muted; g2.font = '600 12px "Instrument Sans", system-ui, sans-serif'; g2.textAlign = 'center';
  g2.fillText(['KICK · the star throws shockwaves', 'SNARE · a crown of sparks', 'METAL · glints across the sky', 'PERC · moons kicked round', 'TONE · a satellite and its trail', 'CHORD · one satellite per note'][m] || '', cx, bottom + 2); g2.textAlign = 'left';
  setCount('<em>' + (orbitFx.waves.length + orbitFx.glints.length + orbitFx.moons.length + orbitFx.sats.length) + '</em> in orbit');
}
