// audio.js — a tiny synthesized soundscape: hover hum, wind and chimes.
// No audio files, no network; everything is oscillators and filtered noise,
// started on the first key press so the browser allows it.

let context = null;
let engineOsc = null;
let engineGain = null;
let windGain = null;

export function startAudio() {
  if (context) {
    if (context.state === "suspended") context.resume();
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  context = new AudioCtor();

  engineOsc = context.createOscillator();
  engineOsc.type = "sawtooth";
  engineOsc.frequency.value = 52;
  const engineFilter = context.createBiquadFilter();
  engineFilter.type = "lowpass";
  engineFilter.frequency.value = 320;
  engineGain = context.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(engineFilter).connect(engineGain).connect(context.destination);
  engineOsc.start();

  const noiseBuffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const wind = context.createBufferSource();
  wind.buffer = noiseBuffer;
  wind.loop = true;
  const windFilter = context.createBiquadFilter();
  windFilter.type = "bandpass";
  windFilter.frequency.value = 640;
  windGain = context.createGain();
  windGain.gain.value = 0;
  wind.connect(windFilter).connect(windGain).connect(context.destination);
  wind.start();
}

export function updateAudio(player) {
  if (!context) return;
  const speedShare = Math.min(1, Math.abs(player.speed) / 700);
  const riding = player.mode !== "walk";
  engineOsc.frequency.setTargetAtTime(46 + speedShare * 74 + (player.boosting ? 26 : 0), context.currentTime, 0.08);
  engineGain.gain.setTargetAtTime(riding ? 0.018 + speedShare * 0.05 : 0, context.currentTime, 0.1);
  windGain.gain.setTargetAtTime(speedShare * 0.055 + (player.mode === "glide" ? 0.05 : 0), context.currentTime, 0.15);
}

function chime(notes, spacing = 0.13, volume = 0.11) {
  if (!context) return;
  notes.forEach((freq, i) => {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const start = context.currentTime + i * spacing;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.1);
    osc.connect(gain).connect(context.destination);
    osc.start(start);
    osc.stop(start + 1.2);
  });
}

export function playPickup() {
  chime([880, 1318], 0.08, 0.08);
}

export function playBeaconLit() {
  chime([523, 659, 784, 1046], 0.16, 0.13);
}

export function playVictory() {
  chime([523, 659, 784, 1046, 1318, 1568], 0.2, 0.13);
}
