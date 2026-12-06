"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { pianoNote, tone, warmPiano } from "../lib/audio";
import { createPitchDetector, createNoteTracker } from "../lib/pitch.mjs";
import { bassNotes, midiOf } from "../lib/music";

import { advance, begin, countRemaining, initialPosition, judge } from "../lib/rhythm.mjs";

export function usePractice(initialSong) {
  const engine = useRef(null);
  if (!engine.current) engine.current = { ...initialPosition(initialSong), guided: true, backing: true, metronome:false, speed: 1 };
  const [view, setView] = useState(() => ({ ...engine.current }));
  const sync = useCallback(() => setView({ ...engine.current }), []);
  const ctx = useRef(null);
  const voices = useRef([]);
  const backingCursor = useRef(null);
  const melodyCursor = useRef(null);
  const savedPractice = useRef(null);
  const mic = useRef(null);
  const micRequest = useRef(0);
  const micPending = useRef(false);
  const [micStatus, setMicStatus] = useState("off");
  const [error, setError] = useState("");
  const [heard,setHeard] = useState(null);
  const [pressed, setPressed] = useState(null);
  const decay = useRef(null);

  const audioContext = useCallback((resume = true) => {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) { setError("Ta przeglądarka nie obsługuje dźwięku pianina."); return null; }
    if (!ctx.current) ctx.current = new Audio();
    if (resume && ctx.current.state !== "running") ctx.current.resume().catch(() => setError("Dotknij ponownie przycisku odtwarzania, aby włączyć dźwięk."));
    return ctx.current;
  }, []);
  const silence = useCallback(() => {
    for (const voice of voices.current) voice.gain.disconnect();
    voices.current = [];
    engine.current.accompanimentBeat = -1;
    backingCursor.current = null;
    melodyCursor.current = null;
  }, []);

  function reset(song = engine.current.song) {
    silence();
    savedPractice.current = null;
    Object.assign(engine.current, initialPosition(song), {listening:false});
    setPressed(null);
    sync();
  }
  function play() {
    const e = engine.current;
    const ac = audioContext();
    if (!ac) return;
    warmPiano(ac,e.song.notes.slice(e.index,e.index+4));
    if (e.complete) reset();
    e.attempt = null;
    if (e.playing) {
      advance(e, performance.now()); e.playing = false; silence();
    } else begin(e, performance.now());
    sync();
  }
  const stopListening = useCallback(() => {
    const practice = savedPractice.current;
    if (!practice) return;
    const { guided, backing, metronome, speed } = engine.current;
    silence();
    engine.current = { ...practice, guided, backing, metronome, speed, playing:false, attempt:null, accompanimentBeat:-1 };
    if (!guided) engine.current.waiting = false;
    savedPractice.current = null;
    sync();
  }, [silence, sync]);

  function listen() {
    const e = engine.current;
    if (e.listening) { stopListening(); return; }
    const ac = audioContext();
    if (!ac) return;
    advance(e,performance.now());
    silence();
    savedPractice.current = e;
    warmPiano(ac,e.song.notes.slice(0,6));
    engine.current = { ...initialPosition(e.song), guided:e.guided, backing:e.backing, metronome:e.metronome, speed:e.speed,
      listening:true, started:true, playing:true, lastTime:performance.now() };
    sync();
  }
  function changeMode(guided) {
    const e = engine.current;
    advance(e, performance.now());
    e.guided = guided;
    if (!guided && e.waiting) { e.waiting = false; e.lastTime = performance.now(); }
    e.feedback = ""; e.attempt = null;
    sync();
  }
  function changeBacking() {
    engine.current.backing = !engine.current.backing;
    if (!engine.current.backing) silence();
    sync();
  }
  function changeSpeed(speed) { advance(engine.current, performance.now()); silence(); engine.current.speed = speed; sync(); }
  function changeMetronome() { engine.current.metronome = !engine.current.metronome; sync(); }
  function seek(beat) {
    const e = engine.current;
    const index = Math.max(0, e.song.notes.findLastIndex(note => note.start <= beat));
    e.index = index; e.beat = e.song.notes[index].start;
    e.displayBeat = e.beat;
    e.complete = false; e.feedback = ""; e.attempt = null; e.started = true;
    for (const result of [e.hits, e.missed, e.recovered]) {
      for (const i of result) if (i >= index) result.delete(i);
    }
    e.waiting = false; e.lastTime = performance.now();
    silence(); sync();
  }
  const strike = useCallback((midi, fromMic = false) => {
    const e = engine.current;
    if (fromMic && e.listening) return;
    if (!fromMic) pianoNote(audioContext(), midi, 0.75);
    setPressed(midi);
    clearTimeout(decay.current);
    if (e.playing && !e.listening) judge(e, midi, performance.now());
    const attempt = e.attempt;
    decay.current = setTimeout(() => {
      setPressed(null);
      if (attempt && engine.current.attempt === attempt) {
        engine.current.attempt = null;
        if (engine.current.feedback !== "Za późno") engine.current.feedback = "";
        sync();
      }
    }, attempt ? 720 : 230);
    sync();
  }, [audioContext, sync]);

  useEffect(() => {
    let frame, rendered = 0;
    function tick(now) {
      const e = engine.current;
      if (e.playing && !e.waiting) {
        advance(e, now);
        const count = countRemaining(e);
        const bar = e.song.bars.findLast(b => b.start <= e.beat);
        const signature = (bar?.meter ?? e.song.meter).split("/").map(Number);
        const bpm = e.song.tempos?.findLast(t => t.start <= e.beat)?.bpm ?? e.song.bpm;
        const pulse = bar ? Math.floor((e.beat-bar.start)*bpm/e.song.bpm*signature[1]/4) : 0;
        const click = count ? -count : (bar?.index ?? 0)+":"+pulse;
        if (e.metronome && !e.waiting && !e.complete && click !== e.clickNumber) {
          tone(ctx.current, !count && pulse===0 ? 94 : 89, 0.055, 0.09, true);
        }
        e.clickNumber = click;
        if (e.complete && e.listening) stopListening();
        else if (e.complete) silence();
        else if (!e.waiting && e.beat >= 0 && ctx.current?.state === "running") {
          const sound = (n,volume) => {
            const remaining = (n.start + n.duration - e.beat) * 60 / (e.song.bpm * e.speed);
            if (remaining <= 0.015) return;
            const gain = pianoNote(ctx.current, n.midi ?? midiOf(n.name), remaining, volume);
            if (gain) voices.current.push({ gain, end: ctx.current.currentTime + remaining + 0.15 });
          };
          voices.current = voices.current.filter(v => v.end > ctx.current.currentTime);
          if (e.listening) {
            const notes = e.song.notes;
            let next = melodyCursor.current ?? e.index;
            while (next < notes.length && notes[next].start <= e.beat) sound(notes[next++],0.88);
            melodyCursor.current = next;
          }
          if (e.backing && e.song.backingNotes) {
            const notes = e.song.backingNotes;
            let next = backingCursor.current ?? 0;
            while (next < notes.length && notes[next].start <= e.beat) {
              const note = notes[next++];
              sound(note,Math.min(0.55,(note.volume ?? 0.12)*3.2));
            }
            backingCursor.current = next;
          } else if (e.backing) {
            const bass = bar && bassNotes(bar).findLast(n => n.start <= e.beat);
            if (bass && e.accompanimentBeat !== bass.start) {
              e.accompanimentBeat = bass.start; sound(bass,0.5);
            }
          }
        }
        if (now - rendered >= 16 || e.waiting || e.complete) { sync(); rendered = now; }
      }
      frame = requestAnimationFrame(tick);
    }
    const visibility = () => {
      if (document.hidden) {
        engine.current.playing = false; silence(); sync();
      }
    };
    frame = requestAnimationFrame(tick);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      cancelAnimationFrame(frame); clearTimeout(decay.current);
      document.removeEventListener("visibilitychange", visibility);
      ctx.current?.close(); ctx.current = null;
    };
  }, [silence, sync, stopListening]);

  const startMic = useCallback(async (automatic) => {
    if (mic.current || micPending.current) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      if (!automatic) setError("Mikrofon wymaga połączenia HTTPS lub localhost. Możesz też zagrać na klawiaturze ekranowej.");
      return;
    }
    const token = ++micRequest.current;
    micPending.current = true;
    setMicStatus("loading");
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
      if (token !== micRequest.current) { stream.getTracks().forEach(t => t.stop()); return; }
      const ac = audioContext(false);
      if (!ac) throw new Error("audio");
      // Some mobile browsers resume Web Audio only on the first play or key tap.
      if (ac.state !== "running") ac.resume().catch(() => {});
      const input = ac.createMediaStreamSource(stream), analyser = ac.createAnalyser();
      analyser.fftSize = 2 ** Math.ceil(Math.log2(ac.sampleRate * .075));
      input.connect(analyser);
      const data = new Float32Array(analyser.fftSize);
      const detect=createPitchDetector(ac.sampleRate,data.length);
      const trackNote=createNoteTracker();
      let frame, displayed=null;
      function listen(now) {
        analyser.getFloatTimeDomainData(data);
        const {midi,rms}=detect(data);
        const reading=trackNote(midi,rms,now);
        if (reading.midi!==displayed) {
          displayed=reading.midi;
          setHeard(previous => reading.midi===null
            ? (previous && {...previous,active:false})
            : {midi:reading.midi,active:true});
        }
        if (reading.strike) strike(reading.midi,true);
        frame = requestAnimationFrame(listen);
      }
      const stop = () => {
        cancelAnimationFrame(frame); input.disconnect(); analyser.disconnect();
        stream.getTracks().forEach(track => { track.onended = null; track.stop(); });
      };
      mic.current = stop;
      stream.getAudioTracks()[0].onended = () => { setHeard(null); stop(); mic.current = null; setMicStatus("off"); };
      frame = requestAnimationFrame(listen); setMicStatus("on");
    } catch (err) {
      stream?.getTracks().forEach(track => track.stop());
      if (token !== micRequest.current) return;
      setMicStatus("off");
      if (!automatic) setError(err.name === "NotAllowedError" ? "Zezwól na mikrofon w ustawieniach przeglądarki lub zagraj na klawiaturze ekranowej." : "Nie udało się uruchomić mikrofonu. Sprawdź wejście audio lub użyj klawiatury ekranowej.");
    } finally {
      if (token === micRequest.current) micPending.current = false;
    }
  }, [audioContext, strike]);

  useEffect(() => {
    const timer = setTimeout(() => startMic(true), 0);
    return () => {
      clearTimeout(timer);
      micRequest.current++;
      micPending.current = false;
      mic.current?.();
      mic.current = null;
    };
  }, [startMic]);

  function toggleMic() {
    setError("");
    if (mic.current) {
      mic.current(); mic.current = null; setHeard(null); setMicStatus("off");
    } else startMic(false);
  }
  return { view, play, listen, reset, changeMode, changeSpeed, changeMetronome, changeBacking, seek, strike, pressed, heard, micStatus, toggleMic, error, clearError: () => setError("") };
}
