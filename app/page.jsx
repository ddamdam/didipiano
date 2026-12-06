import { readFile } from "node:fs/promises";
import path from "node:path";
import Studio from "../components/Studio";
import { importMidi } from "../lib/importMidi";
import { published } from "../lib/catalog.mjs";

export default async function Page() {
  const song = published.find(entry => entry.id === "time-easy");
  const file = await readFile(path.join(process.cwd(),"public","exercises",song.id+".mid"));
  return <Studio initialSong={{ ...importMidi(file,song.title), ...song }}/>;
}
