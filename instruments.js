'use strict';
// Rig preview: instruments
// ---------------------------------------------------------------- knob helpers
const K = (id, label, min, max, d, fmt = 'pct', curve = 'lin') => ({ id, label, min, max, d, fmt, curve });
const mapVal = (k, n) => k.curve === 'exp' ? k.min * Math.pow(k.max / k.min, n) : k.min + (k.max - k.min) * n;
function fmtVal(k, v) {
  switch (k.fmt) {
    case 'st': { const r = Math.round(v); return (r > 0 ? '+' : '') + r + ' st'; }
    case 'ct': { const r = Math.round(v); return (r > 0 ? '+' : '') + r + ' ct'; }
    case 'db': return Math.round(v) + ' dB';
    case 'time': return v < 1 ? Math.round(v * 1000) + ' ms' : v.toFixed(1) + ' s';
    case 'glide': return v < 0.004 ? 'off' : (v < 1 ? Math.round(v * 1000) + ' ms' : v.toFixed(1) + ' s');
    case 'hz': return v >= 1000 ? (v / 1000).toFixed(v < 10000 ? 1 : 0) + ' kHz' : Math.round(v) + ' Hz';
    case 'bits': return Math.round(v) + ' bit';
    case 'ms': return Math.round(v) + ' ms';
    case 'int': return String(Math.round(v));
    case 'bpm': return Math.round(v) + ' bpm';
    default: return Math.round(v * 100) + '%';
  }
}

// ---------------------------------------------------------------- instruments
const NOTE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], pentatonic: [0, 2, 4, 7, 9],
  lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], 'harmonic minor': [0, 2, 3, 5, 7, 8, 11], 'melodic minor': [0, 2, 3, 5, 7, 9, 11],
  blues: [0, 3, 5, 6, 7, 10], hirajoshi: [0, 2, 3, 7, 8], 'in-sen': [0, 1, 5, 7, 10], 'whole tone': [0, 2, 4, 6, 8, 10], egyptian: [0, 2, 5, 7, 10], chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] };

const INSTRUMENTS = [
  {
    key: 'macro', name: 'Macro', accent: '#ffd23f', hero: 'scope', panel: 'macro',
    scale: { root: 2, mode: 'dorian', oct: 3 },
    models: ['Virtual analog', 'Waveshaper', '2-op FM', 'Formant', 'Harmonic', 'Wavetable', 'Chords', 'Speech'],
    voiceModes: [['Poly', 8], ['Mono', 1], ['Unison', 1]],
    xy: ['timbre', 'morph'], hint: 'drag: sideways = Timbre, up and down = Morph',
    pages: [
      { name: 'Sound', knobs: [K('harmonics', 'Harmonics', 0, 1, 0.62), K('timbre', 'Timbre', 0, 1, 0.42), K('morph', 'Morph', 0, 1, 0.58), K('pitch', 'Pitch', -12, 12, 0.5, 'st'),
        K('decay', 'Decay', 0.05, 6, 0.32, 'time', 'exp'), K('color', 'Color', 0, 1, 0.55), K('level', 'Level', -30, 0, 0.8, 'db'), K('aux', 'Aux mix', 0, 1, 0)] },
      { name: 'Envelope', knobs: [K('attack', 'Attack', 0.001, 3, 0.25, 'time', 'exp'), K('sustain', 'Sustain', 0, 1, 0.7), K('release', 'Release', 0.02, 6, 0.55, 'time', 'exp'), K('glide', 'Glide', 0.001, 1, 0, 'glide', 'exp'),
        K('spread', 'Spread', 0, 50, 0.24, 'ct'), K('velTimbre', 'Vel > Timbre', 0, 1, 0.3), K('width', 'Width', 0, 1, 0.5), K('space', 'Space', 0, 1, 0.25)] }
    ],
    presets: [
      { name: 'Glass Organ', model: 5, v: { harmonics: 0.62, timbre: 0.42, morph: 0.58, decay: 0.32, color: 0.55, aux: 0, attack: 0.25, sustain: 0.7, release: 0.55, space: 0.25 } },
      { name: 'Warm Brass', model: 0, v: { harmonics: 0.3, timbre: 0.6, morph: 0.2, decay: 0.5, color: 0.45, aux: 0.2, attack: 0.45, sustain: 0.8, release: 0.45, space: 0.15 } },
      { name: 'Bell Tree', model: 2, v: { harmonics: 0.62, timbre: 0.55, morph: 0.75, decay: 0.62, color: 0.8, aux: 0, attack: 0, sustain: 0, release: 0.7, space: 0.4 } },
      { name: 'Choir Pad', model: 7, v: { harmonics: 0.15, timbre: 0.45, morph: 0.35, decay: 0.8, color: 0.6, aux: 0.1, attack: 0.75, sustain: 0.9, release: 0.75, space: 0.5 } },
      { name: 'Chord Stab', model: 6, v: { harmonics: 0.3, timbre: 0.2, morph: 0.1, decay: 0.28, color: 0.6, aux: 0, attack: 0, sustain: 0.15, release: 0.4, space: 0.3 } }
    ]
  },
  {
    key: 'shape', name: 'Shape', accent: '#ff6b8b', hero: 'spectrum', panel: 'shape',
    scale: { root: 9, mode: 'minor', oct: 2 },
    models: [['Saw swarm', 'analog'], ['Sync', 'analog'], ['Buzz', 'digital'], ['Vowel', 'formant'], ['Additive', 'digital'], ['Feedback FM', 'FM'],
      ['Plucked', 'physical'], ['Bells', 'FM'], ['Kick', 'drum'], ['Noise', 'noise']],
    voiceModes: [['Poly', 4], ['Mono', 1], ['Unison', 1]],
    xy: ['timbre', 'color'], hint: 'drag: sideways = Timbre, up and down = Color',
    pages: [
      { name: 'Sound', knobs: [K('timbre', 'Timbre', 0, 1, 0.38), K('color', 'Color', 0, 1, 0.55), K('pitch', 'Pitch', -24, 24, 0.5, 'st'), K('fine', 'Fine', -50, 50, 0.5, 'ct'),
        K('attack', 'Attack', 0.001, 2, 0.12, 'time', 'exp'), K('decay', 'Decay', 0.02, 6, 0.6, 'time', 'exp'), K('bits', 'Bits', 2, 16, 0.71, 'bits'), K('rate', 'Rate', 2000, 48000, 0.87, 'hz', 'exp')] },
      { name: 'Envelope', knobs: [K('sustain', 'Sustain', 0, 1, 0.6), K('release', 'Release', 0.02, 6, 0.45, 'time', 'exp'), K('glide', 'Glide', 0.001, 1, 0, 'glide', 'exp'), K('spread', 'Spread', 0, 50, 0.3, 'ct'),
        K('velTimbre', 'Vel > Timbre', 0, 1, 0.2), K('width', 'Width', 0, 1, 0.4), K('space', 'Space', 0, 1, 0.15), K('level', 'Level', -30, 0, 0.8, 'db')] }
    ],
    presets: [
      { name: 'Chip Choir', model: 3, v: { timbre: 0.38, color: 0.55, attack: 0.12, decay: 0.6, bits: 0.71, rate: 0.87, sustain: 0.6, release: 0.45, space: 0.15 } },
      { name: 'Swarm Lead', model: 0, v: { timbre: 0.45, color: 0.6, attack: 0.05, decay: 0.7, bits: 1, rate: 1, sustain: 0.8, release: 0.4, space: 0.2 } },
      { name: 'Crushed Pluck', model: 6, v: { timbre: 0.6, color: 0.45, attack: 0, decay: 0.55, bits: 0.43, rate: 0.55, sustain: 0, release: 0.4, space: 0.2 } },
      { name: 'Dirty Kick', model: 8, v: { timbre: 0.4, color: 0.6, attack: 0, decay: 0.4, bits: 0.6, rate: 0.75, sustain: 0, release: 0.3, space: 0 } },
      { name: 'Buzz Saw', model: 2, v: { timbre: 0.75, color: 0.3, attack: 0.02, decay: 0.65, bits: 1, rate: 1, sustain: 0.7, release: 0.35, space: 0.1 } }
    ]
  },
  {
    key: 'resonator', name: 'Resonator', accent: '#35f0c9', hero: 'strings', panel: 'resonator',
    scale: { root: 4, mode: 'minor', oct: 3 },
    models: ['Modal', 'Sympathetic strings', 'Inharmonic string', 'FM voice', 'Chord strings', 'String and reverb'],
    voiceModes: [['1', 1], ['2', 2], ['4', 4]], defaultMode: 2,
    xy: ['position', 'brightness'], hint: 'drag: sideways = Position, up and down = Brightness',
    pages: [
      { name: 'Sound', knobs: [K('structure', 'Structure', 0, 1, 0.64), K('brightness', 'Brightness', 0, 1, 0.55), K('damping', 'Damping', 0.3, 12, 0.6, 'time', 'exp'), K('position', 'Position', 0.02, 0.5, 0.58),
        K('pitch', 'Pitch', -12, 12, 0.5, 'st'), K('excite', 'Excite', 0, 1, 0.6), K('width', 'Width', 0, 1, 0.7), K('level', 'Level', -30, 0, 0.8, 'db')] },
      { name: 'Exciter', knobs: [K('mallet', 'Mallet', 0, 1, 0.5), K('strum', 'Strum', 0, 120, 0.25, 'ms'), K('release', 'Release', 0.05, 3, 0.4, 'time', 'exp'), K('sympathy', 'Sympathy', 0, 1, 0.5),
        K('detune', 'Detune', 0, 40, 0.2, 'ct'), K('space', 'Space', 0, 1, 0.3), K('velocity', 'Velocity', 0, 1, 0.6), K('tone', 'Tone', 0, 1, 0.85)] }
    ],
    presets: [
      { name: 'Glass Harp', model: 1, v: { structure: 0.64, brightness: 0.55, damping: 0.6, position: 0.58, excite: 0.6, mallet: 0.5, sympathy: 0.5, space: 0.3 } },
      { name: 'Koto Room', model: 5, v: { structure: 0.3, brightness: 0.7, damping: 0.45, position: 0.3, excite: 0.7, mallet: 0.8, sympathy: 0.2, space: 0.55 } },
      { name: 'Wood Bars', model: 0, v: { structure: 0.55, brightness: 0.45, damping: 0.35, position: 0.4, excite: 0.7, mallet: 0.6, space: 0.2 } },
      { name: 'Strummed Harp', model: 4, v: { structure: 0.1, brightness: 0.6, damping: 0.55, position: 0.5, excite: 0.6, mallet: 0.4, strum: 0.35, space: 0.35 } },
      { name: 'Metal Wire', model: 2, v: { structure: 0.8, brightness: 0.8, damping: 0.5, position: 0.2, excite: 0.7, mallet: 0.9, detune: 0.4, space: 0.2 } }
    ]
  },
  {
    key: 'modal', name: 'Modal voice', accent: '#b9a3ff', hero: 'plate', panel: 'modal',
    scale: { root: 7, mode: 'major', oct: 3 },
    models: [],
    voiceModes: [['Mono', 1], ['2', 2], ['4', 4]], defaultMode: 1,
    xy: ['geometry', 'position'], hint: 'drag: sideways = Geometry, up and down = Position',
    pages: [
      { name: 'Resonator', knobs: [K('geometry', 'Geometry', 0, 1, 0.46), K('brightness', 'Brightness', 0, 1, 0.6), K('damping', 'Damping', 0.2, 10, 0.55, 'time', 'exp'), K('position', 'Position', 0, 1, 0.3),
        K('space', 'Space', 0, 1, 0.4), K('contour', 'Contour', 0, 1, 0.55), K('pitch', 'Pitch', -12, 12, 0.5, 'st'), K('level', 'Level', -30, 0, 0.8, 'db')] },
      { name: 'Exciters', knobs: [K('bow', 'Bow', 0, 1, 0.72), K('blow', 'Blow', 0, 1, 0), K('strike', 'Strike', 0, 1, 0.45), K('bowTimbre', 'Bow timbre', 0, 1, 0.4),
        K('blowTimbre', 'Blow timbre', 0, 1, 0.5), K('strikeHard', 'Hardness', 0, 1, 0.4), K('velocity', 'Velocity', 0, 1, 0.5), K('tone', 'Tone', 0, 1, 0.85)] }
    ],
    presets: [
      { name: 'Bowed Bell', v: { geometry: 0.46, brightness: 0.6, damping: 0.55, position: 0.3, space: 0.4, contour: 0.55, bow: 0.72, blow: 0, strike: 0.45 } },
      { name: 'Breath Pipe', v: { geometry: 0.05, brightness: 0.5, damping: 0.45, position: 0.2, space: 0.35, contour: 0.65, bow: 0, blow: 0.8, strike: 0.1, blowTimbre: 0.4 } },
      { name: 'Struck Plate', v: { geometry: 0.4, brightness: 0.7, damping: 0.65, position: 0.6, space: 0.3, contour: 0.1, bow: 0, blow: 0, strike: 0.9, strikeHard: 0.7 } },
      { name: 'Cello Ghost', v: { geometry: 0.02, brightness: 0.4, damping: 0.4, position: 0.15, space: 0.5, contour: 0.8, bow: 0.9, blow: 0.15, strike: 0, bowTimbre: 0.3 } },
      { name: 'Glass Chime', v: { geometry: 0.82, brightness: 0.85, damping: 0.6, position: 0.45, space: 0.45, contour: 0.05, bow: 0, blow: 0, strike: 0.85, strikeHard: 0.9 } }
    ]
  }
  ,
  {
    key: 'orbit', name: 'Orbit', accent: '#ff9ef0', hero: 'orbit', panel: 'orbit', isNew: true,
    scale: { root: 0, mode: 'minor', oct: 2 },
    models: ['Kick', 'Snare', 'Metal', 'Perc', 'Tone', 'Chord'],
    voiceModes: [['Poly', 8], ['Choke', 1]],
    xy: ['color', 'shape'], hint: 'drag: sideways = Color, up and down = Shape',
    pages: [
      { name: 'Machine', knobs: [K('pitch', 'Pitch', -12, 12, 0.5, 'st'), K('decay', 'Decay', 0.03, 4, 0.4, 'time', 'exp'), K('color', 'Color', 0, 1, 0.4), K('shape', 'Shape', 0, 1, 0.4),
        K('sweep', 'Sweep', 0, 1, 0.35), K('contour', 'Contour', 0, 1, 0.2), K('punch', 'Punch', 0, 1, 0.35), K('level', 'Level', -30, 0, 0.8, 'db')] },
      { name: 'Track', knobs: [K('tone', 'Filter', 0, 1, 1), K('space', 'Space', 0, 1, 0.1), K('drive', 'Drive', 0, 1, 0.1), K('noise', 'Noise', 0, 1, 0.35),
        K('velColor', 'Vel > Color', 0, 1, 0.3), K('attack', 'Attack', 0.001, 1, 0, 'time', 'exp'), K('spread', 'Spread', 0, 50, 0.2, 'ct'), K('width', 'Width', 0, 1, 0.25)] }
    ],
    presets: [
      { name: 'Sub Kick', model: 0, v: { decay: 0.5, color: 0.15, shape: 0.35, sweep: 0.5, contour: 0.25, punch: 0.55, drive: 0.15, noise: 0.1, width: 0 } },
      { name: 'Crack Snare', model: 1, v: { decay: 0.4, color: 0.55, shape: 0.5, sweep: 0.3, contour: 0.1, punch: 0.4, noise: 0.6, space: 0.15, width: 0.1 } },
      { name: 'Tin Hats', model: 2, v: { decay: 0.14, color: 0.6, shape: 0.4, sweep: 0.05, contour: 0, punch: 0.1, noise: 0.3, width: 0.3 } },
      { name: 'Wood Perc', model: 3, v: { decay: 0.3, color: 0.45, shape: 0.3, sweep: 0.25, contour: 0.1, punch: 0.2, width: 0.4 } },
      { name: 'Glass Tone', model: 4, v: { decay: 0.6, color: 0.35, shape: 0.5, sweep: 0, contour: 0.4, punch: 0, space: 0.35 } },
      { name: 'Space Chord', model: 5, v: { decay: 0.68, color: 0.3, shape: 0.5, sweep: 0, contour: 0.5, punch: 0, space: 0.5, spread: 0.3 } }
    ]
  },
  {
    key: 'flux', name: 'Flux', accent: '#6ff3ff', hero: 'spectrum', panel: 'macro', isNew: true,
    scale: { root: 2, mode: 'dorian', oct: 4 },
    models: ['Glass', 'Organ', 'Voice', 'Digital', 'Bells', 'Dunes'],
    voiceModes: [['Poly', 8], ['Mono', 1], ['Unison', 1]],
    xy: ['scan', 'motion'], hint: 'drag: sideways = Scan (where in the wavetable), up and down = Motion',
    pages: [
      { name: 'Sound', knobs: [K('scan', 'Scan', 0, 1, 0.35), K('motion', 'Motion', 0, 1, 0.4), K('rate', 'Rate', 0.05, 8, 0.4, 'hz', 'exp'), K('fm', 'Shimmer', 0, 1, 0.12),
        K('bright', 'Bright', 0, 1, 0.6), K('drive', 'Drive', 0, 1, 0.1), K('decay', 'Decay', 0.05, 6, 0.5, 'time', 'exp'), K('level', 'Level', -30, 0, 0.8, 'db')] },
      { name: 'Envelope', knobs: [K('attack', 'Attack', 0.001, 3, 0.2, 'time', 'exp'), K('sustain', 'Sustain', 0, 1, 0.7), K('release', 'Release', 0.02, 6, 0.5, 'time', 'exp'), K('glide', 'Glide', 0.001, 1, 0, 'glide', 'exp'),
        K('spread', 'Spread', 0, 50, 0.3, 'ct'), K('velTimbre', 'Vel > Motion', 0, 1, 0.3), K('width', 'Width', 0, 1, 0.5), K('space', 'Space', 0, 1, 0.3)] }],
    presets: [
      { name: 'Signal Glass', model: 0, v: { scan: 0.3, motion: 0.5, rate: 0.35, fm: 0.15, bright: 0.65, drive: 0.05, decay: 0.5, attack: 0.1, sustain: 0.7, release: 0.55, space: 0.35 } },
      { name: 'Cathedral Organ', model: 1, v: { scan: 0.55, motion: 0.25, rate: 0.25, fm: 0, bright: 0.5, drive: 0.1, decay: 0.7, attack: 0.3, sustain: 0.9, release: 0.6, space: 0.5 } },
      { name: 'Choir of Wires', model: 2, v: { scan: 0.45, motion: 0.6, rate: 0.3, fm: 0.1, bright: 0.55, drive: 0, decay: 0.6, attack: 0.55, sustain: 0.85, release: 0.65, space: 0.55, width: 0.7 } },
      { name: 'Data Lead', model: 3, v: { scan: 0.6, motion: 0.35, rate: 0.55, fm: 0.25, bright: 0.75, drive: 0.35, decay: 0.4, attack: 0.01, sustain: 0.6, release: 0.3, space: 0.15 } },
      { name: 'Night Bells', model: 4, v: { scan: 0.35, motion: 0.45, rate: 0.2, fm: 0.3, bright: 0.6, drive: 0, decay: 0.75, attack: 0.005, sustain: 0, release: 0.8, space: 0.6 } }
    ]
  },
  {
    key: 'prism', name: 'Prism', accent: '#7a9bff', hero: 'spectrum', panel: 'macro', isNew: true,
    scale: { root: 9, mode: 'minor', oct: 3 },
    models: ['Stack', 'Branch', 'Pairs', 'Fan', 'Twin', 'Organ'],
    voiceModes: [['Poly', 8], ['Mono', 1], ['Unison', 1]],
    xy: ['fm', 'feedback'], hint: 'drag: sideways = FM amount, up and down = Feedback',
    pages: [
      { name: 'Sound', knobs: [K('fm', 'FM amount', 0, 1, 0.4), K('feedback', 'Feedback', 0, 1, 0.15), K('ratioB', 'Ratio B', 0, 1, 0.33), K('ratioC', 'Ratio C', 0, 1, 0.42),
        K('ratioD', 'Ratio D', 0, 1, 0.5), K('opDecay', 'Mod decay', 0.02, 4, 0.35, 'time', 'exp'), K('decay', 'Decay', 0.05, 6, 0.45, 'time', 'exp'), K('level', 'Level', -30, 0, 0.8, 'db')] },
      { name: 'Envelope', knobs: [K('attack', 'Attack', 0.001, 3, 0.05, 'time', 'exp'), K('sustain', 'Sustain', 0, 1, 0.6), K('release', 'Release', 0.02, 6, 0.45, 'time', 'exp'), K('glide', 'Glide', 0.001, 1, 0, 'glide', 'exp'),
        K('spread', 'Spread', 0, 50, 0.3, 'ct'), K('velFM', 'Vel > FM', 0, 1, 0.5), K('width', 'Width', 0, 1, 0.4), K('space', 'Space', 0, 1, 0.25)] }],
    presets: [
      { name: 'Tin Piano', model: 2, v: { fm: 0.35, feedback: 0.05, ratioB: 1, ratioC: 0.17, ratioD: 0.33, opDecay: 0.3, decay: 0.55, attack: 0.003, sustain: 0.2, release: 0.5, space: 0.3 } },
      { name: 'Chrome Bass', model: 0, v: { fm: 0.55, feedback: 0.2, ratioB: 0.17, ratioC: 0.33, ratioD: 0.17, opDecay: 0.22, decay: 0.4, attack: 0.002, sustain: 0.5, release: 0.25, space: 0.1 } },
      { name: 'Signal Bell', model: 3, v: { fm: 0.45, feedback: 0.1, ratioB: 0.42, ratioC: 0.68, ratioD: 0.85, opDecay: 0.5, decay: 0.7, attack: 0.001, sustain: 0, release: 0.75, space: 0.5 } },
      { name: 'Twin Lead', model: 4, v: { fm: 0.5, feedback: 0.3, ratioB: 0.33, ratioC: 0.33, ratioD: 0.42, opDecay: 0.8, decay: 0.6, attack: 0.02, sustain: 0.8, release: 0.3, space: 0.2 } },
      { name: 'Drawbar Dusk', model: 5, v: { fm: 0.2, feedback: 0, ratioB: 0.33, ratioC: 0.42, ratioD: 0.55, opDecay: 1, decay: 0.7, attack: 0.25, sustain: 0.85, release: 0.5, space: 0.4 } }
    ]
  },
  {
    key: 'drift', name: 'Drift', accent: '#caff5e', hero: 'scope', panel: 'macro', isNew: true,
    scale: { root: 2, mode: 'minor', oct: 3 },
    models: ['Warm poly', 'Dream', 'Glass keys', 'Tape strings', 'Hollow', 'Low sun'],
    voiceModes: [['Poly', 8], ['Mono', 1], ['Unison', 1]],
    xy: ['cutoff', 'resonance'], hint: 'drag: sideways = Cutoff, up and down = Resonance',
    pages: [
      { name: 'Sound', knobs: [K('cutoff', 'Cutoff', 0, 1, 0.55), K('resonance', 'Resonance', 0, 1, 0.25), K('envAmt', 'Env amount', 0, 1, 0.45), K('drift', 'Drift', 0, 1, 0.35),
        K('detune', 'Detune', 0, 1, 0.4), K('sub', 'Sub', 0, 1, 0.35), K('decay', 'Decay', 0.05, 6, 0.45, 'time', 'exp'), K('level', 'Level', -30, 0, 0.8, 'db')] },
      { name: 'Envelope', knobs: [K('attack', 'Attack', 0.001, 3, 0.15, 'time', 'exp'), K('sustain', 'Sustain', 0, 1, 0.75), K('release', 'Release', 0.02, 6, 0.5, 'time', 'exp'), K('glide', 'Glide', 0.001, 1, 0, 'glide', 'exp'),
        K('spread', 'Spread', 0, 50, 0.35, 'ct'), K('velCut', 'Vel > Filter', 0, 1, 0.5), K('width', 'Width', 0, 1, 0.5), K('space', 'Space', 0, 1, 0.25)] }],
    presets: [
      { name: 'First Light', model: 0, v: { cutoff: 0.5, resonance: 0.2, envAmt: 0.5, drift: 0.4, detune: 0.45, sub: 0.3, decay: 0.5, attack: 0.1, sustain: 0.8, release: 0.55, space: 0.3 } },
      { name: 'Dream Pad', model: 1, v: { cutoff: 0.38, resonance: 0.15, envAmt: 0.25, drift: 0.55, detune: 0.6, sub: 0.25, decay: 0.8, attack: 0.7, sustain: 0.9, release: 0.8, space: 0.55, width: 0.8 } },
      { name: 'Patient Keys', model: 2, v: { cutoff: 0.62, resonance: 0.3, envAmt: 0.6, drift: 0.25, detune: 0.2, sub: 0.2, decay: 0.35, attack: 0.003, sustain: 0.25, release: 0.45, space: 0.35 } },
      { name: 'VHS Strings', model: 3, v: { cutoff: 0.45, resonance: 0.1, envAmt: 0.2, drift: 0.7, detune: 0.75, sub: 0.15, decay: 0.7, attack: 0.6, sustain: 0.9, release: 0.7, space: 0.5, width: 0.85 } },
      { name: 'Low Sun', model: 5, v: { cutoff: 0.4, resonance: 0.35, envAmt: 0.55, drift: 0.2, detune: 0.1, sub: 0.7, decay: 0.4, attack: 0.005, sustain: 0.6, release: 0.35, space: 0.1 } }
    ]
  },
  {
    key: 'cipher', name: 'Cipher', accent: '#ff7a5c', hero: 'scope', panel: 'macro', isNew: true,
    scale: { root: 0, mode: 'minor', oct: 3 },
    models: ['Table', 'Harmonic', 'FM', 'Vowel', 'Super', 'Grit'],
    voiceModes: [['Poly', 8], ['Mono', 1], ['Unison', 1]],
    xy: ['timbre', 'shape'], hint: 'drag: sideways = Timbre, up and down = Shape — the two macros reshape whichever engine you pick',
    pages: [
      { name: 'Sound', knobs: [K('wave', 'Wave', 0, 1, 0.4), K('timbre', 'Timbre', 0, 1, 0.5), K('shape', 'Shape', 0, 1, 0.4), K('bright', 'Bright', 0, 1, 0.6),
        K('drive', 'Drive', 0, 1, 0.12), K('sub', 'Sub', 0, 1, 0.2), K('decay', 'Decay', 0.05, 6, 0.45, 'time', 'exp'), K('level', 'Level', -30, 0, 0.78, 'db')] },
      { name: 'Envelope', knobs: [K('attack', 'Attack', 0.001, 3, 0.06, 'time', 'exp'), K('sustain', 'Sustain', 0, 1, 0.7), K('release', 'Release', 0.02, 6, 0.4, 'time', 'exp'), K('glide', 'Glide', 0.001, 1, 0, 'glide', 'exp'),
        K('spread', 'Spread', 0, 50, 0.3, 'ct'), K('velTimbre', 'Vel > Timbre', 0, 1, 0.4), K('width', 'Width', 0, 1, 0.45), K('space', 'Space', 0, 1, 0.25)] }],
    presets: [
      { name: 'Glass Table', model: 0, v: { wave: 0.35, timbre: 0.45, shape: 0.4, bright: 0.68, drive: 0.08, sub: 0.15, decay: 0.5, attack: 0.02, sustain: 0.6, release: 0.45, space: 0.35 } },
      { name: 'Drawbar Air', model: 1, v: { wave: 0.6, timbre: 0.35, shape: 0.6, bright: 0.55, drive: 0.05, sub: 0.2, decay: 0.7, attack: 0.25, sustain: 0.9, release: 0.6, space: 0.45 } },
      { name: 'Chrome Bell', model: 2, v: { wave: 0.4, timbre: 0.62, shape: 0.5, bright: 0.72, drive: 0.1, sub: 0.1, decay: 0.7, attack: 0.002, sustain: 0.1, release: 0.7, space: 0.4 } },
      { name: 'Choir Vowel', model: 3, v: { wave: 0.35, timbre: 0.5, shape: 0.3, bright: 0.6, drive: 0.06, sub: 0.15, decay: 0.6, attack: 0.3, sustain: 0.85, release: 0.6, space: 0.5, width: 0.7 } },
      { name: 'Super Dawn', model: 4, v: { wave: 0.5, timbre: 0.6, shape: 0.5, bright: 0.66, drive: 0.2, sub: 0.3, decay: 0.5, attack: 0.08, sustain: 0.85, release: 0.5, space: 0.3, width: 0.8 } },
      { name: 'Grit Drone', model: 5, v: { wave: 0.5, timbre: 0.4, shape: 0.55, bright: 0.5, drive: 0.3, sub: 0.45, decay: 0.8, attack: 0.2, sustain: 0.9, release: 0.7, space: 0.4 } }
    ]
  },
  {
    key: 'crate', name: 'Crate', kind: 'crate', accent: '#ffc24d', hero: 'orbit', panel: 'macro', isNew: true,
    scale: { root: 0, mode: 'chromatic', oct: 2 },
    models: ['Street kit', 'Street kit II'],
    voiceModes: [['Poly', 10], ['Choke', 1]],
    xy: ['tone', 'decay'], hint: 'each pad is one sample · drag: sideways = Filter, up and down = Decay',
    pages: [
      { name: 'Sound', knobs: [K('start', 'Start', 0, 1, 0), K('pitch', 'Pitch', -12, 12, 0.5, 'st'), K('decay', 'Decay', 0.03, 4, 0.5, 'time', 'exp'), K('tone', 'Filter', 0, 1, 1),
        K('punch', 'Punch', 0, 1, 0.3), K('width', 'Width', 0, 1, 0.25), K('space', 'Space', 0, 1, 0.1), K('level', 'Level', -30, 0, 0.8, 'db')] }],
    presets: [
      { name: 'Street Kit', v: { start: 0, pitch: 0.5, decay: 0.5, tone: 1, punch: 0.3 } },
      { name: 'Basement', v: { start: 0, pitch: 0.42, decay: 0.42, tone: 0.55, punch: 0.45, space: 0.2 } },
      { name: 'Chrome Kit', v: { start: 0, pitch: 0.58, decay: 0.3, tone: 1, punch: 0.6, space: 0.05 } },
      { name: 'Dust Kit', v: { start: 0.05, pitch: 0.46, decay: 0.6, tone: 0.4, punch: 0.2, space: 0.3 } }
    ]
  },
  {
    key: 'ambient', name: 'Ambient', kind: 'ambient', accent: '#8fd3ff', hero: 'aurora', panel: 'ambient', isNew: true,
    scale: { root: 2, mode: 'major', oct: 3 },
    models: ['Drone', 'Slow pads', 'Glacier', 'Night field', 'Tape memory', 'Soundscape', 'Memory', 'Signal drift', 'Datawake', 'Hollow sky'],
    voiceModes: [['Pad', 6], ['Bell', 8], ['Swell', 4]],
    xy: ['bright', 'evolve'], hint: 'drag: sideways = Brightness, up and down = Evolve',
    pages: [
      { name: 'Scene', knobs: [K('drone', 'Drone', 0, 1, 0.6), K('pad', 'Pads', 0, 1, 0.5), K('bells', 'Bells', 0, 1, 0.25), K('texture', 'Texture', 0, 1, 0.3),
        K('samples', 'Samples', 0, 1, 0.6), K('evolve', 'Evolve', 0, 1, 0.5), K('bright', 'Brightness', 0, 1, 0.45), K('space', 'Space', 0, 1, 0.75)] },
      { name: 'Motion', knobs: [K('density', 'Density', 0, 1, 0.4), K('change', 'Change every', 2, 30, 0.45, 'time', 'exp'), K('grain', 'Grain size', 0.04, 1.5, 0.6, 'time', 'exp'), K('scatter', 'Pitch scatter', 0, 1, 0.35),
        K('reverse', 'Reverse', 0, 1, 0.3), K('wobble', 'Tape wobble', 0, 1, 0.25), K('echo', 'Echo', 0, 1, 0.35), K('level', 'Level', -30, 0, 0.8, 'db')] }
    ],
    presets: [
      { name: 'Harbor Fog', model: 0, v: { drone: 0.7, pad: 0.35, bells: 0.15, texture: 0.35, samples: 0.5, evolve: 0.5, bright: 0.35, space: 0.8, density: 0.35, change: 0.5, grain: 0.65, scatter: 0.3, reverse: 0.3, wobble: 0.2, echo: 0.3 } },
      { name: 'Glass Morning', model: 2, v: { drone: 0.45, pad: 0.55, bells: 0.55, texture: 0.15, samples: 0.55, evolve: 0.6, bright: 0.65, space: 0.85, density: 0.45, change: 0.4, grain: 0.5, scatter: 0.5, reverse: 0.2, wobble: 0.1, echo: 0.55 } },
      { name: 'Night Field', model: 3, v: { drone: 0.5, pad: 0.25, bells: 0.2, texture: 0.7, samples: 0.6, evolve: 0.4, bright: 0.3, space: 0.75, density: 0.3, change: 0.6, grain: 0.7, scatter: 0.25, reverse: 0.4, wobble: 0.15, echo: 0.3 } },
      { name: 'Memory Tape', model: 4, v: { drone: 0.5, pad: 0.65, bells: 0.2, texture: 0.3, samples: 0.65, evolve: 0.55, bright: 0.4, space: 0.7, density: 0.4, change: 0.45, grain: 0.6, scatter: 0.3, reverse: 0.35, wobble: 0.6, echo: 0.4 } },
      { name: 'Console Dream', model: 6, v: { drone: 0.3, pad: 0.5, bells: 0.2, texture: 0.4, samples: 0.9, evolve: 0.35, bright: 0.4, space: 0.9, density: 0.5, change: 0.5, grain: 0.8, scatter: 0.2, reverse: 0.3, wobble: 0.55, echo: 0.6 } },
      { name: 'Cathedral Air', model: 5, v: { drone: 0.35, pad: 0.4, bells: 0.3, texture: 0.2, samples: 0.85, evolve: 0.65, bright: 0.5, space: 0.95, density: 0.55, change: 0.55, grain: 0.75, scatter: 0.45, reverse: 0.45, wobble: 0.2, echo: 0.45 } },
      // PS2-era soundscapes
      { name: 'Loading Screen', model: 7, v: { drone: 0.35, pad: 0.7, bells: 0.6, texture: 0.3, samples: 0.35, evolve: 0.55, bright: 0.6, space: 0.9, density: 0.45, change: 0.45, grain: 0.5, scatter: 0.4, reverse: 0.25, wobble: 0.45, echo: 0.6 } },
      { name: 'Datawake', model: 8, v: { drone: 0.3, pad: 0.45, bells: 0.3, texture: 0.5, samples: 0.85, evolve: 0.4, bright: 0.45, space: 0.85, density: 0.55, change: 0.5, grain: 0.8, scatter: 0.35, reverse: 0.4, wobble: 0.6, echo: 0.55 } },
      { name: 'Hollow Sky', model: 9, v: { drone: 0.6, pad: 0.65, bells: 0.3, texture: 0.55, samples: 0.4, evolve: 0.5, bright: 0.35, space: 0.95, density: 0.4, change: 0.55, grain: 0.6, scatter: 0.4, reverse: 0.35, wobble: 0.3, echo: 0.5 } }
    ]
  },
  {
    key: 'chop', name: 'Chop', kind: 'chop', accent: '#ff9f1c', hero: 'wave', panel: 'chop', isNew: true,
    scale: { root: 0, mode: 'chromatic', oct: 3 },
    models: ['Equal', 'Transients'],
    voiceModes: [['Choke', 1], ['Layer', 8]], defaultMode: 1,
    xy: ['tone', 'swing'], hint: 'tap a slice to hear it and pick it as your brush',
    pages: [
      { name: 'Song', grid: true, knobs: [] },
      { name: 'Sound', knobs: [K('slices', 'Slices', 4, 16, 0.33, 'int'), K('tempo', 'Tempo', 60, 180, 0.33, 'bpm'), K('swing', 'Swing', 0, 0.6, 0.2), K('pitch', 'Pitch', -12, 12, 0.5, 'st'),
        K('tone', 'Filter', 0, 1, 1), K('gate', 'Gate', 0.1, 1, 0.9), K('space', 'Space', 0, 1, 0.2), K('level', 'Level', -30, 0, 0.8, 'db')] },
      { name: 'Arrange', knobs: [K('density', 'Density', 0, 1, 0.5), K('variation', 'Variation', 0, 1, 0.35), K('fills', 'Fills', 0, 1, 0.4), K('stutter', 'Stutter', 0, 1, 0.15),
        K('reverse', 'Reverse', 0, 1, 0.15), K('drop', 'Drops', 0, 1, 0.4), K('humanize', 'Humanize', 0, 1, 0.2), K('length', 'Song bars', 4, 32, 0.15, 'int')] }
    ],
    presets: [
      { name: 'Break Study', model: 1, v: { slices: 0.33, tempo: 0.33, swing: 0.25, density: 0.55, variation: 0.3 } },
      { name: 'Lazy Swing', model: 1, v: { slices: 0.33, tempo: 0.18, swing: 0.75, density: 0.4, variation: 0.25, gate: 0.85 } },
      { name: 'Grid Cut', model: 0, v: { slices: 1, tempo: 0.5, swing: 0, density: 0.65, variation: 0.45, stutter: 0.4 } },
      { name: 'Half Time', model: 1, v: { slices: 0.5, tempo: 0.12, swing: 0.3, density: 0.35, variation: 0.2, reverse: 0.35, space: 0.45 } },
      { name: 'Glitch Run', model: 0, v: { slices: 0.66, tempo: 0.62, swing: 0.1, density: 0.75, variation: 0.7, stutter: 0.7, fills: 0.8 } }
    ]
  },
  {
    key: 'tape', name: 'Tape', kind: 'tape', accent: '#ff4d6d', hero: 'session', panel: 'tape', isNew: true,
    scale: { root: 0, mode: 'chromatic', oct: 3 },
    models: ['Rig output', 'Microphone'],
    voiceModes: [['Mono', 1], ['Poly', 8]], defaultMode: 1,
    xy: ['tone', 'space'], hint: 'drag the ruler to scrub · drag clips to move · drag clip edges to trim',
    pages: [
      { name: 'Edit', tools: true, knobs: [] },
      { name: 'Clip', knobs: [K('cgain', 'Clip gain', -24, 6, 0.8, 'db'), K('cfadein', 'Fade in', 0, 2, 0, 'time'), K('cfadeout', 'Fade out', 0, 2, 0, 'time'), K('crate', 'Clip pitch', -12, 12, 0.5, 'st'),
        K('scrub', 'Scrub grain', 0.03, 0.25, 0.3, 'time'), K('tone', 'Filter', 0, 1, 1), K('space', 'Space', 0, 1, 0.1), K('level', 'Level', -30, 0, 0.8, 'db')] },
      { name: 'Remix', knobs: [K('tempo', 'Tempo', 60, 180, 0.33, 'bpm'), K('density', 'Density', 0, 1, 0.55), K('cut', 'Cut length', 0, 1, 0.4), K('reverse', 'Reverse', 0, 1, 0.25),
        K('scatter', 'Pitch scatter', 0, 1, 0.25), K('length', 'Bars', 2, 16, 0.15, 'int'), K('fades', 'Fades', 0, 1, 0.4), K('lanes', 'Lanes used', 0, 1, 1)] }
    ],
    presets: [{ name: 'Session 01', v: {} }]
  }
];
// ---------------------------------------------------------------- state
const state = {};
// One instrument's settings. Each track owns one of these; state[kind] points at the selected track's.
// the modulation-envelope settings carried per instrument (ADSR filter sweep vs a looping cycling modulator)
function defaultEnv() { return { mode: 'adsr', fenv: 0, hold: 0, cyc: { on: false, rise: 0.4, fall: 0.4, hold: 0, shape: 0, amount: 0.4 } }; }
function mergeEnv(e) { const d = defaultEnv(); if (!e || typeof e !== 'object') return d; return { mode: e.mode === 'cycle' ? 'cycle' : 'adsr', fenv: +e.fenv || 0, hold: +e.hold || 0, cyc: Object.assign(d.cyc, e.cyc || {}) }; }
function makeState(I) {
  const v = {};
  for (const p of I.pages) for (const k of p.knobs) v[k.id] = k.d;
  const s = { v, model: 0, page: 0, mode: I.defaultMode || 0, preset: 0, scale: { ...I.scale }, gen: null, history: [], env: defaultEnv() };
  const pr = I.presets[0]; Object.assign(v, pr.v); if (pr.model !== undefined) s.model = pr.model;
  return s;
}
for (const I of INSTRUMENTS) state[I.key] = makeState(I);
let current = INSTRUMENTS[0];

function knobDef(I, id) { for (const p of I.pages) for (const k of p.knobs) if (k.id === id) return k; return null; }
function params(I) {
  const s = state[I.key], P = {};
  for (const p of I.pages) for (const k of p.knobs) P[k.id] = mapVal(k, s.v[k.id]);
  if ('tempo' in P && typeof clock !== 'undefined') P.tempo = clock.bpm; // every track follows the project tempo
  return P;
}
function applyPreset(I, idx, refresh = true) {
  const s = state[I.key], pr = I.presets[idx];
  s.preset = idx; s.gen = null;
  for (const p of I.pages) for (const k of p.knobs) s.v[k.id] = k.d;
  Object.assign(s.v, pr.v);
  if (pr.model !== undefined) s.model = pr.model;
  if (refresh) { renderAll(); engine && engine.updateBus(I); }
}

