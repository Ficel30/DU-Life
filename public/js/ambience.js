// Background sound, made in the browser (no audio files): birds and breeze by day, crickets, frogs and a
// distant generator at night, students chattering in busy places, a ceiling fan in hall rooms.
// set({ scene, hour, busy }) is called every second; the mix fades smoothly between places.
export function createAmbience(getCtx) {
  let ctx = null, master = null, on = false, vol = 0.6, layers = null, state = { scene: 'campus', hour: 12, busy: 0 }, birdT = 0, frogT = 0;
  function noiseBuf(c, sec = 2, pink = false) {
    const b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (pink) { b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.95 * b2 + w * 0.048; d[i] = (b0 + b1 + b2) * 2.2; } else d[i] = w; }
    return b;
  }
  function loopNoise(c, buf) { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; }
  function build() {
    ctx = getCtx(); if (!ctx) return false;
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    const pink = noiseBuf(ctx, 3, true), white = noiseBuf(ctx, 2);
    const L = {};
    // breeze: slow-moving low-passed pink noise
    { const g = ctx.createGain(); g.gain.value = 0; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; loopNoise(ctx, pink).connect(f); f.connect(g); g.connect(master);
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 260; lfo.connect(lg); lg.connect(f.frequency); lfo.start(); L.wind = g; }
    // crickets: a high tone chopped into quick pulses
    { const g = ctx.createGain(); g.gain.value = 0; const o = ctx.createOscillator(); o.frequency.value = 4400; const am = ctx.createGain(); am.gain.value = 0; const p = ctx.createOscillator(); p.type = 'square'; p.frequency.value = 26; const pg = ctx.createGain(); pg.gain.value = 0.5;
      p.connect(pg); pg.connect(am.gain); const slow = ctx.createOscillator(), sg = ctx.createGain(); slow.frequency.value = 0.9; sg.gain.value = 0.5; slow.connect(sg); sg.connect(am.gain); o.connect(am); am.connect(g); g.connect(master); o.start(); p.start(); slow.start(); L.crickets = g; }
    // generator hum far away (it is Nigeria)
    { const g = ctx.createGain(); g.gain.value = 0; const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 50; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180; o.connect(f); f.connect(g); g.connect(master); o.start(); L.gen = g; }
    // students chattering: band-passed noise with a wobble, plus formant-ish layers
    { const g = ctx.createGain(); g.gain.value = 0; for (const [fr, q, lf] of [[380, 1.2, 0.6], [900, 1.5, 0.9], [1700, 2, 1.3]]) { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fr; f.Q.value = q; const a = ctx.createGain(); a.gain.value = 0.5; const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = lf; lg.gain.value = 0.45; l.connect(lg); lg.connect(a.gain); l.start(); loopNoise(ctx, white).connect(f); f.connect(a); a.connect(g); } g.connect(master); L.crowd = g; }
    // ceiling fan: soft whoosh with a slow beat
    { const g = ctx.createGain(); g.gain.value = 0; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 340; const a = ctx.createGain(); a.gain.value = 0.7; const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 3.2; lg.gain.value = 0.25; l.connect(lg); lg.connect(a.gain); l.start(); loopNoise(ctx, pink).connect(f); f.connect(a); a.connect(g); g.connect(master); L.fan = g; }
    layers = L; return true;
  }
  const ramp = (g, v) => g && g.gain.setTargetAtTime(v, ctx.currentTime, 1.2);
  function chirp() { // one little bird call: two or three quick rising whistles
    const t0 = ctx.currentTime, base = 2400 + Math.random() * 1800, n = 2 + Math.floor(Math.random() * 3), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) { pan.pan.value = Math.random() * 1.6 - 0.8; pan.connect(master); }
    for (let i = 0; i < n; i++) { const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + i * (0.09 + Math.random() * 0.05); o.frequency.setValueAtTime(base, t); o.frequency.exponentialRampToValueAtTime(base * (1.3 + Math.random() * 0.5), t + 0.07); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.09); o.connect(g); g.connect(pan || master); o.start(t); o.stop(t + 0.1); }
  }
  function croak() { const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = 'square'; o.frequency.value = 95 + Math.random() * 40; f.type = 'lowpass'; f.frequency.value = 500; g.gain.setValueAtTime(0, t); for (let i = 0; i < 3; i++) { g.gain.linearRampToValueAtTime(0.05, t + i * 0.12 + 0.02); g.gain.linearRampToValueAtTime(0, t + i * 0.12 + 0.09); } o.connect(f); f.connect(g); g.connect(master); o.start(t); o.stop(t + 0.4); }
  function mix() {
    if (!layers) return; const { scene, hour, busy } = state, out = scene === 'campus', night = hour >= 19 || hour < 6, room = scene.startsWith('room:');
    const crowdy = /^(lobby:|b:(dome|caf|market|onisasun|rehoboth|nbs|auditorium|library|senate|ict|fcas|fasms|fahs|clinic))/.test(scene);
    ramp(master, on ? vol * 0.9 : 0);
    ramp(layers.wind, out ? (night ? 0.05 : 0.08) : 0.0);
    ramp(layers.crickets, out && night ? 0.014 : room && night ? 0.004 : 0);
    ramp(layers.gen, (out && (hour >= 18.5 || hour < 6)) ? 0.012 : 0);
    ramp(layers.crowd, crowdy ? (scene === 'b:library' ? 0.03 : scene.startsWith('b:f') ? 0.05 : 0.09) * (busy ? 1.3 : 1) : out && !night ? 0.02 : 0);
    ramp(layers.fan, room ? 0.07 : 0);
  }
  function tick(dt) {
    if (!on || !layers) return; const out = state.scene === 'campus', night = state.hour >= 19 || state.hour < 6;
    birdT -= dt; if (out && !night && birdT <= 0) { chirp(); birdT = 1.2 + Math.random() * 4.5; }
    frogT -= dt; if (out && night && frogT <= 0) { croak(); frogT = 3 + Math.random() * 7; }
  }
  return {
    set(s) { Object.assign(state, s); mix(); },
    tick,
    enable(v, volume) { on = !!v; if (volume != null) vol = volume; if (on && !layers && !build()) { on = false; return; } if (ctx?.state === 'suspended') ctx.resume(); mix(); },
    get on() { return on; }
  };
}
