import { Midi } from "@tonejs/midi";
import { minimumSongSeconds, published } from "../../../lib/catalog.mjs";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 600;
const run = promisify(execFile);
const workspace = process.cwd();
const privateDir = path.join(workspace, ".local");
const engine = process.env.AUDIVERIS_BIN || (process.platform === "win32"
  ? path.join(workspace, ".tools", "omr", "Audiveris", "Audiveris.exe") : "audiveris");
const worker = path.join(workspace, "scripts", "score_worker.py");
const limit = 30 * 1024 * 1024;
let recognizing = false;

function failure(message, status) {
  return Response.json({ message }, { status });
}

function audio(bytes, id) {
  return new Response(bytes, { headers: { "Content-Type": "audio/midi", "Cache-Control": "private, no-store", "X-Score-Id": id } });
}

export async function GET(request) {
  const query = new URL(request.url).searchParams;
  let additions = [];
  try { additions = JSON.parse(await readFile(path.join(privateDir,"library.json"),"utf8")); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
  const local = additions.filter(item => /^[a-z0-9-]+$/.test(item.id) && !published.some(song => song.id === item.id));
  const eligible = await Promise.all(local.map(async item => {
    try {
      const file = await readFile(path.join(privateDir,item.id+".mid"));
      return new Midi(file).duration >= minimumSongSeconds ? item : null;
    } catch { return null; }
  }));
  const hosted = process.env.DIDI_BEGINNER_EXERCISE;
  const beginner = { id:"interstellar-piano-beginner", title:"Interstellar — Piano Beginner", author:"Hans Zimmer · oprac. Piano Beginner", cover:"star" };
  const catalog = [...published, ...(hosted ? [beginner] : []),
    ...eligible.filter(item => item && !(hosted && item.id === beginner.id))];
  if (query.has("catalog")) return Response.json(catalog,{headers:{"Cache-Control":"private, no-store"}});
  const id = query.get("id") ?? published[0].id;
  if (!catalog.some(item => item.id === id)) return new Response(null,{status:404});
  if (hosted && id === beginner.id) return audio(Buffer.from(JSON.parse(hosted).data,"base64"),id);
  if (published.some(song => song.id === id)) return new Response(null, {
    status:307, headers:{ Location:"/exercises/"+id+".mid" }
  });
  try { return audio(await readFile(path.join(privateDir,id+".mid")),id); }
  catch (error) { if (error.code === "ENOENT") return new Response(null,{status:204}); throw error; }
}

async function readUpload(request) {
  if (!request.body || Number(request.headers.get("content-length")) > limit) return null;
  const reader = request.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > limit) { await reader.cancel(); return null; }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks,length);
}

export async function POST(request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return failure("Otwórz import bezpośrednio w aplikacji.",403);
  if (recognizing) return failure("Trwa odczyt innej partytury. Spróbuj za chwilę.", 429);
  recognizing = true;
  let dir;
  try {
    const bytes = await readUpload(request);
    if (!bytes) return failure("Wybierz plik o rozmiarze do 30 MB.", 413);
    const pdf = bytes.subarray(0,5).toString() === "%PDF-";
    const png = bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
    const jpeg = bytes[0] === 255 && bytes[1] === 216;
    if (!pdf && !png && !jpeg) return failure("Wybierz nuty w PDF lub zdjęcie JPG albo PNG.", 415);
    const jobs = path.join(privateDir,"jobs");
    await mkdir(jobs,{recursive:true});
    dir = await mkdtemp(path.join(jobs,"score-"));
    const source = path.join(dir,pdf ? "sheet.pdf" : "sheet.png");
    const options = { windowsHide:true, signal:request.signal, timeout:540000, maxBuffer:16*1024*1024 };
    const python = process.env.SCORE_PYTHON || "python";
    if (pdf) await writeFile(source,bytes);
    else {
      const original = path.join(dir,"photo");
      await writeFile(original,bytes);
      await run(python,[worker,"photo",original,source],options);
    }
    const out = path.join(dir,"out");
    await run(engine,["-batch","-export","-output",out,"--",source],options);
    const entries = await readdir(out,{recursive:true});
    const scores = entries.filter(n => /\.(mxl|musicxml)$/i.test(n));
    if (scores.length !== 1) return failure(scores.length ? "W pliku znaleziono kilka osobnych utworów. Wgraj strony jednego utworu." : "Nie udało się odczytać pięciolinii. Spróbuj wyraźniejszego zdjęcia zrobionego na wprost.",422);
    const result = path.join(dir,"exercise.mid");
    await run(python,[worker,"exercise",path.join(out,scores[0]),result,source],options);
    return audio(await readFile(result),createHash("sha256").update(bytes).digest("hex"));
  } catch (error) {
    console.error("Rozpoznawanie partytury:",error.code ?? error.name);
    if (error.code === "ENOENT") return failure("Na serwerze brakuje silnika odczytu partytur.",503);
    return failure("Nie udało się zamienić tej partytury w ćwiczenie. Spróbuj czytelnego skanu lub zdjęcia całej strony.",422);
  } finally {
    try { if (dir) await rm(dir,{recursive:true,force:true,maxRetries:3}); }
    finally { recognizing = false; }
  }
}
