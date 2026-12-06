const pitchClasses = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function midiOf(name) {
  const [, letter, sharp, octave] = /^([A-G])(#?)(-?\d+)$/.exec(name);
  return 12 * (Number(octave) + 1) + pitchClasses[letter] + Number(Boolean(sharp));
}

export function noteLabel(name) {
  return name.replace("B", "H").replace("#", "♯");
}

export function timeLabel(seconds) {
  const n = Math.floor(seconds);
  return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
}

export function bassNotes(bar) {
  if (!bar.bass) return [];
  const first = { name: bar.bass, start: bar.start, duration: bar.duration };
  if (bar.duration !== 4) return [first];
  const fifth = { C3: "G3", G2: "D3", F2: "C3" }[bar.bass];
  return [{ ...first, duration: 2 }, { name: fifth, start: bar.start + 2, duration: 2 }];
}

export function pitchName(midi) {
  const scale = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
  return scale[(midi % 12 + 12) % 12] + (Math.floor(midi / 12) - 1);
}

