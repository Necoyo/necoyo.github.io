import { beachhardtOpening, landAt, releaseAt } from "./loot-motion.js?v=14";

// Slices of the trimmed gameplay recording, in seconds.
const clips = {
  charge:[0,.68], burst:[.8,.74],
  common:[1.66,.19], rare:[1.95,.24], epic:[2.29,.31], legendary:[2.70,.52]
};
const normal = {file:"overwatch-opening.mp3"};
const full = {file:"overwatch-legendary-opening.mp3"};
const volume = .65;
let audio;
let output;
let currentMix;

function loadRecording(track) {
  if (!track.loading) {
    track.loading = (async () => {
      const Decoder = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!Decoder && !audio) return;
      const response = await fetch(new URL(`./loot/${track.file}`,import.meta.url),{signal:AbortSignal.timeout?.(6000)});
      if (!response.ok) return;
      const decoder = Decoder ? new Decoder(2,1,48000) : audio;
      track.buffer = await decoder.decodeAudioData(await response.arrayBuffer());
      return track.buffer;
    })().catch(() => undefined).then(result => {
      if (!result) track.loading = undefined;
      return result;
    });
  }
  return track.loading;
}

export function prepareLootAudio() {
  loadRecording(normal);
  loadRecording(full);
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
  const solo = tiers.length === 1;
  const track = solo ? full : normal;
  const cues = solo ? [[0,0,beachhardtOpening.audioDuration]] : tiers.map((tier,index) => [
    instant ? .025+.04*index : landAt(index), ...clips[tier]
  ]);
  if (!instant && !solo) cues.unshift([0,...clips.charge],[releaseAt,...clips.burst]);

  function disconnect() {
    mix.disconnect();
    if (currentMix === mix) currentMix = undefined;
  }

  function schedule(buffer) {
    if (!buffer || currentMix !== mix) {
      disconnect();
      return false;
    }
    let remaining = 0;
    const start = (solo ? audio.currentTime : now)+.018;
    const earliest = audio.currentTime+.006;
    for (const [time,offset,length] of cues) {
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
    return remaining > 0;
  }

  if (track.buffer) return schedule(track.buffer);
  return loadRecording(track).then(schedule).catch(() => {
    disconnect();
    return false;
  });
}
