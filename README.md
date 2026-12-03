# Pesu (பேசு) — learn spoken Malaysian Tamil, daily

An installable web app (PWA) for learning colloquial **Malaysian** Tamil from scratch, in 10–20 minutes a day.

Live: **https://pesu-tamil.vercel.app**

## What's inside
- **17 speaking units** (329 phrases): A0 Survival → A1 Daily life → A2 Conversation, each ending in a short Malaysia-set dialogue.
- **Script track** (optional, 8 units): vowels, consonants, vowel signs, borrowed letters, then reading words you already know.
- Every phrase has a pronunciation guide and an **example sentence** with its meaning and how it's used.

## How it teaches
- **Spaced repetition (FSRS):** each phrase comes back just before you'd forget it.
- **Active recall:** say it out loud, then check.
- **Phrases first:** whole useful sentences, with notes pointing out patterns.
- **Audio-first + shadowing:** listen, repeat 2–3×, normal and 0.7× speed.
- **Daily pacing:** 6 new phrases (+4 letters) a day. Finished early? "Keep learning today" asks first, then gives another batch.
- **Learned today:** every phrase from today with its sentence, plus a same-day revision quiz that doesn't disturb the review schedule.

## Malaysian Tamil, few loanwords
Native Tamil words are always taught first (*kaasu*, *kadai*, *Bathu Malai*). Malay/English loanwords you'll hear
(*duit*, *kedai*, *Batu Caves*) appear only as "You'll also hear…" notes. Money is counted in **velli** (ringgit).

## Run it locally
```
npm install
npm run dev              # http://localhost:5173
npm test                 # scheduling / streak / session / content tests
npm run check-content    # validates lesson JSON, lists units awaiting native review
npm run build            # production build with offline service worker (dist/)
```

## Adding content
- Speaking unit: add `src/content/units/uN-name.json` (copy an existing unit).
- Script unit: add `src/content/script/sN.json` (cards have `"kind": "letter"`).

Files are picked up automatically, ordered by their `order` field. Set `"reviewed": true` once a native Malaysian Tamil
speaker has checked a unit. For real recordings, put clips in `public/audio/` and set `"audio": "file.mp3"` on a card.

## Deploying & updates
Pushing to the `main` branch of this repository deploys to Vercel automatically.
The installed app on your phone checks for a new version every time it's opened, and updates itself the next time
you're on the home screen (never mid-lesson).

Manual deploy, from this folder:
```
npx.cmd vercel deploy --prod --yes
```

## Audio
Every phrase, example sentence and story line has a recorded clip in `public/audio/` (Microsoft's Malaysian Tamil
neural voices, Kani and Surya). After adding content, run `python scripts/gen_audio.py` (needs `pip install edge-tts`)
to record the new clips. If a clip is missing, the app falls back to the device's Tamil text-to-speech. Android: install "Speech Services by Google" and
download Tamil. Windows: Settings → Time & language → Language → add Tamil (with speech), or use Microsoft Edge.
