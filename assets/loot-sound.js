import { releaseAt } from "./loot-motion.js?v=21";

let audio, output, current, recording, loading;
let volume = .45;
let enabled = true;

function prepareRecording() {
  if (recording || loading) return loading;
  const Decoder = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!Decoder && !audio) return;
  loading = fetch(new URL("./loot/opening-take.mp3",import.meta.url), {
    signal:window.AbortSignal?.timeout?.(10000)
  }).then(async response => {
    if (!response.ok) return;
    const decoder = audio || new Decoder(2,1,48000);
    recording = await decoder.decodeAudioData(await response.arrayBuffer());
  }).catch(() => {
    // Stay silent on failure. The next opening can retry.
  }).finally(() => { loading = undefined; });
  return loading;
}

export function setLootAudio(on,level = volume) {
  volume = Math.max(0,Math.min(1,level));
  enabled = on;
  if (enabled && volume) prepareRecording();
  if (output) output.gain.setTargetAtTime(on ? volume : 0,audio.currentTime,.012);
}

export async function playLootAudio(instant) {
  if (current) {
    // A replay can start while the music from the last reveal is fading.
    current.gain.gain.setTargetAtTime(0,audio.currentTime,.008);
    current.source.stop(audio.currentTime+.05);
    current = undefined;
  }
  if (!enabled || !volume) return;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  if (!audio) {
    audio = new AudioContext();
    output = audio.createGain();
    output.gain.value = volume;
    output.connect(audio.destination);
  }
  // Resume inside the click. Never play a delayed recording over a later reveal.
  const ready = Promise.all([audio.resume(),prepareRecording()]);
  await Promise.race([ready,new Promise(resolve => setTimeout(resolve,300))]);
  if (!recording || !enabled || !volume || audio.state !== "running") return;

  const source = audio.createBufferSource();
  const gain = audio.createGain();
  source.buffer = recording;
  source.connect(gain).connect(output);
  source.onended = () => {
    source.disconnect();
    gain.disconnect();
    if (current?.source === source) current = undefined;
  };
  const now = audio.currentTime;
  // Reduced motion shows the reward immediately, so start just before the burst.
  if (instant) {
    gain.gain.setValueAtTime(0,now);
    gain.gain.linearRampToValueAtTime(1,now+.025);
  }
  source.start(now,instant ? releaseAt-.04 : 0);
  current = {source,gain};
}
