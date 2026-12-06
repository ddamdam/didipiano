"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2, Upload, AudioLines, BookOpen, ChevronDown, CircleHelp, Disc3, GraduationCap, Headphones, Infinity as InfinityIcon, Keyboard, ListMusic, Metronome, Mic, Music2, Pause, Piano, Play, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import Score from "./Score";
import { midiOf, noteLabel, pitchName, songs, timeLabel } from "../lib/music";
import { usePractice } from "./usePractice";

import { countRemaining } from "../lib/rhythm.mjs";
import { useSheets } from "./useSheets";
import { useFullScreen } from "./useFullScreen";

const whites = ["G3","A3","B3","C4","D4","E4","F4","G4","A4","B4","C5","D5","E5","F5","G5"];
const bindings = ["z","x","c","a","s","d","f","g","h","j","k","l",";","v","b"];
const blackBindings = ["1","2",null,"w","e",null,"t","y","u",null,"o","p",null,"5"];
const blackKeys = whites.flatMap((note, index) => {
  if (!blackBindings[index]) return [];
  return [{ name: note[0] + "#" + note[1], after: index, binding: blackBindings[index] }];
});
const shortcuts = Object.fromEntries([...whites.map((name,i) => [bindings[i],midiOf(name)]), ...blackKeys.map(k => [k.binding,midiOf(k.name)])]);

function Logo() {
  return <span className="brand"><span className="brandmark" aria-hidden="true"><i/><i/><i/><i/></span>Didi<span className="brand-light">Piano</span></span>;
}
function SongList({ current, onChoose, library }) {
  return <div className="song-list">{library.map(song => <button key={song.id} onClick={() => onChoose(song)} className={`song-row ${current === song.id ? "chosen" : ""}`} aria-pressed={current === song.id}>
    <img width="46" height="46" src={`/${song.cover ?? song.id}-cover.webp`} alt=""/>
    <span className="song-details"><strong>{song.title}</strong><small>{song.author}</small></span>
    {current === song.id ? <AudioLines size={17} className="mint"/> : <span className="duration">{timeLabel(song.beats*60/song.bpm)}</span>}
  </button>)}</div>;
}
function KeyboardPanel({ strike, pressed, target, shift, attempt }) {
  const shifted = name => pitchName(midiOf(name) + shift);
  function keyProps(name) {
    return { "aria-label": `Zagraj ${noteLabel(name)}`, onPointerDown: e => { if (e.button === 0) strike(midiOf(name)); },
      onClick: e => { if (e.detail === 0) strike(midiOf(name)); } };
  }
  const flag = name => pressed === midiOf(name) ? (attempt?.kind || "pressed") : name === target ? "target" : "";
  return <section className="panel keys-panel">
    <div className="panel-heading"><h2><Piano/> Klawiatura</h2><span className="small-hint"><Keyboard size={15}/> Kliknij klawisz lub użyj klawiatury</span></div>
    <div className="keys">{whites.map(shifted).map(name => <button key={name} className={`white-key ${flag(name)}`} {...keyProps(name)}><span>{noteLabel(name)}</span></button>)}
      {blackKeys.map(k => <button key={k.name} className={`black-key ${flag(shifted(k.name))}`} style={{left: `${(k.after+1)*100/whites.length}%`}} {...keyProps(shifted(k.name))}/>)}
    </div>
    <div className="key-caption"><span className="dot mint-dot"/> Nuta do zagrania <strong>{noteLabel(target)}</strong></div>
  </section>;
}

export default function Studio() {
  const player = usePractice();
  const { view, micStatus } = player;
  const { song, index, beat, playing, guided, waiting, complete, backing, speed } = view;
  const note = song.notes[Math.min(index, song.notes.length-1)];
  const shift = note.midi < 55 ? 12*Math.floor((note.midi-55)/12) : note.midi > 79 ? 12*Math.ceil((note.midi-79)/12) : 0;
  const fullScreen = useFullScreen();
  const sheets = useSheets();
  const input = useRef(null);
  const library = [...sheets.library, ...songs];
  async function loadFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    const selection = await sheets.create(file);
    if (selection) choose(selection);
  }
  const [dialog, setDialog] = useState(null);
  const modal = useRef(null);
  const live = useRef(null);
  live.current = { ...player, dialog, shift };
  useEffect(() => {
    if (sheets.linkedSong) live.current.reset(sheets.linkedSong);
  }, [sheets.linkedSong]);
  useEffect(() => {
    const handler = event => {
      if (live.current.dialog || event.altKey || event.ctrlKey || event.metaKey || event.repeat || ["INPUT","SELECT","TEXTAREA"].includes(event.target.tagName)) return;
      const pitch = shortcuts[event.key.toLowerCase()];
      if (pitch !== undefined) { event.preventDefault(); live.current.strike(pitch + live.current.shift); }
      if (event.code === "Space" && event.target.tagName !== "BUTTON") { event.preventDefault(); live.current.play(); }
    };
    window.addEventListener("keydown", handler); return () => window.removeEventListener("keydown",handler);
  }, []);
  useEffect(() => {
    if (dialog && !modal.current.open) modal.current.showModal();
    else if (!dialog && modal.current.open) modal.current.close();
  }, [dialog]);

  const choose = selection => { player.reset(selection); setDialog(null); };
  const openDialog = name => { if (playing) player.play(); setDialog(name); };
  const count = countRemaining(view);
  const attempt = view.attempt;
  const playedName = attempt && noteLabel(pitchName(attempt.midi));
  const verdict = attempt?.kind === "hit" ? `✓ Trafione · ${playedName}` :
    attempt?.kind === "wrong" ? `✕ ${playedName} · zagraj ${noteLabel(pitchName(attempt.expected))}` :
    attempt?.kind === "early" ? "Za wcześnie" : "";
  const status = view.listening ? (playing ? "Odsłuch" : "Odsłuch · pauza") : complete ? `W rytmie · ${view.hits.size}/${song.notes.length}` : !playing ? (view.started ? "Pauza" : "Gotowy do gry") :
    verdict || (waiting ? `Zagraj · ${noteLabel(note.name)}` : count ? `Odliczanie · ${count}` : view.feedback || "Grasz");
  const progress = Math.max(0,beat);
  const songTempo = song.tempos?.findLast(t => t.start <= beat)?.bpm ?? song.bpm;
  const fileButton = <div className="import-options">
    <button className="import-midi" disabled={sheets.busy} onClick={()=>input.current?.click()}><Upload size={15}/>{sheets.busy ? "Odczytuję nuty…" : "Wgraj nuty"}</button>
    <p className="upload-hint">PDF lub zdjęcie JPG / PNG</p>
    <div className="sheet-links"><a href="https://joycemusic1.com/wp-content/uploads/2016/08/interstellar-main-theme.pdf" target="_blank" rel="noreferrer">Interstellar · zobacz oryginalne nuty ↗</a></div>
  </div>;
  return <>
    <header className="top"><div className="top-inner">
      <Logo/><div className="nav-rule"/>
      <nav aria-label="Nawigacja główna"><button className={!dialog || dialog === "help" ? "nav-active" : ""} onClick={() => {setDialog(null);window.scrollTo({top:0,behavior:"smooth"});}}><Piano size={16}/>Studio</button><button className={dialog === "library" ? "nav-active" : ""} onClick={() => openDialog("library")}><ListMusic size={17}/>Biblioteka</button></nav>
      <button className="help" onClick={() => openDialog("help")}><CircleHelp size={17}/><span>Jak grać?</span></button>
    </div></header>
    <main>
      <div className="page-title"><div><h1>Studio ćwiczeń<span>.</span></h1><p>Wybierz utwór i zagraj w swoim tempie.</p></div>
        <div className="title-actions"><button className="upload-primary" disabled={sheets.busy} onClick={()=>input.current?.click()}><Upload size={16}/>Wgraj nuty</button>
        <button className={`mic-button ${micStatus === "on" ? "mic-on" : ""}`} disabled={micStatus==="loading"} onClick={player.toggleMic} aria-pressed={micStatus==="on"}><Mic size={16}/>{micStatus==="on" ? "Mikrofon aktywny" : micStatus==="loading" ? "Łączenie…" : "Włącz mikrofon"}<i/></button></div>
      </div>
      {sheets.message && <p className="sheet-status" role="status">{sheets.message}</p>}
      {player.error && <div role="alert" className="alert">{player.error}<button className="icon-btn" onClick={player.clearError} aria-label="Zamknij komunikat"><X size={17}/></button></div>}
      <div className="workspace">
        <div className="main-column">
          {fullScreen.full && <div className="focus-bar"><strong>{song.title}</strong><button ref={fullScreen.exitButton} onClick={fullScreen.close}><Minimize2 size={17}/> Zamknij pełny ekran</button></div>}
          <section className="panel player" aria-label="Odtwarzacz">
            <div className="song-hero" style={{backgroundImage:`linear-gradient(90deg,rgba(13,25,29,.97),rgba(14,29,33,.88) 27%,rgba(13,28,30,.1) 77%),url(/${song.cover ?? song.id}.webp)`}}>
              <div className="eyebrow"><Disc3 size={13}/> AKTUALNY UTWÓR</div>
              <h2>{song.title}</h2><p>{song.author}</p>
              <div className="song-badges">{song.key && <span><Music2/>{song.key}</span>}<span>{song.meter}</span><span><Metronome/>{Math.round(songTempo*speed)} BPM</span></div>
            </div>
            <div className="score-box">
              <div className="score-heading"><span className="eyebrow">PARTYTURA</span><div className="legend">{!fullScreen.full && <button className="expand-score" ref={fullScreen.trigger} onClick={fullScreen.open}><Maximize2 size={14}/> Pełny ekran</button>}<span><i className="dot mint-dot"/>Melodia</span><span><i className="dot lilac-dot"/>Podkład</span></div></div>
              <Score view={view}/>
            </div>
            <div className="transport">
              <div className="timeline"><span>{timeLabel(progress*60/(song.bpm*speed))}</span><input aria-label="Pozycja w utworze" type="range" min="0" max={song.beats} step=".25" value={progress} onChange={e=>player.seek(Number(e.target.value))} style={{"--done":`${100*progress/song.beats}%`}}/><span>{timeLabel(song.beats*60/(song.bpm*speed))}</span></div>
              <div className="controls"><button className="play" onClick={player.play}>{playing ? <Pause/> : <Play/>}{playing ? "Pauza" : complete ? "Zagraj ponownie" : beat > 0 ? "Wznów" : "Zagraj"}</button>
                <button className="listen-button" aria-pressed={!!view.listening} onClick={player.listen}><Headphones size={15}/>{view.listening ? "Zakończ odsłuch" : "Posłuchaj"}</button>
                <button className="icon-btn restart" aria-label="Zacznij od początku" title="Zacznij od początku" onClick={()=>player.reset()}><RotateCcw size={17}/></button>
                <label className="speed"><Metronome size={15}/><select aria-label="Prędkość odtwarzania" value={speed} onChange={e=>player.changeSpeed(Number(e.target.value))}>{[.5,.75,1,1.25,1.5].map(s=><option key={s} value={s}>{s.toString().replace(".",",")}×</option>)}</select><ChevronDown size={12}/></label>
                <span className={`play-status ${playing ? "live" : ""}`} data-verdict={attempt?.kind} role="status"><i className="dot"/>{status}</span>
              </div>
            </div>
          </section>
          <KeyboardPanel strike={player.strike} pressed={player.pressed} target={note.name} shift={shift} attempt={attempt}/>
        </div>
        <aside>
          <section className="panel library"><div className="panel-heading"><h2><ListMusic/>Biblioteka utworów</h2><span className="count">{library.length}</span></div>
            <SongList library={library} current={song.id} onChoose={choose}/>{fileButton}
          </section>
          <section className="panel settings"><div className="panel-heading"><h2><SlidersHorizontal/>Ustawienia gry</h2></div>
            <div className="eyebrow muted">TRYB GRY</div>
            <div className="modes">{[{g:true,Icon:GraduationCap,title:"Nauka",sub:"Czeka na właściwą nutę"},{g:false,Icon:InfinityIcon,title:"Płynny",sub:"Gra bez zatrzymywania"}].map(({g,Icon,title,sub})=><button key={title} aria-pressed={guided===g} className={guided===g ? "mode selected" : "mode"} onClick={()=>player.changeMode(g)}><span><Icon size={17}/><strong>{title}</strong></span><small>{sub}</small></button>)}</div>
            <div className="setting-row"><span><Headphones size={17}/>Podkład muzyczny</span><button aria-label="Podkład muzyczny" role="switch" aria-checked={backing} className={`switch ${backing?"enabled":""}`} onClick={player.changeBacking}><i/></button></div>
            <div className="setting-row"><span><Metronome size={17}/>Metronom</span><button aria-label="Metronom" role="switch" aria-checked={view.metronome} className={`switch ${view.metronome?"enabled":""}`} onClick={player.changeMetronome}><i/></button></div>
          </section>
        </aside>
      </div>
    </main>
    <input ref={input} hidden type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={loadFile}/>
    <dialog ref={modal} onClose={()=>setDialog(null)} onClick={e=>{if(e.target===modal.current)setDialog(null);}}>
      <div className="dialog-inner"><div className="panel-heading"><h2>{dialog==="library"?<><ListMusic/>Biblioteka utworów</>:<><BookOpen/>Jak grać?</>}</h2><button className="icon-btn" aria-label="Zamknij" onClick={()=>setDialog(null)}><X size={18}/></button></div>
      {dialog==="library" ? <><SongList library={library} current={song.id} onChoose={choose}/>{fileButton}{sheets.message && <p role="status" className="sheet-status">{sheets.message}</p>}</> :
        <div className="instructions"><p><strong>1. Wybierz instrument</strong>Włącz mikrofon i zezwól na dostęp, aby grać na pianinie. Użyj słuchawek przy włączonym podkładzie. Możesz też dotykać klawiszy na ekranie.</p><p><strong>2. Naciśnij „Zagraj”</strong>Po odliczeniu graj melodię z górnej pięciolinii, kiedy nuta dotrze do niebieskiej linii. Dolna pięciolinia pokazuje automatyczny podkład.</p><p><strong>3. Dobierz tryb</strong>„Nauka” zatrzymuje się po pominięciu nuty. Zagraj ją, żeby wrócić do rytmu. W trybie „Płynny” nuty przesuwają się w wybranym tempie.</p><p><strong>Palce prawej ręki</strong>1 to kciuk, a 5 to mały palec. Pogrubiona cyfra podpowiada zmianę pozycji dłoni. Niebieski oznacza trafienie. Po pomyłce nuta i naciśnięty klawisz błyskają na czerwono.</p><p className="shortcuts"><Keyboard size={16}/> Klawisze A S D F G H J odpowiadają nutom C4–H4. Spacja uruchamia lub wstrzymuje grę.</p></div>}
      </div>
    </dialog>
  </>;
}

