"""Generate the voiceover, one clip per line, and record each clip's length."""
import asyncio
import json
import pathlib
import subprocess

import edge_tts
import imageio_ffmpeg

VOICE = "en-NG-AbeoNeural"
RATE = "+6%"
OUT = pathlib.Path(__file__).parent / "vo"
OUT.mkdir(exist_ok=True)

LINES = [
    ("craving", "Hungry? The good food is always on the other side of town."),
    ("struggle", "Traffic. Long queues. And no idea when your food will come."),
    ("turn", "Not any more. Cophinus is coming to Cameroon."),
    ("promise", "The whole market, in one basket."),
    ("market", "Ndolé, achu, soya, grilled fish. From real kitchens, in your own neighbourhood."),
    ("order", "Pick a kitchen. Fill your basket. Place your order in seconds."),
    ("track", "Then watch it move: accepted, cooking, ready, on the way."),
    ("cash", "No card needed. You pay cash when your food arrives."),
    ("kitchens", "Run a kitchen? Sell on Cophinus, and reach the whole city."),
    ("cities", "Douala, Yaoundé, Buea, Limbe, Kumba, Bamenda, Bafoussam, Kribi, Edéa, Bertoua, Ngaoundéré, Garoua and Maroua."),
    ("call", "Cophinus is coming. Are you ready?"),
]


async def main() -> None:
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    durations = {}
    for key, text in LINES:
        mp3 = OUT / f"{key}.mp3"
        wav = OUT / f"{key}.wav"
        await edge_tts.Communicate(text, VOICE, rate=RATE).save(str(mp3))
        subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", str(mp3), "-ac", "1", "-ar", "48000", str(wav)], check=True)
        frames = (wav.stat().st_size - 44) / 2  # 16-bit mono
        durations[key] = round(frames / 48000, 3)
        print(f"{key:9s} {durations[key]:6.2f}s  {text}")
    (OUT / "durations.json").write_text(json.dumps({"voice": VOICE, "lines": LINES, "durations": durations}, indent=2))
    print("total speech:", round(sum(durations.values()), 2), "s")


asyncio.run(main())
