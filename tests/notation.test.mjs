import test from "node:test";
import assert from "node:assert/strict";
import { engraveStaff } from "../lib/notation.mjs";

function staff(notes, meter="4/4", bars=1) {
  const [n,d]=meter.split("/").map(Number);
  const duration=n*4/d;
  return engraveStaff({meter,beats:bars*duration,bars:Array.from({length:bars},(_,index)=>({index,start:index*duration,duration}))},notes);
}
test("quarters, eighths, dotted halves and sixteenths retain their engraving values",()=>{
  for(const [duration,base,dots] of [[4,4,0],[3,2,1],[2,2,0],[1,1,0],[.5,.5,0],[.375,.25,1],[.0625,.0625,0]]) {
    const [e]=staff([{name:"E4",duration,start:0}]);
    assert.deepEqual([e.value.base,e.value.dots],[base,dots]);
  }
});
test("beams stay inside the beat and distinguish triplets",()=>{
  const notes=[0,1/3,2/3,1,1.5].map((start,i)=>({start,duration:i<3?1/3:.5,name:"G4"}));
  const events=staff(notes);
  assert.equal(events[0].value.triplet,true);
  assert.equal(events[0].beam.next,events[1]);
  assert.equal(events[2].beam.next,undefined);
  assert.equal(events[3].beam.previous,undefined);
  assert.equal(events[3].beam.next,events[4]);
});
test("a sustained beginner note in 3/4 is tied at the barline",()=>{
  const events=staff([{start:0,duration:6,name:"A4"}],"3/4",3);
  assert.deepEqual(events.slice(0,2).map(e=>[e.value.base,e.value.dots,e.pitches[0].tie,e.pitches[0].continuation]),
    [[2,1,true,false],[2,1,false,true]]);
  assert.equal(events[2].measureRest,true);
});
test("chord notes share a stem and a natural cancels a sharp within its bar",()=>{
  const notes=["C#4","G4","C4"].map((name,i)=>({name,start:i===2?1:0,duration:1}));
  const [chord,next]=staff(notes);
  assert.equal(chord.pitches.length,2);
  assert.equal(next.pitches[0].accidental,"natural");
});
