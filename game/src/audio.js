// Aurora Curling — all sound is synthesized with WebAudio: granite clicks,
// brush swishes, a low delivery rumble and soft chimes. No audio files.

let ctx = null, master = null, muted = false;
let rumbleGain = null, brushGain = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
    // Looping filtered noise beds for the sliding stone and the brushes.
    const noise = noiseBuffer();
    const mk = (freq, q) => {
      const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(master); src.start();
      return g;
    };
    rumbleGain = mk(180, 0.7);
    brushGain = mk(2400, 0.6);
  } catch { ctx = null; }
}

function noiseBuffer() {
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; d[i] = last * 3.2; }
  return buf;
}

export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.55; }
export function isMuted() { return muted; }

// Continuous beds, called each frame with 0..1 levels.
export function setBeds(rumble, brush) {
  if (!ctx) return;
  const t = ctx.currentTime;
  rumbleGain.gain.setTargetAtTime(Math.min(0.5, rumble * 0.5), t, 0.08);
  brushGain.gain.setTargetAtTime(Math.min(0.32, brush * 0.32), t, 0.05);
}

export function click(power) {
  if (!ctx) return;
  const t = ctx.currentTime, v = Math.min(1, power / 260);
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(2100 + v * 900, t);
  o.frequency.exponentialRampToValueAtTime(900, t + 0.07);
  g.gain.setValueAtTime(0.25 * v + 0.03, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.16);
  const n = ctx.createBufferSource(); n.buffer = noiseBuffer();
  const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3000;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.18 * v, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  n.connect(f); f.connect(ng); ng.connect(master); n.start(t); n.stop(t + 0.06);
}

export function chime(notes = [659, 880, 1318]) {
  if (!ctx) return;
  notes.forEach((fq, i) => {
    const t = ctx.currentTime + i * 0.13;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = fq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 1);
  });
}

export function thud() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(60, t + 0.18);
  g.gain.setValueAtTime(0.22, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.25);
}
