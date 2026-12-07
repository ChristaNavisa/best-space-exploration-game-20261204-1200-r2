// Synthesised sound, generated in code — no audio files. One clear job: the
// thrust hum, the scan ping, the discovery chime and the pickup blip.
let context = null;
let thrustNodes = null;
let muted = false;

export function setMuted(value) {
  muted = value;
  if (muted) stopThrust();
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (context) return context;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    context = new AudioContextClass();
  } catch {
    return null;
  }
  return context;
}

// Call from a user gesture (launch click / key press) so the browser allows audio.
export function unlockAudio() {
  const ctx = ensureContext();
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function tone(freqStart, freqEnd, seconds, type, gainValue, when = 0) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  try {
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), start + seconds);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  } catch {
    // Sound is garnish; a failed beep never breaks the game.
  }
}

export function startThrust() {
  const ctx = ensureContext();
  if (!ctx || muted || thrustNodes) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(52, ctx.currentTime);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.035, ctx.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    thrustNodes = { osc, gain };
  } catch {
    thrustNodes = null;
  }
}

export function stopThrust() {
  if (!thrustNodes || !context) return;
  try {
    thrustNodes.gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.08);
    thrustNodes.osc.stop(context.currentTime + 0.12);
  } catch {
    // Already stopped.
  }
  thrustNodes = null;
}

export function playScanPing() {
  tone(880, 1560, 0.35, 'sine', 0.12);
}

export function playDiscoveryChime() {
  tone(523, 523, 0.22, 'sine', 0.14);
  tone(784, 784, 0.3, 'sine', 0.14, 0.12);
  tone(1047, 1047, 0.4, 'sine', 0.12, 0.24);
}

export function playPickupBlip() {
  tone(660, 990, 0.12, 'square', 0.05);
}

export function playDockSound() {
  tone(392, 392, 0.18, 'sine', 0.1);
  tone(587, 587, 0.25, 'sine', 0.1, 0.1);
}

export function playAlarm() {
  tone(220, 180, 0.4, 'square', 0.06);
}
