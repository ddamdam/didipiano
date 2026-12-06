// White-key spacing lets the same hand position cover both major and minor phrases.
const keyboard = [0,.5,1,1.5,2,3,3.5,4,4.5,5,5.5,6];
const keyPosition = midi => 7*Math.floor(midi/12) + keyboard[midi%12];

export function rightHandHints(notes) {
  if (!notes.length) return new Map();
  const parents = [];
  let costs = [0,0,0,0,0];
  for (let i=0; i<notes.length; i++) {
    const n = notes[i];
    const black = !Number.isInteger(keyPosition(n.midi));
    const delta = i ? keyPosition(n.midi)-keyPosition(notes[i-1].midi) : 0;
    const row = [];
    costs = [1,2,3,4,5].map(f => {
      const base = (black && (f === 1 || f === 5) ? 1.8 : 0) + Math.abs(3-f)*.04;
      if (!i) return base;
      let best = Infinity, parent = 0;
      for (let p=1;p<=5;p++) {
        const move = f-p;
        const shift = Math.abs(delta-move);
        const cross = delta*move < 0;
        let price = Math.min(7,shift*1.35);
        if (delta === 0 && move !== 0) price += 9;
        if (delta !== 0 && move === 0) price += 4;
        if (cross) price += (delta>0 ? f===1 : p===1) ? 0.6 : 5;
        const candidate = costs[p-1]+base+price;
        if (candidate<best) { best=candidate; parent=p; }
      }
      row[f-1]=parent;
      return best;
    });
    parents.push(row);
  }
  const fingers = new Array(notes.length);
  let finger = costs.indexOf(Math.min(...costs))+1;
  for (let i=notes.length-1;i>=0;i--) {
    fingers[i]=finger;
    finger=parents[i][finger-1];
  }
  let lastHint=-Infinity;
  const result = new Map();
  for (let i=0;i<notes.length;i++) {
    const note=notes[i], previous=notes[i-1];
    const delta = previous ? keyPosition(note.midi)-keyPosition(previous.midi) : 0;
    const movement = previous ? fingers[i]-fingers[i-1] : 0;
    const shift = !!previous && (Math.abs(note.midi-previous.midi)>=12 || delta*movement<0 ||
      Math.abs(delta-movement)>=2.5 || (delta!==0 && movement===0));
    const show = !previous || shift || (note.midi!==previous.midi && note.start-lastHint>=4);
    if (show) lastHint=note.start;
    result.set(note,{ index:i, finger:show ? fingers[i] : null, shift });
  }
  return result;
}
