"""Prepare phone photos and turn a recognized MusicXML score into playable notes."""
import re
import sys
import zipfile
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / ".tools" / "score-python"))


def prepare_photo(source, destination):
    from PIL import Image, ImageOps

    with Image.open(source) as image:
        if image.width * image.height > 60_000_000:
            raise ValueError("Photo too large")
        image.draft("RGB", (3800, 3800))
        page = ImageOps.exif_transpose(image).convert("RGBA")
        page.thumbnail((3800, 3800))
        paper = Image.new("RGB", page.size, "white")
        paper.paste(page, mask=page.getchannel("A"))
        ImageOps.autocontrast(paper.convert("L")).save(destination, "PNG")


def music_xml(path):
    from defusedxml.ElementTree import fromstring

    if path.suffix.lower() != ".mxl":
        data = path.read_bytes()
    else:
        with zipfile.ZipFile(path) as archive:
            manifest = archive.getinfo("META-INF/container.xml")
            if manifest.file_size > 1_000_000:
                raise ValueError("Invalid manifest")
            root = fromstring(archive.read(manifest))
            entry = root.find(".//{*}rootfile")
            info = archive.getinfo(entry.attrib["full-path"])
            if info.file_size > 64_000_000:
                raise ValueError("Score too large")
            data = archive.read(info)
    root = fromstring(data)
    if root.tag != "score-partwise":
        raise ValueError("Expected a partwise score")
    return root


def fill_missing_meter(root):
    part = root.find("part")
    if part is None or part.find(".//time") is not None:
        return
    lengths = []
    divisions = 1
    for measure in part.findall("measure"):
        divisions = int(measure.findtext("attributes/divisions") or divisions)
        cursor = end = 0
        for item in measure:
            length = int(item.findtext("duration") or 0)
            if item.tag == "backup":
                cursor -= length
            elif item.tag in ("note", "forward") and item.find("chord") is None:
                cursor += length
            end = max(end, cursor)
        lengths.append(end / divisions)
    if not lengths:
        return
    beats, count = Counter(lengths).most_common(1)[0]
    if beats in (2, 3, 4) and count >= len(lengths) * 0.7:
        for attributes in root.findall("part/measure[1]/attributes"):
            meter = ElementTree.SubElement(attributes, "time")
            ElementTree.SubElement(meter, "beats").text = str(int(beats))
            ElementTree.SubElement(meter, "beat-type").text = "4"


def printed_tempo(original):
    if not original or original.suffix.lower() != ".pdf":
        return None
    from pypdf import PdfReader
    try:
        text = PdfReader(original).pages[0].extract_text() or ""
    except Exception:
        return None
    mark = re.search(r"[♩\ue105\ueca5]\s*=\s*(\d{2,3})(?!\d)", text)
    return int(mark[1]) if mark and 20 <= int(mark[1]) <= 300 else None


def make_exercise(source, destination, original=None):
    from music21 import converter, midi

    root = music_xml(source)
    fill_missing_meter(root)
    first_measure = root.find("part/measure")
    if first_measure is not None and first_measure.find(".//sound[@tempo]") is None:
        tempo = printed_tempo(original)
        if tempo:
            mark = ElementTree.Element("sound", {"tempo": str(tempo)})
            first_measure.insert(0, mark)
    score = converter.parseData(ElementTree.tostring(root, encoding="utf-8"), format="musicxml")
    if not any(part.recurse().notes for part in score.parts):
        raise ValueError("No notes recognized")
    performance = midi.translate.streamToMidiFile(score, addStartDelay=False)
    destination.write_bytes(performance.writestr())


if __name__ == "__main__":
    operation, source, destination, *extra = sys.argv[1:]
    action = {"photo": prepare_photo, "exercise": make_exercise}[operation]
    action(Path(source), Path(destination), *map(Path, extra))
