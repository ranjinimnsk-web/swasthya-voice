# Swasthya Voice (demo prototype)

## Run with Docker Compose
In this folder run `docker compose up --build`, then open http://localhost:3000. No key is needed to start.
For cloud voice, copy `.env.example` to `.env`, add your key, and run the command again.

| Variable | Needed? | Meaning |
|---|---|---|
| `SARVAM_API_KEY` | Optional | Cloud voice and speech recognition |
| `SARVAM_SPEAKER` | Optional | Voice name (default `priya`) |
| `PORT` | Optional, without Docker only | Port (default 3000) |

## Run without Docker
1. Install Node.js 18 or newer (nodejs.org).
2. Copy `.env.example` to `.env` and paste your Sarvam AI key after `SARVAM_API_KEY=`.
3. In this folder run `node server.js` (no npm install needed).
4. Open http://localhost:3000 in Chrome, tap **Load fictional demo data**, then **Voice > Test all 5 languages**.

Caregiver demo PIN: `1234`.

Without a key it falls back to the browser's voice and speech recognition. Many devices lack
Indian-language voices (especially Odia), so use a key for real audio.

## Things to say (Tamil)
- "Innaiku enna marundhu saapdanum?" (today's medicines)
- "Saaptten" then "Aama" (record a dose)
- "Marandhuten" (forgot)
- "Thalai vali" (symptom)
- "Doctor appointment eppo?"

## Hands-free and dialects
- Home > **Hands-free: ON**, then say "Hey Swasthya" and a question. Follow-ups within about 8 seconds need no wake word.
  Uses the browser's speech recognition (Chrome/Edge, internet); wake detection is approximate. Tap the mic to interrupt.
- Say "repeat" in your language (for example மறுபடி) to hear the last reply again.
- Voice > **My dialect**: edit or record greeting, repeat and reminder lines. Built-in dialect lines are unverified drafts.

## Offline and health words
- Offline (after opening once online): app loads from cache; large Home buttons replace the mic; data and conversation stay on the device.
- Offline speech needs saved cloud audio (Voice > Save voice for offline), a recording, or an installed device voice; otherwise a beep and on-screen text.
- Say a BP or sugar reading with numbers to record it. Readings and symptoms are never interpreted.
- Kongu has draft wording for most spoken replies (unverified; same computer voice).

## Dialect recordings for everyone
Voice > Recordings: Record, Download, then upload the files to `public/audio/` and rebuild.
Lines without a recording use the computer voice.

## Voice without a key
Order: recording, Sarvam (if a key is set), device voice, then the built-in eSpeak NG voice inside Docker.
The built-in voice is robotic, has no regional accent and needs native listeners to check it.

## Status
| Feature | State |
|---|---|
| Cloud TTS / speech recognition (Sarvam) | Written to Sarvam's docs; NOT tested with a real key |
| Device voice fallback | Depends on the device |
| Audio in each language | Flow tested with a stand-in service only; listen and confirm yourself |
| Understanding speech | Keyword rules, not a conversational AI; limited phrases |
| Dialects | Standard voice; draft wording for some Tamil dialects and Telangana; editable and recordable; unverified |
| Translations | Machine-written; need native-speaker review |
| Prescription OCR | Printed English only (Tesseract, loaded from the internet); user types the fields |
| Verification | Required before scheduling. Demo PIN and typed verifier name are not real authentication |
| Reminders | Only while the app is open and after one tap. Times: 08:00, 13:00, 18:00, 21:00 |
| Caregiver alerts | Stored on this device; manual SMS link. Nothing sent automatically |
| Database / login | Browser storage only; no Firebase/Supabase |
| Android/Flutter app, voice entry of appointments | Not built |
| Offline | App loads from cache; previously generated or saved audio can play |
| Noise suppression | Browser microphone setting, with cloud recognition |

## Safety and privacy
Demo only, not a medical device. Use fictional data. With a key, spoken text and recordings
(which may include health details) are sent to Sarvam. With Docker, port 3000 can be reached from your network;
do not expose it publicly without adding real authentication. Never commit `.env`.
To use it on a phone you need HTTPS hosting, because browsers block the microphone otherwise.
