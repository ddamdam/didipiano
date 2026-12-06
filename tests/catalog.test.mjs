import assert from "node:assert/strict";
import test from "node:test";
import { readFile, readdir } from "node:fs/promises";
import toneMidi from "@tonejs/midi";
import { minimumSongSeconds, published } from "../lib/catalog.mjs";

test("each published piano performance lasts at least a minute at 1×", async () => {
  const folder = new URL("../public/exercises/",import.meta.url);
  const files = (await readdir(folder)).filter(f => f.endsWith(".mid")).sort();
  assert.deepEqual(files,published.map(song => song.id+".mid").sort());
  for (const file of files) {
    const midi = new toneMidi.Midi(await readFile(new URL(file,folder)));
    assert.ok(midi.duration >= minimumSongSeconds, file+" ends at "+midi.duration+" seconds");
    assert.ok(midi.tracks.filter(t=>t.notes.length).length >= 2, file+" needs melody and accompaniment");
  }
});
