import assert from "node:assert/strict";
import test from "node:test";
import { advance, begin, countRemaining, initialPosition, judge } from "../lib/rhythm.mjs";

function practice(guided = true) {
  const song = { bpm: 120, meter: "4/4", beats: 4, notes:
    [60,60,62].map((midi,start) => ({ midi, start })) };
  const state = { ...initialPosition(song), guided, speed: 1 };
  begin(state,0);
  return state;
}

test("count-in and well-timed notes preserve the original beat grid", () => {
  const state = practice();
  assert.equal(countRemaining(state),4);
  judge(state,60,1600);
  assert.equal(state.hits.size,0);
  judge(state,60,1930);
  judge(state,60,2050);
  assert.equal(state.hits.size,1);
  judge(state,60,2540);
  judge(state,62,3070);
  assert.equal(state.hits.size,3);
  advance(state,4000);
  assert.equal(state.complete,true);
});

test("a missed deadline pauses learning, and a correction restarts the pulse", () => {
  const state = practice();
  judge(state,64,2000);
  advance(state,2120);
  assert.equal(state.waiting,false);
  advance(state,2160);
  assert.equal(state.waiting,true);
  advance(state,4000);
  assert.equal(state.beat,0);
  judge(state,60,4100);
  assert.equal(state.waiting,false);
  assert.equal(state.recovered.size,1);
  judge(state,60,4600);
  assert.equal(state.hits.size,1);
});

test("continuous playback grades onsets and runs through missed notes", () => {
  const state = practice(false);
  advance(state,2350);
  assert.equal(state.missed.size,1);
  judge(state,60,2510);
  assert.deepEqual([...state.hits],[1]);
  advance(state,4000);
  assert.equal(state.complete,true);
  assert.deepEqual([...state.missed],[0,2]);
});
