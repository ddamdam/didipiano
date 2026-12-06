"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronRight, CircleHelp, Headphones, LockKeyhole, Maximize, Mic, Minimize, Pause, Play, RotateCcw, Settings2, Upload, X } from "lucide-react";
import Score from "./Score";
import { usePractice } from "./usePractice";
import { beginner, useSheets } from "./useSheets";
import { useFullScreen } from "./useFullScreen";
import { midiOf, noteLabel, pitchName, timeLabel } from "../lib/music";
import { countRemaining } from "../lib/rhythm.mjs";

// Chromatic shortcuts starting at G3, with adjacent rows for the black keys.
const keyMap = {z:55,1:56,x:57,2:58,c:59,a:60,w:61,s:62,e:63,d:64,f:65,t:66,g:67,y:68,h:69,u:70,j:71,k:72,o:73,l:74,p:75,";":76,v:77,5:78,b:79};
const whiteNotes = Array.from({length:22},(_,i) => "CDEFGAB"[i%7]+(3+Math.floor(i/7)));

function Keyboard({ strike, pressed, target, shift, attempt }) {
  const white = whiteNotes.map(name => midiOf(name)+shift);
  function key(midi, black, index) {
    const name=noteLabel(pitchName(midi));
    const flag = midi === pressed ? (attempt?.kind || "pressed") : midi === target ? "target" : "";
    return <button key={midi} aria-label={`Zagraj ${name}`} className={`${black?"black-key":"white-key"} ${flag}`}
      style={black ? {left:`${(index+1)*100/white.length}%`} : undefined}
      onPointerDown={e=>{if(e.button===0) strike(midi);}} onClick={e=>{if(e.detail===0) strike(midi);}}>
      {(!black && midi%12===0 || flag) && <span>{name}</span>}
    </button>;
  }
  return <section className="keys" aria-label="Klawiatura pianina">{white.map((m,i)=>key(m,false,i))}
    {white.map((m,i)=>white[i+1]===m+2 ? key(m+1,true,i) : null)}</section>;
}

export default function Studio({ initialSong }) {
  const player=usePractice(initialSong), sheets=useSheets(), fullscreen=useFullScreen();
  const {view,micStatus}=player;
  const {song,playing,listening,waiting,attempt,beat,speed}=view;
  const note=song.notes[Math.min(view.index,song.notes.length-1)];
  const shift=note.midi<55 ? 12*Math.floor((note.midi-55)/12) : note.midi>79 ? 12*Math.ceil((note.midi-79)/12) : 0;
  const [dialog,setDialog]=useState(null), [code,setCode]=useState(""), [unlockError,setUnlockError]=useState(""), [unlocking,setUnlocking]=useState(false);
  const modal=useRef(null), fileInput=useRef(null), live=useRef(null);
  const purchased=sheets.library.find(s=>s.id===beginner.id);
  const library=[purchased||beginner,initialSong,...sheets.library.filter(s=>s.id!==beginner.id && s.id!==initialSong.id)];
  function choose(s) {
    if (!s.notes) {setUnlockError("");setDialog("unlock");return;}
    try { localStorage.setItem("didi-last-song",s.id); } catch { /* Storage is optional. */ }
    player.reset(s); setDialog(null);
  }
  live.current={dialog,shift,player,choose};
  useEffect(()=>{ if(sheets.linkedSong) live.current.choose(sheets.linkedSong); },[sheets.linkedSong]);
  useEffect(()=>{
    if(dialog && !modal.current.open) modal.current.showModal();
    else if(!dialog && modal.current.open) modal.current.close();
  },[dialog]);
  useEffect(()=>{
    function handle(e) {
      const current=live.current;
      if(current.dialog || e.repeat || e.altKey || e.ctrlKey || e.metaKey || ["INPUT","TEXTAREA","SELECT"].includes(e.target.tagName)) return;
      const midi=keyMap[e.key.toLowerCase()];
      if(midi!==undefined) {e.preventDefault();current.player.strike(midi+current.shift);}
      else if(e.code==="Space" && e.target.tagName!=="BUTTON") {e.preventDefault();current.player.play();}
    }
    window.addEventListener("keydown",handle);return ()=>window.removeEventListener("keydown",handle);
  },[]);
  const open=name=>{if(playing) player.play();setDialog(name);};
  async function load(e) {
    const file=e.target.files?.[0]; e.target.value="";
    const created=await sheets.create(file); if(created) choose(created);
  }
  async function unlock(e) {
    e.preventDefault();setUnlocking(true);setUnlockError("");
    try {choose(await sheets.unlock(code));setCode("");}
    catch(error) {setUnlockError(error.message);}
    finally {setUnlocking(false);}
  }
  const count=countRemaining(view);
  const progress=Math.max(0,beat), duration=timeLabel(song.beats*60/(song.bpm*speed));
  const bpm=Math.round((song.tempos?.findLast(t=>t.start<=beat)?.bpm ?? song.bpm)*speed);
  let status=playing ? "Grasz" : view.started ? "Pauza" : "Gotowy do gry";
  if(listening) status=playing ? "Odsłuch" : "Odsłuch · pauza";
  else if(view.complete) status=`W rytmie · ${view.hits.size}/${song.notes.length}`;
  else if(playing) {
    if(attempt?.kind==="wrong") status=`✕ ${noteLabel(pitchName(attempt.midi))} · zagraj ${noteLabel(pitchName(attempt.expected))}`;
    else if(attempt?.kind==="hit") status=`✓ Trafione · ${noteLabel(pitchName(attempt.midi))}`;
    else if(waiting) status=`Zagraj · ${noteLabel(note.name)}`;
    else if(count) status=`Odliczanie · ${count}`;
    else status=view.feedback||"Grasz";
  }
  const playLabel=playing?"Pauza":view.complete?"Zagraj ponownie":"Zagraj";
  const micLabel=micStatus==="on"?"Mikrofon aktywny":micStatus==="loading"?"Łączenie…":"Włącz mikrofon";
  return <>
    <main className="stage">
      <input className="timeline" aria-label="Pozycja w utworze" type="range" min="0" max={song.beats} step=".25" value={progress}
        style={{"--done":`${100*progress/song.beats}%`}} onChange={e=>player.seek(Number(e.target.value))}/>
      <header className="bar">
        <button className="play" aria-label={playLabel} title={playLabel} onClick={player.play}>{playing?<Pause/>:<Play/>}</button>
        <button className="song-picker" onClick={()=>open("library")} aria-label={`Biblioteka utworów · ${song.title}`}>
          <span><small>Biblioteka utworów</small><strong>{song.title}</strong></span><ChevronDown size={16}/>
        </button>
        <div className="bar-actions">
          <button title={micLabel} aria-label={micLabel} aria-pressed={micStatus==="on"} disabled={micStatus==="loading"} onClick={player.toggleMic}><Mic/></button>
          <button title={listening?"Zakończ odsłuch":"Posłuchaj"} aria-label={listening?"Zakończ odsłuch":"Posłuchaj"} aria-pressed={!!listening} onClick={player.listen}><Headphones/></button>
          <button title="Ustawienia gry" aria-label="Ustawienia gry" onClick={()=>open("settings")}><Settings2/></button>
        </div>
      </header>
      <Score view={view} onToggle={player.play}/>
      <div className="lesson-info"><span className="play-status" data-verdict={attempt?.kind} role="status">{status}</span>
        <span className="time">{timeLabel(progress*60/(song.bpm*speed))} / {duration}</span>
      </div>
      <Keyboard strike={player.strike} pressed={player.pressed} target={note.midi} shift={shift} attempt={attempt}/>
      {player.error && <div role="alert" className="notice">{player.error}<button aria-label="Zamknij komunikat" onClick={player.clearError}><X/></button></div>}
      {sheets.message && !dialog && <p className="sheet-status" role="status">{sheets.message}</p>}
    </main>
    <input ref={fileInput} hidden type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={load}/>
    <dialog ref={modal} aria-labelledby="dialog-title" onClose={()=>setDialog(null)} onClick={e=>{if(e.target===modal.current)setDialog(null);}}>
      <div className="dialog-content">
        <div className="dialog-heading"><h2 id="dialog-title">{({library:"Biblioteka utworów",settings:"Ustawienia gry",help:"Jak grać?",unlock:beginner.title})[dialog]}</h2><button aria-label="Zamknij" onClick={()=>setDialog(null)}><X/></button></div>
        {dialog==="library" && <><div className="song-list">{library.map(s=><button key={s.id} className="song-row" onClick={()=>choose(s)} aria-pressed={song.id===s.id}>
          <img src={`/${s.cover??s.id}-cover.webp`} alt="" width="42" height="42"/><span><strong>{s.title}</strong><small>{s.author} · {timeLabel(s.notes ? s.beats*60/s.bpm : s.durationSeconds)}</small></span>{song.id===s.id?<Check/>:s.notes?<ChevronRight/>:<LockKeyhole/>}
        </button>)}</div><button className="wide" disabled={sheets.busy} onClick={()=>fileInput.current.click()}><Upload/>{sheets.busy?"Odczytuję nuty…":"Wgraj nuty z PDF lub zdjęcia"}</button>{sheets.message && <p role="status">{sheets.message}</p>}</>}
        {dialog==="unlock" && <form onSubmit={unlock}><p>Otwórz swój prywatny link lub wpisz kod dostępu do kupionego aranżu. Utwór zapisze się na tym urządzeniu.</p><label>Kod do utworu<input required autoCapitalize="none" spellCheck={false} value={code} onChange={e=>setCode(e.target.value)}/></label>
          {unlockError&&<p role="alert">{unlockError}</p>}<button className="wide primary" disabled={unlocking}>{unlocking?"Otwieram…":"Otwórz utwór"}</button></form>}
        {dialog==="settings" && <>
          <div className="modes">{[[true,"Nauka","Czeka na właściwą nutę"],[false,"Płynny","Gra bez zatrzymywania"]].map(([value,label,detail])=><button key={label} aria-pressed={view.guided===value} onClick={()=>player.changeMode(value)}><strong>{label}</strong><small>{detail}</small></button>)}</div>
          <label className="row">Tempo · {bpm} BPM<select aria-label="Prędkość odtwarzania" value={speed} onChange={e=>player.changeSpeed(Number(e.target.value))}>{[.5,.75,1,1.25,1.5].map(s=><option key={s} value={s}>{s.toString().replace(".",",")}×</option>)}</select></label>
          {[[view.backing,"Podkład muzyczny",player.changeBacking],[view.metronome,"Metronom",player.changeMetronome]].map(([on,label,toggle])=><button key={label} className="row" role="switch" aria-checked={on} onClick={toggle}>{label}<i className="switch"/></button>)}
          <div className="actions"><button onClick={()=>{player.reset();setDialog(null);}}><RotateCcw/> Od początku</button>
            {typeof document!=="undefined" && document.fullscreenEnabled && <button onClick={()=>{fullscreen.toggle();setDialog(null);}}>{fullscreen.full?<Minimize/>:<Maximize/>} Pełny ekran</button>}
            <button onClick={()=>setDialog("help")}><CircleHelp/> Jak grać?</button></div>
        </>}
        {dialog==="help" && <div className="help-text"><p>Dotknij ▶ i zagraj, gdy nuta dotrze do niebieskiej linii. Górna pięciolinia pokazuje melodię, dolna podkład. Włącz mikrofon, żeby grać na własnym pianinie.</p><p>Niebieski oznacza trafienie, czerwony pomyłkę. Cyfry 1–5 wskazują palce od kciuka do małego palca. Pogrubiona cyfra oznacza zmianę pozycji dłoni.</p><p>Na komputerze A S D F G H J odpowiadają nutom C4–H4. Spacja uruchamia i zatrzymuje grę.</p></div>}
      </div>
    </dialog>
  </>;
}
