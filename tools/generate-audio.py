#!/usr/bin/env python3
import argparse
import hashlib
import json
import re
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro
from kokoro_onnx.tokenizer import Tokenizer

ROOT = Path(__file__).resolve().parent.parent
LESSONS = ROOT / "content" / "lessons"
AUDIO = ROOT / "audio"
MANIFEST = AUDIO / "manifest.json"
VOICE = "af_heart"
SPEEDS = {"": 1.0, "-slow": 0.7}
SENTENCE_PAUSE = 0.35
PARAGRAPH_PAUSE = 0.75
BITRATE = "40k"
SENTENCE = re.compile(r'.*?[.!?]+["”]?(?=\s|$)|.+$')
SPOKEN_TEXT = [
    (re.compile(r"\$([\d,]+)"), r"\1 dollars"),
    (re.compile(r"\b20(\d\d)\b"), r"twenty \1"),
]
SPOKEN_SOUNDS = [("lˈɪv dʒˈæz", "lˈaɪv dʒˈæz"), ("ɹᵻkˈæp", "ɹˈiːkæp"), ("ɹᵻsˈaɪf", "ɹɛsˈiːfi")]


def plain(text):
    return re.sub(r"\[\[\s*(.*?)\s*\]\]", r"\1", text)


def lesson_texts(lesson):
    paragraphs = [lesson["text"]["title"], *lesson["text"]["paragraphs"]]
    yield "text", [plain(paragraph) for paragraph in paragraphs]
    for item in lesson.get("oral", []):
        yield item["id"], [item["sentence"]]


def text_hash(paragraphs):
    return hashlib.sha256("\n".join(paragraphs).encode()).hexdigest()[:16]


def to_sounds(tokenizer, sentence):
    for pattern, replacement in SPOKEN_TEXT:
        sentence = pattern.sub(replacement, sentence)
    sounds = tokenizer.phonemize(sentence, "en-us")
    for wrong, right in SPOKEN_SOUNDS:
        sounds = sounds.replace(wrong, right)
    return sounds


def read_aloud(kokoro, tokenizer, paragraphs, speed):
    parts = []
    for index, paragraph in enumerate(paragraphs):
        sentences = [match.strip() for match in SENTENCE.findall(paragraph) if match.strip()]
        for position, sentence in enumerate(sentences):
            samples, rate = kokoro.create(to_sounds(tokenizer, sentence), voice=VOICE, speed=speed, is_phonemes=True)
            parts.append(samples)
            is_last_sentence = position == len(sentences) - 1
            if is_last_sentence and index == len(paragraphs) - 1:
                continue
            pause = PARAGRAPH_PAUSE if is_last_sentence else SENTENCE_PAUSE
            parts.append(np.zeros(int(rate * pause), dtype=samples.dtype))
    return np.concatenate(parts), rate


def save_mp3(samples, rate, target):
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix=".wav") as wav:
        sf.write(wav.name, samples, rate)
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", wav.name, "-ac", "1", "-b:a", BITRATE, str(target)],
            check=True,
        )


def save_manifest(manifest):
    AUDIO.mkdir(exist_ok=True)
    MANIFEST.write_text(json.dumps(dict(sorted(manifest.items())), indent=2) + "\n")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", required=True)
    parser.add_argument("--voices", required=True)
    args = parser.parse_args()

    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    wanted = {}
    for path in sorted(LESSONS.glob("*.json")):
        lesson = json.loads(path.read_text())
        for name, paragraphs in lesson_texts(lesson):
            wanted[f"{lesson['id']}/{name}"] = paragraphs

    for key in set(manifest) - set(wanted):
        for suffix in SPEEDS:
            (AUDIO / f"{key}{suffix}.mp3").unlink(missing_ok=True)
        del manifest[key]

    kokoro = Kokoro(args.model, args.voices)
    tokenizer = Tokenizer()
    for key, paragraphs in wanted.items():
        targets = {suffix: AUDIO / f"{key}{suffix}.mp3" for suffix in SPEEDS}
        current_hash = text_hash(paragraphs)
        if manifest.get(key) == current_hash and all(target.exists() for target in targets.values()):
            continue
        for suffix, target in targets.items():
            samples, rate = read_aloud(kokoro, tokenizer, paragraphs, SPEEDS[suffix])
            save_mp3(samples, rate, target)
        manifest[key] = current_hash
        save_manifest(manifest)
        print(f"Generated {key}", flush=True)
    save_manifest(manifest)


if __name__ == "__main__":
    main()
