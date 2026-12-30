# Spec: speech

Module from `CAPABILITY-MAP.md`. Status: **approved 2026-12-29, built 2026-12-29**.

## Objective

Let the learner train her ear and her voice with the sentences of the lessons she has read, for free, with natural audio files and the speech recognition of her iPhone. This version trains listening and pronouncing known sentences; free conversation is out of scope.

### User stories

- In a new tab, **Oral**, I see the lessons of the path and start the oral practice of any of them.
- I hear a sentence without seeing it and choose what it means.
- I hear a sentence and write it.
- I read and hear a sentence, say it aloud, and see which words the iPhone recognized.
- I can replay any sentence as often as I want, at normal or slow speed.
- When I cannot speak (on a bus, at night), I tap **Não posso falar agora** and the speaking exercises are left out, without counting as mistakes.
- In **Progresso**, my oral practice has its own numbers. It never changes my practiced lessons.

## Decisions (2026-12-29)

| Topic | Decision |
|---|---|
| Activities | Listen and understand, dictation, repeat aloud |
| Place | A fifth tab, **Oral**, route `#/speaking` and `#/speaking/<lesson-id>` |
| Progress | Tracked separately; a lesson is still "praticada" from its written exercises only |
| Discovery | Once a lesson is passed, the success screen of the written exercises also offers **Praticar o oral**, as a secondary button below **Próxima lição** |
| Voice | Audio files made in advance with Kokoro (open model, voice `af_heart`), at normal and slow speed, for the lesson texts and the oral sentences. The iPhone's own voice is the fallback, for example offline |
| Speaking threshold | 80% of the words recognized, to adjust with her first summary |
| Build order | Before `ai-correction`: this module needs neither the AI nor any paid service |

## The oral round

One round per lesson: **8 items, about 5 minutes**, from easiest to hardest.

| Type | Count | She sees | She does | Right when |
|---|---|---|---|---|
| `listen` | 3 | **Ouvir**, **Devagar**, three pt-BR options (shuffled) | Taps what she understood | The option is the right one |
| `dictation` | 2 | **Ouvir**, **Devagar**, a text field | Types the sentence | Every word is right (rules below) |
| `repeat` | 3 | The English sentence, **Ouvir**, **Devagar**, **Falar** | Says the sentence | At least 80% of the words are recognized |

After each answer, the panel shows the English sentence, its pt-BR translation and, for `dictation` and `repeat`, the sentence word by word: recognized words and missed words differ by a mark and not only by color.

The round ends with a score, **Refazer os erros**, and **Voltar para o Oral**.

### Comparing words

Used by `dictation` and `repeat`, on both the expected and the received sentence:

1. lower case, no punctuation, straight apostrophes, single spaces;
2. contractions and full forms are equal ("I'm" and "I am", "didn't" and "did not");
3. numbers in digits and in words are equal ("23" and "twenty-three");
4. words are aligned in order, so that one missing word does not make the following ones wrong.

In `dictation`, a single slipped key in a word is accepted, with the rules of `js/exercises/typo.js`.

### Speaking

- **Falar** starts the recognition and becomes **Parar**. It stops by itself after a silence, or after 10 seconds.
- She has **up to three tries** per sentence. The best one counts, and **Continuar** is available from the first try.
- The app never says that her pronunciation is wrong. It says which words **were not recognized**, because recognition also fails with noise, and sometimes guesses a word from its context.
- Nothing heard, or an interrupted recognition (`no-speech`, `aborted`), does not use up a try.
- Microphone refused, or recognition unavailable: the item offers a text field to use with the dictation key of the iPhone keyboard.
- iOS sometimes stops sending speech to the app, for example after leaving it and coming back (WebKit bug 321436, open, seen on iOS 26.6 to 27.3). After leaving the app or a silent try, the app plays an almost silent word before listening, and it lets the recognition end by itself instead of cutting it. After two failures in a row, it offers the text field and advises to close and reopen the app.
- No network during recognition: a message says so, and the item can be left out.

### Leaving items out

**Não posso falar agora**, shown until the first try of a sentence, removes the `repeat` items for the rest of the round. Items left out are not saved, and the score covers only the answered items.

## Content

A new optional block in each lesson file:

```json
"oral": [
  {
    "id": "o1",
    "type": "listen",
    "sentence": "She never eats breakfast at home.",
    "translation": "Ela nunca toma café da manhã em casa.",
    "options": ["Ela nunca toma café da manhã em casa.", "Ela sempre toma café da manhã em casa.", "Ela nunca janta em casa."],
    "answer": 0
  },
  { "id": "o4", "type": "dictation", "sentence": "The shop is usually quiet.", "translation": "A cafeteria geralmente fica tranquila." },
  { "id": "o6", "type": "repeat", "sentence": "She always walks to work.", "translation": "Ela sempre vai a pé para o trabalho." }
]
```

- Sentences come from the lesson, or reuse its words and grammar. 3 to 12 words.
- `repeat` and `dictation` avoid names of people and brands, which recognition spells unpredictably.
- `listen` options differ by one detail (tense, negation, number, person), so that she has to listen closely.
- Priority to her weak points: past continuous (hearing *was* and *were*), negatives, word order.
- The block is optional for the validator, so lessons cached on the iPhone still open. A test requires it in every lesson of the path, with exactly 3 `listen`, 2 `dictation` and 3 `repeat`, except in the review lessons (`a2-review-…`), where it is optional.

All 20 lessons get their block in this module: 160 items.

## Progress

- Answers use the existing queue and server route. They are saved under the lesson id **`<lesson-id>-oral`**, with the exercise ids `o1` to `o8`. No change to the Worker or the database, and the written stats ignore them.
- `response` is the option, the typed text or the recognized text (200 characters at most).
- **Oral done:** a full round (8 items) with at least 75% right (6 of 8). A round with items left out, or a **Refazer os erros** round, does not count.
- **Progresso** gets one line, "Oral: 4 de 20", and the best score per lesson in the Oral tab. **Para revisar** stays for written exercises.
- **Copiar resumo** gets a section "Oral practice": best score per lesson and the most missed sentences, with what was recognized.

## Privacy

- The app never records, stores or sends her voice. Only the recognized text is saved on the Bora! server.
- To recognize speech, iOS may send the audio to Apple, as with keyboard dictation. A short note says so before the first use of the microphone.

## Tech Stack

As the rest of the app: vanilla ES modules, no dependency, no build step. Browser features: `speechSynthesis` and `webkitSpeechRecognition` (`lang = 'en-US'`), both checked on her iPhone in `docs/spikes/speech-results.md`.

## Commands

```
Tests: node --test
Audio: python3 tools/generate-audio.py --model kokoro-v1.0.onnx --voices voices-v1.0.bin
       (needs ffmpeg, pip packages kokoro-onnx and soundfile, and the two model files
       from github.com/thewh1teagle/kokoro-onnx, release model-files-v1.0)
Local server: python3 -m http.server 8000
```

## Project Structure

```
js/speech/voices.js           → existing voice choice, unchanged
js/speech/player.js           → plays the audio file, or the iPhone voice as a fallback (unit-tested)
js/speech/read-aloud.js       → "Ouvir" and "Mais devagar" buttons
tools/generate-audio.py       → makes the missing or outdated files of audio/ (run by Claude, never by the app)
audio/<lesson-id>/            → text.mp3, text-slow.mp3, o1.mp3, o1-slow.mp3…
js/speech/recognizer.js       → recognition wrapper: start, stop, timeout, errors (API injected, unit-tested)
js/speech/compare.js          → word comparison (pure, unit-tested)
js/speech/oral-session.js     → items, tries, items left out, score (pure, unit-tested)
js/views/speaking.js          → Oral tab: list of lessons with best oral score
js/views/speaking-session.js  → one round
js/content/validate.js        → rules of the "oral" block
js/progress/summary.js        → oral numbers, separate from written ones
css/speaking.css
content/lessons/*.json        → "oral" block
```

The test page of `spikes/` was removed at the end of the module; `docs/spikes/speech-results.md` stays.

## Code Style

English names, no new comments, pure logic outside the views, texts in `locales/pt-BR.json`:

```js
export function compareSentences(expected, received) {
  const words = splitWords(expected);
  const matched = alignWords(words, splitWords(received));
  return { words: words.map((word, index) => ({ word, matched: matched.has(index) })), ratio: matched.size / words.length };
}
```

## Testing Strategy

- **Unit tests:** comparison (case, contractions, numbers, missing, extra and repeated words); recognizer with a fake API (result, silence, refusal, network, timeout, stop); session (tries, items left out, score); content block; `-oral` answers never change the written stats.
- **Headless browser check (Claude):** a full round with fake speech functions, both themes, five tabs at 320 and 390 px.
- **Real iPhone (owner and learner), in the installed app:** sound after the microphone was used, permission prompt, three tries, refusal of the microphone, noisy room. No automated test can replace this.

## Risks

| Risk | Answer |
|---|---|
| iOS lowers or cuts the sound after the microphone was used | Never speak and listen at once; release the microphone before **Ouvir**. Checked on the iPhone at the first checkpoint, before writing the 160 items |
| Recognition changes or breaks with an iOS update | Keyboard dictation fallback |
| Recognition corrects her silently, or misses a word she said well | "Not recognized" wording, 80% threshold, three tries |
| Five tabs feel tight on a small screen | Short labels; checked at 320 px |

## Known limitation

On her iPhone (iOS 26.6.1), recognition can stay deaf after she leaves the app and comes back, even with the almost silent word. She closes and reopens the app, or dictates with the keyboard in the text field shown after two failures. Transcribing her voice on the server (Whisper on Cloudflare) was proposed and refused by the owner on 2026-12-29: her voice must not leave the iPhone through Bora!. To check again after an iOS update.

## Boundaries

- **Always:** start sound and microphone from a tap only; stop both when leaving the screen; keep every screen usable without the microphone.
- **Ask first:** any change to the Worker, the database or the "praticada" rule; any paid voice service.
- **Never:** record or upload audio; say that a pronunciation is wrong; turn the microphone on by itself.

## Success Criteria

1. On her iPhone, in the installed app, she finishes a round with the three types of items.
2. With the microphone refused, she still finishes the round.
3. A round without speaking never adds a mistake.
4. Her 13 practiced lessons are unchanged after an oral round, and the owner summary shows the oral results separately.
5. All 20 lessons have a valid `oral` block and up-to-date audio (checked by a test from `audio/manifest.json`), and `node --test` passes.

## Out of scope

- Free conversation and open spoken answers (to consider after `ai-correction`).
- A pronunciation score per sound, recording and replaying her own voice.
- British or other accents.

## Open Questions

None.
