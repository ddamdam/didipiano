export function initialPosition(song) {
  return { song, index: 0, beat: 0, displayBeat: 0, playing: false, waiting: false, complete: false,
    started: false, hits: new Set(), recovered: new Set(), missed: new Set(), feedback: "", attempt: null,
    lastTime: 0, clickNumber: 0, accompanimentBeat: -1 };
}

export function countRemaining(state) {
  const unit = 4 / Number(state.song.meter.split("/")[1]);
  return Math.max(0, Math.ceil(-state.beat / unit));
}

export function begin(state, now) {
  if (!state.started) {
    const [count, division] = state.song.meter.split("/").map(Number);
    state.beat = -count * 4 / division;
    state.displayBeat = state.beat;
  }
  state.started = true;
  state.playing = true;
  state.lastTime = now;
}

function hitWindow(state, late) {
  const { song, index } = state;
  const current = song.notes[index];
  const before = current.start - (song.notes[index - 1]?.start ?? -Infinity);
  const after = (song.notes[index + 1]?.start ?? song.beats) - current.start;
  const beatsPerSecond = song.bpm * state.speed / 60;
  if (!state.guided) return Math.min(.15*beatsPerSecond,before*.46,after*.46);
  return late ? Math.min(.32*beatsPerSecond,after*.82) : Math.min(.21*beatsPerSecond,before*.55);
}

export function advance(state, now) {
  if (!state.playing || state.waiting) return;
  const elapsed = Math.max(0, now - state.lastTime) * state.song.bpm * state.speed / 60000;
  state.beat += elapsed;
  state.lastTime = now;
  const { song } = state;
  // The score can rest at the playhead during the grace period while the tempo
  // clock keeps time. Catch up smoothly when a slightly late attack arrives.
  state.displayBeat = state.guided && !state.listening
    ? Math.min(state.displayBeat+elapsed*1.6,state.beat,song.notes[state.index]?.start ?? song.beats)
    : Math.min(state.beat,song.beats);
  if (state.listening) {
    while (state.index + 1 < song.notes.length && song.notes[state.index + 1].start <= state.beat) state.index++;
  }
  while (!state.listening && state.index < song.notes.length) {
    const onset = song.notes[state.index].start;
    if (state.beat <= onset + hitWindow(state,true)) break;
    if (state.guided) {
      state.beat = onset;
      state.displayBeat = onset;
      state.waiting = true;
      state.feedback = "";
      return;
    }
    state.feedback = "Za późno";
    state.missed.add(state.index++);
  }
  if (state.beat >= song.beats) {
    state.beat = song.beats;
    state.displayBeat = song.beats;
    state.complete = true;
    state.playing = false;
  }
}

export function judge(state, midi, now) {
  if (state.listening) return;
  advance(state, now);
  const note = state.song.notes[state.index];
  if (!state.playing || !note) return;
  const attempt = { index: state.index, midi, expected: note.midi };
  if (midi !== note.midi) {
    state.attempt = { ...attempt, kind: "wrong" };
    state.feedback = "Inna nuta";
    return;
  }
  if (state.beat < note.start - hitWindow(state,false)) {
    state.attempt = { ...attempt, kind: "early" };
    state.feedback = "Za wcześnie";
    return;
  }
  state.attempt = { ...attempt, kind: "hit" };
  if (state.waiting) {
    state.recovered.add(state.index);
    state.feedback = "Wracamy do rytmu";
    state.waiting = false;
    state.lastTime = now;
  } else {
    state.hits.add(state.index);
    state.feedback = "W rytmie";
  }
  state.index++;
}
