"""Film v3 voices: a cinematic narrator, a crowd for the roll call and the finale, a French tagline."""
import asyncio
import json
import pathlib
import subprocess

import edge_tts
import imageio_ffmpeg

OUT = pathlib.Path(__file__).parent / "vo3"
OUT.mkdir(exist_ok=True)

NARRATOR = "en-US-AndrewMultilingualNeural"
CROWD = ["en-US-AvaMultilingualNeural", "en-US-BrianMultilingualNeural", "en-US-EmmaMultilingualNeural",
         "fr-FR-RemyMultilingualNeural", "fr-FR-VivienneMultilingualNeural", "en-AU-WilliamMultilingualNeural"]

LINES = [
    ("n01", NARRATOR, "It's eight forty-seven. And you're hungry.", "-6%"),
    ("n02", NARRATOR, "Not a little hungry. Really hungry.", "-4%"),
    ("n03", NARRATOR, "So you search for food near you.", "-2%"),
    ("n04", NARRATOR, "A number that never picks up. A menu nobody updated. A long ride across town.", "+0%"),
    ("n05", NARRATOR, "Cameroon has some of the best food in the world.", "-6%"),
    ("n06", NARRATOR, "So why is it still so hard to order?", "-6%"),
    ("n07", NARRATOR, "Introducing Cophinus.", "-8%"),
    ("n08", NARRATOR, "The whole market. In one basket.", "-6%"),
    ("n09", NARRATOR, "Step inside. Every kitchen in your city. Every dish you love. One place.", "+0%"),
    ("n10", NARRATOR, "Pick your kitchen. Fill your basket.", "+2%"),
    ("n11", NARRATOR, "Then pay your way. Mobile Money. Card. Or cash on delivery.", "+0%"),
    ("n12", NARRATOR, "Follow every step, from the kitchen to your door.", "+0%"),
    ("n13", NARRATOR, "Hot. Fresh. Right on time.", "-4%"),
    ("n14", NARRATOR, "Run a kitchen? Your next thousand customers are already hungry.", "+2%"),
    ("n15", NARRATOR, "Coming to thirteen cities.", "+0%"),
    ("n16", NARRATOR, "Cameroon.", "-10%"),
    ("n17", NARRATOR, "Are you ready?", "-4%"),
    ("n18", "fr-FR-RemyMultilingualNeural", "Cophinus. Le marché dans un panier.", "-4%"),
]
CITIES = ["Douala", "Yaoundé", "Buea", "Limbe", "Kumba", "Bamenda", "Bafoussam", "Kribi", "Edéa", "Bertoua", "Ngaoundéré", "Garoua", "Maroua"]
for i, city in enumerate(CITIES):
    LINES.append((f"c{i:02d}", CROWD[i % 3], f"{city}!", "+14%"))
for j, (voice, text) in enumerate([(CROWD[0], "We're ready!"), (CROWD[1], "We're ready!"), (CROWD[3], "On est prêts!"),
                                    (CROWD[4], "On est prêts!"), (CROWD[2], "We're ready!"), (CROWD[5], "Let's go!")]):
    LINES.append((f"r{j}", voice, text, "+12%"))


async def synth(text, voice, rate, mp3):
    words = []
    comm = edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary")
    with open(mp3, "wb") as f:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                words.append({"t": chunk["offset"] / 1e7, "d": chunk["duration"] / 1e7, "w": chunk["text"]})
    return words


async def make(line_id, voice, text, rate, ffmpeg):
    mp3, wav, meta = OUT / f"{line_id}.mp3", OUT / f"{line_id}.wav", OUT / f"{line_id}.json"
    if meta.exists() and wav.exists():
        cached = json.loads(meta.read_text(encoding="utf-8"))
        if cached["text"] == text and cached["voice"] == voice:
            return cached
    for attempt in range(5):
        try:
            words = await synth(text, voice, rate, mp3)
            break
        except Exception as error:  # the free service drops connections now and then
            print(f"  retry {line_id} ({type(error).__name__})")
            await asyncio.sleep(3 + attempt * 4)
    else:
        raise RuntimeError(f"could not synthesise {line_id}")
    subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", str(mp3), "-ac", "1", "-ar", "48000", str(wav)], check=True)
    dur = (wav.stat().st_size - 44) / 2 / 48000
    end = words[-1]["t"] + words[-1]["d"] if words else dur
    result = {"id": line_id, "voice": voice, "text": text, "dur": round(dur, 3), "end": round(end, 3), "words": words}
    meta.write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")
    return result


async def main():
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    clips = []
    for line in LINES:
        clips.append(await make(*line, ffmpeg))
        c = clips[-1]
        print(f"{c['id']:4s} {c['end']:5.2f}s  {c['text']}")
    (OUT / "clips.json").write_text(json.dumps({"clips": clips}, indent=2, ensure_ascii=False), encoding="utf-8")
    print("narration total:", round(sum(c["end"] for c in clips if c["id"].startswith("n")), 2))


asyncio.run(main())
