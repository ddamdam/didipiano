import { Midi } from "@tonejs/midi";

import { pitchName } from "./music";

export function importMidi(bytes, filename) {
  const midi = new Midi(bytes);
  const tracks = midi.tracks.filter(t => t.notes.length && !t.instrument.percussion);
  if (!tracks.length) throw new Error("Ten plik nie zawiera nut melodycznych.");
  const average = t => t.notes.reduce((sum,n) => sum+n.midi,0)/t.notes.length;
  const longest = Math.max(...tracks.map(t => t.notes.length));
  const melody = tracks.filter(t => t.notes.length >= longest * 0.1).sort((a,b) => average(b)-average(a))[0];
  const header = midi.header;
  const bpm = header.tempos.findLast(t => t.ticks === 0)?.bpm ?? 120;
  const perSecond = bpm / 60;
  const notes = [], backingNotes = [], bars = [];
  function event(n) {
    return { name: pitchName(n.midi), midi: n.midi, start: n.time * perSecond,
      duration: n.duration * perSecond, writtenDuration: n.durationTicks/header.ppq, volume: 0.045 + n.velocity * 0.09 };
  }
  // Practice the upper pitch of a chord, while the other pitches play as accompaniment.
  for (let i=0; i<melody.notes.length;) {
    let lead = melody.notes[i++];
    const onset = lead.time;
    while (i < melody.notes.length && melody.notes[i].time - onset < 0.025) {
      const next = melody.notes[i++];
      if (next.midi > lead.midi) { backingNotes.push(event(lead)); lead = next; }
      else backingNotes.push(event(next));
    }
    notes.push(event(lead));
  }
  for (const track of tracks) if (track !== melody) {
    for (const n of track.notes) backingNotes.push(event(n));
  }
  backingNotes.sort((a,b) => a.start-b.start);
  const signatures = header.timeSignatures;
  let signatureIndex = 0, signature = [4,4];
  for (let ticks=0; ticks<midi.durationTicks;) {
    while (signatureIndex < signatures.length && signatures[signatureIndex].ticks <= ticks) {
      signature = signatures[signatureIndex++].timeSignature;
    }
    const length = signature[0] * 4 / signature[1] * header.ppq;
    if (!Number.isFinite(length) || length < 1 || bars.length > 20000) throw new Error("Nieobsługiwane metrum MIDI.");
    const next = Math.min(ticks + length, signatures[signatureIndex]?.ticks ?? Infinity);
    const start = header.ticksToSeconds(ticks)*perSecond;
    bars.push({ index: bars.length, start, duration: header.ticksToSeconds(next)*perSecond-start, meter: signature.join("/") });
    ticks = next;
  }
  if (!bars.length) throw new Error("Utwór jest pusty.");
  return { id: "imported", cover: "star", title: filename.replace(/\.midi?$/i,""), author: "Własny plik MIDI",
    bpm, meter: bars[0].meter, tempos: header.tempos.map(t => ({ start: header.ticksToSeconds(t.ticks)*perSecond, bpm:t.bpm })),
    beats: midi.duration*perSecond, notes, backingNotes, bars };
}

export async function savedExercises(song) {
  const db = await new Promise((resolve,reject) => {
    const req = indexedDB.open("didi-piano-library",1);
    req.onupgradeneeded = () => req.result.createObjectStore("songs");
    req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
  });
  try {
    return await new Promise((resolve,reject) => {
      const tx = db.transaction("songs",song ? "readwrite" : "readonly");
      const store = tx.objectStore("songs");
      const request = song ? store.put(song,song.id) : store.getAll();
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
