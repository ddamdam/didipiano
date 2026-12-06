"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { rightHandHints } from "../lib/fingering.mjs";
import { bassNotes, noteLabel } from "../lib/music";

const staffStep = (name) => Number(name.match(/-?\d+$/)[0]) * 7 + "CDEFGAB".indexOf(name[0]);
function Note({ name, duration, writtenDuration, x, bass = false, color, hint, hit, wrong }) {
  duration = writtenDuration ?? duration;
  const bottom = bass ? 142 : 66;
  const steps = staffStep(name) - staffStep(bass ? "G2" : "E4");
  const octaves = steps > 12 ? Math.ceil((steps-12)/7) : steps < -4 ? Math.floor((steps+4)/7) : 0;
  const y = bottom - (steps - octaves*7) * 4.5;
  const down = y <= bottom - 18;
  const direction = down ? 1 : -1;
  const stemX = down ? -5.3 : 5.3;
  const end = y + direction * 29;
  const ledger = [];
  for (let l = bottom + 9; l <= y; l += 9) ledger.push(l);
  for (let l = bottom - 45; l >= y; l -= 9) ledger.push(l);
  const short = duration <= 0.75;
  return <g transform={`translate(${x},0)`} fill={color} stroke={color} data-hit={hit || undefined} data-wrong={wrong || undefined}>
    {(hit || wrong) && <ellipse cy={y} rx="11" ry="9" fill={wrong ? "#ffe0e4" : "#d5eaff"} stroke="none"/>}
    {hint?.finger && <text className="finger-hint" data-shift={hint.shift || undefined} x="0" y={Math.min(23,y-(down ? 12 : 37))-(octaves>0 ? 9 : 0)} textAnchor="middle" stroke="white" strokeWidth="2.5" paintOrder="stroke" fontSize={hint.shift?15:12} fontWeight={hint.shift?800:500}>{hint.finger}</text>}
    {octaves !== 0 && <text x="0" y={octaves>0 ? y-8 : y+13} textAnchor="middle" fontSize="9" stroke="none">{7*Math.abs(octaves)+1}{octaves>0?"va":"vb"}</text>}
    {ledger.map(l => <path key={l} d={`M-10 ${l}h20`} strokeWidth="1.2"/>)}
    {name.includes("#") && <text x="-17" y={y+4} stroke="none" fontSize="16">♯</text>}
    <ellipse cy={y} rx="5.6" ry="3.6" transform={`rotate(-21 0 ${y})`} strokeWidth="1.7" fill={duration >= 2 ? "var(--score)" : color}/>
    {duration < 4 && <path d={`M${stemX} ${y}V${end}`} strokeWidth="1.65"/>}
    {short && <path d={`M${stemX} ${end}q${down?-12:12} ${-direction*6} ${down?-6:6} ${-direction*16}q${down?3:-3} ${direction*7} ${down?6:-6} ${direction*10}Z`} strokeWidth=".6"/>}
    {duration <= .25 && <path d={`M${stemX} ${end-direction*6}q${down?-12:12} ${-direction*6} ${down?-6:6} ${-direction*15}`} fill="none" strokeWidth="1.8"/>}
    {[0.75,1.5,3].includes(duration) && <circle cx="11" cy={y-2} r="1.5"/>}
  </g>;
}

export default function Score({ view }) {
  const ref = useRef(null);
  const [width, setWidth] = useState(740);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(200,entry.contentRect.width)));
    observer.observe(ref.current); return () => observer.disconnect();
  }, []);
  const { song, index, beat } = view;
  const hints = useMemo(() => rightHandHints(song.notes),[song.notes]);
  const cursor = width < 450 ? 89 : 112;
  const spacing = song.id === "elise" ? 125 : width < 450 ? 40 : Math.max(39, Math.min(62, (width - cursor) / 12));
  const at = b => cursor + (b - beat) * spacing;
  const visible = x => x >= 53 && x < width + 15;
  const current = song.notes[Math.min(index, song.notes.length - 1)];
  const accent = view.attempt?.kind === "wrong" ? "#c12740" : "#1267bb";
  const meter = song.bars.findLast(b => b.start <= beat)?.meter ?? song.meter;
  function inView(list) {
    const start = beat - (cursor - 52) / spacing;
    let lo = 0, hi = list.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (list[mid].start < start) lo = mid + 1; else hi = mid;
    }
    let end = lo;
    while (end < list.length && at(list[end].start) < width + 15) end++;
    return list.slice(lo, end);
  }
  const visibleBars = inView(song.bars);
  const bassLine = song.backingNotes ? inView(song.backingNotes) : inView(song.bars.flatMap(bassNotes));
  return <div className="score-svg" ref={ref}>
    <svg role="img" aria-label={`Partytura utworu ${song.title}. Bieżąca nuta ${noteLabel(current.name)}.`} viewBox={`0 -18 ${width} 195`} width="100%" height="195">
      <defs><linearGradient id="cursorTint" x1="0" x2="1" y1="0" y2="0"><stop stopColor={accent} stopOpacity="0"/><stop offset="1" stopColor={accent} stopOpacity=".24"/></linearGradient><clipPath id="scoreClip"><rect x="61" y="-18" width={width-61} height="195"/></clipPath></defs>
      <rect x={cursor-29} y="14" width="29" height="138" fill="url(#cursorTint)"/>
      {[30,106].map(top => <g key={top}>{[0,1,2,3,4].map(i => <line key={i} x1="6" x2={width} y1={top+i*9} y2={top+i*9} stroke="#939393" strokeWidth="1"/>)}</g>)}
      <path d="M6 30V142" stroke="#707070"/>
      <path d="M4 28Q-1 35 1 54T0 85Q3 88 1 100T4 144" fill="none" stroke="#6a6a6a" strokeWidth="1.8"/>
      <g fill="#171717" fontFamily="Noto Music,serif"><text x="12" y="64" fontSize="34">𝄞</text><text x="14" y="137" fontSize="33">𝄢</text></g>
      {[30,106].map(top => <g key={top} fill="#171717" fontFamily="Georgia, serif" fontWeight="bold" fontSize="21" textAnchor="middle"><text x="49" y={top+17}>{meter.split("/")[0]}</text><text x="49" y={top+34}>{meter.split("/")[1]}</text></g>)}
      <g clipPath="url(#scoreClip)">
      {visibleBars.map(bar => {
        const x = at(bar.start) - 13;
        if (!visible(x)) return null;
        return <g key={bar.index}>{bar.index > 0 && <path d={`M${x} 30v112`} stroke="#848484"/>}<text x={x+3} y="12" fill="#646464" fontFamily="monospace" fontSize="9">{bar.index+1}</text></g>;
      })}
      <path d={`M${cursor} 18v134`} stroke={accent} strokeWidth="2.5"/>
      <path d={`M${cursor-4} 16h8l-4 5Z`} fill={accent}/>
      {inView(song.notes).map(note => {
        const hint=hints.get(note);
        const hit=view.hits.has(hint.index) || view.recovered.has(hint.index);
        const wrong = view.attempt?.kind === "wrong" && view.attempt.index === hint.index;
        return <Note key={note.start} {...note} x={at(note.start)} hint={hint} hit={hit} wrong={wrong} color={wrong ? "#c12740" : hit ? "#1267bb" : "#141414"}/>;
      })}
      {bassLine.map((note,i) => <Note key={i} {...note} x={at(note.start)} bass color="#141414"/>)}
      </g>
      <rect x={cursor-16} y="155" width="32" height="17" rx="4" fill={accent} fillOpacity=".12"/><text x={cursor} y="167" textAnchor="middle" fill={accent} fontSize="11" fontWeight="700">{noteLabel(current.name)}</text>
    </svg>
  </div>;
}
