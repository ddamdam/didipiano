"""Build the beginner themes from the two freely downloadable teaching scores listed in README."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / ".tools" / "score-python"))
import fitz
from music21 import meter, midi, note, stream, tempo

LOCAL = ROOT / ".local"


def pitch(step, alteration):
    octave, letter = divmod(step, 7)
    return 12 * (octave + 1) + (0, 2, 4, 5, 7, 9, 11)[letter] + alteration.get(letter, 0)


def time_theme(page):
    # The upper staff changes to bass clef in bar 9. Read the sustained notes in bars 9–24.
    rows = sorted({round(p["rect"].y0, 2) for p in page.get_drawings()
                   if p["rect"].width > 480 and p["rect"].height < .1})
    symbols = [c["origin"] for b in page.get_text("rawdict")["blocks"] if "lines" in b
               for line in b["lines"] for span in line["spans"] for c in span["chars"] if c["c"] == "w"]
    hands = [[], []]
    for system, bounds in enumerate([(8,9), (0,9), (0,6)]):
        for hand, events in enumerate(hands):
            staff = rows[system*10+hand*5:system*10+hand*5+5]
            step_size = (staff[-1]-staff[0])/8
            heads = sorted((x,y) for x,y in symbols if x>60 and staff[0]-22 < y < staff[-1]+22)
            columns = []
            for x,y in heads:
                if not columns or x-columns[-1][0]>3:
                    columns.append((x,[]))
                columns[-1][1].append(pitch(18+round((staff[-1]-y)/step_size),{3:1}))
            selected = columns[-1:] if system==0 else columns[slice(*bounds)]
            if len(selected)!=bounds[1]-bounds[0]:
                raise ValueError("Unexpected layout in the Anne Ku edition")
            for _, pitches in selected:
                # Single right-hand note per bar, one octave higher for a beginner's keyboard.
                key = max(pitches)+12 if hand==0 else min(pitches)
                events.append((len(events)*4,4,key))
    return hands


def classroom_bars(page):
    # These separate engraved parts use filled vector paths for staff lines and noteheads.
    paths = page.get_drawings()
    lines = [p["rect"] for p in paths if p["rect"].width>29 and .3<p["rect"].height<.9]
    heights = sorted({round(r.y0,1) for r in lines})
    bars = []
    for line in (0,5):
        bottom = heights[line+4]
        half_space = (bottom-heights[line])/8
        boundaries = sorted((r.x0,r.x1) for r in lines if abs(r.y0-bottom)<.1)
        for left,right in boundaries[1:]:
            columns = {}
            for shape in paths:
                r = shape["rect"]
                x,y = (r.x0+r.x1)/2,(r.y0+r.y1)/2
                if not (left<x<right and bottom-10*half_space<y<bottom+3*half_space):
                    continue
                if len(shape["items"]) not in (8,15,17) or not (6.8<r.width<11 and 5<r.height<7):
                    continue
                key = pitch(30+round((bottom-y)/half_space),{6:-1})
                columns.setdefault(round(x),[]).append(key)
            bars.append([min(values) for _,values in sorted(columns.items())])
            if len(bars)==8:
                return bars


def gladiator_theme(doc):
    melody, bass = [], []
    for i, keys in enumerate(classroom_bars(doc[2])):
        lengths = [1] if i==0 else [3,1] if i<6 else [4]
        if len(keys)!=len(lengths):
            raise ValueError(f"Unexpected melody in bar {i+1}: {keys}")
        start = i*4 + (3 if i==0 else 0)
        for key,length in zip(keys,lengths):
            melody.append((start,length,key))
            start += length
    for i, keys in enumerate(classroom_bars(doc[4])):
        if i and not keys:
            raise ValueError(f"Missing accompaniment in bar {i+1}")
        if keys:
            bass.append((i*4,4,keys[0]-12))
    return melody,bass


def save(name, bpm, hands):
    score = stream.Score()
    for events in hands:
        part = stream.Part()
        part.insert(0,meter.TimeSignature("4/4"))
        part.insert(0,tempo.MetronomeMark(number=bpm))
        for start,length,key in events:
            part.insert(start,note.Note(key,quarterLength=length))
        score.insert(0,part)
    output = midi.translate.streamToMidiFile(score,addStartDelay=False).writestr()
    (LOCAL/(name+".mid")).write_bytes(output)


if __name__ == "__main__":
    with fitz.open(LOCAL/"sheets/time-inception.pdf") as doc:
        save("time-easy",64,time_theme(doc[0]))
    with fitz.open(LOCAL/"sheets/now-we-are-free.pdf") as doc:
        save("gladiator-easy",96,gladiator_theme(doc))
    entries = [
        {"id":"time-easy","title":"Time · łatwy temat","author":"Hans Zimmer · Incepcja","cover":"elise"},
        {"id":"gladiator-easy","title":"Now We Are Free · łatwy temat","author":"Zimmer, Gerrard, Badelt · Gladiator","cover":"cat"}
    ]
    catalog = LOCAL/"library.json"
    existing = json.loads(catalog.read_text("utf-8-sig")) if catalog.exists() else []
    by_id = {entry["id"]:entry for entry in existing+entries}
    temporary = catalog.with_suffix(".tmp")
    temporary.write_text(json.dumps(list(by_id.values()),ensure_ascii=False,indent=2),"utf8")
    temporary.replace(catalog)


