'use strict';
// Rig preview: the Guides hub. Song guides (Drum & bass for now) and one short, hands-on guide per instrument.
// An instrument guide runs as a rail on the real track screen, so you learn with the real controls,
// and each step checks what you actually did (notes played, knobs moved, a part recorded).

let igDone = lsGet('rig-guides-done', {});
const ig = { on: false, kind: null, trackId: null, step: 0, snap: null, notes: 0, clips: 0, sig: '', lastT: 0 };
const igTr = () => (ig.on ? trackById(ig.trackId) : null);
function igMoved(ids, amt = 0.04) { const t = igTr(); return !!(t && ig.snap) && ids.some((id) => Math.abs((t.st.v[id] ?? 0) - (ig.snap.v[id] ?? 0)) > amt); }
const GC = {
  notes: (n) => () => ig.notes >= n,
  knob: (...ids) => () => igMoved(ids),
  model: () => () => { const t = igTr(); return !!t && t.st.model !== ig.snap.model; },
  sound: () => () => { const t = igTr(); return !!t && (t.st.preset !== ig.snap.preset || t.st.model !== ig.snap.model || JSON.stringify(t.st.gen) !== JSON.stringify(ig.snap.gen)); },
  mode: (m) => () => { const t = igTr(); return !!t && t.st.mode === m; },
  part: (n) => () => partNotes(igTr()) >= n
};
// how-to lines name the real controls; checks are [label, test]
const IGUIDES = {
  macro: { blurb: 'One voice, eight ways to make a tone. Chords, pads and plucks.', steps: [
    { h: 'Meet Macro', p: 'Macro is one voice that can make a tone eight different ways (its models). Play a few pads to hear where it starts.', how: 'Tap the pads at the bottom, or keys Z to /. On the controller, A plays the root.', c: [['Play 8 notes', GC.notes(8)]] },
    { h: 'Pick a model', p: 'Each model is a different way of making sound: virtual analog, FM, formant voices, chords and more. Same notes, a new instrument.', how: 'Change the model in the left panel, or step through presets with ‹ › (D-pad left and right). Play after each change.', c: [['Change the sound', GC.sound()], ['Play 4 notes', GC.notes(4)]] },
    { h: 'Timbre and Morph', p: 'Two controls do most of the work. Timbre adds edge and brightness; Morph blends between two sides of the model.', how: 'Drag across the big picture: sideways is Timbre, up and down is Morph. Or turn the Timbre and Morph knobs.', c: [['Move Timbre', GC.knob('timbre')], ['Move Morph', GC.knob('morph')]] },
    { h: 'Pluck or pad', p: 'The Envelope page shapes each note over time. A fast attack and low sustain is a pluck. A slow attack and long release is a pad.', how: 'Open the Envelope page under the picture and turn Attack, Sustain or Release, then hold a pad to hear it.', c: [['Shape the envelope', GC.knob('attack', 'sustain', 'release')], ['Play 4 notes', GC.notes(4)]] },
    { h: 'Record four bars', p: 'Now keep it. Rec counts you in for one bar, then loops what you play on the project clock.', how: 'Set the loop to 4 bars, press Rec (View, or R) and play chords: hold two or three pads at once.', c: [['Record 8 notes', GC.part(8)]] }
  ] },
  shape: { blurb: 'Raw digital waves. Basses and leads with bite.', steps: [
    { h: 'Meet Shape', p: 'Shape plays raw digital waveforms: bright, buzzy and lo-fi. It is built for basses and leads.', how: 'Play some pads, or keys Z to /.', c: [['Play 6 notes', GC.notes(6)]] },
    { h: 'Pick a wave', p: 'Each model is a different waveform family, from saw swarms to vowels and FM.', how: 'Change the model in the left panel, or step presets with ‹ ›.', c: [['Change the sound', GC.sound()], ['Play 4 notes', GC.notes(4)]] },
    { h: 'One note at a time', p: 'Basses usually play one note at a time, sliding between them. Mono mode does that; Glide sets the slide.', how: 'Set the voice mode to Mono in the right panel, then turn Glide on the Envelope page and play two pads in a row.', c: [['Mono mode', GC.mode(1)], ['Turn Glide', GC.knob('glide')]] },
    { h: 'Add grit', p: 'Bits and Rate crush the sound like an old sampler. Timbre and Color change the wave itself.', how: 'Turn Bits or Rate, and drag the picture to move Timbre and Color.', c: [['Crush it (Bits or Rate)', GC.knob('bits', 'rate')], ['Move Timbre or Color', GC.knob('timbre', 'color')]] },
    { h: 'Record a bassline', p: 'Drop an octave (D-pad down or −), then record a simple line. Fewer notes usually sound better.', how: 'Press Rec (View, or R) and play a line that leaves gaps.', c: [['Record 6 notes', GC.part(6)]] }
  ] },
  resonator: { blurb: 'Strings, bars and bells that ring together.', steps: [
    { h: 'Meet Resonator', p: 'Resonator is a struck or plucked object: a string, a bar, a bell. Notes keep ringing into each other.', how: 'Play a few pads and let them ring.', c: [['Play 6 notes', GC.notes(6)]] },
    { h: 'What rings', p: 'The model picks the object: modal bars, sympathetic strings, inharmonic wire and more.', how: 'Change the model in the left panel, or step presets with ‹ ›.', c: [['Change the sound', GC.sound()]] },
    { h: 'Material', p: 'Structure changes the shape of the object. Damping sets how long it rings: low is a bell, high is a muted pluck.', how: 'Turn Structure and Damping on the Sound page, playing as you go.', c: [['Turn Structure', GC.knob('structure')], ['Turn Damping', GC.knob('damping')]] },
    { h: 'Strum a chord', p: 'With four voices, every note gets its own string, so chords ring out properly.', how: 'Set polyphony to 4 in the right panel, then press three pads together.', c: [['Polyphony 4', GC.mode(2)], ['Play 6 notes', GC.notes(6)]] },
    { h: 'Record an arpeggio', p: 'Play a chord one note at a time, up and down. Resonator makes that shimmer.', how: 'Press Rec (View, or R) and play the notes of a chord one by one.', c: [['Record 8 notes', GC.part(8)]] }
  ] },
  modal: { blurb: 'A physical model you bow, blow and strike.', steps: [
    { h: 'Meet Modal voice', p: 'Modal voice is an object you can bow, blow into and hit, all at once. It is slow and expressive.', how: 'Hold a pad for a second or two and listen to it swell.', c: [['Play 4 notes', GC.notes(4)]] },
    { h: 'Bow, breath, strike', p: 'Three exciters set it ringing. Bow is smooth, Blow is breathy, Strike is a mallet hit. Mix them.', how: 'On the Exciters page, turn Bow, Blow and Strike, holding a pad as you go.', c: [['Turn Bow', GC.knob('bow')], ['Turn Blow', GC.knob('blow')], ['Turn Strike', GC.knob('strike')]] },
    { h: 'The object', p: 'Geometry changes what is being played, from string to plate to bell. Damping sets how long it rings.', how: 'Drag the picture sideways for Geometry, or turn Geometry and Damping on the Resonator page.', c: [['Move Geometry', GC.knob('geometry')], ['Turn Damping', GC.knob('damping')]] },
    { h: 'Record a slow lead', p: 'Long notes suit this voice. Leave space between them.', how: 'Press Rec (View, or R) and play four long notes.', c: [['Record 4 notes', GC.part(4)]] }
  ] },
  orbit: { blurb: 'FM drums and tones: six machines, one set of controls.', steps: [
    { h: 'Meet Orbit', p: 'Orbit is a drum and tone machine. Each track runs one machine: Kick, Snare, Metal (hats and cymbals), Perc, Tone or Chord. Pads play it at different pitches.', how: 'Play a few pads, or keys Z to /.', c: [['Play 6 hits', GC.notes(6)]] },
    { h: 'Pick a machine', p: 'Every machine uses the same controls, so once you know one you know them all.', how: 'Pick a machine in the left panel, or step presets with ‹ › (hold LB and press the D-pad left or right).', c: [['Change the machine', GC.sound()], ['Play 4 hits', GC.notes(4)]] },
    { h: 'Decay and Sweep', p: 'Decay is how long a hit lasts. Sweep is how far the pitch drops at the start: a lot for a boomy kick, a little for a tight tom.', how: 'Turn Decay and Sweep on the Machine page, playing as you go.', c: [['Turn Decay', GC.knob('decay')], ['Turn Sweep', GC.knob('sweep')]] },
    { h: 'Color and Shape', p: 'Color and Shape change the character of each machine: brightness, body against noise, which chord, which metal.', how: 'Drag the picture: sideways is Color, up and down is Shape. Or turn the knobs.', c: [['Move Color', GC.knob('color')], ['Move Shape', GC.knob('shape')]] },
    { h: 'Punch it in', p: 'Punch adds a click and a louder first moment so a hit cuts through the mix. Drive on the Track page adds grit.', how: 'Turn Punch, then Drive on the Track page.', c: [['Turn Punch or Drive', GC.knob('punch', 'drive')]] },
    { h: 'Record a beat', p: 'Record a pattern for this machine. Add another Orbit track for each drum: one for kick, one for snare, one for hats.', how: 'Press Rec (View, or R) and tap a rhythm.', c: [['Record 8 hits', GC.part(8)]] }
  ] },
  flux: { blurb: 'A wavetable that will not sit still. Glass, organs, voices and bells in motion.', steps: [
    { h: 'Meet Flux', p: 'Flux holds two versions of every tone and is always somewhere between them. Even one held note slowly changes color.', how: 'Hold a pad for a few seconds and listen to it move.', c: [['Play 6 notes', GC.notes(6)]] },
    { h: 'Scan and Motion', p: 'Scan chooses where between the two tones you sit. Motion sweeps Scan for you; Rate sets how fast it breathes.', how: 'Drag across the big picture: sideways is Scan, up and down is Motion.', c: [['Move Scan or Motion', GC.knob('scan', 'motion')], ['Play 4 notes', GC.notes(4)]] },
    { h: 'Pick a bank', p: 'Each model is a different pair of tones: glass, organ drawbars, a voice, raw digital, bells, dunes.', how: 'Change the model in the left panel, or step presets with the arrows by the preset name.', c: [['Change the sound', GC.sound()]] },
    { h: 'Shimmer and Drive', p: 'Shimmer adds a halo an octave up. Drive pushes the result into gentle saturation.', how: 'Turn Shimmer or Drive on the Sound page.', c: [['Turn Shimmer or Drive', GC.knob('fm', 'drive')], ['Play 4 notes', GC.notes(4)]] },
    { h: 'Record four bars', p: 'Flux loves slow chords and long notes. Keep some.', how: 'Press Rec (View, or R), hold two or three pads, let the motion do the work.', c: [['Record 4 notes', GC.part(4)]] }
  ] },
  prism: { blurb: 'Four-operator FM: glassy pianos, chrome basses, bells with teeth.', steps: [
    { h: 'Meet Prism', p: 'Four sine waves, where some modulate the others instead of being heard. That is all FM is, and it makes tones no filter can.', how: 'Play the Tin Piano preset softly, then hard: velocity opens the FM.', c: [['Play 6 notes', GC.notes(6)]] },
    { h: 'FM amount and Feedback', p: 'FM amount is how hard the modulators push: low is bell-like, high is metallic. Feedback pushes the top operator toward a hiss.', how: 'Drag across the big picture: sideways is FM amount, up and down is Feedback.', c: [['Move FM or Feedback', GC.knob('fm', 'feedback')], ['Play 4 notes', GC.notes(4)]] },
    { h: 'Ratios are the tuning', p: 'Whole-number ratios sound harmonic; odd mixes sound like bells and metal. Ratio B against the carrier matters most.', how: 'Turn Ratio B on the Sound page and listen to the character jump.', c: [['Change a ratio', GC.knob('ratioB', 'ratioC')]] },
    { h: 'Mod decay is the magic', p: 'The modulators have their own envelope. Short mod decay means a bright attack that settles warm: that is the whole electric-piano trick.', how: 'Turn Mod decay down low, then play.', c: [['Turn Mod decay', GC.knob('opDecay', 'fm')], ['Play 4 notes', GC.notes(4)]] },
    { h: 'Routings', p: 'Each model wires the four operators differently: a stack, a branch, two pairs, a fan, twins, or a clean organ.', how: 'Step through the models in the left panel, same settings, different machine.', c: [['Change the sound', GC.sound()], ['Record 4 notes', GC.part(4)]] }
  ] },
  drift: { blurb: 'The warm one. Detuned voices, a resonant filter, and a slow wander.', steps: [
    { h: 'Meet Drift', p: 'Drift is an old-fashioned polysynth: two voices per note, never quite in tune, through one resonant filter. The out-of-tune part is the warmth.', how: 'Play a chord and hold it.', c: [['Play 6 notes', GC.notes(6)]] },
    { h: 'Cutoff and Resonance', p: 'Cutoff is how open the filter is; Resonance makes it sing at the edge. These two are most of the instrument.', how: 'Drag across the big picture: sideways is Cutoff, up and down is Resonance.', c: [['Move Cutoff or Resonance', GC.knob('cutoff', 'resonance')], ['Play 4 notes', GC.notes(4)]] },
    { h: 'The envelope opens the filter', p: 'Env amount makes every note start brighter and settle. More of it is more pluck.', how: 'Turn Env amount, then Decay, on the Sound page.', c: [['Turn Env amount', GC.knob('envAmt', 'decay')]] },
    { h: 'Drift and Detune', p: 'Detune spreads the two voices apart. Drift lets the tuning wander slowly, like a machine that has been on all night.', how: 'Turn Drift up and hold a chord.', c: [['Turn Drift or Detune', GC.knob('drift', 'detune')], ['Play 4 notes', GC.notes(4)]] },
    { h: 'Record four bars', p: 'Drift makes pads, keys and basses. Mono mode with Glide is a classic bass.', how: 'Press Rec (View, or R) and play. Try the VHS Strings preset with slow chords.', c: [['Record 4 notes', GC.part(4)]] }
  ] },
  crate: { blurb: 'A one-shot sampler: twelve drums, one per pad, every knob lockable per hit.', steps: [
    { h: 'Meet Crate', p: 'Each pad holds one sound: kicks, snares, hats, a cowbell, a zap. No scales here, just a kit under your fingers.', how: 'Play the pads. The first four are the backbone: kick, 808 kick, snare, clap.', c: [['Play 6 pads', GC.notes(6)]] },
    { h: 'Start and Pitch', p: 'Start skips into the sample; Pitch tunes it like tape speed. A snare pitched down 7 is a new drum.', how: 'Hold a pad while turning Start or Pitch.', c: [['Move Start or Pitch', GC.knob('start', 'pitch')], ['Play 4 pads', GC.notes(4)]] },
    { h: 'Filter, Decay, Punch', p: 'Filter darkens, Decay chokes the tail, Punch spikes the first 30 milliseconds. These three are your mixing desk.', how: 'Drag across the big picture: sideways is Filter, up and down is Decay.', c: [['Shape a sound', GC.knob('tone', 'decay')]] },
    { h: 'Record a beat', p: 'Record pads into a part like any instrument, then open Steps view.', how: 'Press Rec (View, or R) and play a bar of kick and snare.', c: [['Record 4 hits', GC.part(4)]] },
    { h: 'Lock knobs per hit', p: 'The Digitakt trick: in Steps view, pick a trig and lock a different Pitch or Start onto just that hit. One pad becomes ten drums.', how: 'Steps view · highlight a trig · hold it and turn a knob.', c: [['Play 4 pads', GC.notes(4)]] }
  ] },
  ambient: { blurb: 'A scene that plays itself: drones, pads, bells, your samples.', steps: [
    { h: 'Start the scene', p: 'Ambient plays itself. You steer it rather than play every note.', how: 'Press Play on the track (A on the controller, or Space).', c: [['Scene playing', () => scene.on]] },
    { h: 'Pick a mood', p: 'Each model is a different world: Drone, Slow pads, Glacier, Night field, Tape memory and Soundscape.', how: 'Change the model in the left panel, or step presets with ‹ ›.', c: [['Change the mood', GC.sound()]] },
    { h: 'Layers', p: 'The Scene page is a small mixer: drone, pads, bells, texture and your samples. Bring some up, pull others out.', how: 'Turn two or more of Drone, Pad, Bells and Texture on the Scene page.', c: [['Drone or Pad', GC.knob('drone', 'pad')], ['Bells or Texture', GC.knob('bells', 'texture')]] },
    { h: 'Let it drift', p: 'Evolve and Change set how quickly it wanders. Density sets how busy it is.', how: 'Turn Evolve, or Change and Density on the Motion page. Optional: drop in your own audio file to play through it.', c: [['Set how it moves', GC.knob('evolve', 'change', 'density')], ['Your own sample (optional)', () => bank.ambient.some((x) => !x.demo)]] }
  ] },
  chop: { blurb: 'Slice one sample and play or sequence the slices.', steps: [
    { h: 'Hear the slices', p: 'Chop cuts one loop into slices. Each pad plays one slice.', how: 'Play the pads one by one: find the kick, the snare and the hats.', c: [['Play 8 slices', GC.notes(8)]] },
    { h: 'Pick a break', p: 'Try other breaks, or load your own loop. Drop an audio file on the track to use it.', how: 'Step presets with ‹ ›, or load a file in the left panel.', c: [['Change the break', () => GC.sound()() || (bank.chop && !bank.chop.demo)]] },
    { h: 'Shape the cut', p: 'Slices sets how many pieces. Gate shortens each one. Swing pushes every other step late.', how: 'Turn Slices or Gate, and Swing, on the Sound page.', c: [['Slices or Gate', GC.knob('slices', 'gate')], ['Swing', GC.knob('swing')]] },
    { h: 'Let it write a beat', p: 'Song mode plays the slices as a beat on the project clock.', how: 'Press Play on the track (A, or Space).', c: [['Beat playing', () => seq.on]] },
    { h: 'Arrange it', p: 'Density, Variation and Fills change the beat as it plays: busier, looser, with fills at the ends of phrases.', how: 'Turn Density, Variation or Fills on the Arrange page while it plays.', c: [['Change the beat', GC.knob('density', 'variation', 'fills')]] }
  ] },
  tape: { blurb: 'Record the mix or a mic, then cut, loop and remix takes.', steps: [
    { h: 'Record a take', p: 'Tape records audio: everything Rig is playing, or your microphone.', how: 'Pick Rig output or Microphone in the left panel, start something playing, then press Rec (View, or R). Press it again to stop.', c: [['Record a take', () => tape.clips.length > ig.clips]] },
    { h: 'Cut it', p: 'Takes are clips you can cut and move, like tape and a razor.', how: 'Pick the cut tool and tap inside the take to split it.', c: [['Split a take', () => tape.clips.length >= ig.clips + 2 || tape.clips.length >= 2]] },
    { h: 'Loop a piece', p: 'Select a range on the timeline and loop it to find the best bit.', how: 'Drag across the timeline to select, then press Loop.', c: [['Loop a range', () => tape.loop]] },
    { h: 'Remix it', p: 'The Remix page cuts the take up for you: reversing, scattering and re-cutting.', how: 'Turn Cut, Reverse or Scatter on the Remix page while it plays.', c: [['Remix the take', GC.knob('cut', 'reverse', 'scatter')]] }
  ] }
};
const IG_KINDS = ['macro', 'shape', 'resonator', 'modal', 'orbit', 'flux', 'prism', 'drift', 'crate', 'ambient', 'chop', 'tape'];

function igSnap() {
  const t = igTr(); if (!t) return;
  const s = { ...t.st }; delete s.history; delete s.part;
  ig.snap = JSON.parse(JSON.stringify(s)); ig.notes = 0; ig.clips = tape.clips.length; ig.sig = '';
}
function igStart(kind) {
  if (opts.tips) { opts.tips = false; saveOpts(); } // guides replace the pop-up tips
  if (partRT.rec) partRecStop(true);
  let tr = currentTrack && currentTrack.kind === kind ? currentTrack : (tracksOf(kind)[0] || null);
  if (!tr) {
    if (project.tracks.length >= MAX_TRACKS) return toast('16 tracks is the limit. Delete one first.');
    addTrack(kind); tr = tracksOf(kind).slice(-1)[0]; if (!tr) return;
  }
  Object.assign(ig, { on: true, kind, trackId: tr.id, step: 0 });
  select(tr.id); igSnap(); igView(); renderRail(); sfx('gen');
}
function igView() { const st = IGUIDES[ig.kind] && IGUIDES[ig.kind].steps[ig.step]; if (!st || !PART_KINDS.has(ig.kind)) return; const sound = st.c.some(([t]) => /Turn|Move|Change|Shape|Mono|Polyphony|Crush|machine/i.test(t)); if ((sound ? 'sound' : 'play') !== trackView) setTrackView(sound ? 'sound' : 'play'); }
function igGo(i) {
  const G = IGUIDES[ig.kind]; if (!G) return;
  if (i >= G.steps.length) return igFinish();
  ig.step = Math.max(0, i); igSnap(); igView(); renderRail(); sfx('select');
}
function igExit() { ig.on = false; renderRail(); }
function igFinish() {
  const k = ig.kind; igDone[k] = true; lsSet('rig-guides-done', igDone); ig.on = false;
  renderRail(); burstCenter(220); sfx('zone'); rumble(260, 0.8);
  toast(byKey(k).name + ' guide complete');
  openModal('<small class="mtag">Guide complete</small><h2>' + esc(byKey(k).name) + '</h2><p class="note">You know the main controls now, and the part you recorded stays in your song.</p><div class="mbtns">'
    + '<button class="act" id="igMore">More guides</button><button class="act alt" data-close>Keep playing</button></div>', 'done');
  $('igMore').onclick = () => { closeModal(); select('guides'); };
}
function igNote() { if (ig.on && currentTrack && currentTrack.id === ig.trackId) ig.notes++; }
function igChecks() { const G = IGUIDES[ig.kind], st = G && G.steps[ig.step]; return st ? st.c.map(([t, f]) => { let ok = false; try { ok = !!f(); } catch (e) {} return [t, ok]; }) : []; }
// the rail on the track screen; returns true when an instrument guide owns it
function igRail() {
  const bar = $('railbar');
  if (!ig.on || project.view !== 'track' || !currentTrack || currentTrack.id !== ig.trackId) return false;
  const G = IGUIDES[ig.kind], st = G.steps[ig.step], checks = igChecks(), all = checks.every((c) => c[1]) || checks.filter((c) => !/optional/.test(c[0])).every((c) => c[1]);
  const last = ig.step === G.steps.length - 1;
  bar.hidden = false; document.body.classList.add('hasrail');
  bar.innerHTML = '<span class="rtag">' + esc(byKey(ig.kind).name) + ' guide · step ' + (ig.step + 1) + ' of ' + G.steps.length + '</span><b class="rname">' + esc(st.h) + '</b>'
    + '<span class="rtip">' + esc(st.p) + ' <em class="rhow">' + esc(st.how) + '</em></span>'
    + '<span class="rchecks">' + checks.map(([t, ok]) => '<span class="' + (ok ? 'ok' : '') + '">' + (ok ? '✓ ' : '○ ') + esc(t) + '</span>').join('') + '</span>'
    + (ig.step ? '<button class="act alt" id="igBack">‹ Back</button>' : '') + '<button class="act alt" id="igExit">Exit guide</button>'
    + '<button class="act' + (all ? ' ready' : ' alt') + '" id="igNext">' + (last ? (all ? 'Finish ✓' : 'Skip to finish') : (all ? 'Next step ›' : 'Skip ›')) + '</button>';
  const b = $('igBack'); if (b) b.onclick = () => igGo(ig.step - 1);
  $('igExit').onclick = igExit;
  $('igNext').onclick = () => igGo(ig.step + 1);
  ig.sig = checks.map((c) => c[1] ? 1 : 0).join('');
  return true;
}
function igFrame(now) {
  if (!ig.on || project.view !== 'track' || now - ig.lastT < 200) return;
  ig.lastT = now;
  const sig = igChecks().map((c) => c[1] ? 1 : 0).join('');
  if (sig !== ig.sig) { const was = ig.sig; if (was && sig.length === was.length && sig.split('1').length > was.split('1').length) { sfx('good'); rumble(40, 0.25); } renderRail(); if (was && !/0/.test(sig) && /0/.test(was)) stepCheer(); }
}

// ---------------- the hub
const SONG_GUIDES = [['dnb', 'Drum & bass', 'Drums, sub, chords, lead and arrangement. You play every part.', true], ['house', 'House', 'Four-to-the-floor drums, a bassline and stabs.', false], ['lofi', 'Lo-fi hip hop', 'Dusty drums, jazzy chords and a lazy tempo.', false], ['ambient', 'Ambient', 'A slow piece built from a scene, a drone and one melody.', false]];
function renderGuides(box) {
  const dnbStep = isGuided() ? DNB_STEPS[Math.min(dnb.sel || 0, DNB_STEPS.length - 1)] : null;
  const songs = SONG_GUIDES.map(([k, n, s, live]) => {
    const meta = !live ? 'Coming soon' : k === 'dnb' && isGuided() ? (dnb.completed ? 'Finished · open it' : 'In this song · step ' + ((dnb.sel || 0) + 1) + ': ' + dnbStep.name) : 'Starts a new song';
    return '<button class="gcard song' + (live ? '' : ' soon') + '" data-sg="' + k + '"' + (live ? '' : ' aria-disabled="true"') + '><b>' + n + '</b><small>' + s + '</small><em>' + esc(meta) + '</em></button>';
  }).join('');
  const insts = IG_KINDS.map((k) => {
    const I = byKey(k), G = IGUIDES[k], now = ig.on && ig.kind === k;
    const meta = now ? 'In progress · step ' + (ig.step + 1) + ' of ' + G.steps.length : igDone[k] ? 'Done ✓ · play again' : G.steps.length + ' steps · about ' + (G.steps.length + 1) + ' min';
    return '<button class="gcard inst' + (igDone[k] ? ' done' : '') + (now ? ' now' : '') + '" data-ig="' + k + '" style="--c:' + I.accent + '"><span class="eg eg-' + k + '"></span><b>' + I.name + '</b><small>' + G.blurb + '</small><em>' + meta + '</em></button>';
  }).join('');
  const n = IG_KINDS.filter((k) => igDone[k]).length;
  const tut = '<section class="gstart"><button class="gcard start" id="gTut"><b>Start here</b><small>A 3-minute tour of the demo song: Bloom, tracks, recording a part and the mix.</small><em>' + (lsGet('rig-welcomed', false) ? 'Take the tour again' : 'New to Rig? Start with this') + '</em></button></section>';
  box.innerHTML = screenHead('Guides', 'Learn an instrument, or let a guide walk you through a whole song. Open this any time with LB / RB or the pause menu.', 'var(--signal)')
    + '<div class="guides">' + tut + '<section><h3>Make a song</h3><div class="gcards">' + songs + '</div></section>'
    + '<section><h3>Learn an instrument <small>' + n + ' of ' + IG_KINDS.length + ' done</small></h3><div class="gcards">' + insts + '</div></section></div>'
    + dialBar(dialsFor(project.view), 'D-pad moves · A opens a guide');
  wireGo(box);
  const gt = $('gTut'); if (gt) gt.addEventListener('click', () => startTutorial());
  box.querySelectorAll('[data-ig]').forEach((b) => b.addEventListener('click', () => { if (ig.on && ig.kind === b.dataset.ig) { select(ig.trackId); renderRail(); } else igStart(b.dataset.ig); }));
  box.querySelectorAll('[data-sg]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.sg === 'dnb') select('dnb'); else toast(b.querySelector('b').textContent + ' guide is coming soon'); }));
}
