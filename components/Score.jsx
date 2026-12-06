"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { rightHandHints } from "../lib/fingering.mjs";
import { engraveStaff } from "../lib/notation.mjs";
import { bassNotes, noteLabel } from "../lib/music";

const ink = "#141414";
const restGlyph = new Map([[4,0xe4e3],[2,0xe4e4],[1,0xe4e5],[.5,0xe4e6],[.25,0xe4e7],[.125,0xe4e8],[.0625,0xe4e9]]);
function Glyph({code,x=0,y,center=false}) {
  return <text className="music-glyph" x={x} y={y} textAnchor={center?"middle":"start"}>{String.fromCodePoint(code)}</text>;
}
function visible(items,start,end) {
  let lo=0,hi=items.length;
  while(lo<hi) {
    const mid=(lo+hi)>>>1;
    if(items[mid].start<start) lo=mid+1; else hi=mid;
  }
  let last=lo;
  while(last<items.length && items[last].start<=end) last++;
  return items.slice(lo,last);
}
function markerColor(view,index) {
  if(view.hits.has(index)||view.recovered.has(index)) return "#1267bb";
  if(view.attempt?.kind==="wrong" && view.attempt.index===index) return "#c12740";
  return ink;
}
function beams(event,spacing,stemX,color) {
  const {next,previous,end}=event.beam;
  const sign=event.down?-1:1;
  return Array.from({length:event.value.flags},(_,level)=>{
    if(!next && previous?.value.flags>level) return null;
    const joinsNext=next?.value.flags>level;
    if(!joinsNext && previous?.value.flags>level) return null;
    const neighbor=joinsNext?next:(next||previous);
    if(!neighbor) return null;
    const distance=(neighbor.start-event.start)*spacing;
    const dx=joinsNext?distance:Math.sign(distance)*Math.min(7,Math.abs(distance)*.4);
    const dy=(neighbor.beam.end-end)*dx/distance;
    const y=end+sign*level*6.2;
    return <path key={level} fill={color} d={`M${stemX} ${y}l${dx} ${dy}v${sign*3.8}l${-dx} ${-dy}Z`}/>;
  });
}
function Event({event,view,bass,hints,x,spacing}) {
  const {value}=event;
  const bottom=bass?142:66;
  if(event.rest) {
    const y=bottom-(value.base===4?27:18);
    return <g transform={`translate(${x},0)`} fill={ink} data-rest={event.measureRest?"measure":value.base}>
      <Glyph code={restGlyph.get(value.base)} y={y} center/>
      {Array.from({length:value.dots},(_,i)=><circle key={i} cx={9+i*4} cy={bottom-22.5} r="1.5"/>)}
    </g>;
  }
  const pitch=event.pitches[0], hint=!bass && hints.get(view.song.notes[pitch.index]);
  const color=bass?ink:markerColor(view,pitch.index);
  const halfWidth=value.base===4?7.6:5.25;
  const stemX=event.down?-halfWidth+.55:halfWidth-.55;
  const stemEnd=event.beam?.end ?? (event.down?event.low+30:event.high-30);
  const headCode=value.base===4?0xe0a2:value.base===2?0xe0a3:0xe0a4;
  const ledger=[];
  for(let y=bottom+9;y<=event.low;y+=9) ledger.push(y);
  for(let y=bottom-45;y>=event.high;y-=9) ledger.push(y);
  const positions=new Map();
  let adjacent=false,prevY=-Infinity;
  for(const p of (event.down?event.pitches:[...event.pitches].reverse())) {
    adjacent=Math.abs(p.y-prevY)===4.5 && !adjacent;
    positions.set(p,adjacent?(event.down?-1:1)*2*halfWidth:0);
    prevY=p.y;
  }
  const left=Math.min(0,...positions.values()), right=Math.max(0,...positions.values());
  const top=Math.min(event.high-9,value.base===4?event.high:stemEnd-5);
  const fingerY=Math.min(21,top)-(pitch.octaves>0?9:0);
  return <g transform={`translate(${x},0)`} fill={color} data-duration={value.base} data-hit={color==="#1267bb"||undefined} data-wrong={color==="#c12740"||undefined}>
    {color!==ink && <ellipse cy={pitch.y} rx="10" ry="8" fill={color} opacity=".16"/>}
    {ledger.map(y=><path key={y} d={`M${left-halfWidth-2.5} ${y}H${right+halfWidth+2.5}`} stroke={color} strokeWidth="1.1"/>)}
    {value.base<4 && <path d={`M${stemX} ${event.down?event.high+1:event.low-1}V${stemEnd}`} stroke={color} strokeWidth="1.1"/>}
    {event.beam ? beams(event,spacing,stemX,ink) : value.flags>0 && <Glyph code={0xe240+(value.flags-1)*2+Number(event.down)} x={stemX-.55} y={stemEnd}/>}
    {event.pitches.map((p,i)=>{
      const dx=positions.get(p);
      const onLine=Number.isInteger((bottom-p.y)/9);
      return <g key={i}>
        <Glyph code={headCode} x={dx} y={p.y} center/>
        {p.accidental && <Glyph code={p.accidental==="sharp"?0xe262:0xe261} x={left-halfWidth-7-(i%2)*2} y={p.y} center/>}
        {Array.from({length:value.dots},(_,d)=><circle key={d} cx={right+halfWidth+4+d*4.5} cy={p.y-(onLine?4.5:0)} r="1.5"/>)}
        {p.octaves!==0 && <text x={dx} y={p.octaves>0?top-1:p.y+14} textAnchor="middle" fontSize="8">{7*Math.abs(p.octaves)+1}{p.octaves>0?"va":"vb"}</text>}
        {p.tie && <path d={`M${dx+halfWidth} ${p.y+(event.down?-4:4)}q${(event.end-event.start)*spacing/2-halfWidth} ${event.down?-9:9} ${Math.max(1,(event.end-event.start)*spacing-2*halfWidth)} 0`} fill="none" stroke={color} strokeWidth="1.25"/>}
      </g>;
    })}
    {value.triplet && (!event.beam?.previous) && <text x={event.beam?.next?(event.beam.next.start-event.start)*spacing:0} y={event.down?stemEnd+10:stemEnd-3} textAnchor="middle" fontStyle="italic" fontSize="10">3</text>}
    {hint?.finger && !pitch.continuation && <text className="finger-hint" data-shift={hint.shift||undefined} y={fingerY} textAnchor="middle" fontSize={hint.shift?14:11} fontWeight={hint.shift?800:600}>{hint.finger}</text>}
  </g>;
}

export default function Score({view,onToggle}) {
  const ref=useRef(null);
  const [width,setWidth]=useState(740);
  useEffect(()=>{
    const observer=new ResizeObserver(([entry])=>{
      const {width:w,height:h}=entry.contentRect;
      if(h>0) setWidth(Math.max(240,w*195/h));
    });
    observer.observe(ref.current);
    return ()=>observer.disconnect();
  },[]);
  const {song,displayBeat:beat,index}=view;
  const hints=useMemo(()=>rightHandHints(song.notes),[song]);
  const treble=useMemo(()=>engraveStaff(song,song.notes),[song]);
  const bass=useMemo(()=>engraveStaff(song,song.backingNotes??song.bars.flatMap(bassNotes),true),[song]);
  const cursor=Math.max(88,width*.26);
  const spacing=song.id==="elise"?125:Math.max(44,Math.min(66,(width-cursor)/10));
  const at=t=>cursor+(t-beat)*spacing;
  const start=beat+(60-cursor)/spacing,end=beat+(width+18-cursor)/spacing;
  const accent=view.attempt?.kind==="wrong"?"#c12740":"#0878ed";
  const meter=song.bars.findLast(b=>b.start<=beat)?.meter??song.meter;
  const current=song.notes[Math.min(index,song.notes.length-1)];
  const label=view.playing?"Pauza":view.started&&!view.complete?"Wznów":"Zagraj";
  return <button type="button" className="score-svg" ref={ref} onClick={onToggle} aria-label={`${label} · partytura ${song.title}`}>
    <svg role="img" aria-label={`Partytura utworu ${song.title}. Bieżąca nuta ${noteLabel(current.name)}.`} viewBox={`0 -18 ${width} 195`}>
      <defs><linearGradient id="cursorTint"><stop stopColor={accent} stopOpacity="0"/><stop offset="1" stopColor={accent} stopOpacity=".54"/></linearGradient><clipPath id="scoreClip"><rect x="61" y="-18" width={width-61} height="195"/></clipPath></defs>
      {[30,106].map(top=><g key={top}><rect x="6" y={top} width={width-6} height="36" fill="white"/>{[0,1,2,3,4].map(i=><line key={i} x1="6" x2={width} y1={top+i*9} y2={top+i*9} stroke="#20252b" strokeWidth=".8"/>)}</g>)}
      <rect x={cursor-24} y="12" width="24" height="143" fill="url(#cursorTint)"/>
      <path d="M6 30V142" stroke="#424c55"/><path d="M5 29C-1 32 4 80 0 86C4 91 -1 139 5 143" fill="none" stroke="#244955" strokeWidth="2"/>
      <g fill={ink}><Glyph code={0xe050} x={11} y={57}/><Glyph code={0xe062} x={11} y={115}/>
        {[30,106].map(top=><g key={top}>{meter.split("/").map((num,i)=><text key={i} className="music-glyph" x="48" y={top+9+18*i} textAnchor="middle">{[...num].map(d=>String.fromCharCode(0xe080+Number(d))).join("")}</text>)}</g>)}
      </g>
      <g clipPath="url(#scoreClip)">
        {visible(song.bars,start,end).map(bar=><g key={bar.index}>{bar.index>0&&<path d={`M${at(bar.start)-10} 30v112`} stroke="#536068" strokeWidth=".85"/>}<text x={at(bar.start)-8} y="-5" fill="#294653" fontSize="7.5">{bar.index+1}</text></g>)}
        <path d={`M${cursor} 12v143`} stroke={accent} strokeWidth="2.5" strokeLinecap="round"/>
        {[treble,bass].map((staff,hand)=><g key={hand}>{visible(staff,start-4,end).map((event,i)=><Event key={i} event={event} view={view} bass={hand===1} hints={hints} x={at(event.start)} spacing={spacing}/>)}</g>)}
      </g>
    </svg>
  </button>;
}
