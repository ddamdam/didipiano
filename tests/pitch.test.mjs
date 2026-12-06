import assert from "node:assert/strict";
import test from "node:test";
import { createNoteTracker, createPitchDetector } from "../lib/pitch.mjs";

test("piano fundamentals survive stronger upper harmonics at common input rates", () => {
  for (const rate of [44100,48000,96000]) {
    const length = 2 ** Math.ceil(Math.log2(rate * .075));
    const detect = createPitchDetector(rate,length);
    for (let midi = 21; midi <= 108; midi++) {
      const step = 2*Math.PI*440*2**((midi-69)/12)/rate;
      const frame = Float32Array.from({length}, (_,i) =>
        .18*Math.sin(i*step) + .25*Math.sin(2*i*step));
      assert.equal(detect(frame).midi, midi, `MIDI ${midi} at ${rate} Hz`);
    }
    assert.equal(detect(new Float32Array(length)).midi, null);
  }
});

test("a sustained key is graded once, and a fresh attack repeats it without a silent gap", () => {
  const track = createNoteTracker();
  track(60,.2,0);
  assert.deepEqual(track(60,.21,16),{midi:60,strike:true});
  for (let time = 32; time < 190; time += 16) {
    assert.deepEqual(track(60,.16,time),{midi:60,strike:false});
  }
  assert.equal(track(60,.32,192).strike,true);
  assert.deepEqual(track(72,.3,208),{midi:60,strike:false});
  assert.deepEqual(track(60,.27,224),{midi:60,strike:false});
  assert.equal(track(null,0,240).midi,60);
  assert.equal(track(null,0,330).midi,null);
});
