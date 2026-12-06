"use client";

import { useEffect, useRef, useState } from "react";

function merge(library, incoming) {
  const unique = new Map([...library, ...incoming].map(song => [song.id, song]));
  return [...unique.values()];
}

export function useSheets() {
  const [library,setLibrary] = useState([]);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [linkedSong,setLinkedSong] = useState(null);
  const active = useRef(false);
  useEffect(() => {
    let mounted = true;
    async function restore() {
      const { importMidi, savedExercises } = await import("../lib/importMidi");
      const fragment = new URLSearchParams(location.hash.slice(1));
      let requested = new URLSearchParams(location.search).get("utwor");
      if (fragment.has("lekcja") || fragment.has("piano-beginner")) {
        requested = "interstellar-piano-beginner";
        history.replaceState(history.state,"","?utwor="+requested);
      }
      if (!requested) {
        try { requested = localStorage.getItem("didi-last-song"); } catch { /* Storage is optional. */ }
      }
      const tasks = [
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
      if (requested) {
        const selected = available.find(song => song.id === requested);
        if (selected) setLinkedSong(selected);
        else setMessage("Nie udało się wczytać wybranego utworu.");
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
  return { library, busy, message, create, linkedSong };
}
