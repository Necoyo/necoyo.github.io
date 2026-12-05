import { landAt, releaseAt } from "./loot-motion.js?v=11";

const landingPitch = {common:294,rare:392,epic:494,legendary:659};

let audio;
let output;
let noiseBuffer;
let currentMix;

export function setLootAudio(enabled) {
  if (output) output.gain.setTargetAtTime(enabled ? .16 : 0,audio.currentTime,.025);
}

export function playLootAudio(tiers,instant) {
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
  const now = audio.currentTime;
  currentMix?.gain.setTargetAtTime(0,now,.018);
  const mix = audio.createGain();
  mix.connect(output);
  currentMix = mix;
  const start = now+.018;
  const solo = tiers.length === 1;

  function tone(at,duration,low,high,volume,type = "sine") {
    const oscillator = audio.createOscillator();
    const envelope = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(low,at);
    oscillator.frequency.exponentialRampToValueAtTime(high,at+duration);
    envelope.gain.setValueAtTime(.001,at);
    envelope.gain.exponentialRampToValueAtTime(volume,at+Math.min(.045,duration*.18));
    envelope.gain.exponentialRampToValueAtTime(.001,at+duration);
    oscillator.connect(envelope).connect(mix);
    oscillator.start(at);
    oscillator.stop(at+duration);
  }

  function hit(at,duration,frequency,volume,endFrequency = frequency,resonance = .8) {
    const buffer = audio.createBufferSource();
    buffer.buffer = noiseBuffer;
    const filter = audio.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(frequency,at);
    filter.frequency.exponentialRampToValueAtTime(endFrequency,at+duration);
    filter.Q.value = resonance;
    const envelope = audio.createGain();
    envelope.gain.setValueAtTime(volume,at);
    envelope.gain.exponentialRampToValueAtTime(.001,at+duration);
    buffer.connect(filter).connect(envelope).connect(mix);
    buffer.start(at);
    buffer.stop(at+duration);
  }

  if (!instant) {
    for (const offset of [.09,.26,.44,.55]) {
      hit(start+offset,.07,1100,.29,520,2.4);
      tone(start+offset,.057,142,76,.14,"triangle");
    }
    hit(start+.24,releaseAt-.24,320,.24,3100,1.4);
    tone(start+.28,releaseAt-.28,88,247,.115,"triangle");
    hit(start+releaseAt,.09,3240,.57,1150,1.2);
    hit(start+releaseAt,.36,640,.68,126);
    tone(start+releaseAt,.26,123,40,.55);
    hit(start+releaseAt+.055,.30,840,.30,2850,1.8);
  }
  tiers.forEach((tier,index) => {
    const at = start+(instant ? .025+.04*index : landAt(index));
    if (!instant) hit(at,.095,680+100*index,.34,220,1.3);
    const pitch = landingPitch[tier] * (1+.025*index);
    tone(at+.018,solo ? .72 : .17,pitch,pitch*.99,.17,"triangle");
    if (solo) {
      tone(at+.1,.86,pitch*1.25,pitch*1.251,.11,"triangle");
      tone(at+.235,.94,pitch*1.5,pitch*1.501,.085,"triangle");
    }
  });
  const end = start+(instant ? .025+.04*(tiers.length-1) : landAt(tiers.length-1))+(solo ? 1.24 : .22);
  const cleanup = audio.createConstantSource();
  cleanup.offset.value = 0;
  cleanup.connect(mix);
  cleanup.onended = () => {
    mix.disconnect();
    if (currentMix === mix) currentMix = undefined;
  };
  cleanup.start(start);
  cleanup.stop(end);
}
