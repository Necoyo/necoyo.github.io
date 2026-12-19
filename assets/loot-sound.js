import { beachhardtOpening, landAt, releaseAt } from "./loot-motion.js?v=19";

// Short mechanical and musical cues, scheduled against the animation markers.
const rank = { common:0, rare:1, epic:2, legendary:3 };
let audio, output, room, noise, brass, currentMix;
let volume = .45;
let enabled = true;

// Kenney CC0 stereo mix. Each segment has a silent boundary for clean playback.
// Offsets and durations in seconds. The solo opening has a longer flight.
const opening = [.05,3.40];
const soloOpening = [3.60,4.85];
const fanfares = { rare:[8.60,1.70], epic:[10.50,1.70], legendary:[12.40,1.70] };
let samples, loading;

async function prepareSamples() {
  if (samples || loading) return;
  const Decoder = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!Decoder && !audio) return;
  loading = true;
  try {
    const url = new URL("./loot/crate-cc0-v2.mp3",import.meta.url);
    const response = await fetch(url,{signal:AbortSignal.timeout?.(10000)});
    if (!response.ok) return;
    const decoder = Decoder ? new Decoder(2,1,44100) : audio;
    const decoded = await decoder.decodeAudioData(await response.arrayBuffer());
    if (decoded.duration >= 14.1) samples = decoded;
  } catch {
    // Use the procedural mix for this opening. Retry on a subsequent play.
  } finally {
    loading = false;
  }
}

function playSamples(tiers,instant,start,bus,sources) {
  function cue([offset,duration],delay) {
    const source = audio.createBufferSource();
    source.buffer = samples;
    source.connect(bus);
    sources.add(source);
    source.onended = () => {
      source.disconnect();
      sources.delete(source);
      if (sources.size) return;
      bus.disconnect();
      if (currentMix?.bus === bus) currentMix = undefined;
    };
    source.start(start+delay,offset,duration);
  }
  const solo = tiers.length === 1;
  const best = tiers.reduce((a,b) => rank[a] >= rank[b] ? a : b);
  if (!instant) cue(solo ? soloOpening : opening,0);
  cue(fanfares[best] || fanfares.rare,instant ? 0 : landAt(tiers.length-1,solo));
}

export function setLootAudio(on,level = volume) {
  volume = Math.max(0,Math.min(1,level));
  enabled = on;
  if (enabled && volume) prepareSamples();
  if (output) output.gain.setTargetAtTime(on ? volume : 0,audio.currentTime,.012);
}

function initAudio() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  audio = new AudioContext();
  output = audio.createGain();
  output.gain.value = enabled ? volume : 0;
  output.connect(audio.destination);
}

function initFallback() {
  // A short stereo room joins the impacts and ringing metal. Keep the dry
  // attack intact and put the master volume after both paths for immediate mute.
  const impulse = audio.createBuffer(2,Math.floor(audio.sampleRate*.72),audio.sampleRate);
  for (let channel=0;channel<2;channel++) {
    const data = impulse.getChannelData(channel);
    let sample = 0;
    for (let i=Math.floor(audio.sampleRate*.016);i<data.length;i++) {
      sample = .73*sample + .27*(Math.random()*2-1);
      data[i] = sample * Math.pow(1-i/data.length,3.8);
    }
  }
  room = audio.createConvolver();
  room.buffer = impulse;
  const wet = audio.createGain();
  wet.gain.value = .36;
  room.connect(wet).connect(output);
  brass = audio.createPeriodicWave(new Float32Array(9),
    new Float32Array([0,1,.62,.31,.19,.09,.06,.025,.01]));

  noise = audio.createBuffer(1,audio.sampleRate,audio.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i=0;i<samples.length;i++) samples[i] = Math.random()*2-1;
}

export function playLootAudio(tiers,instant) {
  if (!enabled || !volume) return;
  if (!audio) initAudio();
  if (!audio) return;
  audio.resume().catch(() => {});
  const now = audio.currentTime;
  const start = now+.012;
  if (currentMix) {
    currentMix.bus.gain.setTargetAtTime(0,now,.008);
    for (const source of currentMix.sources) source.stop(now+.05);
  }
  const bus = audio.createGain();
  bus.connect(output);
  const sources = new Set();
  currentMix = {bus,sources};
  if (samples) return playSamples(tiers,instant,start,bus,sources);
  prepareSamples();
  if (!room) initFallback();
  bus.connect(room);

  // Reuse a few positions across the sound stage, with a mono fallback.
  const channels = new Map([[0,bus]]);
  function channel(pan) {
    if (!audio.createStereoPanner) return bus;
    if (!channels.has(pan)) {
      const panner = audio.createStereoPanner();
      panner.pan.value = pan;
      panner.connect(bus);
      channels.set(pan,panner);
    }
    return channels.get(pan);
  }

  function voice(source,node,offset,length,peak,attack,pan) {
    const at = start+offset;
    const gain = audio.createGain();
    const env = gain.gain;
    env.setValueAtTime(0,at);
    env.linearRampToValueAtTime(peak,at+attack);
    env.exponentialRampToValueAtTime(peak*.009,at+length);
    env.linearRampToValueAtTime(0,at+length+.008);
    node.connect(gain).connect(channel(pan));
    sources.add(source);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      sources.delete(source);
      if (sources.size) return;
      for (const node of channels.values()) node.disconnect();
      if (currentMix?.bus === bus) currentMix = undefined;
    };
    if (source.buffer) source.start(at,Math.random()*source.buffer.duration);
    else source.start(at);
    source.stop(at+length+.01);
  }

  function tone(at,from,to,length,peak,attack=.004,pan=0,wave="sine",sweep=length*.65) {
    const osc = audio.createOscillator();
    if (wave === "brass") osc.setPeriodicWave(brass);
    else osc.type = wave;
    osc.frequency.setValueAtTime(from,start+at);
    osc.frequency.exponentialRampToValueAtTime(to,start+at+sweep);
    voice(osc,osc,at,length,peak,attack,pan);
  }

  function air(at,from,to,length,peak,attack,pan=0,q=.85) {
    const source = audio.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = audio.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from,start+at);
    filter.frequency.exponentialRampToValueAtTime(to,start+at+length);
    source.connect(filter);
    voice(source,filter,at,length,peak,attack,pan);
  }

  // Very short impacts excite several differently damped parts of the latch.
  function latch(at,pitch,pan) {
    air(at,4100,930,.087,.19,.002,pan);
    tone(at,342*pitch,118*pitch,.14,.17,.002,pan,"triangle",.033);
    tone(at+.003,882*pitch,865*pitch,.118,.049,.001,pan);
    tone(at+.003,2325*pitch,2290*pitch,.072,.036,.001,pan);
    air(at+.042,1740,430,.112,.17,.002,-pan);
  }

  function crystal(at,note,length,level,pan) {
    // The high, slightly inharmonic partials die away before the fundamental.
    tone(at,note*1.012,note,length,level,.006,pan,"sine",.025);
    tone(at,note*2.005,note*2,length*.64,level*.35,.004,pan);
    tone(at,note*3.93,note*3.93,length*.24,level*.18,.002,pan);
  }

  const solo = tiers.length === 1;
  const best = Math.max(...tiers.map(tier => rank[tier]));
  const release = solo ? beachhardtOpening.release : releaseAt;
  const first = landAt(0,solo);
  if (!instant) {
    latch(0,.84,-.32);
    latch(release*.39,1.19,.32);

    // Accelerating ratchet and motor. Leave a breath just before the lid kicks.
    for (const step of [.17,.34,.49,.62,.73,.82,.89]) {
      air(release*step,980+step*2300,680,.058,.09+step*.055,.002,0,2);
    }
    tone(.035,64,178,release-.052,.135,release-.121,0,"brass",release-.083);
    tone(.084,227,1042,release-.104,.046,release-.15,-.32,"sine",release-.13);
    air(.05,170,3800,release-.061,.31,release-.126);
    air(release-.16,590,5700,.148,.11,.103,.32);

    // Low pressure hit, lid clank, stereo rush and spinning discs in flight.
    tone(release,202,54,.59,.395,.006,0,"sine",.09);
    tone(release+.018,104,75,.39,.115,.008,0,"brass",.15);
    air(release,2750,220,.45,.28,.003);
    air(release+.016,530,122,.78,.39,.039);
    latch(release+.056,.67,.32);
    for (const pan of [-.6,.6]) {
      air(release+.034,630,3600,.5,.136,.096,pan);
      tone(release+.025,263+pan*3,815+pan*8,.52,.049,.046,pan,"triangle",.3);
    }
    const flight = first-release;
    air(release+.15,4100,480,flight-.105,.16,flight-.255);
    for (let i=0;i<5;i++) {
      const note = [1108.73,1661.22,2217.46,1396.91,1661.22][i];
      crystal(release+flight*(.24+i*.115),note,.37,.025,i%2 ? -.6 : .6);
    }
    if (solo) {
      tone(release+.32,138.59,277.18,1.72,.094,1.41,0,"brass",1.56);
      air(release+.36,250,2840,1.68,.22,1.45);
    }
  }

  // Each disc gets a short physical tap. Resolve the whole box once, so that
  // an Epic and a Legendary arriving 170 ms apart never play competing fanfares.
  if (!instant) tiers.forEach((tier,index) => {
    const at = landAt(index,solo);
    const pan = solo ? 0 : [-.6,-.2,.2,.6][index];
    air(at,2340,440,.102,.164,.002,pan);
    tone(at,225,78,.17,.155,.003,pan,"triangle",.043);
    const note = rank[tier] ? [0,830.61,1108.73,1661.22][rank[tier]] : [277.18,415.3,554.37][index];
    crystal(at,note,.31+.085*index,.089,pan);
  });

  const finish = instant ? 0 : landAt(tiers.length-1,solo);
  const richness = best/3;
  const tail = instant ? .65 : .8+richness*.6;
  // Open fifth underneath, then a soft brass chord and high glass overtones.
  const notes = [138.59,207.65,349.23,415.3,554.37];
  for (const [i,note] of notes.slice(0,2+best).entries()) {
    const at = finish+.012+i*.017;
    const gain = (.13-i*.016)*(instant ? .75 : 1);
    tone(at,note*.982,note,tail,gain,.057,i%2 ? .32 : -.32,"brass",.063);
    tone(at+.008,note*1.004,note*1.004,tail*.83,gain*.45,.09,i%2 ? -.32 : .32);
  }
  crystal(finish+.03,[554.37,830.61,1108.73,1396.91][best],tail,.084,0);
  if (best >= 2 && !instant) {
    air(finish,850,5600,.61,.104,.128);
    crystal(finish+.115,1661.22,.81,.061,-.32);
    if (best === 3) crystal(finish+.219,2217.46,.92,.047,.32);
  }
}
