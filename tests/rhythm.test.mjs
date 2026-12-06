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
  advance(state,2260);
  assert.equal(state.waiting,false);
  advance(state,2340);
  assert.equal(state.waiting,true);
  advance(state,4000);
  assert.equal(state.beat,0);
  judge(state,60,4100);
  assert.equal(state.waiting,false);
  assert.equal(state.recovered.size,1);
  judge(state,60,4600);
  assert.equal(state.hits.size,1);
});

test("guided mode accepts a slightly late attack without rewinding the score or shifting the next beat", () => {
  const state = practice();
  advance(state, 2190);
  assert.equal(state.displayBeat, 0);
  judge(state, 60, 2240);
  assert.equal(state.waiting, false);
  assert.equal(state.recovered.size, 0);
  const positions = [state.displayBeat];
  for (const time of [2260, 2300, 2350, 2400, 2450, 2500]) {
    advance(state, time);
    positions.push(state.displayBeat);
  }
  assert.deepEqual(positions, positions.slice().sort((a,b) => a-b));
  judge(state, 60, 2500);
  assert.equal(state.hits.size, 2);
  assert.ok(Math.abs(state.beat - 1) < .0001);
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

test("wrong and corrected attempts refer to the note that was judged in either mode", () => {
  for (const guided of [false, true]) {
    const state = practice(guided);
    judge(state,60,1500);
    assert.equal(state.attempt.kind,"early");
    judge(state,61,2000);
    assert.deepEqual(state.attempt,{kind:"wrong",index:0,midi:61,expected:60});
    assert.equal(state.index,0);
    if (guided) advance(state,2200);
    judge(state,60,guided ? 2250 : 2050);
    assert.deepEqual(state.attempt,{kind:"hit",index:0,midi:60,expected:60});
    assert.equal(state.index,1);
    assert.equal(state.waiting,false);
  }
});
