'use strict';
// Rig preview: Adventure mode. "Eclipse of the Eternal Stars": a mech-anime story told in cutscenes.
// You fly an overworld map, meet each rival, and win the duel by making a song. Each duel opens an
// ordinary Rig song, so everything you learn in Adventure is the real app, and each chapter teaches one thing.

// Lines are [who, text, shot?]. Shots: 'close' (punch in on the speaker), 'wide', 'flash' (a sepia memory), 'both'.
// A choice line is ['choice', prompt, [{ t: label, tone, say: [...lines] }, ...]]; the tone colours the showdown.
// ---------------- Eclipse of the Eternal Stars · Act I (adapted from the user's novel)
// Zara Kael, a colony mechanic bonded to a dormant mech, chases the signal of the Seraphim —
// the ship that carried her lost crew, and Mira. Sync trials against the Starforged Pilots lead
// to the Maw: a thing nobody can agree is a weapon, a cure, or a door. Theme: obedience and guilt.
// Original characters in a 90s mech-anime register — no designs lifted from any existing work.
const ADV_CHAPTERS = [
  { id: 'dock', n: 0, name: 'Kael Yards', place: 'yards', x: 18, y: 48, genre: 'Pulse sync · first steps', blurb: 'The ore docks where Zara grew up. Her mech has been dark for years. Tonight something in it answers back.', unlock: 'Studio',
    foe: { id: 'echo', name: 'Echo', title: 'Your bonded mech', color: '#5fe8d0' }, taunt: 'Calibration. Stand by.',
    goal: { parts: 1, notes: 4, text: 'Hold the pulse Echo shows you', tip: 'Press the button when the ring crosses the line.' },
    intro: [['narr', 'The colony of Kael’s Rest, under a star that is going out one degree a year. Burnt-ocher dust on everything, and ships that never come. The crews that leave do not signal back.', 'wide'],
      ['narr', 'Three years ago the Seraphim went quiet with Zara’s whole crew aboard. With Mira aboard. Zara stayed, and kept the old mech in the hangar warm, and told no one why.'],
      ['echo', 'Pulse detected. Core temperature rising. ...Zara Kael. I have your cadence on file.', 'close'], ['zara', 'You’ve been dead for three years. How do you have anything on file?', 'close'],
      ['echo', 'Not learning, exactly. Remembering. Watch the ring on the bar. When it crosses the line, answer it. We find the rhythm first. The rest follows.']],
    win: [['echo', 'Sync holding. There is a signal under the static, faint, old. It carries the Seraphim’s mark. It comes from the Ferrous Dome.'], ['zara', 'Then that’s where we go.', 'close']],
    lose: [['echo', 'Drift in the sync. No harm done. Again, with me.']] },
  { id: 'colony', n: 1, name: 'Ferrous Dome', place: 'colony', x: 9, y: 74, genre: 'Dust breaks · 96 BPM', blurb: 'A pressure dome of welders and debt. Lana flies the Skyfire Zenith to work off what she owes, and she guards the signal relay.',
    foe: { id: 'lana', name: 'Lana', title: 'Skyfire Zenith', color: '#ff7aa8' }, taunt: 'Nothing personal, Kael. I just owe people who are worse than you.',
    goal: { parts: 2, notes: 16, text: 'Two parts with at least 16 notes between them', tip: 'Record a beat and a bass line. Orbit makes drums; Shape makes bass.' },
    intro: [['narr', 'The Ferrous Dome. Out here a dispute is a sync duel: two mechs, one open channel, and whoever holds the cleaner line walks away with it.', 'wide'],
      ['zara', 'The relay behind you is carrying a Seraphim signal, Lana. I only want to hear it.'], ['echo', 'Correction: the relay is collateral on her debt. She has been told to let no one near it.'],
      ['lana', 'Zara Kael. Flying a dead machine and chasing a dead ship. We really are the same kind of broke.', 'close'],
      ['choice', 'Lana powers up. The dome crowd leans in.', [
        { t: 'Sharp', tone: 'cocky', say: [['zara', 'My machine just woke up. Let’s see what yours remembers.', 'close'], ['lana', 'Ha. Mouth like that, you’d better land it.']] },
        { t: 'Level', tone: 'calm', say: [['zara', 'Then let me win it clean. No one has to get hurt.', 'close'], ['lana', 'Clean. Sure. Let’s find out if you can.']] }]],
      ['lana', 'Give me a line that holds, or give up the relay.', 'close']],
    win: [['lana', 'Alright. Alright. That held. The signal routes up to the Starforged Bay — the pilots your crew trained with. They’ll know the Seraphim.', 'close'], ['zara', 'Thank you, Lana.'], ['echo', 'Debt unchanged. Respect, noted.']],
    lose: [['lana', 'Loose. Come back when your line doesn’t wobble, Kael.']] },
  { id: 'hangar', n: 2, name: 'Starforged Bay', place: 'hangar', x: 34, y: 30, genre: 'Carrier drums · 170 BPM', blurb: 'The launch bay of the Starforged Pilots, the unit Zara’s crew came from. Kaelen runs the trial, and does not grant passage for free.',
    foe: { id: 'kaelen', name: 'Kaelen', title: 'Starforged pilot', color: '#6fb8ff' }, taunt: 'The Seraphim was ours too. Earn the frequency.',
    goal: { parts: 3, notes: 32, drums: true, text: 'Three parts, 32 notes, and one of them a drum part', tip: 'Add an Orbit or Chop track for drums. Steps view makes placing hits easy.' },
    intro: [['narr', 'The Starforged Bay. Every pilot here flew beside someone who was on the Seraphim. None of them talk about it.', 'wide'],
      ['kaelen', 'Zara Kael. Mira’s name is still on a locker in here. You don’t get the channel just by asking for it.', 'close'], ['zara', 'Then I’ll run the trial. Open it.'],
      ['kaelen', 'I refused an order once, to keep a pilot alive. It cost me. So I know the look you’re wearing. Bring drums, and bring the truth with them.'], ['echo', 'Recommendation: fast, and a drum part under it. He reads intent, not polish.']],
    win: [['kaelen', 'That was honest. That was her kind of honest.', 'close'], ['kaelen', 'The signal runs out to Zhenvar Reach. Be careful. Sevryn holds that line, and Sevryn is certain about everything.'], ['zara', 'Certain about what?', 'close']],
    lose: [['kaelen', 'Flat. The trial doesn’t open for flat. Again.']] },
  { id: 'reach', n: 3, name: 'Zhenvar Reach', place: 'field', x: 50, y: 72, genre: 'Ruin techno · 128 BPM', blurb: 'The scar where a catastrophe took millions and no one will say whose order caused it. Sevryn patrols it like a confession he refuses to make.',
    foe: { id: 'sevryn', name: 'Sevryn', title: 'The certain one', color: '#ff5a4a' }, taunt: 'Guilt is noise, Kael. I fly clean of it. Show me you can.',
    goal: { parts: 3, notes: 32, tricks: true, text: 'Three parts, and one sequencer trick: a lock, condition, retrig or timing shift', tip: 'In Steps view, give a trig a condition like 1:2, a retrig, or a parameter lock.' },
    intro: [['narr', 'Zhenvar Reach. A field of stilled mechs, a sky the colour of an old bruise. Everyone here followed an order. That is the whole of what happened.', 'wide'], ['sevryn', 'The Seraphim chased the same signal you’re chasing. Look where chasing got them.', 'close'],
      ['choice', 'Sevryn locks his targeting line and waits.', [
        { t: 'Sharp', tone: 'cocky', say: [['zara', 'They chased it for a reason. I intend to find out what.', 'close'], ['sevryn', 'Reasons. The thing that got millions killed was a reason.']] },
        { t: 'Level', tone: 'calm', say: [['zara', 'You were ordered here too, Sevryn. You just stopped asking why.', 'close'], ['sevryn', '...Fly. Don’t talk. Fly.']] }]],
      ['sevryn', 'Give me a line so exact it leaves no room for doubt. That’s the only kind I trust.'], ['echo', 'He breaks on precision. Give him a trick clean enough to argue with.']],
    win: [['sevryn', 'That was exact. That left no room. ...And it still didn’t feel like being right.', 'close'], ['sevryn', 'The signal ends at the Maw. We were ordered never to say its name. Mira was the last voice to come out of it.'], ['zara', 'Mira is alive?', 'close'], ['sevryn', 'I don’t know what Mira is anymore. Go and hear it yourself.']],
    lose: [['sevryn', 'Sloppy. Doubt in every bar. Come back certain.']] },
  { id: 'maw', n: 4, name: 'The Maw', place: 'maw', x: 58, y: 33, genre: 'Signal & memory · 88 BPM', blurb: 'The thing at the end of the signal. A reset weapon, a cure, a lifeboat, a test of worth — no two reports agree. The Seraphim’s last recording still loops inside it.',
    foe: { id: 'maw', name: 'The Maw', title: 'A voice that was Elric', color: '#b07aff' }, taunt: 'I designed the weapon that killed a hundred thousand. Then I became the apology. Make the past sound new, or leave it as it was.',
    goal: { parts: 2, notes: 12, chop: true, text: 'Chop the Seraphim’s last recording into a new line, plus two parts with 12 notes', tip: 'Your song starts with a Chop track holding the Seraphim recording. Generate or edit its steps until the pattern is yours, then build on top.' },
    intro: [['narr', 'The Maw. It does not look like a mouth. It looks like a held breath. Echo pulls one file out of the roar: the Seraphim’s last session.', 'wide'], ['echo', 'Recording recovered. Label: FOR ZARA. One voice, under the others.', 'close'],
      ['narr', 'Three years folded shut. The whole crew in one signal, the night before they went silent.', 'flash'], ['zara', 'That’s Mira. That’s all of them. That’s the last time we were a crew.', 'flash'],
      ['maw', 'Hello, Zara. I am the man who built the weapon, and the thing that regretted it. Your crew came to switch me off. I asked them the same question I ask you.', 'close'], ['zara', 'Where is Mira?', 'close'],
      ['maw', 'Inside the recording, where you keep everyone you cannot let go. Play it as it was and I stay closed. Play it as something new, and I open. Choose with your hands, not your mouth.']],
    win: [['maw', '...That was not the past. That was you. The door is open.', 'close'], ['maw', 'Elric could not undo what he made. Neither can you. But you can carry it somewhere it does different work.'], ['zara', 'And Mira?', 'close'],
      ['maw', 'A message, kept for you, under the beat. She says: don’t stay in the hangar. Come the rest of the way.'], ['narr', 'The Maw held open, and the signal reached past the dying star. End of Act I.', 'flash'],
      ['echo', 'Memory recovered: the Seraphim’s last session. Act II — past the Maw — in a future update.']],
    lose: [['maw', 'You are only replaying them. Make it yours, Zara.']] }
];
const ADV_CAST = {
  narr: { name: '', side: 0 }, zara: { name: 'Zara Kael', side: -1 }, echo: { name: 'Echo', side: -1 }, lana: { name: 'Lana', side: 1 },
  kaelen: { name: 'Kaelen', side: 1 }, sevryn: { name: 'Sevryn', side: 1 }, maw: { name: 'The Maw', side: 1 }, foe: { name: '', side: 1 }
};
let advSave = lsGet('rig-adv', { done: [] });
// Rig opens up as the story goes: each duel won unlocks a part of the studio. "Show everything" in Settings skips this,
// and so does starting from the Studio or Quick jam doors instead of the story.
const UNLOCKS = { Studio: 'dock', Bloom: 'colony', 'DnB Lab': 'hangar', Perform: 'reach', 'Collect & Daily': 'maw' };
function isUnlocked(name) { return !!(opts.showAll || !advSave.gated || (advSave.unlocks || []).includes(name)); }
function unlockHint(name) { const ch = ADV_CHAPTERS.find((c) => c.id === UNLOCKS[name]); return ch ? 'Unlock: win Chapter ' + ch.n + ', ' + ch.name : ''; }
const adv = { mode: 'map', ch: null, lines: null, i: 0, after: null, typing: 0, sel: 0 };
let advRun = lsGet('rig-adv-run', null); // { ch, projectId } while a duel song is open
const advUnlocked = (c) => { const i = ADV_CHAPTERS.indexOf(c); return !c.locked && (i === 0 || advSave.done.includes(ADV_CHAPTERS[i - 1].id)); };

// ---------------- the cast: SD (super-deformed) mechs drawn as flat paper dolls.
// SD proportions: a huge head with big anime eyes behind a visor, a stretched chest, chunky shoulders,
// short stubby legs, and one exaggerated signature feature each. Paper-doll look: flat colours, a bold ink
// outline, a white cut-out edge and a hard shadow (the shadow is CSS).
// The cast, drawn as 90s mech-anime pilots: angular armour, a hard visor band, big expressive
// eyes (or a single Eva-style mono-eye on the machines), shoulder fins and antenna crests.
// Muted-rich palettes with one hot accent each. All original designs.
const SD = {
  zara: { armor: '#e8e2d2', dark: '#394a56', accent: '#5fe8d0', trim: '#ffcf5a', visor: '#141c28', iris: '#5fe8d0', crest: 'fin', scarf: '#ff5a6e', panels: true },
  echo: { armor: '#46588a', dark: '#1c2644', accent: '#7ff2ff', trim: '#bcd0ff', visor: '#0a1020', iris: '#7ff2ff', crest: 'halo', mono: true, panels: true },
  lana: { armor: '#ff7aa8', dark: '#5a1f3a', accent: '#ffd75e', trim: '#ffffff', visor: '#2a0e1e', iris: '#ffd75e', crest: 'fin', angry: true, panels: true },
  kaelen: { armor: '#6fb8ff', dark: '#1d3a5c', accent: '#eaf4ff', trim: '#ffcf5a', visor: '#0e1c2e', iris: '#eaf4ff', crest: 'horn', panels: true },
  sevryn: { armor: '#c23a34', dark: '#3a0e0c', accent: '#ff8a52', trim: '#2a2a30', visor: '#120606', iris: '#ff8a52', crest: 'horn', bulky: true, angry: true, mono: true, panels: true },
  maw: { armor: '#2a1f3e', dark: '#120b20', accent: '#b07aff', trim: '#e0c6ff', visor: '#060310', iris: '#c79bff', crest: 'halo', mono: true, angry: true, wings: true, panels: true }
};
function sdBody(o) {
  // Round paper puppets: a bean body, a big soft head with a real face, noodle arms, stubby legs.
  // Still mechs (visor band, antenna, speaker chest) but built to squash, stretch and pull faces.
  const N = 'stroke="none"', W = o.bulky ? 1.18 : 1;
  let b = '';
  if (o.wings) b += '<g class="wing l"><path d="M60 170 L-10 110 L10 170 L-16 160 L16 214 L62 200 Z" fill="' + o.dark + '"/></g><g class="wing r"><path d="M160 170 L230 110 L210 170 L236 160 L204 214 L158 200 Z" fill="' + o.dark + '"/></g>';
  // legs and round boots
  b += '<g class="legs"><ellipse cx="78" cy="286" rx="30" ry="12" fill="' + o.dark + '"/><ellipse cx="142" cy="286" rx="30" ry="12" fill="' + o.dark + '"/>'
    + '<rect x="62" y="246" width="34" height="40" rx="17" fill="' + o.armor + '"/><rect x="124" y="246" width="34" height="40" rx="17" fill="' + o.armor + '"/></g>';
  // the body: an armoured torso with a resonator core in the chest
  b += '<g class="body" transform="translate(110 0) scale(' + W + ' 1) translate(-110 0)"><path d="M60 170 Q40 252 110 258 Q180 252 160 170 Q140 152 110 154 Q80 152 60 170 Z" fill="' + o.armor + '"/>'
    + '<path d="M132 162 Q168 202 150 250 Q172 232 160 170 Z" fill="#000" opacity=".12" ' + N + '/>'
    + '<circle cx="110" cy="210" r="26" fill="' + o.dark + '"/><circle class="cone" cx="110" cy="210" r="17" fill="' + o.accent + '"/><circle cx="110" cy="210" r="6" fill="' + o.dark + '"/>'
    + '<path d="M70 234 Q110 248 150 234" fill="none"/></g>';
  // noodle arms with round mitts (each arm is its own group so poses can move them)
  b += '<g class="arm l"><path d="M64 184 Q18 202 30 248" fill="none" stroke-width="16" stroke="#111"/><path d="M64 184 Q18 202 30 248" fill="none" stroke-width="7" stroke="' + o.dark + '"/><circle cx="28" cy="254" r="15" fill="' + o.armor + '"/></g>'
    + '<g class="arm r"><path d="M156 184 Q202 198 196 242" fill="none" stroke-width="16" stroke="#111"/><path d="M156 184 Q202 198 196 242" fill="none" stroke-width="7" stroke="' + o.dark + '"/><circle cx="198" cy="248" r="15" fill="' + o.armor + '"/></g>';
  if (o.scarf) b += '<path d="M62 162 Q110 192 158 162 Q110 178 62 162 Z" fill="' + o.scarf + '"/><path class="tail" d="M72 166 L36 198 L52 200 L34 224 L86 174 Z" fill="' + o.scarf + '"/>';
  // the head: a big circle, a thin visor band, cheek guards, then a real face
  b += '<g class="head"><circle cx="110" cy="96" r="76" fill="' + o.armor + '"/><path d="M150 40 Q190 96 150 152 Q176 96 150 40 Z" fill="#000" opacity=".1" ' + N + '/>'
    + '<rect x="44" y="40" width="132" height="22" rx="11" fill="' + o.visor + '"/><rect x="52" y="45" width="40" height="6" rx="3" fill="' + o.accent + '" ' + N + '/>'
    + (o.crest === 'antenna' ? '' : '<rect x="104" y="6" width="12" height="36" rx="6" fill="' + o.accent + '"/><circle cx="110" cy="6" r="7" fill="' + o.trim + '"/>')
    + '<circle cx="34" cy="100" r="14" fill="' + o.dark + '"/><circle cx="186" cy="100" r="14" fill="' + o.dark + '"/>';
  if (o.phones) b += '<circle cx="32" cy="100" r="22" fill="' + o.accent + '"/><circle cx="188" cy="100" r="22" fill="' + o.accent + '"/><path d="M32 80 Q110 -6 188 80" fill="none" stroke-width="9"/>';
  const brow = o.angry ? 'M62 70 L100 84 M158 70 L120 84' : 'M60 78 Q82 64 104 76 M116 76 Q138 64 160 78';
  if (o.mono) {
    // a single Eva-style mono-eye: a wide lens with an inner iris that tracks via the .pupils group
    b += '<g class="eye"><path d="M50 98 Q110 80 170 98 Q110 128 50 98 Z" fill="' + o.visor + '"/><path d="M58 98 Q110 84 162 98 Q110 120 58 98 Z" fill="#0c1222" ' + N + '/>'
      + '<g class="pupils"><ellipse cx="110" cy="100" rx="34" ry="13" fill="' + o.iris + '" opacity=".9"/><ellipse cx="110" cy="100" rx="15" ry="11" fill="#fff"/><ellipse cx="110" cy="100" rx="7" ry="9" fill="#111" ' + N + '/><circle cx="104" cy="94" r="3" fill="#fff" ' + N + '/></g>'
      + '<path d="M50 98 Q110 80 170 98" fill="none" stroke="' + o.accent + '" stroke-width="3" opacity=".8"/></g>';
  } else {
    b += '<g class="eye"><ellipse cx="84" cy="100" rx="20" ry="24" fill="#fff"/><ellipse cx="136" cy="100" rx="20" ry="24" fill="#fff"/>'
      + '<g class="pupils"><circle cx="88" cy="104" r="11" fill="' + o.iris + '"/><circle cx="140" cy="104" r="11" fill="' + o.iris + '"/><circle cx="88" cy="104" r="5" fill="#111" ' + N + '/><circle cx="140" cy="104" r="5" fill="#111" ' + N + '/>'
      + '<circle cx="84" cy="96" r="4" fill="#fff" ' + N + '/><circle cx="136" cy="96" r="4" fill="#fff" ' + N + '/></g></g>';
  }
  b += '<path class="brows" d="' + brow + '" fill="none" stroke-width="7" stroke-linecap="round" opacity="' + (o.mono ? 0.85 : 1) + '"/>'
    + (o.mono ? '' : '<ellipse cx="58" cy="128" rx="10" ry="6" fill="' + o.accent + '" opacity=".4" ' + N + '/><ellipse cx="162" cy="128" rx="10" ry="6" fill="' + o.accent + '" opacity=".4" ' + N + '/>');
  if (o.monocle) b += '<circle cx="136" cy="100" r="27" fill="none" stroke="' + o.trim + '" stroke-width="5"/><path d="M160 118 L176 152" stroke="' + o.trim + '" stroke-width="3"/>';
  // a wide mouth: the thing these characters live on. The jaw flaps while a line types.
  if (o.crest === 'beak') b += '<path class="mouth" d="M80 130 L110 170 L140 130 Z" fill="' + o.trim + '"/><path d="M80 130 L140 130" stroke-width="4"/>';
  else b += '<path class="mouth" d="M84 134 Q110 166 136 134 Q110 142 84 134 Z" fill="' + o.dark + '"/><path d="M92 136 Q110 146 128 136" fill="#fff" ' + N + '/>';
  if (o.stache) b += '<path d="M70 132 Q92 116 110 134 Q128 116 150 132 Q128 142 110 136 Q92 142 70 132 Z" fill="#3a2414"/>';
  // the signature crest
  if (o.crest === 'hat') b += '<path d="M12 56 Q110 90 208 56 Q110 112 12 56 Z" fill="#7a4a24"/><path d="M54 58 Q58 4 110 2 Q162 4 166 58 Z" fill="#7a4a24"/><path d="M58 50 Q110 40 162 50 L162 58 Q110 48 58 58 Z" fill="' + o.scarf + '"/><path d="M110 18 L115 30 L128 31 L118 40 L121 53 L110 46 L99 53 L102 40 L92 31 L105 30 Z" fill="' + o.trim + '" ' + N + '/>';
  if (o.crest === 'tinhat') b += '<path d="M26 58 L194 58 L164 40 L56 40 Z" fill="#3a2414"/><path d="M60 42 Q68 -2 110 -4 Q152 -2 160 42 Z" fill="#3a2414"/><rect x="60" y="28" width="100" height="12" fill="' + o.trim + '" ' + N + '/>';
  if (o.crest === 'antenna') b += '<path d="M84 28 L64 -10 M136 28 L156 -10" stroke-width="6"/><circle cx="64" cy="-12" r="9" fill="' + o.accent + '"/><circle cx="156" cy="-12" r="9" fill="' + o.accent + '"/>';
  if (o.crest === 'pompadour') b += '<path d="M40 52 Q30 -16 120 -12 Q196 -8 186 36 Q156 4 106 18 Q66 28 40 52 Z" fill="#111"/><path d="M80 2 Q120 -6 156 12" fill="none" stroke="' + o.accent + '" stroke-width="5"/>';
  if (o.crest === 'beak') b += '<path d="M96 30 L110 -10 L124 30 Z" fill="' + o.accent + '"/>';
  // mech-anime crests
  if (o.crest === 'fin') b += '<path d="M104 30 L96 -18 L112 -2 L124 -22 L116 30 Z" fill="' + o.trim + '"/><path d="M108 -6 L110 24" stroke="' + o.accent + '" stroke-width="3"/>'
    + '<path d="M44 44 L10 20 L22 54 Z" fill="' + o.dark + '"/><path d="M176 44 L210 20 L198 54 Z" fill="' + o.dark + '"/>';
  if (o.crest === 'horn') b += '<path d="M66 40 L40 -14 L70 14 Z" fill="' + o.trim + '"/><path d="M154 40 L180 -14 L150 14 Z" fill="' + o.trim + '"/><path d="M104 34 L110 6 L116 34 Z" fill="' + o.accent + '" ' + N + '/>';
  if (o.crest === 'halo') b += '<ellipse cx="110" cy="2" rx="62" ry="16" fill="none" stroke="' + o.accent + '" stroke-width="5" opacity=".9"/><ellipse cx="110" cy="2" rx="62" ry="16" fill="none" stroke="#111" stroke-width="2"/>'
    + '<path d="M84 26 L74 -6 M136 26 L146 -6" stroke="#111" stroke-width="5"/><circle cx="74" cy="-8" r="6" fill="' + o.accent + '"/><circle cx="146" cy="-8" r="6" fill="' + o.accent + '"/>';
  // panel seams: thin dark lines that read as armour plating
  if (o.panels) b += '<path d="M110 20 L110 168 M48 96 L74 96 M146 96 L172 96" stroke="#000" stroke-width="2" opacity=".18" ' + N + '/>';
  b += '</g>';
  if (o.panels) b += '<path d="M110 158 L110 250 M74 206 L146 206" stroke="#000" stroke-width="2" opacity=".15" ' + N + '/><path d="M86 250 L86 282 M134 250 L134 282" stroke="#000" stroke-width="2" opacity=".15" ' + N + '/>';
  return b;
}
function sdSvg(inner, vb = '-24 -24 268 330') {
  return '<svg viewBox="' + vb + '" class="papr" aria-hidden="true"><g class="cut">' + inner + '</g><g class="ink" stroke="#111" stroke-width="4" stroke-linejoin="round">' + inner + '</g></svg>';
}
function advChar(id) {
  if (id === 'zara') return sdSvg(sdBody(SD.zara));
  if (id === 'lana') return sdSvg(sdBody(SD.lana));
  if (id === 'kaelen') return sdSvg(sdBody(SD.kaelen));
  if (id === 'sevryn') return sdSvg(sdBody(SD.sevryn));
  if (id === 'maw') return sdSvg(sdBody(SD.maw));
  if (id === 'echo') { // Echo: a small hovering recon drone with a single mono-eye — Zara's bonded mech, in miniature
    const o = SD.echo;
    return sdSvg('<g class="arm l"><path d="M70 214 L30 236" stroke="#111" stroke-width="10"/></g><g class="arm r"><path d="M150 214 L190 236" stroke="#111" stroke-width="10"/></g>'
      + '<circle cx="110" cy="226" r="58" fill="' + o.armor + '"/><path d="M152 186 A58 58 0 0 1 110 284 A58 58 0 0 0 152 186 Z" fill="#000" opacity=".14" stroke="none"/>'
      + '<path class="head" d="M70 206 Q110 196 150 206 L150 224 Q110 236 70 224 Z" fill="' + o.visor + '"/>'
      + '<g class="eye"><path d="M74 214 Q110 204 146 214 Q110 230 74 214 Z" fill="#0a1020" stroke="none"/><g class="pupils"><ellipse cx="110" cy="215" rx="26" ry="9" fill="' + o.iris + '"/><ellipse cx="110" cy="215" rx="10" ry="7" fill="#fff"/><ellipse cx="110" cy="215" rx="4" ry="6" fill="#111" stroke="none"/></g></g>'
      + '<ellipse cx="110" cy="2" rx="40" ry="10" fill="none" stroke="' + o.accent + '" stroke-width="4"/><path d="M110 178 L110 140" stroke-width="5"/><ellipse cx="110" cy="136" rx="30" ry="6" fill="' + o.accent + '"/>'
      + '<path d="M60 256 L52 286 M160 256 L168 286" stroke="' + o.accent + '" stroke-width="7" stroke-linecap="round" opacity=".7"/>');
  }
  return '';
}
function advScene(place) {
  const stars = Array.from({ length: 40 }, (_, i) => '<circle class="twk" style="animation-delay:' + (i % 7) * 0.37 + 's" cx="' + ((i * 97) % 1280) + '" cy="' + ((i * 53) % 360) + '" r="' + (1 + (i % 3)) + '" fill="#fff" opacity="' + (0.3 + (i % 5) / 8) + '"/>').join('');
  const k = 'stroke="#111" stroke-width="5" stroke-linejoin="round"';
  const cloud = (x, y, sc, c) => '<g transform="translate(' + x + ' ' + y + ') scale(' + sc + ')"><g class="sway"><path d="M0 0 Q0 -30 30 -30 Q40 -54 70 -44 Q96 -60 112 -30 Q140 -30 140 0 Z" fill="' + (c || '#fff') + '" ' + k + '/></g></g>';
  const lay = (d, inner) => '<g class="lay" data-d="' + d + '">' + inner + '</g>';
  const dust = Array.from({ length: 18 }, (_, i) => '<circle class="dust" style="animation-delay:-' + (i * 0.61).toFixed(2) + 's;animation-duration:' + (5 + (i % 5)) + 's" cx="' + (-40) + '" cy="' + (420 + (i * 37) % 260) + '" r="' + (2 + i % 3) + '" fill="#fff3d6" opacity=".7"/>').join('');
  const rain = Array.from({ length: 34 }, (_, i) => '<path class="rain" style="animation-delay:-' + (i * 0.13).toFixed(2) + 's" d="M' + ((i * 41) % 1300) + ' -40 l-10 34" stroke="#c9b8ff" stroke-width="2" opacity=".5"/>').join('');
  // the dying star: a big dim disc with a faint pulsing corona — low on the horizon everywhere
  const dyingStar = (x, y, r, c1, c2) => '<g transform="translate(' + x + ' ' + y + ')"><circle class="pulse" r="' + (r + 30) + '" fill="' + c2 + '" opacity=".35" stroke="none"/><circle r="' + r + '" fill="' + c1 + '" ' + k + '/><path d="M' + (-r * 0.5) + ' ' + (-r * 0.2) + ' Q0 ' + (-r * 0.1) + ' ' + (r * 0.5) + ' ' + (-r * 0.3) + '" fill="none" stroke="#000" stroke-width="3" opacity=".15"/></g>';
  // a gantry crane / launch mast silhouette
  const gantry = (x, y, sc, c) => '<g transform="translate(' + x + ' ' + y + ') scale(' + sc + ')"><rect x="-8" y="-200" width="16" height="200" fill="' + c + '" ' + k + '/><rect x="-70" y="-200" width="160" height="16" fill="' + c + '" ' + k + '/><path d="M-70 -184 L-30 -120 M0 -184 L0 -120 M62 -184 L22 -120" stroke="#111" stroke-width="4"/><rect x="60" y="-200" width="14" height="120" fill="' + c + '" ' + k + '/></g>';
  // a stilled, half-sunk mech on the battlefield horizon
  const wreck = (x, y, sc, c) => '<g transform="translate(' + x + ' ' + y + ') scale(' + sc + ')"><path d="M-40 0 L-34 -70 L-50 -110 L-20 -92 L-10 -150 L24 -150 L34 -92 L60 -112 L44 -70 L50 0 Z" fill="' + c + '" ' + k + '/><circle cx="7" cy="-118" r="10" fill="#ff5a4a" opacity=".55" stroke="none"/></g>';
  const spark = (n, cx, cy) => Array.from({ length: n }, (_, i) => '<circle class="dust" style="animation-delay:-' + (i * 0.3).toFixed(2) + 's;animation-duration:' + (1.4 + (i % 4) * 0.4) + 's" cx="' + (cx + (i % 5) * 4 - 8) + '" cy="' + cy + '" r="2" fill="#ffe06b" opacity=".9"/>').join('');
  const scenes = {
    // Kael Yards — ore docks under the dying star, dust and cranes
    yards: lay(0.1, dyingStar(1040, 190, 108, '#c7482e', '#ff7a4a') + cloud(230, 150, 0.9, '#7a4a5a') + cloud(640, 110, 0.7, '#6a3f54'))
      + lay(0.35, '<path d="M-60 520 L150 470 L190 410 L330 410 L370 470 L640 490 L700 420 L900 420 L940 480 L1340 480 L1340 720 L-60 720 Z" fill="#7a4632" ' + k + '/>' + gantry(300, 500, 1, '#3a2418') + gantry(1120, 520, 0.8, '#3a2418'))
      + lay(0.78, '<path d="M-80 600 Q640 545 1360 610 L1360 730 L-80 730 Z" fill="#9a5c3c" ' + k + '/>'
        + '<g transform="translate(900 575)"><rect x="-120" y="-70" width="240" height="70" rx="6" fill="#5a3a28" ' + k + '/><rect x="-96" y="-54" width="40" height="30" fill="#2a1a12" ' + k + '/><rect x="-10" y="-54" width="40" height="30" fill="#2a1a12" ' + k + '/><rect class="neon" x="66" y="-54" width="36" height="30" fill="#5fe8d0" ' + k + '/></g>' + dust),
    // Ferrous Dome — a pressure dome, welders' sparks, pipes
    colony: lay(0.12, dyingStar(220, 160, 76, '#b0402e', '#ff7a5a') + cloud(880, 130, 1, '#3a2e4a'))
      + lay(0.32, '<path d="M-60 540 L1340 500 L1340 720 L-60 720 Z" fill="#2e3440" ' + k + '/>'
        + '<g transform="translate(760 500)"><path d="M-260 0 A260 260 0 0 1 260 0 Z" fill="#3b4656" ' + k + '/><path d="M-260 0 A260 260 0 0 1 260 0" fill="none" stroke="#111" stroke-width="4"/><path d="M-180 -188 L180 -188 M-246 -84 L246 -84 M-86 -248 L-86 0 M86 -248 L86 0 M0 -260 L0 0" stroke="#111" stroke-width="3" opacity=".5"/><rect class="neon" x="-30" y="-120" width="60" height="70" rx="6" fill="#ff7aa8" ' + k + '/></g>')
      + lay(0.7, '<path d="M-80 620 L1360 600 L1360 730 L-80 730 Z" fill="#232833" ' + k + '/>'
        + '<g transform="translate(300 600)"><rect x="-10" y="-120" width="20" height="120" fill="#454e5e" ' + k + '/><rect x="-60" y="-120" width="120" height="20" fill="#454e5e" ' + k + '/>' + spark(6, 0, -108) + '</g>'
        + '<g transform="translate(1080 605)"><rect x="-80" y="-40" width="160" height="40" rx="8" fill="#3b4656" ' + k + '/><rect class="neon alt" x="-60" y="-28" width="26" height="16" fill="#ffd75e" ' + k + '/></g>'),
    // Starforged Bay — a carrier launch bay, mech cradle, rails, blue light
    hangar: lay(0.12, '<rect x="0" y="0" width="1280" height="720" fill="#0e1826" opacity=".5"/><g class="sat" transform="translate(1040 120)"><rect x="-26" y="-6" width="52" height="12" fill="#cfe0f2" ' + k + '/><rect x="-54" y="-14" width="22" height="28" fill="#6fb8ff" ' + k + '/><rect x="32" y="-14" width="22" height="28" fill="#6fb8ff" ' + k + '/></g>')
      + lay(0.34, '<path d="M-60 180 L1340 180 L1340 540 L-60 540 Z" fill="none"/><path d="M-60 540 L1340 540 L1340 720 L-60 720 Z" fill="#17283c" ' + k + '/><path d="M80 180 L80 540 M1200 180 L1200 540 M-60 300 L1340 300" stroke="#111" stroke-width="3" opacity=".4"/>'
        + '<g transform="translate(360 540)"><rect x="-30" y="-300" width="60" height="300" fill="#22384f" ' + k + '/><rect x="-70" y="-300" width="140" height="18" fill="#22384f" ' + k + '/><rect class="neon" x="-16" y="-260" width="32" height="20" fill="#6fb8ff" ' + k + '/></g>'
        + '<g transform="translate(980 540)"><rect x="-30" y="-300" width="60" height="300" fill="#22384f" ' + k + '/><rect x="-70" y="-300" width="140" height="18" fill="#22384f" ' + k + '/><rect class="neon alt" x="-16" y="-220" width="32" height="20" fill="#eaf4ff" ' + k + '/></g>')
      + lay(0.68, '<path d="M-80 620 L1360 608 L1360 730 L-80 730 Z" fill="#101c2c" ' + k + '/><path d="M-80 640 L1360 628" stroke="#6fb8ff" stroke-width="3" opacity=".5"/>'
        + '<g transform="translate(640 612)"><path d="M-140 0 L-110 -70 L110 -70 L140 0 Z" fill="#1b2d42" ' + k + '/><rect class="neon" x="-90" y="-52" width="180" height="10" rx="5" fill="#6fb8ff" ' + k + '/></g>'),
    // Zhenvar Reach — a battlefield of stilled mechs, a bruised sky, smoke
    field: lay(0.1, dyingStar(980, 150, 72, '#7a2a30', '#c04a52') + cloud(240, 130, 1.1, '#2a1f33') + cloud(620, 170, 0.8, '#241a2e'))
      + lay(0.32, '<path d="M-60 500 L200 470 L420 490 L680 460 L940 490 L1340 470 L1340 720 L-60 720 Z" fill="#2c2436" ' + k + '/>' + wreck(250, 500, 0.9, '#1d1726') + wreck(1050, 500, 0.75, '#1d1726'))
      + lay(0.62, '<path d="M-60 560 L1340 540 L1340 720 L-60 720 Z" fill="#241d30" ' + k + '/>' + wreck(620, 580, 1.25, '#15101d'))
      + lay(0.85, '<path d="M-80 630 Q640 590 1360 625 L1360 730 L-80 730 Z" fill="#191322" ' + k + '/>' + rain),
    // The Maw — the anomaly: a dark sphere, violet light rings, drifting debris
    maw: lay(0.14, Array.from({ length: 10 }, (_, i) => '<rect class="dust" style="animation-delay:-' + (i * 0.7).toFixed(2) + 's;animation-duration:' + (7 + i % 4) + 's" x="' + ((i * 131) % 1240) + '" y="' + (120 + (i * 57) % 380) + '" width="' + (6 + i % 4) + '" height="' + (6 + i % 4) + '" transform="rotate(' + (i * 36) + ')" fill="#7a5aa8" opacity=".5"/>').join(''))
      + lay(0.4, '<g transform="translate(640 360)"><ellipse class="spin" rx="320" ry="150" fill="none" stroke="#b07aff" stroke-width="4" opacity=".4"/><ellipse class="spin alt" rx="240" ry="300" fill="none" stroke="#9f6aff" stroke-width="4" opacity=".35"/></g>')
      + lay(0.6, '<g transform="translate(640 360)"><circle class="pulse" r="220" fill="#1a0f30" ' + k + '/><circle r="220" fill="none" stroke="#b07aff" stroke-width="3" opacity=".6"/><circle r="150" fill="#0a0518" stroke="none"/><circle class="pulse" r="60" fill="#b07aff" opacity=".5" stroke="none"/></g>')
      + lay(0.85, '<path d="M-80 640 L1360 620 L1360 730 L-80 730 Z" fill="#120a24" ' + k + '/>')
  };
  const sky = { yards: ['#3a1f2a', '#8a4a3a'], colony: ['#241a2e', '#5a3a4a'], hangar: ['#0a1422', '#1d3a56'], field: ['#1a1024', '#4a2a3a'], maw: ['#08040f', '#2a0f3a'] }[place] || ['#000', '#222'];
  return '<svg class="advbg" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="advsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + sky[0] + '"/><stop offset="1" stop-color="' + sky[1] + '"/></linearGradient>'
    + '<pattern id="advdots" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="#000" opacity=".1"/></pattern></defs><rect width="1280" height="720" fill="url(#advsky)"/>' + lay(0.04, stars) + (scenes[place] || '') + '<rect width="1280" height="720" fill="url(#advdots)"/></svg>';
}
// ---------------- the stage moves: parallax drift, a camera that leans toward whoever talks, and
// everything bouncing on the beat of your song (or a gentle idle sway when nothing is playing)
const advCam = { x: 0, tx: 0, raf: 0 };
function advFrame(now) {
  const s = $('adv'); if (!s || s.hidden) { advCam.raf = 0; return; }
  advCam.raf = requestAnimationFrame(advFrame);
  const t = now / 1000;
  let beat = clock.playing && engine ? clockBeat() : t * 1.5; // idle: about 90 BPM
  const frac = beat - Math.floor(beat), pulse = Math.exp(-frac * 5), sway = Math.sin(Math.PI * beat);
  s.style.setProperty('--pulse', pulse.toFixed(3)); s.style.setProperty('--sway', sway.toFixed(3)); s.style.setProperty('--odd', Math.floor(beat) % 2 ? '1' : '0');
  advCam.x += (advCam.tx - advCam.x) * 0.06;
  const drift = reduceMotion ? 0 : Math.sin(t * 0.13) * 18 + advCam.x;
  s.querySelectorAll('.advbg .lay').forEach((g) => { g.setAttribute('transform', 'translate(' + (drift * +g.dataset.d).toFixed(1) + ' 0)'); });
}
function advCamera(who, shot) {
  const side = (ADV_CAST[who] && ADV_CAST[who].side) || 0; advCam.tx = -side * 26;
  const sc = $('adv') && $('adv').querySelector('.advscene'); if (!sc) return;
  sc.classList.toggle('camL', side < 0); sc.classList.toggle('camR', side > 0);
  sc.classList.remove('shot-close', 'shot-wide', 'shot-flash', 'shot-both');
  if (shot === 'close' && side) sc.classList.add('shot-close'); else if (shot === 'wide') sc.classList.add('shot-wide'); else if (shot === 'flash') sc.classList.add('shot-flash'); else if (shot === 'both') sc.classList.add('shot-both');
}
function advStage() { if (!advCam.raf) advCam.raf = requestAnimationFrame(advFrame); }
// each character speaks in little synth blips at their own pitch
const ADV_VOICE = { zara: [74, 'triangle'], echo: [86, 'square'], lana: [78, 'sawtooth'], kaelen: [66, 'triangle'], sevryn: [52, 'sawtooth'], maw: [48, 'sine'], narr: [0, ''] };
function advBlip(who) {
  if (!opts.sfx) return; const v = ADV_VOICE[who]; if (!v || !v[0]) return;
  const ctx = sfxCtx(); if (!ctx) return;
  const at = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), f = 440 * Math.pow(2, (v[0] + [0, 2, 3, 5, 7][Math.floor(Math.random() * 5)] - 69) / 12);
  o.type = v[1]; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * 0.92, at + 0.05);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(v[1] === 'sine' ? 0.05 : 0.022, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.055);
  o.connect(g); g.connect(ctx.destination); o.start(at); o.stop(at + 0.07); o.onended = () => { try { o.disconnect(); g.disconnect(); } catch (e) {} };
}

// ---------------- the overworld map
function openAdventure() {
  if (!$('title').hidden) closeTitle();
  stopEverything && stopEverything();
  let s = $('adv'); if (!s) { s = el('section', 'adv'); s.id = 'adv'; s.setAttribute('aria-label', 'Adventure'); document.body.appendChild(s); }
  s.hidden = false; adv.mode = 'map'; advStage();
  const next = ADV_CHAPTERS.findIndex((c) => advUnlocked(c) && !advSave.done.includes(c.id));
  adv.sel = next >= 0 ? next : 0; adv.pos = adv.sel;
  renderAdvMap(); sfx('gen');
}
function closeAdventure() { const s = $('adv'); if (s) s.hidden = true; }
// ---------------- the overworld: the dying star overhead, a route you fly between colonies, and
// memory fragments to find between places — the Seraphim's scattered signal, and Mira's voice in it.
const ADV_DUBS = [
  { id: 'mem-dome', name: 'Dome fragment', lore: 'Six seconds of the Seraphim’s channel, bounced off the Ferrous Dome relay. Under the static, someone laughing. It sounds like Mira.' },
  { id: 'mem-bay', name: 'Locker recording', lore: 'A clip left on Mira’s locker in the Starforged Bay. "If you’re hearing this, Zara, I took the long way. Keep the mech warm."' },
  { id: 'mem-reach', name: 'Reach black box', lore: 'A final channel pulled from the Zhenvar field. No name on it, but the cadence is unmistakably the Seraphim — flying straight at the thing everyone was told to avoid.' },
  { id: 'mem-maw', name: 'Mira’s message', lore: 'The fragment the Maw kept back. It plays only once you reach it, and it is addressed to one person.' }
];
const advStars = () => Object.values(advSave.ranks || {}).reduce((n, r) => n + ({ C: 1, B: 2, A: 3, S: 4, 'Ace S': 5 }[r] || 0), 0);
function advRoutePath(i) { // the flight from chapter i to i+1, as a quadratic curve in a 1280x720 space
  const a = ADV_CHAPTERS[i], b = ADV_CHAPTERS[i + 1]; if (!a || !b) return '';
  return 'M' + a.x * 12.8 + ' ' + a.y * 7.2 + ' Q' + ((a.x + b.x) / 2 * 12.8) + ' ' + (Math.min(a.y, b.y) * 7.2 - 110) + ' ' + b.x * 12.8 + ' ' + b.y * 7.2;
}
function advPointAt(pos) { // where the ship is, for a fractional chapter index
  const i = Math.max(0, Math.min(ADV_CHAPTERS.length - 2, Math.floor(pos))), f = Math.max(0, Math.min(1, pos - i));
  const seg = $('adv') && $('adv').querySelector('.advroutes path[data-seg="' + i + '"]');
  if (!seg) { const c = ADV_CHAPTERS[Math.round(pos)]; return { x: c.x * 12.8, y: c.y * 7.2, a: 0 }; }
  const L = seg.getTotalLength(), p = seg.getPointAtLength(L * f), q = seg.getPointAtLength(Math.min(L, L * f + 4));
  return { x: p.x, y: p.y, a: Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI };
}
// A watercolour deep-space backdrop for the overworld: soft nebula washes (blurred radial
// gradients), a layered star field, a ringed gas giant with gentle shading, a small moon,
// the faraway dying star, and a paper-grain overlay. All static SVG, so it stays cheap.
function advMapSky() {
  // scattered stars, three tiers of size/brightness, some twinkling
  const stars = Array.from({ length: 150 }, (_, i) => {
    const x = (i * 137.5) % 1280, y = (i * 251.7) % 720, tier = i % 7, r = tier === 0 ? 1.8 : tier < 3 ? 1.2 : 0.7, op = (0.35 + (i % 5) / 7).toFixed(2);
    const tw = i % 9 === 0 ? ' twk" style="animation-delay:' + (i % 6) * 0.5 + 's' : '';
    return '<circle class="star' + tw + '" cx="' + x.toFixed(0) + '" cy="' + y.toFixed(0) + '" r="' + r + '" fill="#fff" opacity="' + op + '"/>';
  }).join('');
  // soft watercolour nebula blooms
  const wash = (x, y, r, c, o) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '" opacity="' + o + '" filter="url(#mapsoft)"/>';
  const nebula = wash(260, 180, 300, '#5a3a8c', 0.5) + wash(420, 120, 220, '#8a4f8c', 0.38) + wash(120, 340, 260, '#2f4a7a', 0.45)
    + wash(900, 240, 260, '#6a3a6e', 0.3) + wash(680, 440, 300, '#334a86', 0.3) + wash(1040, 540, 280, '#7a4a9a', 0.34);
  return '<svg class="mapsky" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'
    + '<defs><linearGradient id="mapbgg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a0818"/><stop offset=".55" stop-color="#140d28"/><stop offset="1" stop-color="#1c0f2e"/></linearGradient>'
    + '<radialGradient id="mapvig" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>'
    + '<radialGradient id="planetg" cx=".38" cy=".34" r=".8"><stop offset="0" stop-color="#9a6ad0"/><stop offset=".5" stop-color="#6a3f9e"/><stop offset="1" stop-color="#2e1a4a"/></radialGradient>'
    + '<radialGradient id="starg" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffdca8"/><stop offset=".6" stop-color="#e8794a" stop-opacity=".5"/><stop offset="1" stop-color="#e8794a" stop-opacity="0"/></radialGradient>'
    + '<radialGradient id="moong" cx=".38" cy=".34" r=".85"><stop offset="0" stop-color="#e8e0f0"/><stop offset="1" stop-color="#5a5270"/></radialGradient>'
    + '<filter id="mapsoft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="55"/></filter>'
    + '<filter id="mapgrain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .5 0"/></filter></defs>'
    + '<rect width="1280" height="720" fill="url(#mapbgg)"/>'
    + '<g opacity=".9">' + nebula + '</g>'
    + stars
    + '<g class="twk" style="animation-delay:.3s"><circle cx="980" cy="120" r="120" fill="url(#starg)"/><circle cx="980" cy="120" r="12" fill="#fff6e0"/></g>'
    // the ringed gas giant, lower right, softly shaded
    + '<g transform="translate(1120 650)"><ellipse cx="0" cy="0" rx="520" ry="150" fill="none" stroke="#c9b8f0" stroke-width="18" opacity=".28" transform="rotate(-16)"/>'
    + '<circle r="300" fill="url(#planetg)"/><ellipse cx="-90" cy="-70" rx="150" ry="120" fill="#b088e8" opacity=".28" filter="url(#mapsoft)"/>'
    + '<ellipse cx="0" cy="0" rx="520" ry="150" fill="none" stroke="#e8dcff" stroke-width="10" opacity=".55" transform="rotate(-16)"/>'
    + '<path d="M-300 0 A300 300 0 0 0 300 0 Z" fill="#000" opacity=".18"/></g>'
    // a small moon, upper left
    + '<circle cx="250" cy="150" r="46" fill="url(#moong)"/><circle cx="268" cy="140" r="12" fill="#000" opacity=".12"/><circle cx="238" cy="166" r="7" fill="#000" opacity=".1"/>'
    + '<rect width="1280" height="720" fill="url(#mapvig)"/>'
    + '<rect width="1280" height="720" filter="url(#mapgrain)" opacity=".05"/></svg>';
}
function renderAdvMap() {
  const s = $('adv'), c = ADV_CHAPTERS[adv.sel], dubs = advSave.dubs || [];
  if (adv.pos === undefined) adv.pos = adv.sel;
  // soft luminous flight paths: a wide low-opacity glow under a fine dotted line
  const route = ADV_CHAPTERS.slice(0, -1).map((a, i) => { const un = advUnlocked(ADV_CHAPTERS[i + 1]), d = advRoutePath(i); return '<path data-seg="' + i + '" d="' + d + '" fill="none" stroke="' + (un ? '#9f7fe0' : '#5a4a7a') + '" stroke-width="10" stroke-linecap="round" opacity="' + (un ? 0.3 : 0.16) + '"/><path d="' + d + '" fill="none" stroke="' + (un ? '#eadcff' : '#8a7aab') + '" stroke-width="3" stroke-dasharray="1 16" stroke-linecap="round" opacity="' + (un ? 0.9 : 0.4) + '"/>'; }).join('');
  const done = advSave.done.filter((id) => { const ch = ADV_CHAPTERS.find((x) => x.id === id); return ch && ch.n > 0; }).length;
  const pt = advPointAt.length ? null : null; void pt;
  s.innerHTML = '<div class="advmap">' + advMapSky()
    + '<div class="mapband" aria-hidden="true"></div>'
    + '<svg class="advroutes" viewBox="0 0 1280 720" preserveAspectRatio="none" aria-hidden="true">' + route
    + ADV_DUBS.map((d, i) => { if (i >= ADV_CHAPTERS.length - 1) return ''; const got = dubs.includes(d.id); return '<g class="dub' + (got ? ' got' : '') + '" data-dub="' + i + '"><rect x="-11" y="-11" width="22" height="22" rx="3" fill="' + (got ? '#2a2342' : '#a6e0ff') + '" stroke="' + (got ? '#6a5a9a' : '#eaf6ff') + '" stroke-width="2.5" transform="rotate(45)" opacity="' + (got ? 0.7 : 0.95) + '"/><circle r="4" fill="' + (got ? '#a6e0ff' : '#1a2a3a') + '"/></g>'; }).join('')
    + '</svg>'
    + ADV_CHAPTERS.map((ch, i) => { const un = advUnlocked(ch), dn = advSave.done.includes(ch.id); return '<button class="advnode' + (un ? '' : ' locked') + (dn ? ' done' : '') + (i === adv.sel ? ' sel' : '') + '" data-ch="' + i + '" style="left:' + ch.x + '%;top:' + ch.y + '%;--c:' + ch.foe.color + '"' + (un ? '' : ' aria-disabled="true"') + '><b>' + ch.n + '</b><span>' + esc(ch.name) + '</span>' + (dn ? '<em>✓</em>' : un ? '' : '<em>🔒</em>') + '</button>'; }).join('')
    + '<div class="advship" id="advShip"><svg viewBox="-20 -14 120 60" aria-hidden="true"><path d="M4 22 L60 2 L86 22 L60 42 Z" fill="#ff8be2" stroke="#111" stroke-width="5" stroke-linejoin="round"/><path d="M60 2 L70 -8 L78 16" fill="#ffe066" stroke="#111" stroke-width="5" stroke-linejoin="round"/><circle cx="48" cy="22" r="8" fill="#6ff3ff" stroke="#111" stroke-width="5"/><path class="flame" d="M4 22 L-16 12 M4 22 L-16 32 M4 22 L-20 22" stroke="#c6ff00" stroke-width="6" stroke-linecap="round"/></svg><i>you are here</i></div>'
    + '<div class="advhead"><small>Adventure · Act I</small><h1>Eclipse of the Eternal Stars</h1></div>'
    + '<div class="maphud"><span><b>★</b>' + advStars() + ' stars</span><span><b>◆</b>' + dubs.length + ' / ' + Math.min(ADV_DUBS.length, ADV_CHAPTERS.length - 1) + ' fragments</span><span><b>▣</b>' + ((advSave.memories || []).length) + ' memories</span><span><b>⚔</b>' + done + ' of ' + ADV_CHAPTERS.filter((x) => x.n > 0).length + ' clashes won</span></div>'
    + '<div class="advcard" id="advCard"><div class="cpic place-' + c.place + '">' + advScene(c.place) + '</div>' + (c.genre ? '<em class="ctag">' + esc(c.genre) + '</em>' : '')
    + '<small>Chapter ' + c.n + ' · ' + esc(c.foe.name) + ', ' + esc(c.foe.title.toLowerCase()) + ((advSave.ranks || {})[c.id] ? ' · best rank ' + (advSave.ranks || {})[c.id] : '') + '</small><h2>' + esc(c.name) + '</h2><p>' + esc(c.blurb) + '</p>'
    + '<div class="advgoal"><b>Soundclash: ' + esc(c.foe.name) + '</b><span>' + esc(c.goal.text) + '</span></div>'
    + '<div class="mbtns">' + (advRun && advRun.ch === c.id ? '<button class="act" id="advGo">Back to your duel song ›</button>' : '<button class="act" id="advGo"' + (advUnlocked(c) ? '' : ' disabled') + '>' + (advUnlocked(c) ? (advSave.done.includes(c.id) ? 'Play it again ›' : 'Land ›') : 'Locked') + '</button>')
    + '<button class="act alt" id="advExit">‹ Title</button></div></div>'
    + '<div class="advfoot"><span><span class="pad">D-pad</span>Fly</span><span><span class="pad round a">A</span>Land</span><span><span class="pad round b">B</span>Title</span></div></div>';
  s.querySelectorAll('[data-ch]').forEach((b) => {
    b.addEventListener('focus', () => { if (adv.sel !== +b.dataset.ch) { adv.sel = +b.dataset.ch; advMoveShip(); } });
    b.addEventListener('click', () => { if (adv.sel !== +b.dataset.ch) { adv.sel = +b.dataset.ch; advMoveShip(); } else advGo(); });
  });
  $('advGo').addEventListener('click', advGo);
  $('advExit').addEventListener('click', () => { closeAdventure(); openTitle(); });
  ADV_DUBS.forEach((d, i) => { const g = s.querySelector('[data-dub="' + i + '"]'); if (g) { const pt = advPointAt(i + 0.5); g.setAttribute('transform', 'translate(' + pt.x + ' ' + pt.y + ')'); } });
  advPlaceShip(advPointAt(adv.pos));
  const f = s.querySelector('.advnode.sel'); if (f) f.focus({ preventScroll: true });
}
function advPlaceShip(pt) { const ship = $('advShip'); if (!ship) return; ship.style.left = (pt.x / 12.8) + '%'; ship.style.top = (pt.y / 7.2) + '%'; ship.style.setProperty('--a', pt.a.toFixed(1) + 'deg'); }
// flying: the ship follows the route to the picked place, and picks up anything on the way
function advMoveShip() {
  const s = $('adv'); s.querySelectorAll('.advnode').forEach((b, i) => b.classList.toggle('sel', i === adv.sel));
  const card = $('advCard'); if (card) card.classList.add('away');
  cancelAnimationFrame(adv.fly); sfx('move');
  const target = adv.sel, from = adv.pos, dist = Math.abs(target - from), dur = reduceMotion ? 1 : Math.min(1400, 350 + dist * 550), t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    adv.pos = from + (target - from) * e;
    advPlaceShip(advPointAt(adv.pos));
    ADV_DUBS.forEach((d, i) => { if (i >= ADV_CHAPTERS.length - 1) return; const dubs = advSave.dubs || []; const lo = Math.min(from, target), hi = Math.max(from, target); if (!dubs.includes(d.id) && lo <= i + 0.5 && i + 0.5 <= hi && Math.abs(adv.pos - (i + 0.5)) < 0.05 && advUnlocked(ADV_CHAPTERS[i + 1])) advPickDub(d); });
    if (k < 1) adv.fly = requestAnimationFrame(step);
    else { const keep = document.activeElement; renderAdvMap(); const n = s.querySelector('[data-ch="' + adv.sel + '"]'); if (keep && keep.classList && keep.classList.contains('advnode') && n) n.focus({ preventScroll: true }); }
  };
  adv.fly = requestAnimationFrame(step);
}
function advPickDub(d) {
  advSave.dubs = advSave.dubs || []; advSave.dubs.push(d.id); lsSet('rig-adv', advSave);
  const g = $('adv').querySelector('[data-dub="' + ADV_DUBS.indexOf(d) + '"]'); if (g) g.classList.add('got');
  sfx('perfect'); rumble(120, 0.6); burstCenter(120);
  const t = el('div', 'dubtoast'); t.innerHTML = '<small>Memory fragment found</small><b>' + esc(d.name) + '</b><span>' + esc(d.lore) + '</span>'; $('adv').querySelector('.advmap').appendChild(t); setTimeout(() => t.classList.add('out'), 5200); setTimeout(() => t.remove(), 6000);
}
function advGo() {
  const c = ADV_CHAPTERS[adv.sel]; if (!advUnlocked(c)) { toast('Win the duel before this one first'); sfx('back'); return; }
  if (advRun && advRun.ch === c.id) return advResumeSong();
  adv.ch = c; advCutscene(c.intro, () => (c.n === 0 ? stageStart(c, 'rehearsal') : advDuelCard(c)), c);
}
// ---------------- cutscenes: a title card, then lines one at a time
function advCutscene(lines, after, c, titleCard = true) {
  const s = $('adv'); adv.mode = 'scene'; adv.lines = lines.slice(); adv.i = 0; adv.after = after; adv.heard = new Set();
  const left = c.foe ? ['zara', 'echo'] : ['zara'], right = c.foe ? [c.foe.id] : [];
  s.innerHTML = '<div class="advscene place-' + c.place + '">' + advScene(c.place)
    + '<div class="advcast left">' + left.map((k) => '<div class="actor" data-who="' + k + '">' + advChar(k) + '</div>').join('') + '</div>'
    + '<div class="advcast right">' + right.map((k) => '<div class="actor" data-who="' + k + '">' + advChar(k) + '</div>').join('') + '</div>'
    + (titleCard ? '<div class="advtitle" id="advTitle"><small>Chapter ' + c.n + '</small><b>' + esc(c.name) + '</b></div>' : '')
    + '<button class="advbox" id="advBox"><span class="who" id="advWho"></span><span class="say" id="advSay"></span><span class="hint"><span class="pad round a">A</span>Next · <span class="pad round b">B</span>Skip</span></button></div>';
  $('advBox').addEventListener('click', advNext);
  $('advBox').focus({ preventScroll: true });
  if (titleCard) { rumble(120, 0.5); setTimeout(() => { const t = $('advTitle'); if (t) t.classList.add('out'); advLine(); }, reduceMotion ? 300 : 1500); }
  else advLine();
}
function advLine() {
  const line = adv.lines[adv.i]; if (!line) return;
  if (line[0] === 'choice') return advChoice(line);
  const [who, text, shot] = line, cast = ADV_CAST[who] || { name: '' };
  const w = $('advWho'), say = $('advSay'); if (!w) return;
  w.textContent = cast.name; w.hidden = !cast.name; w.style.setProperty('--c', who === 'zara' ? 'var(--signal)' : who === 'echo' ? '#6ff0ff' : adv.ch && adv.ch.foe ? adv.ch.foe.color : 'var(--ink)');
  $('adv').querySelectorAll('.actor').forEach((a) => { a.classList.toggle('talk', a.dataset.who === who); a.classList.remove('jump'); if (a.dataset.who === who && /!/.test(text)) { void a.offsetWidth; a.classList.add('jump'); } });
  advCamera(who, shot); advStage();
  if (!adv.heard) adv.heard = new Set(); if (cast.name && !adv.heard.has(who)) { adv.heard.add(who); advTheme(who); }
  clearInterval(adv.typing); say.textContent = ''; let k = 0;
  if (reduceMotion) { say.textContent = text; return; }
  const act = $('adv').querySelector('.actor[data-who="' + who + '"]'); if (act) act.classList.add('speaking');
  adv.typing = setInterval(() => { k += 2; say.textContent = text.slice(0, k); if (k % 4 === 0 && /[a-z]/i.test(text[k] || '')) advBlip(who); if (k >= text.length) { clearInterval(adv.typing); adv.typing = 0; if (act) act.classList.remove('speaking'); } }, 22);
}
// a choice: two ways to answer. The tone carries into the showdown (cocky: the crowd starts cooler but Perfects count more; calm: the opposite)
function advChoice(line) {
  const [, prompt, opts] = line, box = $('advBox'); if (!box) return;
  clearInterval(adv.typing); adv.typing = 0;
  $('adv').querySelectorAll('.actor').forEach((a) => a.classList.remove('talk', 'speaking'));
  advCamera('zara', 'close');
  const w = $('advWho'), say = $('advSay'); w.hidden = false; w.textContent = 'Zara Kael'; w.style.setProperty('--c', 'var(--signal)'); say.innerHTML = '<em class="cprompt">' + esc(prompt) + '</em><span class="choices">' + opts.map((o, i) => '<button class="choice" data-ch="' + i + '"><b>' + esc(o.t) + '</b></button>').join('') + '</span>';
  box.classList.add('choosing');
  const pick = (i) => {
    const o = opts[i]; adv.tone = o.tone; box.classList.remove('choosing'); sfx('select'); rumble(60, 0.4);
    adv.lines = adv.lines.slice(0, adv.i).concat(o.say, adv.lines.slice(adv.i + 1)); // the chosen lines take the choice's place
    advLine(); box.focus({ preventScroll: true });
  };
  say.querySelectorAll('.choice').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); pick(+b.dataset.ch); }));
  const f = say.querySelector('.choice'); if (f) f.focus({ preventScroll: true });
}
// each character has a four-note motif, played the first time they speak in a scene
const ADV_MOTIF = { zara: [0, 4, 7, 12], echo: [12, 14, 12, 16], lana: [0, 2, 5, 9], kaelen: [7, 9, 7, 12], sevryn: [0, 0, 3, 5], maw: [0, -1, 0, -5] };
function advTheme(who) {
  const m = ADV_MOTIF[who]; if (!m || !opts.sfx || typeof sdVoice !== 'function' || !engine) return;
  const rival = { lana: 'lana', kaelen: 'kaelen', sevryn: 'sevryn', maw: 'maw' }[who] || null;
  m.forEach((iv, i) => setTimeout(() => { try { sdVoice(Math.round(iv * 7 / 12), 0.5, rival); } catch (e) {} }, i * 110));
}
function advNext() {
  const say = $('advSay'), line = adv.lines[adv.i];
  if (line && line[0] === 'choice') return;
  if (adv.typing && line) { clearInterval(adv.typing); adv.typing = 0; say.textContent = line[1]; return; } // first A finishes the line
  adv.i++; if (adv.i >= adv.lines.length) { const f = adv.after; adv.after = null; if (f) f(); return; }
  advLine();
}
function advSkip() { clearInterval(adv.typing); adv.typing = 0; const b = $('advBox'); if (b) b.classList.remove('choosing'); adv.i = adv.lines.length; const f = adv.after; adv.after = null; if (f) f(); }
// ---------------- the duel: make a song, then a showdown
function advDuelCard(c, refocus) {
  const s = $('adv'); adv.mode = 'duel';
  const best = (advSave.ranks || {})[c.id];
  s.innerHTML = '<div class="advscene place-' + c.place + '">' + advScene(c.place)
    + '<div class="advduel"><small>Duel · Chapter ' + c.n + (c.genre ? ' · ' + esc(c.genre) : '') + (best ? ' · best rank ' + best : '') + '</small><h2>Zara <i>vs</i> ' + esc(c.foe.name) + '</h2>'
    + '<p class="goal"><b>Make the song by playing it:</b> Echo calls each line, you play it back in time, and it becomes your song. Then ' + esc(c.foe.name) + ' plays it back at you in the Showdown.</p><p class="tip">Goal: ' + esc(c.goal.text) + '. ' + esc(c.goal.tip) + '</p>'
    + duelDrawHtml(c)
    + '<div class="mbtns"><button class="act" id="advFresh">Take the stage ›</button><button class="act alt" id="advStudio">Build it in the studio instead</button>' + (c.n === 1 ? '<button class="act alt" id="advDnb">Use the drum &amp; bass guide</button>' : '') + '<button class="act alt" id="advMap">‹ Map</button></div>'
    + '<p class="note">Your duel song is a normal Rig song: it is saved, and you can remix it in the studio after. From the studio, press <b>Showdown</b> at the top when you are ready.</p></div></div>';
  $('advFresh').addEventListener('click', () => stageStart(c, 'rehearsal'));
  $('advStudio').addEventListener('click', () => advStartSong(c, 'blank'));
  const d = $('advDnb'); if (d) d.addEventListener('click', () => advStartSong(c, 'dnb'));
  $('advMap').addEventListener('click', () => { adv.mode = 'map'; renderAdvMap(); });
  wireDuelDraw(c, (sel) => { advDuelCard(c, sel); });
  const f = refocus && s.querySelector(refocus); (f || $('advFresh')).focus({ preventScroll: true });
}
function hideoutTape() { return synthGet('hideout'); }
const chopSig = () => { const t = project.tracks.find((x) => x.kind === 'chop'); return t && t.st.song ? JSON.stringify(t.st.song.tracks.map((x) => x.steps)) : ''; };
function advStartSong(c, how) {
  closeAdventure();
  if (how === 'dnb') newProject('dnb', { style: 'jungle' }); else { newProject('blank', { kind: 'orbit' }); addTrack('shape'); select(tracksOf('orbit')[0].id); }
  project.name = 'Duel: ' + c.foe.name;
  if (c.goal.chop) { bank.chop = makeItem('Seraphim · last signal', hideoutTape(), SR, true); recomputeSlices(); const id = currentTrack && currentTrack.id; addTrack('chop'); if (id) select(id); }
  const cards = (adv.hand && adv.hand.ch === c.id ? adv.hand.pick : []).slice();
  for (const id of cards) { const k = CARD_POOL.find((x) => x.id === id); if (k && k.apply) k.apply(); }
  saveProject(true);
  advRun = { ch: c.id, projectId: project.id, cards, chop: c.goal.chop ? chopSig() : '' }; lsSet('rig-adv-run', advRun); adv.hand = null;
  renderDuelBar(); toast('Duel song started · press Showdown when ready'); sfx('gen');
}
async function advResumeSong() { closeAdventure(); if (project.id !== advRun.projectId) { const ok = await loadProject(advRun.projectId); if (!ok) { advRun = null; lsSet('rig-adv-run', null); toast('That duel song is gone · start a new one'); return openAdventure(); } } select('home'); renderDuelBar(); }
function advScore() {
  const parts = project.tracks.filter((t) => partNotes(t) > 0), notes = parts.reduce((n, t) => n + partNotes(t), 0);
  const drums = parts.some((t) => t.kind === 'orbit' && [0, 1, 2, 3].includes(t.st.model)) || (project.tracks.some((t) => t.kind === 'chop') && isGuided && isGuided());
  const tricks = parts.some((t) => t.st.part.notes.some((n) => n.k || n.c || n.r || n.m));
  const chopT = project.tracks.find((t) => t.kind === 'chop'), chopped = !!(chopT && !chopT.mute && advRun && advRun.chop && chopSig() !== advRun.chop);
  return { parts: parts.length, notes, drums, tricks, chopped };
}
function advGoalState(c) {
  const sc = advScore(), g = c.goal, rows = [['Parts', sc.parts + ' / ' + g.parts, sc.parts >= g.parts], ['Notes', sc.notes + ' / ' + g.notes, sc.notes >= g.notes]];
  if (g.drums) rows.push(['Drum part', sc.drums ? 'yes' : 'not yet', sc.drums]);
  if (g.tricks) rows.push(['Elektron trick', sc.tricks ? 'yes' : 'not yet', sc.tricks]);
  if (g.chop) rows.push(['Tape chopped', sc.chopped ? 'yes' : 'not yet', sc.chopped]);
  return { rows, ok: rows.every((r) => r[2]), sc };
}
function renderDuelBar() {
  let bar = $('duelbar');
  const on = advRun && project.id === advRun.projectId && $('title').hidden;
  if (!bar) { bar = el('section', 'duelbar'); bar.id = 'duelbar'; const app = $('app'); app.insertBefore(bar, $('railbar')); }
  bar.hidden = !on; if (!on) return;
  const c = ADV_CHAPTERS.find((x) => x.id === advRun.ch), st = advGoalState(c);
  const cards = duelCards().map((k) => [k.t, (() => { try { return k.ok(); } catch (e) { return false; } })()]);
  const sig = JSON.stringify(st.rows) + JSON.stringify(cards); if (bar.dataset.sig === sig) return; bar.dataset.sig = sig;
  bar.innerHTML = '<span class="dtag">Duel</span><b>vs ' + esc(c.foe.name) + '</b><span class="dgoals">' + st.rows.map(([n, v, ok]) => '<span class="' + (ok ? 'ok' : '') + '">' + (ok ? '✓ ' : '○ ') + n + ' ' + v + '</span>').join('')
    + cards.map(([n, ok]) => '<span class="card' + (ok ? ' ok' : '') + '">' + (ok ? '★ ' : '☆ ') + esc(n) + '</span>').join('') + '</span>'
    + '<button class="act' + (st.ok ? ' ready' : ' alt') + '" id="duelGo">Showdown ›</button><button class="act alt" id="duelMap">Map</button>';
  $('duelGo').addEventListener('click', () => stageStart(c, 'showdown'));
  $('duelMap').addEventListener('click', () => { stopEverything(); saveProject(true); openAdventure(); });
}
function advShowdown(c) {
  stopEverything(); saveProject(true);
  const st = advGoalState(c), s = $('adv') || (openAdventure(), $('adv'));
  s.hidden = false; adv.mode = 'showdown'; adv.ch = c;
  s.innerHTML = '<div class="advscene showdown place-' + c.place + '">' + advScene(c.place)
    + '<div class="advcast left"><div class="actor talk" data-who="zara">' + advChar('zara') + '</div></div><div class="advcast right"><div class="actor" data-who="foe">' + advChar(c.foe.id) + '</div></div>'
    + '<div class="sdhud"><small>Showdown</small><b>Zara <i>vs</i> ' + esc(c.foe.name) + '</b><div class="sdmeter"><i id="sdFill"></i></div><span id="sdText">Playing your song…</span></div>'
    + '<button class="advbox" id="sdSkip"><span class="say">The channel is open…</span><span class="hint"><span class="pad round a">A</span>Skip ahead</span></button></div>';
  const fill = $('sdFill'), target = st.ok ? 100 : Math.min(85, 30 + st.sc.parts * 15 + Math.min(30, st.sc.notes)), dur = reduceMotion ? 600 : 7000, t0 = performance.now();
  let done = false;
  const finish = () => {
    if (done) return; done = true; clearInterval(tick); playToggle && isPlayingAny() && playToggle();
    fill.style.width = target + '%';
    if (st.ok) {
      if (!advSave.done.includes(c.id)) advSave.done.push(c.id); lsSet('rig-adv', advSave); advRun = null; lsSet('rig-adv-run', null); renderDuelBar();
      burstCenter(300); rumble(400, 1); sfx('zone');
      advCutscene(c.win, () => { const card = { place: c.place, n: c.n, name: c.name, foe: c.foe }; void card; openAdventure(); toast('Duel won · new place unlocked'); }, c, false);
    } else { sfx('miss'); advCutscene(c.lose.concat([['echo', 'Still needed: ' + st.rows.filter((r) => !r[2]).map((r) => r[0] + ' (' + r[1] + ')').join(', ') + '. Your song is saved.']]), () => advResumeSong(), c, false); }
  };
  ensureAudio().then(() => { if (!isPlayingAny()) playToggle(); });
  const tick = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / dur); fill.style.width = (target * k).toFixed(1) + '%'; if (k >= 1) finish(); }, 50);
  $('sdSkip').addEventListener('click', finish); $('sdSkip').focus({ preventScroll: true });
}
function advBack() {
  if (adv.mode === 'scene') return advSkip();
  if (adv.mode === 'duel') { adv.mode = 'map'; renderAdvMap(); sfx('back'); return; }
  if (adv.mode === 'showdown') return;
  closeAdventure(); openTitle(); sfx('back');
}
