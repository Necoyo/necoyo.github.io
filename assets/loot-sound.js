import { landAt, releaseAt } from "./loot-motion.js?v=8";

let audio;
let output;
let noiseBuffer;

export function setLootAudio(enabled) {
  if (output) output.gain.setTargetAtTime(enabled ? .16 : 0,audio.currentTime,.025);
}

export function playLootAudio(gold,instant) {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  if (!audio) {
    audio = new AudioContext();
    output = audio.createGain();
    output.connect(audio.destination);
    noiseBuffer = audio.createBuffer(1,audio.sampleRate,audio.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i=0;i<data.length;i++) data[i] = Math.random()*2-1;
  }
  setLootAudio(true);
  audio.resume().catch(()=>{});
  const start = audio.currentTime+.03;

  function tone(at,duration,low,high,volume,type = "sine") {
    const oscillator = audio.createOscillator();
    const envelope = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(low,at);
    oscillator.frequency.exponentialRampToValueAtTime(high,at+duration);
    envelope.gain.setValueAtTime(.001,at);
    envelope.gain.exponentialRampToValueAtTime(volume,at+Math.min(.045,duration*.18));
    envelope.gain.exponentialRampToValueAtTime(.001,at+duration);
    oscillator.connect(envelope).connect(output);
    oscillator.start(at);
    oscillator.stop(at+duration);
  }

  function hit(at,duration,frequency,volume) {
    const buffer = audio.createBufferSource();
    buffer.buffer = noiseBuffer;
    const filter = audio.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    filter.Q.value = .8;
    const envelope = audio.createGain();
    envelope.gain.setValueAtTime(volume,at);
    envelope.gain.exponentialRampToValueAtTime(.001,at+duration);
    buffer.connect(filter).connect(envelope).connect(output);
    buffer.start(at);
    buffer.stop(at+duration);
  }

  if (!instant) {
    for (const offset of [.41,.84,1.10]) hit(start+offset,.12,offset<.5 ? 420 : 1240,.33);
    tone(start+.81,1.14,108,335,.12,"triangle");
    hit(start+releaseAt,.096,2400,.46);
    hit(start+releaseAt,.48,460,.58);
    tone(start+releaseAt,.29,112,43,.40);
    tone(start+releaseAt+.05,.29,205,490,.075,"triangle");
  }
  for (let index=0; index<4; index++) {
    const at = start+(instant ? .06+.065*index : landAt(index));
    if (!instant) hit(at,.18,310+100*index,.33);
    const pitch = [262,330,392,gold ? 740 : 523][index];
    tone(at+.023,gold && index===3 ? .75 : .30,pitch,pitch*.995,.17,"triangle");
  }
}
