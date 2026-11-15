'use strict';
// Rig preview: the arpeggiator. One per synth track (Macro, Shape, Resonator, Modal, Orbit), saved with the track.
// Hold pads and it plays them one at a time, locked to the song's tempo. Whatever it plays is recorded into
// your part when Rec is on, because it plays through the same note path as your fingers.
const ARP_MODES = [['up', 'Up'], ['down', 'Down'], ['updown', 'Up-down'], ['random', 'Random'], ['order', 'As played'], ['chord', 'Chord']];
const ARP_RATES = [['1/4', 1], ['1/8', 0.5], ['1/8t', 1 / 3], ['1/16', 0.25], ['1/16t', 1 / 6], ['1/32', 0.125]];
const arp = { keys: new Map(), down: new Set(), i: 0, dir: 1, next: 0, timer: 0, out: new Set() };
const _noteOnRaw = noteOn, _noteOffRaw = noteOff;
function arpCfg(tr = currentTrack) {
  if (!tr || !PART_KINDS.has(tr.kind)) return null;
  if (!tr.st.arp) tr.st.arp = { on: false, mode: 'up', rate: '1/16', oct: 1, gate: 0.6, latch: false };
  return tr.st.arp;
}
const arpOn = () => { const c = arpCfg(); return !!(c && c.on) && (project.view === 'track' || project.view === 'dnb'); };
// every pad press goes through here: with the arp on, pads feed the arp instead of sounding directly
noteOn = async function (idx, vel = 0.8) { // eslint-disable-line no-func-assign
  if (!arpOn()) return _noteOnRaw(idx, vel);
  const c = arpCfg();
  if (c.latch && arp.down.size === 0) arpClearNotes(); // a fresh chord replaces the latched one
  arp.down.add(idx); arp.keys.set(idx, vel); setKeyDown(idx, true);
  await ensureAudio(); arpStart();
};
noteOff = function (idx) { // eslint-disable-line no-func-assign
  if (!arp.down.has(idx)) return _noteOffRaw(idx);
  arp.down.delete(idx);
  const c = arpCfg();
  if (!(c && c.on && c.latch)) { arp.keys.delete(idx); setKeyDown(idx, false); }
  if (!arp.keys.size) arpStop();
};
function arpClearNotes() { for (const k of arp.keys.keys()) setKeyDown(k, false); arp.keys.clear(); }
function arpStop() { clearInterval(arp.timer); arp.timer = 0; for (const o of arp.out) _noteOffRaw(o); arp.out.clear(); }
function arpReset() { arpStop(); arpClearNotes(); arp.down.clear(); }
function arpStepLen() { const c = arpCfg(); return 60 / clock.bpm * ((ARP_RATES.find((r) => r[0] === c.rate) || ARP_RATES[3])[1]); }
function arpStart() {
  if (arp.timer || !engine) return;
  const now = engine.ctx.currentTime, len = arpStepLen();
  // on the song's grid when it is playing, straight away when it is not
  arp.next = clock.playing ? clock.t0 + Math.ceil((now - clock.t0 + 0.005) / len) * len : now + 0.01;
  arp.i = 0; arp.dir = 1;
  arp.timer = setInterval(arpTick, 8); arpTick();
}
function arpSequence() {
  const c = arpCfg(), I = current, n = SCALES[state[I.key].scale.mode].length;
  let base = [...arp.keys.keys()];
  if (c.mode !== 'order') base.sort((a, b) => a - b);
  const seq = [];
  for (let o = 0; o < c.oct; o++) for (const k of base) seq.push(k + o * n);
  if (c.mode === 'down') seq.reverse();
  return seq;
}
function arpTick() {
  if (!engine || !arpOn() || !arp.keys.size) { arpStop(); return; }
  const c = arpCfg(), now = engine.ctx.currentTime, len = arpStepLen();
  while (arp.next < now + 0.03) {
    const seq = arpSequence(); if (!seq.length) break;
    let notes;
    if (c.mode === 'chord') notes = seq.slice(0, 8);
    else if (c.mode === 'random') notes = [seq[Math.floor(Math.random() * seq.length)]];
    else if (c.mode === 'updown') {
      if (seq.length === 1) notes = [seq[0]];
      else { if (arp.i >= seq.length - 1) arp.dir = -1; else if (arp.i <= 0) arp.dir = 1; notes = [seq[Math.max(0, Math.min(seq.length - 1, arp.i))]]; arp.i += arp.dir; }
    } else { notes = [seq[arp.i % seq.length]]; arp.i++; }
    const at = arp.next, delay = Math.max(0, (at - now) * 1000), gate = Math.max(0.03, len * c.gate);
    for (const k of notes) {
      const vel = arp.keys.get(k) ?? arp.keys.values().next().value ?? 0.8;
      setTimeout(() => { if (arp.out.has(k)) _noteOffRaw(k); arp.out.add(k); _noteOnRaw(k, vel); setTimeout(() => { if (arp.out.has(k)) { arp.out.delete(k); _noteOffRaw(k); if (arp.keys.has(k)) setKeyDown(k, true); } }, gate * 1000); }, delay);
    }
    arp.next += len;
  }
}
// ---------------- controls: an Arp switch with mode and rate chips beside the Play / Steps / Sound switch
function renderArp() {
  const box = $('arpSeg'); if (!box) return;
  if (arp.track !== currentTrack || project.view !== 'track' && project.view !== 'dnb') { if (arp.track && arp.track !== currentTrack) arpReset(); arp.track = currentTrack; }
  const c = project.view === 'track' ? arpCfg() : null;
  box.hidden = !c; if (!c) return;
  const sig = project.id + '|' + currentTrack.id + '|' + JSON.stringify(c); if (box.dataset.sig === sig) return; box.dataset.sig = sig;
  box.innerHTML = '<button class="arpbtn" id="arpBtn" aria-pressed="' + c.on + '" title="Arpeggiator: hold pads and it plays them in time">Arp</button>'
    + '<button class="arpchip" id="arpMode" aria-label="Arp mode"' + (c.on ? '' : ' disabled') + '>' + ARP_MODES.find((m) => m[0] === c.mode)[1] + '</button>'
    + '<button class="arpchip" id="arpRate" aria-label="Arp rate"' + (c.on ? '' : ' disabled') + '>' + c.rate + '</button>'
    + '<button class="arpchip" id="arpMore" aria-label="More arp settings"' + (c.on ? '' : ' disabled') + '>⋯</button>';
  $('arpBtn').addEventListener('click', () => { c.on = !c.on; if (!c.on) arpReset(); renderArp(); toast(c.on ? 'Arp on · hold pads and it plays them in time' : 'Arp off'); sfx(c.on ? 'select' : 'back'); });
  $('arpMode').addEventListener('click', () => { const i = ARP_MODES.findIndex((m) => m[0] === c.mode); c.mode = ARP_MODES[(i + 1) % ARP_MODES.length][0]; arp.i = 0; renderArp(); sfx('move'); });
  $('arpRate').addEventListener('click', () => { const i = ARP_RATES.findIndex((r) => r[0] === c.rate); c.rate = ARP_RATES[(i + 1) % ARP_RATES.length][0]; renderArp(); sfx('move'); });
  $('arpMore').addEventListener('click', openArpSettings);
}
function openArpSettings() {
  const c = arpCfg(); if (!c) return;
  const row = (k, label, val) => '<div class="ssrow"><span>' + label + '</span><button class="act alt" data-ap="' + k + '" data-d="-1" aria-label="' + label + ' down">−</button><b id="ap_' + k + '">' + val + '</b><button class="act alt" data-ap="' + k + '" data-d="1" aria-label="' + label + ' up">+</button></div>';
  const vals = () => ({ mode: ARP_MODES.find((m) => m[0] === c.mode)[1], rate: c.rate, oct: c.oct + (c.oct > 1 ? ' octaves' : ' octave'), gate: Math.round(c.gate * 100) + '%' });
  const v = vals();
  openModal('<small class="mtag">Arpeggiator · ' + esc(currentTrack.name) + '</small><h2>Arp</h2><div class="sslist">' + row('mode', 'Mode', v.mode) + row('rate', 'Rate', v.rate) + row('oct', 'Range', v.oct) + row('gate', 'Gate', v.gate)
    + '<div class="ssrow"><span>Latch <small>keep playing after you let go</small></span><button class="act alt" id="apLatch" aria-pressed="' + c.latch + '">' + (c.latch ? 'On' : 'Off') + '</button></div></div>'
    + '<p class="note">Hold two or three pads to hear it. With Rec on, what the arp plays goes into your part.</p><div class="mbtns"><button class="act" data-close>Done</button></div>', 'song');
  $('modal').querySelectorAll('[data-ap]').forEach((b) => b.addEventListener('click', () => {
    const d = +b.dataset.d, k = b.dataset.ap;
    if (k === 'mode') { const i = ARP_MODES.findIndex((m) => m[0] === c.mode); c.mode = ARP_MODES[(i + d + ARP_MODES.length) % ARP_MODES.length][0]; }
    if (k === 'rate') { const i = ARP_RATES.findIndex((r) => r[0] === c.rate); c.rate = ARP_RATES[(i + d + ARP_RATES.length) % ARP_RATES.length][0]; }
    if (k === 'oct') c.oct = Math.max(1, Math.min(3, c.oct + d));
    if (k === 'gate') c.gate = Math.max(0.1, Math.min(1, Math.round((c.gate + d * 0.1) * 10) / 10));
    const nv = vals(); for (const key in nv) { const e = $('ap_' + key); if (e) e.textContent = nv[key]; }
    renderArp();
  }));
  $('apLatch').addEventListener('click', (e) => { c.latch = !c.latch; e.currentTarget.setAttribute('aria-pressed', String(c.latch)); e.currentTarget.textContent = c.latch ? 'On' : 'Off'; if (!c.latch) { for (const k of [...arp.keys.keys()]) if (!arp.down.has(k)) { arp.keys.delete(k); setKeyDown(k, false); } if (!arp.keys.size) arpStop(); } renderArp(); });
  const f = $('modal').querySelector('[data-ap]'); if (f) f.focus();
}
