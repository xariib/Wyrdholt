import { writeFileSync } from 'node:fs';

const rate = 48000;
const mythic = process.argv.includes('--v3');
const revised = mythic || process.argv.includes('--v2');
const duration = mythic ? 44.4 : revised ? 39.6 : 42.6;
const count = Math.round(duration * rate);
const left = new Float32Array(count);
const right = new Float32Array(count);
const space = new Float32Array(count);
const tau = 2 * Math.PI;
const hz = note => 440 * 2 ** ((note - 69) / 12);
const beat = 0.6;
let seed = 12;
const noise = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2147483648 - 1;
};

function layer(start, length, volume, pan, send, voice) {
  const first = Math.round(start * rate);
  const last = Math.min(count, first + Math.round(length * rate));
  const l = Math.cos((1 + pan) * Math.PI / 4) * volume;
  const r = Math.sin((1 + pan) * Math.PI / 4) * volume;
  for (let i = first; i < last; i++) {
    const sample = voice((i - first) / rate);
    left[i] += l * sample;
    right[i] += r * sample;
    space[i] += send * volume * sample;
  }
}

function bow(start, length, note, volume, pan, low = false) {
  const pitch = tau * hz(note);
  layer(start, length, volume, pan, low ? 0.16 : 0.28, t => {
    const env = Math.min(1, t / (low ? 0.24 : 0.52)) * Math.min(1, (length - t) / 0.7);
    const p = t * pitch + 0.075 * Math.sin(t * (low ? 27 : 33));
    const swell = 0.82 + 0.15 * Math.sin(t * (low ? 2.5 : 3.2));
    return env * swell * (0.50 * Math.sin(p) + 0.22 * Math.sin(p * 2.001)
      + 0.105 * Math.sin(p * 3.002 + 0.2) + 0.052 * Math.sin(p * 4.005)
      + 0.10 * Math.sin(p * 0.9976 + 0.6));
  });
}

function dulcimer(start, note, volume, pan) {
  const pitch = tau * hz(note);
  layer(start, 3.4, volume, pan, 0.55, t => {
    const p = t * pitch;
    return Math.min(t / 0.008, 1) * (0.53 * Math.sin(p) * Math.exp(-2.1 * t)
      + 0.20 * Math.sin(p * 2.003) * Math.exp(-4.3 * t)
      + 0.14 * Math.sin(p * 3.016) * Math.exp(-7 * t)
      + 0.08 * Math.sin(p * 4.041) * Math.exp(-12 * t)
      + 0.07 * Math.sin(p * 1.0046 + 0.6) * Math.exp(-3.1 * t));
  });
}

function drum(start, volume, pan = 0, high = false) {
  let lowpass = 0;
  layer(start, 1.75, volume, pan, 0.32, t => {
    const airy = noise();
    lowpass += (airy - lowpass) * (high ? 0.15 : 0.074);
    const phase = tau * ((high ? 84 : 41) * t + (high ? 3.8 : 5.3) * (1 - Math.exp(-t * 15)));
    return Math.min(t / 0.007, 1) * (0.71 * Math.sin(phase) * Math.exp(-t * 5.5)
      + 0.19 * Math.sin(2.18 * phase) * Math.exp(-8.5 * t)
      + 0.55 * lowpass * Math.exp(-t * 11));
  });
}

function shimmer(start, volume, pan) {
  layer(start, 2.2, volume, pan, 0.7, t => {
    const env = Math.min(1, 120 * t) * Math.exp(-3.1 * t);
    return env * (Math.sin(tau * 525 * t) * 0.36 + Math.sin(tau * 861 * t) * 0.20
      + Math.sin(tau * 1283 * t) * 0.15 + Math.sin(tau * 2063 * t) * 0.04
      + noise() * 0.10 * Math.exp(-9 * t));
  });
}

function swell(center, volume) {
  let soft = 0;
  const length = 1.28;
  layer(center - 1, length, volume, -0.07, 0.28, t => {
    const raw = noise();
    soft += (raw - soft) * (0.024 + 0.085 * t);
    const env = t < 1 ? t ** 3.8 : Math.exp(-13 * (t - 1));
    return env * (2.1 * soft + 0.14 * raw + 0.13 * Math.sin(tau * (35 * t + 16 * t * t)));
  });
}

function hit(start, volume, pan, type) {
  let slow = 0;
  let fast = 0;
  const bright = type === 'blade';
  layer(start, bright ? 0.46 : 0.27, volume, pan, 0.22, t => {
    const raw = noise();
    slow += (raw - slow) * 0.052;
    fast += (raw - fast) * 0.28;
    const shock = Math.sin(tau * (67 * t + 2.4 * (1 - Math.exp(-t * 27)))) * Math.exp(-35 * t);
    const air = (fast - slow) * Math.exp(-25 * t);
    const ring = bright ? (Math.sin(tau * 1104 * t) + 0.31 * Math.sin(tau * 1931 * t)) * Math.exp(-14 * t) : 0;
    return Math.min(1, 430 * t) * (0.50 * shock + (bright ? 0.63 : 0.43) * air + 0.1 * ring);
  });
}

const chords = {
  dm: [38, 50, 57, 62, 65], bb: [34, 46, 53, 58, 62],
  gm: [31, 43, 50, 55, 58], c: [36, 48, 55, 60, 64],
  a: [33, 45, 52, 57, 61], f: [41, 48, 53, 57, 60],
};
const progression = mythic
  ? ['dm','dm','bb','gm','dm','bb','c','dm','bb','a','dm','bb','a','f','bb','a','dm','dm','dm']
  : revised
  ? ['dm','dm','bb','gm','dm','bb','c','dm','bb','a','dm','bb','a','dm','f','dm','dm']
  : ['dm','dm','bb','gm','dm','bb','c','dm','bb','gm','a','dm','bb','a','dm','f','bb','dm'];
for (const [bar, name] of progression.entries()) {
  const start = bar * 4 * beat;
  const notes = chords[name];
  const strength = (bar >= 10 && bar <= 14) || (mythic && bar <= 16 && bar >= 14) ? 1.20 : 1;
  bow(start, 3.15, notes[0], 0.115 * strength, 0, true);
  for (let n = 1; n < notes.length; n++) {
    bow(start + n * 0.055, 2.98, notes[n], (bar < 2 ? 0.050 : 0.068) * strength, [-0.40, 0.39, -0.21, 0.22][n - 1]);
  }
  if (bar >= 2 && bar < (mythic ? 17 : 16)) {
    const pattern = [2, 3, 4, 3, 2, 3, 4, 2];
    for (let j = 0; j < pattern.length; j++) {
      if (bar < 6 && j % 2 !== 0) continue;
      dulcimer(start + j * 0.3, notes[pattern[j]] + 12, (j % 4 === 0 ? 0.105 : 0.075) * strength, j % 2 ? 0.30 : -0.29);
    }
  }
  if (bar >= 4 && bar < (mythic ? 17 : revised ? 15 : 16)) {
    drum(start, bar >= 10 ? 0.28 : 0.17);
    drum(start + 1.2, bar >= 10 ? 0.19 : 0.10, 0.13, true);
    if (bar >= 10 && bar < 15) {
      drum(start + 0.9, 0.12, -0.24, true);
      drum(start + 1.8, 0.16, -0.17, true);
      drum(start + 2.10, 0.12, 0.25, true);
    }
  }
}

const lead = [
  [0.48, 62], [1.18, 69], [2.41, 65], [3.0, 64],
  [4.23, 62], [5.4, 65], [6.61, 69], [7.77, 67], [8.40, 65],
  [12.0, 69], [12.62, 72], [13.20, 74], [14.10, 72],
  [19.22, 70], [19.81, 72], [20.4, 74], [21.58, 69],
  [24.02, 73], [24.6, 76], [25.22, 77], [25.8, 76], [26.41, 74],
  [28.8, 70], [29.4, 73], [30.61, 74], [31.2, 77], [32.4, 81],
  [36.0, 77], [36.6, 81], [37.2, 84], [38.4, 74], [39.0, 69], [40.8, 74],
];
const revisedLead = [
  [0.18, 62], [1.18, 69], [2.41, 65], [3.0, 64],
  [3.62, 62], [4.8, 65], [5.4, 70], [6.61, 69], [7.77, 67],
  [8.40, 67], [9.02, 65], [10.80, 69], [11.99, 72], [12.62, 74],
  [13.20, 70], [14.10, 72], [14.85, 74], [15.60, 77],
  [18.0, 74], [19.22, 70], [19.81, 72], [20.4, 74], [21.58, 69],
  [22.2, 73], [22.8, 76], [23.40, 77], [25.22, 77], [25.8, 76], [26.41, 74],
  [27.6, 74], [28.8, 70], [29.4, 73], [30.61, 76], [31.2, 77], [32.4, 81],
  [33.6, 77], [34.2, 81], [34.8, 84], [36.0, 74], [36.6, 69], [37.8, 74],
];
const oldStarts = [0, 3.6, 8.4, 13.2, 18, 22.2, 27.6, 33.6, 36];
const newStarts = [0, 3.6, 7.8, 12.6, 16.8, 20.4, 25.2, 31.2, 33.6, 37.8, 40.8, 44.4];
function recut(time) {
  const slot = oldStarts.findLastIndex(start => time >= start);
  const replacement = slot === 8 ? 10 : slot;
  const newTime = time - oldStarts[slot] + newStarts[replacement];
  return newTime >= newStarts[replacement + 1] ? null : newTime;
}
for (const [start, note] of revised ? revisedLead : lead) {
  const time = mythic ? recut(start) : start;
  if (time !== null) dulcimer(time, note, 0.15, 0.11);
}
const cuts = mythic ? newStarts.slice(1, -1) : revised ? oldStarts.slice(1) : [4.2, 9.6, 15, 20.4, 25.2, 30.6, 36, 38.4];
for (const [index, time] of cuts.entries()) {
  swell(time, [5, 7, 8, 9].includes(index) ? 0.19 : 0.10);
  drum(time, [0.21, 0.26, 0.22, 0.23, 0.35, 0.44, 0.25, 0.39, 0.42, 0.32][index]);
}
drum(0, 0.37);
shimmer(cuts[5], 0.13, 0.19);
shimmer(cuts[6], 0.16, -0.19);
shimmer(cuts[7], 0.15, 0.18);
if (revised) {
  shimmer(mythic ? recut(14.86) : 14.86, 0.11, 0.28);
  for (const [time, strength, pan, type] of [
    [1.68, 0.24, 0.23, 'blade'], [2.18, 0.20, 0.26, 'blade'],
    [8.93, 0.17, 0.2, 'fist'], [10.10, 0.20, 0.25, 'fist'], [11.19, 0.16, 0.22, 'fist'], [12.44, 0.19, 0.25, 'fist'],
    [22.70, 0.16, 0.24, 'blade'], [23.71, 0.19, 0.26, 'blade'], [25.71, 0.18, 0.24, 'blade'], [26.46, 0.16, 0.21, 'blade'],
    [29.42, 0.20, 0.19, 'blade'], [30.66, 0.19, 0.18, 'blade'], [31.92, 0.22, 0.25, 'blade'], [33.18, 0.34, 0.18, 'blade'],
  ]) {
    const cue = mythic ? recut(time) : time;
    if (cue !== null) hit(cue, strength, pan, type);
  }
}
if (mythic) {
  for (const [time, note] of [[33.7, 77], [34.14, 81], [34.61, 84], [35.34, 86], [36.12, 89], [37.06, 88], [37.83, 86], [38.24, 81], [39.12, 77], [40.07, 74]]) {
    dulcimer(time, note, 0.19, 0.25);
  }
  shimmer(34.15, 0.22, 0.27);
  shimmer(37.8, 0.21, -0.22);
  shimmer(40.8, 0.19, 0.15);
  for (const time of [38.00, 38.90, 39.80, 40.70]) hit(time, 0.23, 0.19, 'blade');
}

const taps = [0.057, 0.089, 0.137, 0.191, 0.241, 0.319, 0.413, 0.507, 0.627];
for (const [index, time] of taps.entries()) {
  const delay = Math.round(time * rate);
  const level = 0.36 * (0.79 ** index);
  const l = level * (index % 2 ? 0.60 : 1);
  const r = level * (index % 2 ? 1 : 0.60);
  for (let i = delay; i < count; i++) {
    left[i] += l * space[i - delay];
    right[i] += r * space[i - delay];
  }
}

const output = Buffer.alloc(44 + count * 4);
output.write('RIFF', 0);
output.writeUInt32LE(output.length - 8, 4);
output.write('WAVEfmt ', 8);
output.writeUInt32LE(16, 16);
output.writeUInt16LE(1, 20);
output.writeUInt16LE(2, 22);
output.writeUInt32LE(rate, 24);
output.writeUInt32LE(rate * 4, 28);
output.writeUInt16LE(4, 32);
output.writeUInt16LE(16, 34);
output.write('data', 36);
output.writeUInt32LE(count * 4, 40);
for (let i = 0; i < count; i++) {
  const t = i / rate;
  const fade = Math.min(1, t / 0.05, Math.max(0, (duration - t) / 1.7));
  output.writeInt16LE(Math.round(29600 * fade * Math.tanh(left[i] * 1.85)), 44 + 4 * i);
  output.writeInt16LE(Math.round(29600 * fade * Math.tanh(right[i] * 1.85)), 46 + 4 * i);
}
writeFileSync(new URL(mythic ? './score-v3.wav' : revised ? './score-v2.wav' : './score.wav', import.meta.url), output);
