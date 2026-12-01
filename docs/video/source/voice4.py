"""v4 voice lines, one clip per scene beat (built-in neural voices via edge-tts)."""
import asyncio
import json
import pathlib
import subprocess

import edge_tts
import imageio_ffmpeg

OUT = pathlib.Path(__file__).parent / "vo4"
OUT.mkdir(exist_ok=True)
EN = "en-US-AndrewMultilingualNeural"
FR = "fr-FR-RemyMultilingualNeural"
CROWD = ["en-US-AvaMultilingualNeural", "en-US-BrianMultilingualNeural", "en-US-EmmaMultilingualNeural",
         "fr-FR-RemyMultilingualNeural", "fr-FR-VivienneMultilingualNeural", "en-AU-WilliamMultilingualNeural"]

# (id, voice, text, rate, start second on the v4 beat map)
LINES = [
    ("v01", EN, "Everyone in Douala knows this feeling.", "-6%", 0.5),
    ("v02", EN, "No restaurant online.", "+2%", 4.85),
    ("v03", EN, "Calls nobody answers.", "+2%", 6.0),
    ("v04", EN, "A long ride across town.", "+2%", 7.15),
    ("v05", EN, "What if the whole market... came to you?", "-4%", 10.45),
    ("v06", EN, "This is Cophinus.", "-8%", 12.55),
    ("v07", EN, "Your city's kitchens, on your phone.", "+4%", 15.3),
    ("v08", EN, "Find your kitchen.", "+0%", 16.75),
    ("v09", EN, "Tap your dish.", "+0%", 18.75),
    ("v10", EN, "Done.", "+0%", 20.75),
    ("v11", EN, "Pay with MTN Mobile Money.", "+0%", 22.75),
    ("v12", EN, "Or your card.", "+0%", 26.45),
    ("v13", EN, "Or cash at your door.", "+0%", 30.05),
    ("v14", EN, "Then watch your food ride in. Live.", "-2%", 33.6),
    ("v15", FR, "Bon appétit !", "+0%", 39.45),
    ("v16", EN, "No calling.", "+0%", 41.05),
    ("v17", EN, "No waiting.", "+0%", 42.5),
    ("v18", EN, "No hungry nights.", "+0%", 43.95),
    ("v19", EN, "Thirteen cities. One basket.", "-2%", 46.0),
    ("v20", EN, "Cameroon...", "-14%", 50.5),
    ("v21", EN, "are you ready?", "-4%", 51.75),
    ("v22", FR, "Cophinus. Le marché dans un panier. Bientôt chez vous !", "+0%", 55.2),
]
for j, (voice, text, off) in enumerate([(CROWD[0], "We're ready!", 0.0), (CROWD[1], "We're ready!", 0.06), (CROWD[3], "On est prêts !", 0.12),
                                        (CROWD[4], "On est prêts !", 0.2), (CROWD[2], "Let's go!", 0.32), (CROWD[5], "We're ready!", 0.45)]):
    LINES.append((f"r{j}", voice, text, "+12%", 53.0 + off))


async def synth(text, voice, rate, mp3):
    comm = edge_tts.Communicate(text, voice, rate=rate)
    with open(mp3, "wb") as f:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])


async def main():
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    meta = []
    for lid, voice, text, rate, start in LINES:
        mp3, wav = OUT / f"{lid}.mp3", OUT / f"{lid}.wav"
        if not wav.exists():
            for attempt in range(5):
                try:
                    await synth(text, voice, rate, mp3)
                    break
                except Exception as error:
                    print("  retry", lid, type(error).__name__)
                    await asyncio.sleep(3 + attempt * 4)
            else:
                raise RuntimeError(lid)
            subprocess.run([ff, "-y", "-loglevel", "error", "-i", str(mp3), "-ac", "1", "-ar", "48000", str(wav)], check=True)
        dur = (wav.stat().st_size - 44) / 2 / 48000
        meta.append({"id": lid, "text": text, "start": start, "dur": round(dur, 2)})
        print(f"{lid} @{start:5.2f}  {dur:4.2f}s  {text}")
    (OUT / "lines.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    # overlap check: a narrator line must end before the next one starts
    nar = [m for m in meta if m["id"].startswith("v")]
    for a, b in zip(nar, nar[1:]):
        if a["start"] + a["dur"] - 0.25 > b["start"]:
            print(f"OVERLAP {a['id']} ends {a['start'] + a['dur']:.2f} > {b['id']} starts {b['start']:.2f}")


asyncio.run(main())
