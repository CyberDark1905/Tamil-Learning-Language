"""Generate Malaysian Tamil audio clips for all lesson content.

Uses Microsoft's neural Malaysian Tamil voices (ta-MY-KaniNeural / ta-MY-SuryaNeural) via the
`edge-tts` package, so audio works on every phone, even without a Tamil voice installed.

    python -m pip install edge-tts
    python scripts/gen_audio.py          # only creates missing clips
    python scripts/gen_audio.py --force  # re-record everything

Clips land in public/audio/:
    <cardId>.mp3              the phrase / letter
    <cardId>-ex.mp3           its example sentence
    <unitId>-story-<n>.mp3    story line n
"""
import asyncio
import json
import sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "audio"
FEMALE, MALE = "ta-MY-KaniNeural", "ta-MY-SuryaNeural"
RATE = "-10%"  # a touch slower for learners
VOWEL_UNITS = {"s1", "s2"}
MALE_SPEAKERS = {
    "raju", "kavin", "arun", "siva", "waiter", "shopkeeper", "ravi", "man", "karthik", "suresh", "doctor", "kumar",
}


def jobs():
    for folder in ("units", "script"):
        for f in sorted((ROOT / "src" / "content" / folder).glob("*.json")):
            unit = json.loads(f.read_text(encoding="utf-8"))
            for c in unit["cards"]:
                text = c["tamilScript"]
                # The voice can't say a lone vowel (it records silence), so vowels are
                # spoken with their example word: "அ, அம்மா".
                if c.get("kind") == "letter" and unit["id"] in VOWEL_UNITS and c.get("example"):
                    text = f"{c['tamilScript']}, {c['example']['tamilScript']}"
                yield f"{c['id']}.mp3", text, FEMALE
                if c.get("example"):
                    yield f"{c['id']}-ex.mp3", c["example"]["tamilScript"], MALE
            for i, line in enumerate((unit.get("story") or {}).get("lines", [])):
                voice = MALE if line["speaker"].split()[-1].lower() in MALE_SPEAKERS else FEMALE
                yield f"{unit['id']}-story-{i}.mp3", line["tamilScript"], voice


async def main(force: bool):
    OUT.mkdir(parents=True, exist_ok=True)
    todo = [j for j in jobs() if force or not (OUT / j[0]).exists()]
    print(f"{len(todo)} clips to record")
    sem = asyncio.Semaphore(6)
    failed = []

    async def one(name, text, voice):
        async with sem:
            for attempt in range(3):
                try:
                    await edge_tts.Communicate(text, voice, rate=RATE).save(str(OUT / name))
                    return
                except Exception as e:  # network hiccup: retry
                    if attempt == 2:
                        failed.append((name, str(e)))
                    await asyncio.sleep(2)

    await asyncio.gather(*(one(*j) for j in todo))
    print(f"done, {len(failed)} failed", *failed, sep="\n")


if __name__ == "__main__":
    asyncio.run(main("--force" in sys.argv))
