# Tasks: speech (Bora!)

Plan: `docs/tasks/done/speech-plan.md`. Every task ends with `node --test` passing.

- [x] **Task 1: Word comparison**
  - Acceptance: case, punctuation, contractions and numbers are equal as specified; a missing, extra or repeated word does not shift the others; the ratio of recognized words is returned.
  - Verify: `tests/speech-compare.test.js`
  - Files: `js/speech/compare.js`, `js/exercises/typo.js`

- [x] **Task 2: `oral` block format and first lesson**
  - Acceptance: the validator checks ids, types, options and sentence length, and accepts lessons without the block; the past continuous lesson has 3 `listen`, 2 `dictation` and 3 `repeat`.
  - Verify: `tests/content-validate.test.js`, `tests/content-files.test.js`
  - Files: `js/content/validate.js`, `content/lessons/a2-past-continuous-episode.json`, `docs/specs/SPEC-content-format.md`

- [x] **Task 3: Oral round logic**
  - Acceptance: three tries at most, the best one counts; items left out are neither saved nor scored; mistakes can be redone.
  - Verify: `tests/speech-oral-session.test.js`
  - Files: `js/speech/oral-session.js`

- [x] **Task 4: Recognition wrapper**
  - Acceptance: result, silence, refusal, network error, 10-second limit and stop each give one clear outcome; the microphone is always released.
  - Verify: `tests/speech-recognizer.test.js` with a fake recognition API
  - Files: `js/speech/recognizer.js`

- [x] **Task 5: Oral tab and round screen**
  - Acceptance: five tabs fit at 320 px; the three item types work in both themes; **Não posso falar agora** and the keyboard fallback work; leaving the screen stops sound and microphone; answers are saved under `<lesson-id>-oral`.
  - Verify: headless browser round with fake speech functions, then Checkpoint 1
  - Files: `index.html`, `js/app.js`, `js/views/speaking.js`, `js/views/speaking-session.js`, `css/speaking.css`, `locales/pt-BR.json`, `sw.js`

- [x] **Checkpoint 1: owner check on the real iPhone** (2026-12-29: volume after the microphone, recognition and missed words are right; asked for a natural voice, faster validation and a slower "Mais devagar")

- [x] **Task 5b: Natural voice**
  - Acceptance: lesson texts and oral sentences play audio files made with Kokoro; the iPhone voice is the fallback; a test fails when a text changes without its audio.
  - Verify: `tests/speech-player.test.js`, `tests/content-files.test.js`
  - Files: `tools/generate-audio.py`, `audio/`, `js/speech/player.js`, `js/speech/read-aloud.js`, `sw.js`

- [x] **Task 6: Oral progress and discovery**
  - Acceptance: best oral score per lesson in the Oral tab; "Oral: n de 20" in Progresso; "Oral practice" section in the owner summary; written stats unchanged; **Praticar o oral** below **Próxima lição**.
  - Verify: `tests/progress-summary.test.js`, headless browser check
  - Files: `js/progress/summary.js`, `js/views/progress.js`, `js/views/speaking.js`, `js/views/exercise-session.js`

- [x] **Task 7: Content of units 1 to 3**
  - Acceptance: 9 more lessons have a valid block; no names in `dictation` and `repeat`.
  - Verify: `tests/content-files.test.js`
  - Files: `content/lessons/`

- [x] **Task 8: Content of units 4 to 7**
  - Acceptance: all 20 lessons have a block, and a test requires it.
  - Verify: `tests/content-files.test.js`
  - Files: `content/lessons/`

- [x] **Task 9: Close the module**
  - Acceptance: `spikes/` removed; plan and todo archived in `docs/tasks/done/`; capability map updated.
  - Verify: `node --test`, no remaining reference to `spikes/` in the app
  - Files: `spikes/`, `docs/`

- [x] **Checkpoint 2: learner check on the real iPhone** (see the plan for what was checked)
