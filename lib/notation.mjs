const bases = [4,2,1,.5,.25,.125,.0625];
const values = bases.flatMap((base,index) => [
  { length:base, dots:0 }, { length:base*1.5, dots:1 },
  { length:base*1.75, dots:2 },
  ...(base<=1 ? [{length:base*2/3,dots:0,triplet:true}] : [])
].map(value => ({...value,base,flags:Math.max(0,index-2)}))).sort((a,b)=>b.length-a.length);

const tolerance = .025;
function rhythmParts(length) {
  const parts=[];
  while (length>tolerance) {
    const nearest=values.reduce((best,v)=>Math.abs(v.length-length)<Math.abs(best.length-length)?v:best);
    const value=Math.abs(nearest.length-length)<=tolerance ? nearest :
      values.find(v=>v.length<=length) ?? values.at(-1);
    parts.push(value);
    length-=value.length;
  }
  return parts;
}

function pitchPosition(name,bass) {
  const step = 7*Number(name.match(/-?\d+$/)[0])+"CDEFGAB".indexOf(name[0]);
  const steps=step-(bass?18:30); // G2 and E4 are the bottom lines.
  const octaves=steps>12 ? Math.ceil((steps-12)/7) : steps < -4 ? Math.floor((steps+4)/7) : 0;
  return {name,y:(bass?142:66)-(steps-octaves*7)*4.5,octaves};
}

function groupBeams(events,bar,beatLength) {
  const [count,division]=(bar.meter||"4/4").split("/").map(Number);
  const unit=(count%3===0 && division>=8 ? 3 : 1)*4/division*beatLength;
  let group=[];
  function finish() {
    if (group.length>=2) {
      const down=group.reduce((sum,e)=>sum+e.center,0)/group.length<=group[0].middle;
      const ends=group.map(e=>(down?e.low:e.high)+(down?30:-30));
      const first=group[0],last=group.at(-1);
      const slope=Math.max(-7,Math.min(7,ends.at(-1)-ends[0]))/(last.start-first.start);
      const intercept=(down?Math.max:Math.min)(...ends.map((end,i)=>end-slope*(group[i].start-first.start)));
      for(const [i,e] of group.entries()) {
        e.down=down;
        e.beam={end:intercept+slope*(e.start-first.start),next:group[i+1],previous:group[i-1]};
      }
    }
    group=[];
  }
  for(const event of events) {
    const previous=group.at(-1);
    const beat=n=>Math.floor((n.start-bar.start)/unit+.001);
    if (!event.value.flags || event.rest || (previous && (beat(previous)!==beat(event) ||
        Math.abs(previous.end-event.start)>tolerance*beatLength || previous.value.triplet!==event.value.triplet))) finish();
    if(event.value.flags && !event.rest) group.push(event);
  }
  finish();
}

// Durations used by the transport stay untouched. Each engraving event refers back to
// its original notes, including continuations after a barline.
export function engraveStaff(song,notes,bass=false) {
  const byBar=song.bars.map(()=>[]);
  let barIndex=0;
  for (const [index,note] of notes.entries()) {
    while(barIndex+1<song.bars.length && song.bars[barIndex+1].start<=note.start+.00001) barIndex++;
    let start=note.start;
    const end=start+note.duration;
    const writtenRate=(note.writtenDuration||note.duration)/note.duration;
    for(let i=barIndex;i<byBar.length && start<end-.00001;i++) {
      const bar=song.bars[i],stop=Math.min(end,bar.start+bar.duration);
      const parts=rhythmParts((stop-start)*writtenRate);
      for(const [p,value] of parts.entries()) {
        const until=p===parts.length-1 ? stop : Math.min(stop,start+value.length/writtenRate);
        byBar[i].push({start,end:until,value,pitch:{...pitchPosition(note.name,bass),index,
          continuation:start>note.start+.00001,tie:until<end-.00001}});
        start=until;
      }
      start=stop;
    }
  }
  const middle=bass?124:48;
  const result=[];
  for(const [i,raw] of byBar.entries()) {
    const bar=song.bars[i],signature=bar.meter||song.meter;
    const [count,division]=signature.split("/").map(Number);
    const beatLength=bar.meter ? bar.duration/(count*4/division) : 1;
    const events=[];
    raw.sort((a,b)=>a.start-b.start||a.value.length-b.value.length);
    let cursor=bar.start;
    function rests(to) {
      const gap=(to-cursor)/beatLength;
      if(gap<.12) return;
      for(const value of rhythmParts(gap)) {
        events.push({start:cursor,end:cursor+value.length*beatLength,value,rest:true});
        cursor+=value.length*beatLength;
      }
    }
    if(!raw.length) {
      result.push({start:bar.start+bar.duration/2,end:bar.start+bar.duration,value:values.find(v=>v.length===4),rest:true,measureRest:true});
      continue;
    }
    for(const entry of raw) {
      rests(entry.start);
      const last=events.at(-1);
      if(last && !last.rest && Math.abs(last.start-entry.start)<.00001 && last.value===entry.value) {
        last.pitches.push(entry.pitch);
      } else {
        events.push({start:entry.start,end:entry.end,value:entry.value,pitches:[entry.pitch],middle});
      }
      cursor=Math.max(cursor,entry.end);
    }
    rests(Math.min(bar.start+bar.duration,song.beats));
    const accidentals=new Map();
    for(const event of events) {
      if(event.rest) continue;
      event.pitches.sort((a,b)=>a.y-b.y);
      event.high=event.pitches[0].y;event.low=event.pitches.at(-1).y;
      event.center=(event.high+event.low)/2;event.down=event.center<=middle;
      for(const pitch of event.pitches) {
        const letter=pitch.name.replace("#","");
        const sharp=pitch.name.includes("#");
        if(!pitch.continuation && sharp!==!!accidentals.get(letter)) pitch.accidental=sharp?"sharp":"natural";
        accidentals.set(letter,sharp);
      }
    }
    groupBeams(events,{...bar,meter:signature},beatLength);
    result.push(...events);
  }
  return result;
}
