"""Validate Fretz scores and build a private player without changing the demo."""
from pathlib import Path
import json
import math
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
LOCAL = ROOT / "local"
TUNING = (0, 64, 59, 55, 50, 45, 40)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def check_map(s):
    require(s["root"] in range(12), "root must be a pitch class")
    steps = s["intervals"]
    require(steps and steps[0] == 0 and sorted(set(steps)) == steps and steps[-1] < 12,
            "expected ascending semitones starting at zero")
    require(isinstance(s["scale"], str) and s["scale"], "missing scale")


def validate(book):
    require(re.fullmatch(r"[a-z0-9][a-z0-9-]*", book["id"]), "invalid id")
    raw = json.dumps(book, allow_nan=False)
    require("<" not in raw and ">" not in raw, "use plain text and the → character")
    require(book["title"] and book["artist"] and book["description"], "missing metadata")
    duration = book["duration"]
    require(0 < duration and math.isfinite(duration), "bad duration")
    if "pulse" in book:
        require(0 < book["pulse"]["bpm"] <= 400 and 0 <= book["pulse"]["at"] < duration,
                "invalid pulse")
    previous = -1
    for h in book.get("harmony", []):
        require(previous < h["at"] < duration and re.match("^[A-G]", h["name"]), "bad chord cue")
        previous = h["at"]
    cursor = 0
    parts = book["segments"]
    for i, part in enumerate(parts):
        a, b = part["start"], part["end"]
        require(a == cursor and a < b <= duration, f"check phrase {i} boundaries")
        cursor = a
        check_map(part)
        require(part["title"] and part["tip"] and part["tags"] and part["chord"], "missing phrase details")
        require(part.get("style","swing") in ("swing","soul","fusion","shuffle"), "unknown style")
        for change in part.get("changes", []):
            check_map(change)
            require(cursor <= change["at"] < b, "map change out of order")
            cursor = change["at"]
        cursor = a
        ns = part["notes"]
        used = set()
        for note in ns:
            t, length, pitch, string, fret, *extra = note
            require(cursor <= t < b and length > 0 and t+length <= duration+0.001, f"bad timing at {t}")
            require(1 <= string <= 6 and fret in range(25) and pitch == TUNING[string]+fret,
                    f"pitch and fret disagree at {t}")
            require((string,t) not in used, f"duplicate string at {t}")
            used.add((string,t))
            if extra:
                curve = extra[0]
                require(curve[0][0] == 0 and curve[-1][0] == 1 and all(
                    x[0] < y[0] for x,y in zip(curve,curve[1:])), f"bad curve at {t}")
            cursor = t
        if part.get("motif"):
            m = part["motif"]
            j, count = m["index"], len(m["steps"])
            require(j >= 0 and count and j+count <= len(ns) and
                    a <= m["start"] <= ns[j][0] <= ns[j+count-1][0] < m["end"] <= b and
                    all(0 <= k < count for k in m.get("targets", [])), "check motif window")
        cursor = b
    require(any(p["notes"] for p in parts), "include at least one lead note")
    require(cursor == duration, "include the intro, breaks and tail as phrases")
    last = -1
    for row in book.get("sequences", []):
        first, end, title, chord, tip, *opts = row
        require(last < first <= end < len(parts) and first <= (opts or [first])[0] <= end,
                "check sequence indices")
        if len(opts) > 1:
            require(all(line and line[0] >= 0 and line == sorted(set(line)) for line in opts[1]),
                    "invalid beat pattern")
        last = end


def prepare(path):
    book = json.loads(path.read_text(encoding="utf-8"))
    validate(book)
    key = book["id"]
    require(key == path.stem, "filename must match id")
    source = LOCAL / "media" / (key+".mp4")
    book["src"] = source.relative_to(ROOT).as_posix()
    for field in ("demo", "left", "cover"):
        book.pop(field, None)
    seconds = subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration",
                                       "-of","csv=p=0",source])
    require(abs(float(seconds)-book["duration"]) < 0.15, "score and movie durations differ")
    target = LOCAL / "left" / (key+".m4a")
    if not target.exists() or target.stat().st_mtime < source.stat().st_mtime:
        temp = target.with_suffix(".tmp.m4a")
        subprocess.run(["ffmpeg","-v","error","-y","-i",source,"-map","0:a:0","-vn","-af",
                        "aformat=channel_layouts=stereo,pan=stereo|c0=0.5*c0+0.5*c1|c1=0*c1",
                        "-map_metadata","-1","-c:a","aac","-b:a","128k",temp], check=True)
        temp.replace(target)
    return book


if __name__ == "__main__":
    demo = json.loads((ROOT / "demo.js").read_text(encoding="utf-8").split("=",1)[1])
    for study in demo:
        validate(study)
    for folder in ("data","media","left"):
        (LOCAL / folder).mkdir(parents=True, exist_ok=True)
    books = []
    for path in sorted((LOCAL / "data").glob("*.json")):
        print("Checking", path.name)
        books.append(prepare(path))
    if books:
        (LOCAL / "catalog.js").write_text("const studies = "+json.dumps(books,allow_nan=False))
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        (ROOT / "local.html").write_text(html.replace('src="demo.js"', 'src="local/catalog.js"'),encoding="utf-8")
        (ROOT / "story.html").write_bytes((ROOT / "scripts/story.template").read_bytes())
        print("Open local.html to play your studies.")
    else:
        print("Demos checked. Add matching local/data/*.json and local/media/*.mp4 files to build local.html.")
