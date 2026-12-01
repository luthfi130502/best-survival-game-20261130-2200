// Ember Isle — all sound is synthesized with WebAudio, no audio files.
// Short blips for pickups, a woody thock for chopping, a low growl when wolves
// howl at dusk, filtered noise for the campfire, and small jingles for win/lose.

export function makeAudio() {
  let ctx = null, master = null, fireGain = null, fireSrc = null;
  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }
  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.2, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g); g.connect(master);
    o.start(); o.stop(ctx.currentTime + dur);
  }
  function noiseBurst(dur, vol, filterFreq) {
    if (!ensure()) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = filterFreq || 1200;
    const g = ctx.createGain();
    g.gain.value = vol || 0.25;
    src.connect(f); f.connect(g); g.connect(master);
    src.start();
  }
  return {
    unlock() { ensure(); },
    chop() { noiseBurst(0.09, 0.35, 700); tone(140, 0.08, 'triangle', 0.25, 70); },
    mine() { tone(900, 0.06, 'square', 0.12, 300); noiseBurst(0.05, 0.2, 2500); },
    pickup() { tone(660, 0.09, 'sine', 0.2, 990); },
    eat() { tone(300, 0.1, 'sine', 0.2, 420); tone(420, 0.08, 'sine', 0.15, 560); },
    hurt() { tone(180, 0.25, 'sawtooth', 0.25, 60); },
    wolfBite() { noiseBurst(0.15, 0.3, 900); tone(90, 0.2, 'sawtooth', 0.2, 50); },
    howl() { tone(420, 1.1, 'sine', 0.10, 640); tone(640, 0.9, 'sine', 0.07, 380); },
    build() { tone(220, 0.12, 'triangle', 0.25, 330); tone(330, 0.14, 'triangle', 0.2, 440); },
    cook() { noiseBurst(0.2, 0.2, 3000); tone(520, 0.12, 'sine', 0.15, 780); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.22), i * 140)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.2), i * 170)); },
    setFire(level) {
      // Looping crackle whose loudness follows how close the player is to a fire.
      if (!ensure()) return;
      if (!fireSrc) {
        const len = ctx.sampleRate * 2;
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        fireSrc = ctx.createBufferSource();
        fireSrc.buffer = buf; fireSrc.loop = true;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass'; f.frequency.value = 500;
        fireGain = ctx.createGain(); fireGain.gain.value = 0;
        fireSrc.connect(f); f.connect(fireGain); fireGain.connect(master);
        fireSrc.start();
      }
      fireGain.gain.setTargetAtTime(Math.max(0, Math.min(0.16, level)), ctx.currentTime, 0.4);
    },
  };
}
