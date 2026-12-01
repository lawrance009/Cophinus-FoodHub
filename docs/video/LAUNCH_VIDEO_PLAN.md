# Cophinus Launch Video: Plan

Status: plan, ready for script sign-off. Prepared 2026-11-30.

## The brief in one line

A 60-second motion-graphic film, with a voiceover, that tells people in Cameroon
**Cophinus is coming**, what problem it solves, and how ordering and tracking work.

## Who it is for and where it plays

| Version | Shape | Where | Length |
|---|---|---|---|
| Hero film | 16:9, 1920×1080 | YouTube, website homepage, Facebook | 60 s |
| Social cut | 9:16, 1080×1920 | WhatsApp Status, TikTok, Instagram Reels | 30 s |
| Teaser | 1:1 and 9:16 | "Coming soon" posts before launch | 10–15 s |

WhatsApp Status matters most in Cameroon, so the 9:16 cut is designed first-class, not cropped
from the 16:9.

## Story (problem → promise → how → call)

1. **The problem.** You're hungry and the good food is across town. Traffic, the market
   run, calls that don't connect, not knowing when food will come.
2. **The promise.** Cophinus: the whole market, in one basket. The kitchens of your own
   neighbourhood, one tap away.
3. **How it works.** Choose a kitchen → fill your basket → place the order → watch it move
   from the kitchen to you → pay cash when it arrives.
4. **For kitchens.** Restaurants can sell on Cophinus too.
5. **Call to action.** Cophinus is coming to Cameroon. Are you ready?

## Voiceover script, hero film (about 140 words, 60 s at a calm pace)

> **[0:00]** Hungry? The good food is always on the other side of town.
>
> **[0:05]** Traffic. Long queues. Calls that don't go through. And you still don't know when your food will come.
>
> **[0:12]** Not any more. Cophinus is coming to Cameroon.
>
> **[0:16]** The whole market, in one basket.
>
> **[0:20]** Ndolé, achu, soya, grilled fish: from real kitchens in your own neighbourhood.
>
> **[0:26]** Pick a kitchen. Fill your basket. Place your order in seconds.
>
> **[0:32]** Then watch it move: accepted, cooking, ready, on the way.
>
> **[0:39]** No card needed. You pay cash when your food arrives.
>
> **[0:44]** Run a kitchen? Sell on Cophinus and reach the whole city.
>
> **[0:50]** Douala. Yaoundé. Buea. Bamenda. And more.
>
> **[0:54]** Cophinus is coming. Are you ready?

French version: same structure, recorded separately (not dubbed over the English timing).
Translation to be done by a native speaker, not machine-translated.

## Storyboard

Every scene uses the brand's own visual language from the website so the film and the product
feel like one thing: forest green, basket orange, the woven pattern, the "drop" motion.

| Time | Scene | Picture | On-screen text |
|---|---|---|---|
| 0:00–0:05 | **The craving** | Dark forest screen. A single steaming plate appears, then slides away across a city map that stretches out of reach. | none |
| 0:05–0:12 | **The struggle** | Quick cuts drawn as flat illustrations: a jammed road, a phone ringing out, a clock spinning. Colours desaturate. | none |
| 0:12–0:16 | **The turn** | Everything stops. Basket-orange and green strips sweep in and **weave** across the screen (the same weave as the site's opening). | none |
| 0:16–0:20 | **The promise** | The basket mark drops into the centre with a bounce; the name drops in letter by letter. | *Cophinus*, then *The market in one basket* |
| 0:20–0:26 | **The market** | Real dish photos (ndolé, achu, soya, fish) fall from above and land in the basket, which wobbles each time. | none |
| 0:26–0:32 | **Ordering** | A phone in a hand. Screen recording of the real app: tap a kitchen, add a dish (fly-to-basket), place the order. | none |
| 0:32–0:39 | **Tracking** | The real order tracker: the progress line fills step by step: *Accepted → Cooking → Ready → On the way*. | Status words only, as the app shows them |
| 0:39–0:44 | **Cash on arrival** | A rider hands over the bag; cash changes hands; a check mark draws. | *Pay cash on arrival* |
| 0:44–0:50 | **Kitchens** | The vendor order board: tickets glide from New to Cooking to Ready. | *Sell on Cophinus* |
| 0:50–0:54 | **Cities** | The map from scene 1 returns, now lit: city names pop in one after another. | City names |
| 0:54–1:00 | **The call** | Strips weave closed into the basket, logo holds. | *Coming soon to Cameroon*, then the web address (TBC) |

**Honesty rules for the film.** The app does not use live GPS, so the tracking scene shows the
status line, not a moving dot on a map. Prices and dishes shown must be ones that exist on the
platform at launch.

## Sound

- **Music:** a modern Afro-pop / makossa-inspired bed, starting sparse (scene 1–2) and opening
  up at "Not any more" (0:12). License a track from a royalty-free library or commission a
  local producer; never use an unlicensed commercial song.
- **Sound design:** a soft *whoosh* for the weave, a wooden *tok* each time a dish lands in the
  basket, a light *ding* on each tracking step.
- **Voice:** a warm, confident Cameroonian voice. Two options:
  1. A local voice actor (best quality, natural accent, needed for the French version too).
  2. A licensed AI text-to-speech voice for drafts and the animatic only, replaced by a
     human voice for the final.

## How we make it

1. **Script sign-off.** Client approves the VO script above (English first).
2. **Animatic (1–2 days).** Rough timing with a scratch voice and storyboard frames, to lock pacing.
3. **Screen captures.** Record the real app (desktop and phone sizes) after Sprint R3 is
   signed off, using clean demo data, so what the film shows is what users get.
4. **Animation.** Build in **Remotion** (React-based video) so we can reuse the site's exact
   colours, fonts, weave and drop animations as code, then render the 16:9 and 9:16 versions
   from the same project. After Effects is the alternative if the client's team prefers it.
5. **Voice recording**, then music and sound mix.
6. **Review rounds:** two rounds of changes, then final render plus captions (burned-in for
   WhatsApp/TikTok, .srt for YouTube).

## What I need from you

- Approve or edit the script.
- Confirm the launch cities to name and the website/short link to show at the end.
- Choose the voice route (voice actor vs AI draft first) and whether we do French at launch.
- Any brand rules from the client about music or voice.

---

## Mock-up v1 (made 2026-11-30)

File: `docs/video/cophinus-launch-mockup.mp4` (1920×1080, 30 fps, 60 s, H.264 + AAC).

**Voice:** Microsoft neural voice `en-NG-AbeoNeural` (Nigerian English, male, the closest
West African accent available), generated with `edge-tts`. Fine for a mock-up only; the final
film needs a licensed voice or a Cameroonian voice actor.

**Music and sound effects:** synthesised in code (a 108 bpm makossa-style groove: kick,
shaker, plucked guitar, bass; plus whoosh, wood "tok", dings). Nothing licensed or downloaded.

**Final mock-up voiceover** (tightened from the draft above to fit 60 s and to name every
city the site lists):

1. Hungry? The good food is always on the other side of town.
2. Traffic. Long queues. And no idea when your food will come.
3. Not any more. Cophinus is coming to Cameroon.
4. The whole market, in one basket.
5. Ndolé, achu, soya, grilled fish. From real kitchens, in your own neighbourhood.
6. Pick a kitchen. Fill your basket. Place your order in seconds.
7. Then watch it move: accepted, cooking, ready, on the way.
8. No card needed. You pay cash when your food arrives.
9. Run a kitchen? Sell on Cophinus, and reach the whole city.
10. Douala, Yaoundé, Buea, Limbe, Kumba, Bamenda, Bafoussam, Kribi, Edéa, Bertoua,
    Ngaoundéré, Garoua and Maroua.
11. Cophinus is coming. Are you ready?

**How it is made:** `docs/video/source/voice.py` generates the voice clips and times them;
`docs/video/source/render.py` draws every frame from the brand palette, fonts and images,
lays the scenes to the voice timing, mixes the audio (music ducks under the voice), and
encodes with ffmpeg. Edit a line in `voice.py`, run both scripts again, and the scenes re-time
themselves.

**Known mock-up limits:** UI screens in the film are drawn reconstructions of the app, not
screen recordings. "Soya" is spoken but no soya skewers appear, because only one food
photo exists in the project. The AI voice may stress "Ndolé" and "Ngaoundéré" imperfectly.
