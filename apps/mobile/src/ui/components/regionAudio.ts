// Original Wyrdholt scores. The pitch offsets are semitones above the local
// tonic. A phrase spans eight pulses, including rests after its last note.
type Note = readonly [pulse: number, pitch: number, length: number];
interface Score {
  tonic: number;
  pulse: number;
  bass: readonly number[];
  phrases: readonly Note[][];
  voice: "harp" | "hollow" | "horn" | "glass" | "bronze" | "conch" | "mirror";
  // Centre frequency, sweep end, Q and level of the filtered noise.
  air: readonly [number, number, number, number];
}

// The same open fifth answers a different instrument in each part of the hold.
// Phrases leave room for metal strikes, page turns and combat cues.
export const screenMusic = {
  create:"hearth", village:"hearth", menu:"hearth", online:"hearth",
  character:"oath", gear:"smithy", challenges:"march", encounter:"march",
  library:"scriptorium", encyclopedia:"scriptorium", beacons:"watch", legends:"watch", elder:"stars",
  rest:"rest",
} as const;
const scores = new Map<string, Score>([
  ["hearth", {
    tonic:196,pulse:.68,voice:"harp",bass:[0,5,0,7,9,5,7,0],
    phrases:[
      [[0,0,2],[1,7,2],[3,12,3],[6,9,2]],
      [[.5,4,2],[2,7,2],[4,14,2],[6,12,2]],
      [[0,9,2],[2,11,1],[3,7,3],[6,5,1.5]],
      [[0,7,3],[3,4,2],[5,2,1],[6,0,2]],
    ],air:[215,440,.8,.034],
  }],
  ["oath", {
    tonic:164.81,pulse:.65,voice:"horn",bass:[0,3,7,0,5,8,7,0],
    phrases:[
      [[0,0,2],[2,7,3],[5,10,2]],
      [[0,12,3],[4,10,1.5],[6,7,2]],
      [[1,3,3],[4,5,1],[5,7,2]],
      [[0,14,2],[2,12,3],[6,7,2]],
    ],air:[380,880,1,.022],
  }],
  ["smithy", {
    tonic:146.83,pulse:.58,voice:"bronze",bass:[0,0,5,3,0,7,5,0],
    phrases:[
      [[0,7,1],[2,12,2],[5,15,2]],
      [[1,14,2],[3,7,2],[6,5,1]],
      [[0,3,2],[3,10,2],[5,12,2]],
      [[.5,7,1],[2.5,5,2],[5,0,3]],
    ],air:[125,315,.8,.04],
  }],
  ["march", {
    tonic:146.83,pulse:.52,voice:"hollow",bass:[0,7,8,7,0,3,5,0],
    phrases:[
      [[0,0,1.5],[1.5,7,1],[3,12,2],[6,13,1.5]],
      [[0,12,2],[3,7,1.5],[4.5,8,2]],
      [[0,3,2],[2,5,1],[3.5,10,2],[6,7,1.5]],
      [[0,12,2],[2.5,7,1],[4,1,1.5],[6,0,2]],
    ],air:[144,544,1.1,.04],
  }],
  ["scriptorium", {
    tonic:220,pulse:.81,voice:"glass",bass:[0,5,3,7,0,10,5,0],
    phrases:[
      [[0,7,3],[3.5,12,3],[6,14,2]],
      [[1,15,3],[5,10,3]],
      [[.5,3,2],[3,7,3],[6,5,2]],
      [[0,14,3],[4,12,4]],
    ],air:[830,1700,.7,.011],
  }],
  ["watch", {
    tonic:174.61,pulse:.74,voice:"conch",bass:[0,5,0,10,8,5,7,0],
    phrases:[
      [[0,0,3],[4,7,3]],[[1,12,3],[5,10,2]],
      [[0,8,2],[2,7,2],[5,3,2]],[[1,5,3],[5,0,2]],
    ],air:[155,610,1.5,.034],
  }],
  ["stars", {
    tonic:196,pulse:.73,voice:"mirror",bass:[0,7,3,5,0,8,10,7],
    phrases:[
      [[0,7,2],[2,12,3],[5,19,2]],[[1,15,3],[5,14,2]],
      [[0,10,2],[2,7,2],[4.5,3,2]],[[0,14,2],[3,12,4]],
    ],air:[870,2090,2,.021],
  }],
  ["rest", {
    tonic:164.81,pulse:.82,voice:"hollow",bass:[0,3,0,5,3,7,5,0],
    phrases:[
      [[0,12,3],[4,7,3]],[[1,5,3],[5,3,2]],
      [[0,2,3],[4,7,3]],[[1,3,2],[4,0,4]],
    ],air:[140,335,1,.024],
  }],
  ["greenfields", {
    // The Gate at Dawn. Plucked strings, answering birds and grass.
    tonic: 196, pulse: .56, voice: "harp", bass: [0,5,9,7,5,0,2,7],
    phrases: [
      [[0,7,1.8],[1.5,14,1],[2,11,2],[4.5,9,1.4],[5.5,7,2]],
      [[.5,9,1.8],[2,12,2.4],[5,7,1],[6,5,1.6]],
      [[0,4,1.5],[1,7,1.5],[3,14,1.8],[4.5,16,2],[6.5,12,1]],
      [[0,9,2],[2,7,2.3],[5,2,1.5],[6,0,2]]
    ], air: [1600,2950,.56,.021],
  }],
  ["darkwood", {
    // Bark and Shadow. Off-beat wooden taps under a distant reed.
    tonic: 164.81, pulse: .72, voice: "hollow", bass: [0,3,5,0,8,7,3,0],
    phrases: [
      [[.5,12,2.5],[3,10,.65],[4,7,2.8]],
      [[1,3,1],[2.5,5,2.3],[5.5,10,1.8]],
      [[0,15,2],[2,14,.9],[3.5,10,1.3],[6,7,2]],
      [[.5,5,1.8],[3.5,3,1.3],[5,0,2.5]]
    ], air: [560,1140,1.3,.039],
  }],
  ["moonveil_marsh", {
    tonic: 174.61, pulse: .76, voice: "harp", bass: [0,7,10,5,0,3,7,0],
    phrases: [
      [[0,12,2],[2.5,15,1],[4,7,3]],
      [[1,10,2],[3,12,1],[5,5,2]],
      [[0,7,1],[1.5,14,2],[4,15,1],[6,10,1.5]],
      [[.5,12,2],[3,5,1.5],[5,0,3]]
    ], air: [640,1290,1.2,.032],
  }],
  ["ironroot_pass", {
    tonic: 130.81, pulse: .57, voice: "bronze", bass: [0,0,7,5,3,7,2,0],
    phrases: [
      [[0,7,1],[1.5,5,1],[3,12,2],[6,7,1]],
      [[0,3,2],[3,10,1],[5,7,2]],
      [[0,12,1],[1.5,14,1],[3,15,2],[5.5,10,1.5]],
      [[0,7,2],[3,2,1.5],[5,0,3]]
    ], air: [160,540,.7,.047],
  }],
  ["ashen_mountains", {
    // Stonewake. Long, open horn intervals and gusts through a pass.
    tonic: 146.83, pulse: .68, voice: "horn", bass: [0,0,10,5,0,3,10,0],
    phrases: [
      [[0,7,3.8],[4,12,1.3],[5.5,14,2]],
      [[0,15,2.8],[3,10,2.1],[6,7,1.6]],
      [[1,5,1.6],[3,10,3.7]],
      [[0,14,1.8],[2,12,4.6]]
    ], air: [245,740,.83,.052],
  }],
  ["wisp_fen", {
    // Lantern Drift. Bell harmonics, falling water and marsh insects.
    tonic: 220, pulse: .61, voice: "glass", bass: [0,5,3,0,10,5,8,0],
    phrases: [
      [[0,15,2.7],[2.5,19,3],[6.5,14,1.4]],
      [[1,10,2.5],[4,12,3.6]],
      [[.5,7,2],[1.5,15,2.5],[4.5,17,2.2],[6,10,2]],
      [[0,14,3],[3.5,7,2.4],[6,12,2]]
    ], air: [3820,2730,6,.026],
  }],
  ["cinder_spire", {
    // Furnace Watch. Damped metal and a broken five-plus-three tread.
    tonic: 130.81, pulse: .52, voice: "bronze", bass: [0,1,0,7,5,1,7,0],
    phrases: [
      [[0,12,1.3],[1.5,7,1.1],[3,13,1.9],[5,12,2.8]],
      [[0,8,1.8],[3,7,1],[4,5,1],[5,8,2.2]],
      [[0,12,1.8],[3,15,1.6],[5,19,2.2],[7,13,1]],
      [[0,7,2.1],[3.5,1,1.5],[5,0,2.9]]
    ], air: [175,430,.7,.062],
  }],
  ["worldtree", {
    // At the last root. Low bells leave room for the upper answer.
    tonic: 110, pulse: .82, voice: "bronze", bass: [0,5,1,8,0,3,7,1],
    phrases: [
      [[0,12,2],[2.75,13,1.25],[5,7,2.4]],
      [[.5,8,1.7],[3,15,2],[6.25,10,1.2]],
      [[0,19,1.6],[2,13,2.2],[5.5,17,1.8]],
      [[.75,8,1.7],[3,7,1.5],[5,12,2.7]],
    ], air: [230,840,2.6,.015],
  }],
  ["hollow_realm", {
    // The Glassmaker. Reflected intervals between a struck rim and a soft answering voice.
    tonic: 155.56, pulse: .79, voice: "mirror", bass: [0,3,8,2,0,7,3,5],
    phrases: [
      [[0,14,1.3],[1.75,10,1.6],[4.5,17,2.1]],
      [[.5,7,1.5],[3,15,2],[5.75,12,1.4]],
      [[1,19,1.9],[3.25,8,1.5],[6,14,1.3]],
      [[0,10,2],[2.5,5,1.9],[5,7,2.3]]
    ], air: [370,1140,2.3,.018],
  }],
  ["sunken_kingdom", {
    // The Drowned Bell. A bent low call, a narrow echo and a rising air pocket.
    tonic: 146.83, pulse: .76, voice: "conch", bass: [0,5,3,7,0,10,5,3],
    phrases: [
      [[0,12,2.1],[2.25,15,1.3],[5,7,2.8]],
      [[.5,10,1.8],[3.5,5,2.6],[6.5,12,1.2]],
      [[0,19,1.4],[2,12,1.8],[4.5,10,2.4]],
      [[1,8,2.4],[4,7,1.3],[5.75,3,2]]
    ], air: [160,510,2.5,.025],
  }],
  ["frostveil_peaks", {
    // Seventh Star. A distant glass call answered by soft pairs across the pass.
    tonic: 174.61, pulse: .82, voice: "glass", bass: [0,7,2,9,5,0,9,4],
    phrases: [
      [[.5,19,2.4],[2.5,14,1.3],[5,9,2.6]],
      [[0,12,2],[3,16,1.6],[4.5,21,2.5]],
      [[1,11,1.8],[3.5,7,2.1],[6,14,1.7]],
      [[0,21,1.7],[1.5,19,1.4],[4,14,2.7],[7,12,.8]]
    ], air: [920,2380,1.8,.032],
  }],
]);

// Space the statements apart and vary the backing on return. No use of
// gameplay entropy, player state, network, or external audio files.
const order = [0,1,-1,2,3,-1,1,-1,2,0,-1,3,-1,-1,2,3];
const pitch = (root: number, step: number) => root * 2 ** (step / 12);

export function regionPhrase(zone: string, index: number) {
  const score = scores.get(zone);
  if (!score) return;
  const { tonic, voice, pulse, bass, phrases, air } = score;
  const degree = bass[index % bass.length]!;
  const notes = phrases[order[index % order.length]!] ?? [];
  const tones: { hz: number; end: number; at: number; duration: number; level: number;
    attack: number; wave: OscillatorType }[] = [];
  function tone(at: number, hz: number, length: number, level: number, attack: number,
    wave: OscillatorType = "sine", end = hz) {
    tones.push({ hz, end, at: at * pulse, duration: length * pulse, level, wave, attack });
  }
  const low = pitch(tonic / 2, degree);
  tone(0, low, 7.92, .022, .36);
  tone(index % 2 ? 3 : 1, low * 1.5, 4.6, .009, .48, "triangle");
  for (const [at,step,len] of notes) {
    const hz = pitch(tonic, step);
    switch (voice) {
      case "harp":
        tone(at,hz,len,.018,.012,"triangle");
        tone(at,hz*2,len*.46,.006,.007);
        break;
      case "hollow":
        tone(at,hz,len,.018,.15);
        tone(at,hz*3,len*.78,.003,.1);
        break;
      case "horn":
        tone(at,hz,len,.019,.24,"triangle");
        tone(at,hz*1.003,len,.008,.28);
        break;
      case "mirror":
        tone(at,hz,len,.015,.022);
        tone(at,hz*2.04,len*.44,.004,.014);
        tone(at+.5,pitch(tonic,24-step),len*.74,.007,.13);
        break;
      case "conch":
        tone(at,hz*.979,len,.017,.19,"sine",hz);
        tone(at+.25,hz*2.01,len*.48,.005,.12);
        break;
      case "glass":
        tone(at,hz,len,.011,.018);
        tone(at,hz*2.71,len*.36,.003,.01);
        break;
      case "bronze":
        tone(at,hz,len,.016,.02,"triangle");
        tone(at,hz*3.23,len*.46,.005,.009);
        break;
    }
  }
  const shift = (index * 5 % 9) * .28;
  if (voice === "harp" && index % 3 === 1) {
    tone(5+shift,1450,.34,.005,.02,"sine",2110);
    tone(5.42+shift,1860,.25,.004,.014,"sine",1550);
  } else if (voice === "hollow") {
    tone(1.5+shift,208,.26,.024,.004,"triangle",124);
    tone(4+shift,165,.23,.015,.006,"triangle",110);
  } else if (voice === "glass") {
    tone(2+shift,560,.24,.009,.01,"sine",1020);
    tone(5+shift,730,.16,.006,.01,"sine",990);
  } else if (voice === "conch") {
    tone(2+shift,415,.26,.008,.015,"sine",811);
    tone(2.42+shift,590,.17,.005,.012,"sine",945);
  } else if (voice === "bronze") {
    for (const t of [0,3,5]) tone(t,128,.66,.032,.006,"sine",59);
    tone(3.2+shift,1720,.075,.005,.003,"triangle",510);
  }
  return { seconds: pulse * 8, tones, air };
}

// Cold sprite uploads can stall the UI thread for over a second. Schedule
// the next phrase on the audio thread while the current one is still playing.
// The shortest phrase is 4.16 s, so at most one future phrase is queued.
const lookahead = 2.5;
export function startRegionAudio(audio: AudioContext, zone: string, positions = new Map<string, number>()): () => void {
  if (!scores.has(zone) || !audio.createBufferSource) return () => {};
  const noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
  const channel = noise.getChannelData(0);
  let seed = 4937;
  for (let i=0; i<channel.length; i++) {
    seed = Math.imul(1664525, seed) + 1013904223 >>> 0;
    channel[i] = seed / 2147483648 - 1;
  }
  let index = positions.get(zone) ?? 0, at = audio.currentTime + .12;
  let timer: ReturnType<typeof setTimeout>;
  const bus = audio.createGain();
  bus.connect(audio.destination);
  function schedule() {
    if (audio.state === "closed") return;
    if (audio.state !== "running" || at > audio.currentTime + lookahead + .1) {
      timer = setTimeout(schedule, 480);
      return;
    }
    const bar = regionPhrase(zone,index++)!;
    // Keep progress only for the life of this screen. A trip to Gear should
    // not replay the first motif or write anything to the player's save.
    positions.set(zone, index);
    at = Math.max(at, audio.currentTime + .04);
    function envelope(t: number, attack: number, length: number, peak: number) {
      const gain = audio.createGain();
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(peak,t+attack);
      gain.gain.exponentialRampToValueAtTime(.00001,t+length);
      gain.connect(bus);
      return gain;
    }
    const [from,to,q,volume] = bar.air;
    const wind = audio.createBufferSource(), filter = audio.createBiquadFilter();
    wind.buffer = noise;
    wind.loop = true;
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(index % 2 ? from : to, at);
    filter.frequency.exponentialRampToValueAtTime(index % 2 ? to : from, at+bar.seconds);
    filter.Q.value = q;
    wind.connect(filter).connect(envelope(at, bar.seconds*.48, bar.seconds*1.26, volume));
    wind.start(at);
    wind.stop(at + bar.seconds*1.26);
    for (const tone of bar.tones) {
      const voice = audio.createOscillator(), start = at+tone.at;
      voice.type = tone.wave;
      voice.frequency.setValueAtTime(tone.hz,start);
      if (tone.end !== tone.hz) voice.frequency.exponentialRampToValueAtTime(tone.end,start+tone.duration);
      voice.connect(envelope(start,tone.attack,tone.duration,tone.level));
      voice.start(start);
      voice.stop(start+tone.duration);
    }
    at += bar.seconds;
    timer = setTimeout(schedule,Math.max(100,(at-audio.currentTime-lookahead)*1000));
  }
  schedule();
  return () => { clearTimeout(timer); bus.disconnect(); };
}
