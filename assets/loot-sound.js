import { landAt, releaseAt } from "./loot-motion.js?v=11";

// Slices of the trimmed gameplay recording, in seconds.
const clips = {
  charge:[0,.68], burst:[.8,.74],
  common:[1.66,.19], rare:[1.95,.24], epic:[2.29,.31], legendary:[2.70,.52]
};
const volume = .65;
let audio;
let output;
let currentMix;
let recording;
let loading;

export function prepareLootAudio() {
  if (!loading) {
    loading = (async () => {
      const Decoder = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!Decoder && !audio) return;
      const response = await fetch(new URL("./loot/overwatch-opening.mp3",import.meta.url));
      if (!response.ok) return;
      const decoder = Decoder ? new Decoder(2,1,48000) : audio;
      recording = await decoder.decodeAudioData(await response.arrayBuffer());
      return recording;
    })().catch(() => undefined).then(result => {
      if (!result) loading = undefined;
      return result;
    });
  }
  return loading;
}

export function setLootAudio(enabled) {
  if (output) output.gain.setTargetAtTime(enabled ? volume : 0,audio.currentTime,.018);
}

export function playLootAudio(tiers,instant) {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  if (!audio) {
    audio = new AudioContext();
    output = audio.createGain();
    output.gain.value = volume;
    output.connect(audio.destination);
  }
  setLootAudio(true);
  audio.resume().catch(() => {});
  const now = audio.currentTime;
  currentMix?.gain.setTargetAtTime(0,now,.018);
  const mix = audio.createGain();
  mix.connect(output);
  currentMix = mix;
  const start = now+.018;
  const cues = tiers.map((tier,index) => [tier,instant ? .025+.04*index : landAt(index)]);
  if (!instant) cues.unshift(["charge",0],["burst",releaseAt]);

  function disconnect() {
    mix.disconnect();
    if (currentMix === mix) currentMix = undefined;
  }

  function schedule(buffer) {
    if (!buffer || currentMix !== mix) {
      disconnect();
      return;
    }
    let remaining = 0;
    const earliest = audio.currentTime+.006;
    for (const [cue,time] of cues) {
      const [offset,length] = clips[cue];
      const at = start+time;
      const skipped = Math.max(0,earliest-at);
      if (skipped >= length) continue;
      const source = audio.createBufferSource();
      source.buffer = buffer;
      source.connect(mix);
      remaining++;
      source.onended = () => {
        remaining--;
        if (!remaining) disconnect();
      };
      source.start(at+skipped,offset+skipped,length-skipped);
    }
    if (!remaining) disconnect();
  }

  if (recording) schedule(recording);
  else prepareLootAudio().then(schedule);
}
