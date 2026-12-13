# Troubleshooting

## The transcript is shuffled, repeated, or mixes lines from later in the file

Symptom: a 2-minute file decodes into fragments out of order (`同一句话一个人说是回源回百个人说就是信号…`), while 10 s slices decode correctly.

Cause: Paraformer's non-autoregressive decode degrades on long single buffers.

Fix: always go through `srtkit.py transcribe` (chunked). If quality is still poor, lower `--merge-gap` to 0.05–0.06 and `--max-len` to 5–6 so chunks are shorter; do not raise them.

## Homophone errors in the transcript

`sherpa-onnx-paraformer-zh-int8-2025-10-07` is exported from `ASLP-lab/WSChuan-ASR` **Paraformer-large-Chuan**, a Sichuan-dialect-tuned checkpoint. Mandarin still transcribes well, but expect confusions observed in practice:

| script | heard |
|---|---|
| 词频 | 持平 / 辞平 |
| 词形 | 行型 / 执行 |
| 停用词 | 听容词 / 形容 |
| 读 | 毒 |
| 图 | 土 |
| 词云 | 赤运 |
| 斋月 | 摘月 |
| 黑五 | 黑雾 |
| 回源 | 回原 / 会员 |
| 核实 | 何时 |
| 语义 | 予翼 / 羽义 |

That is why the text comes from the script and the model only supplies timing. A character match around 0.90–0.95 is normal and healthy; below 0.80 check that you paired the right script (or that the audio is not a different take).

## `Align` reports a low character match

- Wrong pairing (script of another section) → recheck paths.
- Script missing a spoken paragraph → the audio has characters the script does not; the alignment inserts nothing, cues drift late. Compare a few cue windows with `verify` and report the missing text to the owner instead of inventing it.
- Script includes headings that are not spoken → those lines still get a cue and will be squeezed. Ask whether unspoken headings should be dropped.
- Different language/translation → out of scope; this pipeline needs the script to be a faithful transcript.

## Cue boundary lands mid-syllable

`verify` reports `start … is X s off speech onset`. Causes:

- A line boundary inside one continuous utterance (no pause). Expected. Uniform interpolation inside that chunk is the best estimate; a ±0.2 s error is acceptable, or the two lines can be merged.
- `--tail` too large on a fast passage: reduce to 0.20.

## Cues too short after trimming both ends

`--start-shift +0.1 --end-shift -0.1` removes 0.2 s from every cue. The `--floor-dur` (default 0.60 s) holds the shortest ones, and `retime` prints `note: cue N: kept 0.60s minimum`. Tell the user which cues were held and offer either to accept it or to merge that cue into the next line.

## `retime` produces overlaps

It should not: after shifting it pushes any violating start to `previous_end + gap`. If `verify` still reports an overlap, the input SRT had overlapping cues to begin with — run `verify` first on the original file.

## Python cannot write the output file (PermissionError)

Some sandboxes let PowerShell write inside the user profile while Python is denied (`Documents`, `%USERPROFILE%`). Write the SRT into the workspace, then move it with the shell:

```powershell
Copy-Item -LiteralPath C:\work\out\demo.srt -Destination C:\Users\me\Documents\1\2\3\demo.srt -Force
```

This is a permission boundary, not a bug in the skill — do not retry the same Python write.

## Script execution policy blocks `setup_env` (if a `.ps1` was used)

Windows PowerShell 5.1 defaults to `Restricted` in some environments. The setup is a Python script (`setup_env.py`) precisely to avoid that. If you invoke other `.ps1` helpers, use `powershell -NoProfile -ExecutionPolicy Bypass -File ...`.

## `tar.exe` cannot extract the model

`tar.exe` ships without a bzip2 filter (`Can't initialize filter; unable to run program "bzip2 -d"`). `setup_env.py` uses Python's `tarfile`, which handles `.tar.bz2` natively. Do not "fix" this by switching the archive to `.zip`.

## Model files not found

`setup_env.py --skip-model` intentionally leaves `models/` empty. Run it again without `--skip-model`, or pass `--model-dir` pointing at an existing extraction that contains `model.int8.onnx` (or `model.onnx`) plus `tokens.txt`.

## Non-16 kHz or stereo input

`srtkit.py` shells out to `ffmpeg` to produce a 16 kHz mono PCM WAV. Install ffmpeg or convert first; without it the command exits with a clear message.

## Verification re-decode scores ~0.5 for a cue that sounds right

The cue window may start or end mid-word when a line boundary splits a phrase. A 0.5–0.6 score with the same leading and trailing syllables is fine; a score below 0.5 usually means the boundary cut too much — compare with the neighbouring cues before changing timing.
