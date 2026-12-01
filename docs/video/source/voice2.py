"""Film v2 voices: two friends + a narrator, one clip per line, with word timings for captions."""
import asyncio
import json
import pathlib
import subprocess

import edge_tts
import imageio_ffmpeg

OUT = pathlib.Path(__file__).parent / "vo2"
OUT.mkdir(exist_ok=True)

VOICES = {
    "brenda": "en-US-AvaMultilingualNeural",     # expressive
    "kevin": "en-US-BrianMultilingualNeural",    # casual
    "narrator": "en-US-AndrewMultilingualNeural",  # warm, authentic
}

# (id, speaker, text, rate)
LINES = [
    ("b1", "brenda", "Kevin. I'm starving.", "+0%"),
    ("k1", "kevin", "Same. Ndolé from Mama Rose?", "+0%"),
    ("b2", "brenda", "In Akwa? At this hour? With this traffic?", "+4%"),
    ("k2", "kevin", "Hmm... so we just sleep hungry.", "-4%"),
    ("n1", "narrator", "Not anymore.", "-6%"),
    ("n2", "narrator", "This is Cophinus. The whole market, in one basket.", "+0%"),
    ("n3", "narrator", "Every good kitchen near you, right on your phone. Tap what you want. Place your order. Done.", "+6%"),
    ("n4", "narrator", "Then watch it move. Accepted. Cooking. On the way.", "+4%"),
    ("b3", "brenda", "Kevin! It's here!", "+8%"),
    ("n5", "narrator", "No card needed. You pay cash when it lands.", "+4%"),
    ("n6", "narrator", "And if you cook? Your kitchen is about to get very, very busy.", "+6%"),
]
CITIES = ["Douala", "Yaoundé", "Buea", "Limbe", "Kumba", "Bamenda", "Bafoussam", "Kribi", "Edéa", "Bertoua", "Ngaoundéré", "Garoua", "Maroua"]
for i, city in enumerate(CITIES):
    LINES.append((f"c{i:02d}", "brenda" if i % 2 == 0 else "kevin", f"{city}!", "+12%"))
LINES += [
    ("n7", "narrator", "Cophinus is coming. Cameroon, are you ready?", "+2%"),
    ("r1", "brenda", "We're ready!", "+10%"),
    ("r2", "kevin", "On est prêts!", "+10%"),
]


async def make(line_id, speaker, text, rate, ffmpeg):
    mp3, wav = OUT / f"{line_id}.mp3", OUT / f"{line_id}.wav"
    words = []
    comm = edge_tts.Communicate(text, VOICES[speaker], rate=rate, boundary="WordBoundary")
    with open(mp3, "wb") as f:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                words.append({"t": chunk["offset"] / 1e7, "d": chunk["duration"] / 1e7, "w": chunk["text"]})
    subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", str(mp3), "-ac", "1", "-ar", "48000", str(wav)], check=True)
    dur = (wav.stat().st_size - 44) / 2 / 48000
    return {"id": line_id, "speaker": speaker, "text": text, "dur": round(dur, 3), "words": words}


async def main():
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    clips = []
    for line in LINES:
        clips.append(await make(*line, ffmpeg))
        c = clips[-1]
        print(f"{c['id']:4s} {c['speaker']:8s} {c['dur']:5.2f}s  {c['text']}")
    (OUT / "clips.json").write_text(json.dumps({"voices": VOICES, "clips": clips}, indent=2, ensure_ascii=False), encoding="utf-8")
    print("total:", round(sum(c["dur"] for c in clips), 2))


asyncio.run(main())
