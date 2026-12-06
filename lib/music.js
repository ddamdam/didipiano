const pitchClasses = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function midiOf(name) {
  const [, letter, sharp, octave] = /^([A-G])(#?)(-?\d+)$/.exec(name);
  return 12 * (Number(octave) + 1) + pitchClasses[letter] + Number(Boolean(sharp));
}

export function noteLabel(name) {
  return name.replace("B", "H").replace("#", "♯");
}

function arrange(info, phrases, roots) {
  let beat = 0;
  const notes = [];
  const bars = phrases.map((phrase, index) => {
    const start = beat;
    for (const token of phrase.split(" ")) {
      const [name, length = "1"] = token.split("/");
      const duration = Number(length);
      notes.push({ name, midi: midiOf(name), start: beat, duration, bar: index });
      beat += duration;
    }
    return { start, duration: beat - start, bass: roots[index], index };
  });
  return { ...info, notes, bars, beats: beat };
}

export const songs = [
  arrange({ id: "ode", title: "Oda do radości", author: "Ludwig van Beethoven", key: "C-dur", bpm: 96, meter: "4/4" }, [
    "E4 E4 F4 G4", "G4 F4 E4 D4", "C4 C4 D4 E4", "E4/1.5 D4/0.5 D4/2",
    "E4 E4 F4 G4", "G4 F4 E4 D4", "C4 C4 D4 E4", "D4/1.5 C4/0.5 C4/2",
    "D4 D4 E4 C4", "D4 E4/0.5 F4/0.5 E4 C4", "D4 E4/0.5 F4/0.5 E4 D4", "C4 D4 G3/2",
    "E4 E4 F4 G4", "G4 F4 E4 D4", "C4 C4 D4 E4", "D4/1.5 C4/0.5 C4/2"
  ], ["C3","G2","C3","G2","C3","G2","C3","C3","G2","C3","G2","G2","C3","G2","C3","C3"]),
  arrange({ id: "elise", title: "Dla Elizy", author: "Ludwig van Beethoven", key: "a-moll", bpm: 60, meter: "3/8" }, [
    "E5/0.25 D#5/0.25", "E5/0.25 D#5/0.25 E5/0.25 B4/0.25 D5/0.25 C5/0.25",
    "A4/0.75 C4/0.25 E4/0.25 A4/0.25", "B4/0.75 E4/0.25 G#4/0.25 B4/0.25",
    "C5/0.75 E4/0.25 E5/0.25 D#5/0.25", "E5/0.25 D#5/0.25 E5/0.25 B4/0.25 D5/0.25 C5/0.25",
    "A4/0.75 C4/0.25 E4/0.25 A4/0.25", "B4/0.75 E4/0.25 C5/0.25 B4/0.25", "A4/1.5"
  ], [null,"E3","A2","E3","A2","E3","A2","E3","A2"]),
  arrange({ id: "frere", title: "Panie Janie", author: "Melodia tradycyjna", key: "C-dur", bpm: 92, meter: "4/4" }, [
    "C4 D4 E4 C4","C4 D4 E4 C4","E4 F4 G4/2","E4 F4 G4/2",
    "G4/0.5 A4/0.5 G4/0.5 F4/0.5 E4 C4","G4/0.5 A4/0.5 G4/0.5 F4/0.5 E4 C4","C4 G3 C4/2","C4 G3 C4/2"
  ], ["C3","C3","C3","C3","F2","F2","C3","C3"]),
  arrange({ id: "star", title: "Migocz, gwiazdko", author: "Melodia tradycyjna", key: "C-dur", bpm: 88, meter: "4/4" }, [
    "C4 C4 G4 G4","A4 A4 G4/2","F4 F4 E4 E4","D4 D4 C4/2",
    "G4 G4 F4 F4","E4 E4 D4/2","G4 G4 F4 F4","E4 E4 D4/2",
    "C4 C4 G4 G4","A4 A4 G4/2","F4 F4 E4 E4","D4 D4 C4/2"
  ], ["C3","F2","C3","G2","C3","G2","C3","G2","C3","F2","C3","C3"]),
  arrange({ id: "cat", title: "Wlazł kotek na płotek", author: "Polska melodia ludowa", key: "C-dur", bpm: 84, meter: "3/4" }, [
    "G4 E4 E4","F4 D4 D4","C4 E4 G4","G4/3","G4 E4 E4","F4 D4 D4","C4 E4 C4","C4/3"
  ], ["C3","G2","C3","G2","C3","G2","C3","C3"])
];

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

