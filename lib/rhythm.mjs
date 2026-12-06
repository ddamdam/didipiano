export function initialPosition(song) {
  return { song, index: 0, beat: 0, playing: false, waiting: false, complete: false,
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
  }
  state.started = true;
  state.playing = true;
  state.lastTime = now;
}

function hitWindow(state) {
  const { song, index } = state;
  const current = song.notes[index];
  const before = current.start - (song.notes[index - 1]?.start ?? -Infinity);
  const after = (song.notes[index + 1]?.start ?? song.beats) - current.start;
  return Math.min(0.15 * song.bpm * state.speed / 60, before * 0.46, after * 0.46);
}

export function advance(state, now) {
  if (!state.playing || state.waiting) return;
  state.beat += Math.max(0, now - state.lastTime) * state.song.bpm * state.speed / 60000;
  state.lastTime = now;
  const { song } = state;
  if (state.listening) {
    while (state.index + 1 < song.notes.length && song.notes[state.index + 1].start <= state.beat) state.index++;
  }
  while (!state.listening && state.index < song.notes.length) {
    const onset = song.notes[state.index].start;
    if (state.beat <= onset + hitWindow(state)) break;
    if (state.guided) {
      state.beat = onset;
      state.waiting = true;
      state.feedback = "";
      return;
    }
    state.feedback = "Za późno";
    state.missed.add(state.index++);
  }
  if (state.beat >= song.beats) {
    state.beat = song.beats;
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
  if (state.beat < note.start - hitWindow(state)) {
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
