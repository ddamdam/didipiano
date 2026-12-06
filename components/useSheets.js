"use client";

import { useEffect, useRef, useState } from "react";
import { songs as builtInSongs } from "../lib/music";

function merge(library, incoming) {
  const unique = new Map([...library, ...incoming].map(song => [song.id, song]));
  return [...unique.values()];
}

export const beginner = { id:"interstellar-piano-beginner", title:"Interstellar — Piano Beginner", author:"Hans Zimmer · oprac. Piano Beginner", cover:"star" };

export function useSheets() {
  const [library,setLibrary] = useState([]);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [linkedSong,setLinkedSong] = useState(null);
  const active = useRef(false);
  async function unlock(code) {
    const response = await fetch("/api/beginner",{ method:"POST", headers:{"x-lesson-code":code.trim()} });
    if (!response.ok) throw new Error(response.status === 403 ? "Sprawdź kod z prywatnego linku." : "Nie udało się pobrać utworu. Spróbuj ponownie.");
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
          const song = { ...importMidi(midi,"Interstellar — Piano Beginner"), id:"interstellar-piano-beginner", author:"Hans Zimmer · oprac. Piano Beginner" };
          if (mounted) setLinkedSong(song);
          try {
            await savedExercises(song);
            if (mounted) history.replaceState(history.state,"",location.pathname + location.search);
          } catch { /* The personal link still works when storage is unavailable. */ }
          return [song];
        } catch {
          if (mounted) setMessage("Nie udało się otworzyć kupionego aranżu. Otwórz ponownie pełny link z kodu QR.");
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
        const selected = [...available,...builtInSongs].find(song => song.id === requested);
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
    setMessage("Odczytuję pięciolinie i tworzę ćwiczenie. Wielostronicowy PDF może zająć kilka minut.");
    try {
      const { importMidi, savedExercises } = await import("../lib/importMidi");
      const response = await fetch("/api/sheets",{method:"POST",body:file});
      if (!response.ok) {
        const details = await response.json().catch(() => ({}));
        throw new Error(details.message || "Nie udało się odczytać pliku. Spróbuj ponownie.");
      }
      const title = file.name.replace(/\.[^.]+$/,"") || "Moje nuty";
      const song = { ...importMidi(await response.arrayBuffer(),title),
        title, id:"sheet-"+response.headers.get("X-Score-Id"), author:"Z Twojej partytury" };
      setLibrary(old => merge(old,[song]));
      try { await savedExercises(song); setMessage("Ćwiczenie jest gotowe. Naciśnij „Zagraj”."); }
      catch { setMessage("Ćwiczenie jest gotowe w tej sesji. Brak miejsca na zapis w bibliotece."); }
      return song;
    } catch (error) {
      setMessage(error instanceof TypeError ? "Przerwano połączenie z serwerem. Wybierz plik ponownie." : error.message);
    } finally { active.current = false; setBusy(false); }
  }
  return { library, busy, message, create, linkedSong, unlock };
}
