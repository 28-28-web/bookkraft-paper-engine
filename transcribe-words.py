"""transcribe-words.py - word timings for the narration clips, for splice-outro.mjs.

faster-whisper, on the CPU. The model (base.en, ~145 MB) downloads once from Hugging Face
on first use; after that it runs offline. One model load for every file given.

The audio is decoded by ffmpeg (already needed by splice-outro.mjs), not by PyAV:
faster-whisper 1.2.1 calls PyAV with an argument PyAV 19 no longer takes, and a
16 kHz mono float array is all the model wants anyway.

    pip install --user faster-whisper
    python transcribe-words.py audio-old/B1.mp3 audio-old/B2.mp3 ...   -> JSON on stdout
"""
import json
import subprocess
import sys

import numpy as np
from faster_whisper import WhisperModel


def samples(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", "16000", "-"],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


model = WhisperModel("base.en", device="cpu", compute_type="int8")
out = {}
for f in sys.argv[1:]:
    segments, _ = model.transcribe(samples(f), language="en", word_timestamps=True, beam_size=5)
    out[f] = [{"w": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)}
              for s in segments for w in s.words]
print(json.dumps(out))
