import assert from "node:assert/strict";
import test from "node:test";
import { rightHandHints } from "../lib/fingering.mjs";

test("repeated notes share a position, and octave leaps get an explicit finger", () => {
  const phrase = [60,60,62,64,65,67,79,67].map((midi,start) => ({midi,start}));
  const hints = rightHandHints(phrase);
  assert.equal(hints.get(phrase[0]).finger,1);
  assert.equal(hints.get(phrase[1]).finger,null);
  for (const n of phrase.slice(6)) {
    assert.ok(hints.get(n).finger>=1 && hints.get(n).finger<=5);
    assert.equal(hints.get(n).shift,true);
  }
});
