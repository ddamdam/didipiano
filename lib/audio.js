const samples = new WeakMap();
const roots = [21,24,30,36,42,48,54,60,66,72,78,84,90,96,102,108];

function pianoSample(ctx, midi) {
  const root = roots.reduce((best,n) => Math.abs(n-midi) < Math.abs(best-midi) ? n : best);
  const bank = samples.get(ctx) ?? new Map();
  samples.set(ctx,bank);
  if (!bank.has(root)) {
    const name = (root === 21 ? "A" : root % 12 ? "Fs" : "C") + (Math.floor(root/12)-1);
    const buffer = fetch("/piano/"+name+".mp3").then(response => {
      if (!response.ok) throw new Error("Piano sample unavailable");
      return response.arrayBuffer();
    }).then(data => ctx.decodeAudioData(data)).catch(error => { bank.delete(root); throw error; });
    bank.set(root, buffer);
  }
  return { buffer:bank.get(root), rate:2 ** ((midi-root)/12) };
}

export function warmPiano(ctx, notes) {
  if (ctx) for (const { midi } of notes) pianoSample(ctx,midi).buffer.catch(() => {});
}

export function pianoNote(ctx, midi, seconds, volume = 0.8) {
  if (!ctx || ctx.state === "closed") return;
  const gain = ctx.createGain();
  gain.connect(ctx.destination);
  const { buffer, rate } = pianoSample(ctx,midi);
  const onset = ctx.currentTime;
  const end = onset + seconds;
  buffer.then(sample => {
    if (ctx.state === "closed" || ctx.currentTime >= end) { gain.disconnect(); return; }
    const source = ctx.createBufferSource();
    source.buffer = sample;
    source.playbackRate.value = rate;
    gain.gain.setValueAtTime(volume,ctx.currentTime);
    gain.gain.setValueAtTime(volume,end);
    gain.gain.exponentialRampToValueAtTime(0.0001,end+0.14);
    source.connect(gain); source.start();
    source.stop(end+0.15);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
  }).catch(() => {
    // Keep a playable note if a browser cannot decode an MP3.
    const remaining = end-ctx.currentTime;
    if (ctx.state !== "running" || remaining <= 0) { gain.disconnect(); return; }
    tone(ctx,midi,remaining,volume*0.25,false,gain);
  });
  return gain;
}

export function tone(ctx, midi, seconds, volume = 0.18, backing = false, output = ctx?.destination) {
  if (!ctx || ctx.state !== "running") return;
  const now = ctx.currentTime;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = backing ? "sine" : "triangle";
  oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(volume * 0.35, now + Math.min(seconds / 2, 0.15));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  oscillator.connect(gain).connect(output);
  oscillator.start();
  oscillator.stop(now + seconds + 0.02);
  oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  return gain;
}

// Find the first strong autocorrelation peak and refine the lag between samples.
export function detectPitch(samples, rate) {
  const count = 1024;
  let power = 0;
  for (let i = 0; i < count; i++) power += samples[i] ** 2;
  const rms = Math.sqrt(power / count);
  if (rms < 0.008) return { midi: null, rms };
  const min = Math.max(2, Math.floor(rate / 1150));
  const max = Math.min(samples.length - count, Math.ceil(rate / 125));
  let before = 0, previous = 0;
  for (let lag = min; lag <= max; lag++) {
    let cross = 0, shiftedPower = 0;
    for (let i = 0; i < count; i += 2) {
      const shifted = samples[i + lag];
      cross += samples[i] * shifted;
      shiftedPower += shifted * shifted;
    }
    const score = cross / Math.sqrt(power * 0.5 * shiftedPower || 1);
    if (lag > min + 1 && previous > 0.89 && previous >= score && previous > before) {
      const lagFine = lag - 1 + 0.5 * (before - score) / (before - 2 * previous + score || 1);
      const pitch = 69 + 12 * Math.log2(rate / lagFine / 440);
      const midi = Math.round(pitch);
      return { midi: Math.abs(pitch - midi) < 0.43 ? midi : null, rms };
    }
    before = previous;
    previous = score;
  }
  return { midi: null, rms };
}
