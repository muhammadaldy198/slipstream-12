// audio.js — synthesized engine, skid and countdown beeps. No audio files.
export function createAudio() {
  let ctx = null, engine = null, engineGain = null, skid = null, skidGain = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch { return false; }
    engine = ctx.createOscillator(); engine.type = 'sawtooth';
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 900;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
    const len = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    skid = ctx.createBufferSource(); skid.buffer = buffer; skid.loop = true;
    const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 1400;
    skidGain = ctx.createGain(); skidGain.gain.value = 0;
    skid.connect(band).connect(skidGain).connect(ctx.destination);
    skid.start();
    return true;
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; if (muted && engineGain) { engineGain.gain.value = 0; skidGain.gain.value = 0; } return muted; },
    get muted() { return muted; },
    update(speedRatio, drifting, racing) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      engine.frequency.setTargetAtTime(55 + speedRatio * 210, t, 0.05);
      engineGain.gain.setTargetAtTime(racing ? 0.035 + speedRatio * 0.05 : 0, t, 0.08);
      skidGain.gain.setTargetAtTime(drifting ? 0.06 : 0, t, 0.05);
    },
    beep(final) {
      if (!ensure() || muted) return;
      const osc = ctx.createOscillator(); const gain = ctx.createGain();
      osc.type = 'square'; osc.frequency.value = final ? 880 : 440;
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (final ? 0.5 : 0.18));
      osc.connect(gain).connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + (final ? 0.55 : 0.2));
    },
  };
}
