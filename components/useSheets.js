"use client";

import { useEffect, useRef, useState } from "react";

function merge(library, incoming) {
  const unique = new Map([...library, ...incoming].map(song => [song.id, song]));
  return [...unique.values()];
}

export const beginner = { id:"interstellar-piano-beginner", title:"Interstellar â€” Piano Beginner", author:"Hans Zimmer Â· oprac. Piano Beginner", cover:"star", durationSeconds:123 };

export function useSheets() {
  const [library,setLibrary] = useState([]);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [linkedSong,setLinkedSong] = useState(null);
  const active = useRef(false);
  async function unlock(code) {
    const response = await fetch("/api/beginner",{ method:"POST", headers:{"x-lesson-code":code.trim()} });
    if (!response.ok) throw new Error(response.status === 403 ? "SprawdĹş kod z prywatnego linku." : "Nie udaĹ‚o siÄ™ pobraÄ‡ utworu. SprĂłbuj ponownie.");
    const { importMidi, savedExercises } = await import("../lib/importMidi");
    const song = { ...importMidi(await response.arrayBuffer(), beginner.title), ...beginner };
    setLibrary(old => merge(old,[song]));
    await savedExercises(song).catch(() => {});
    return song;
  }
  useEffect(() => {
    let mounted = true;
    async function restore() {
      const { importMidi, savedExercises } = await import("../lib/importMidi");
      const link = new URLSearchParams(location.hash.slice(1)).get("piano-beginner");
      const code = new URLSearchParams(location.hash.slice(1)).get("lekcja");
      let requested = new URLSearchParams(location.search).get("utwor");
      if (!requested) {
        try { requested = localStorage.getItem("didi-last-song"); } catch { /* Storage is optional. */ }
      }
      async function openPersonalScore() {
        if (code) {
          try {
            const song = await unlock(code);
            if (mounted) {
              setLinkedSong(song);
              history.replaceState(history.state,"","?utwor="+beginner.id);
            }
            return [song];
          } catch (error) { if (mounted) setMessage(error.message); return []; }
        }
        if (!link) return [];
        try {
          if (!/^[\w-]{1,1024}$/.test(link)) throw new Error();
          const raw = Uint8Array.from(atob(link.replace(/-/g,"+").replace(/_/g,"/")), c => c.charCodeAt(0));
          const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"));
          const midi = await new Response(stream).arrayBuffer();
          if (midi.byteLength !== 2138) throw new Error();
          const song = { ...importMidi(midi,"Interstellar â€” Piano Beginner"), id:"interstellar-piano-beginner", author:"Hans Zimmer Â· oprac. Piano Beginner" };
          if (mounted) setLinkedSong(song);
          try {
            await savedExercises(song);
            if (mounted) history.replaceState(history.state,"",location.pathname + location.search);
          } catch { /* The personal link still works when storage is unavailable. */ }
          return [song];
        } catch {
          if (mounted) setMessage("Nie udaĹ‚o siÄ™ otworzyÄ‡ kupionego aranĹĽu. OtwĂłrz ponownie peĹ‚ny link z kodu QR.");
          return [];
        }
      }
      const tasks = [
        openPersonalScore(),
        savedExercises().then(async entries => {
          const library = [];
          for (const entry of entries) {
            if (entry?.notes?.length) library.push(entry);
            else if (entry instanceof Blob) library.push(importMidi(await entry.arrayBuffer(),entry.name));
          }
          return library;
        }),
        fetch("/api/sheets?catalog=1",{cache:"no-store"}).then(async response => {
          if (!response.ok) return [];
          const catalog = await response.json();
          const results = await Promise.allSettled(catalog.map(async metadata => {
            const file = await fetch("/api/sheets?id="+encodeURIComponent(metadata.id),{cache:"no-store"});
            if (file.status !== 200) return null;
            return { ...importMidi(await file.arrayBuffer(), metadata.title), ...metadata };
          }));
          const songs = results.filter(r => r.status === "fulfilled" && r.value).map(r => r.value);
          return songs;
        })
      ];
      const results = await Promise.allSettled(tasks);
      if (!mounted) return;
      const available = results.flatMap(result => result.status === "fulfilled" ? result.value : []);
      setLibrary(old => merge(available,old));
      if (!code && !link && requested) {
        const selected = available.find(song => song.id === requested);
        if (selected) setLinkedSong(selected);
        else if (requested === beginner.id) setLinkedSong(beginner);
      }
    }
    restore().catch(() => {});
    return () => { mounted = false; };
  }, []);

  async function create(file) {
    if (!file || active.current) return;
    if (file.size > 30 * 1024 * 1024) { setMessage("Wybierz plik o rozmiarze do 30 MB."); return; }
    active.current = true;
    setBusy(true);
    setMessage("OdczytujÄ™ piÄ™ciolinie i tworzÄ™ Ä‡wiczenie. Wielostronicowy PDF moĹĽe zajÄ…Ä‡ kilka minut.");
    try {
      const { importMidi, savedExercises } = await import("../lib/importMidi");
      const response = await fetch("/api/sheets",{method:"POST",body:file});
      if (!response.ok) {
        const details = await response.json().catch(() => ({}));
        throw new Error(details.message || "Nie udaĹ‚o siÄ™ odczytaÄ‡ pliku. SprĂłbuj ponownie.");
      }
      const title = file.name.replace(/\.[^.]+$/,"") || "Moje nuty";
      const song = { ...importMidi(await response.arrayBuffer(),title),
        title, id:"sheet-"+response.headers.get("X-Score-Id"), author:"Z Twojej partytury" };
      setLibrary(old => merge(old,[song]));
      try { await savedExercises(song); setMessage("Ä†wiczenie jest gotowe. NaciĹ›nij â€žZagrajâ€ť."); }
      catch { setMessage("Ä†wiczenie jest gotowe w tej sesji. Brak miejsca na zapis w bibliotece."); }
      return song;
    } catch (error) {
      setMessage(error instanceof TypeError ? "Przerwano poĹ‚Ä…czenie z serwerem. Wybierz plik ponownie." : error.message);
    } finally { active.current = false; setBusy(false); }
  }
  return { library, busy, message, create, linkedSong, unlock };
}
