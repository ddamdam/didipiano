// Compare the latest waveform with delayed copies. Short periods need single-
// sample precision; longer periods can be searched on a coarser grid.
export function createPitchDetector(sampleRate, frameSize) {
  const stride = Math.max(1, Math.floor(sampleRate / 12000));
  const windowSize = Math.round(sampleRate * .022);
  const start = frameSize - windowSize;
  const minLag = Math.max(2, Math.floor(sampleRate / 4300));
  const maxLag = Math.min(start, Math.ceil(sampleRate / 26.5));
  const lags = [];
  for (let lag = minLag - 1; lag <= maxLag; lag += lag < sampleRate / 600 ? 1 : stride) {
    lags.push(lag);
  }
  const scores = new Float32Array(lags.length);

  return function detect(samples) {
    let power = 0, count = 0;
    for (let i = start; i < frameSize; i += stride) {
      power += samples[i] * samples[i];
      count++;
    }
    const rms = Math.sqrt(power / count);
    if (rms < .0025) return { midi:null, rms };

    for (let j = 0; j < lags.length; j++) {
      let cross = 0, shiftedPower = 0;
      const lag = lags[j];
      for (let i = start; i < frameSize; i += stride) {
        const shifted = samples[i - lag];
        cross += samples[i] * shifted;
        shiftedPower += shifted * shifted;
      }
      scores[j] = 2 * cross / (power + shiftedPower);
    }
    let best = 0;
    for (const score of scores) best = Math.max(best, score);
    const threshold = Math.max(.87, best * .965);
    for (let j = 1; j < lags.length - 1; j++) {
      const left = scores[j-1], center = scores[j], right = scores[j+1];
      if (center <= left || center < right) continue;
      const offset = .5 * (left - right) / (left - 2*center + right);
      const peak = center + .25 * (right - left) * offset;
      if (peak < threshold) continue;
      const step = offset >= 0 ? lags[j+1]-lags[j] : lags[j]-lags[j-1];
      const period = lags[j] + step * offset;
      const midi = Math.round(69 + 12*Math.log2(sampleRate / (period*440)));
      if (midi >= 21 && midi <= 108) return {midi,rms};
    }
    return {midi:null,rms};
  };
}

// Confirm pitch changes independently of attacks. A held key remains visible
// without earning more hits; a new attack can repeat it without a silent gap.
export function createNoteTracker() {
  let current=null, candidate=null, frames=0, lastSound=-Infinity, lastStrike=-Infinity;
  let previousLevel=0, attackAt=-Infinity;
  return (midi,rms,now)=>{
    let strike=false;
    if(rms>Math.max(.003,previousLevel*1.65) && now-lastStrike>=85) attackAt=now;
    previousLevel=rms;
    if(midi===null) {
      candidate=null; frames=0;
      if(now-lastSound>=85) current=null;
    } else {
      lastSound=now;
      frames=candidate===midi ? frames+1 : 1;
      candidate=midi;
      if(frames>=2 && (current!==midi || (now-attackAt<=55 && attackAt>lastStrike))) {
        current=midi; strike=true; lastStrike=now;
      }
    }
    return {midi:current,strike};
  };
}
