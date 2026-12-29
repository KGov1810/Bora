# Implementation Plan: speech (Bora!)

Source spec: `docs/specs/SPEC-speech.md` (approved 2026-12-29). Module map: `docs/specs/CAPABILITY-MAP.md`.
Tasks are tracked in `docs/tasks/done/speech-todo.md`. Status: complete (closed by the owner, 2026-12-29).

## Overview

Add an Oral tab with one round of 8 items per lesson (listen, dictation, repeat aloud), built on the iPhone's voices and speech recognition, with its own progress.

## Architecture Decisions

- **Riskiest part first.** One complete lesson works on the real iPhone before the other 19 lessons get their content.
- **Pure logic apart.** Comparison, session and recognizer are tested without a browser; the browser's speech functions are passed in.
- **No server change.** Oral answers use the existing route under `<lesson-id>-oral`.
- **Hidden until complete.** The Oral tab lists only the lessons that have an `oral` block, so each push leaves a working app.

## Task List

### Phase 1: One lesson end to end
- [x] Task 1: Word comparison
- [x] Task 2: `oral` block format, with the content of one lesson (`a2-past-continuous-episode`)
- [x] Task 3: Oral round logic: items, tries, items left out, score
- [x] Task 4: Recognition wrapper
- [x] Task 5: Oral tab and round screen

### Checkpoint 1: Real iPhone (owner)
- [x] In the installed app, the sound still plays normally after the microphone was used
- [x] The three item types work (the round with the microphone refused is still to confirm)
- [x] Decision to continue, with a natural voice (Task 5b)

### Phase 2: Progress and discovery
- [x] Task 6: Oral progress, owner summary, and "Praticar o oral" on the success screen

### Phase 3: Content
- [x] Task 7: `oral` blocks of units 1 to 3 (9 remaining lessons)
- [x] Task 8: `oral` blocks of units 4 to 7 (10 lessons)
- [x] Task 9: Remove `spikes/` and close the module documents

### Checkpoint 2: Complete
- [x] Checked on the learner's iPhone: natural voice, volume after the microphone, recognition, missed words, **Não posso falar agora**
- [x] Review with the owner: closed with one known limitation (recognition after leaving the app, see the spec)
- [ ] Not confirmed on the iPhone: the text field when the microphone is refused, and keyboard dictation in it

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| iOS lowers or cuts the sound after the microphone was used | High | Checkpoint 1 tests it on one lesson; the microphone is released before any playback |
| The installed app behaves differently from Safari | High | Checkpoint 1 is done in the installed app |
| Recognition rejects sentences she says well | Medium | 80% threshold, three tries, "not recognized" wording; adjusted with her summary |
| Oral answers change the written stats | Medium | Separate lesson id, covered by a test on the existing stats |

## Open Questions

None.
