import { beachhardtOpening, landAt, releaseAt } from "./loot-motion.js?v=14";

// All cues use the same clock as the reveal. No recording downloads or hard cuts.
const pitches = { common:293.66, rare:440, epic:587.33, legendary:880 };
let audio, output, noise, currentMix;
let volume = .45;
let enabled = true;

export function setLootAudio(on,level = volume) {
  volume = Math.max(0,Math.min(1,level));
  enabled = on;
  if (output) output.gain.setTargetAtTime(on ? volume : 0,audio.currentTime,.012);
}

function initAudio() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  audio = new AudioContext();
  output = audio.createGain();
  output.gain.value = enabled ? volume : 0;
  output.connect(audio.destination);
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

  function voice(source,node,offset,length,peak,attack) {
    const at = start+offset;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0,at);
    gain.gain.linearRampToValueAtTime(peak,at+attack);
    gain.gain.exponentialRampToValueAtTime(.0001,at+length);
    gain.gain.linearRampToValueAtTime(0,at+length+.005);
    node.connect(gain).connect(bus);
    sources.add(source);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      sources.delete(source);
      if (sources.size) return;
      bus.disconnect();
      if (currentMix?.bus === bus) currentMix = undefined;
    };
    source.start(at);
    source.stop(at+length+.006);
  }

  function tone(at,from,to,length,peak,attack=.006) {
    const osc = audio.createOscillator();
    osc.frequency.setValueAtTime(from,start+at);
    osc.frequency.exponentialRampToValueAtTime(to,start+at+length*.72);
    voice(osc,osc,at,length,peak,attack);
  }

  function air(at,from,to,length,peak,attack) {
    const source = audio.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = audio.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = .8;
    filter.frequency.setValueAtTime(from,start+at);
    filter.frequency.exponentialRampToValueAtTime(to,start+at+length);
    source.connect(filter);
    voice(source,filter,at,length,peak,attack);
  }

  const solo = tiers.length === 1;
  const release = solo ? beachhardtOpening.release : releaseAt;
  if (!instant) {
    // Latch, rising pressure and a single low impact under the launch.
    for (const at of [.015,release*.42]) {
      air(at,2900,620,.13,.22,.003);
      tone(at,285,108,.16,.19);
      tone(at,1270,998,.09,.045);
    }
    air(.04,210,2100,release+.23,.19,release-.065);
    tone(.06,74,190,release+.12,.105,release-.095);
    tone(release,145,49,.55,.42,.009);
    air(release,1800,160,.76,.35,.017);
    tone(release+.02,293.66,293.66,.68,.085,.025);
    if (solo) air(release+.32,350,1640,1.91,.11,1.35);
  }

  // A short D-major phrase. Reduced motion plays just the strongest reward.
  const best = tiers.reduce((a,b) => pitches[a] >= pitches[b] ? a : b);
  (instant ? [best] : tiers).forEach((tier,index) => {
    const at = instant ? 0 : landAt(index,solo);
    const note = tier === "common" ? [220,293.66,369.99][index] : pitches[tier];
    const sustain = tier === "legendary" ? 1.18 : tier === "epic" ? .86 : .5;
    tone(at,128,67,.16,.115);
    tone(at,note,note,sustain,.14,.012);
    tone(at,note*2,note*2,sustain*.64,.034,.01);
    if (tier === "legendary" || tier === "epic") {
      tone(at+.065,note*.75,note*.75,sustain,.085,.035);
      tone(at+.13,note*.5,note*.5,sustain,.09,.035);
    }
  });
}
