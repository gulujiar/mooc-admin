---
name: srt-from-audio-script
description: Build, retime and verify SRT subtitles when a speech recording has an exact script. Use when the user asks to 转录音频出字幕, 用文稿校验出SRT, 把演讲词音频做成字幕, 字幕提前/延后若干秒, 字幕出现或消失偏移, set a minimum subtitle duration, or batch-produce SRT files for many wav+txt pairs.
---

# 语音转字幕（文稿对齐）

Produce subtitles whose **timing comes from the audio** and whose **text comes from the script**. Never ship ASR text as the final cue text when a script exists.

## Required outcome

- Exactly one cue per non-empty script line, in script order, text verbatim from the script (internal spaces kept, trailing spaces stripped).
- Every cue start sits on a real speech onset (a detected pause); no cue may start mid-syllable.
- No overlap, minimum inter-cue gap, minimum display duration, and a readable character rate.
- UTF-8 without BOM, CRLF line endings, `HH:MM:SS,mmm --> HH:MM:SS,mmm`.
- A validation run before delivery, with the numbers reported to the user.

## When this applies

Use it when the recording is a faithful read of a written script — TTS narration, a presenter reading a 演讲词, a course narration. The script carries the segmentation (one line = one cue) and the authoritative wording.

Not for free speech without a script, and not when the script and audio are different takes: alignment then reports a low character match, and you report that instead of silently shipping mismatched cues.

## Environment

```powershell
python scripts/setup_env.py --work-dir <workspace>\srt
```

Creates `<workspace>\srt\.venv-srt`, installs sherpa-onnx/numpy/soundfile, downloads and extracts the ~240 MB Paraformer-zh int8 model into `<workspace>\srt\models`. It is plain Python on purpose: no packages of its own, and no PowerShell execution-policy obstacle. Keep the work directory inside the workspace: a Python process may be denied writes inside the user profile even when PowerShell can write there, and model files must not live in the skill directory.

The script prints `PY` and `MODEL`; use those paths for every later command. `ffmpeg` must be on `PATH` for non-16 kHz or non-mono inputs.

## Pipeline

1. **Transcribe** — `srtkit.py transcribe` cuts the waveform at pauses (10 ms frame hop, 70 ms merge gap, long blocks split at the quietest point) and decodes each chunk with Paraformer-zh. Chunk boundaries become the timing anchors. A single long decode degrades badly: on a 2-minute file it returned shuffled, repeated fragments.
2. **Align** — `srtkit.py align` maps the script to the transcript with a character-level sequence alignment, interpolates the few unaligned characters, then cuts one cue per script line. Constraints: grow to `--min-dur`, extend into a following pause by at most `--tail`, keep `--gap` between cues.
3. **Verify** — `srtkit.py verify` parses the SRT, compares every cue with its script line, checks monotonicity/overlap/duration/char-rate, measures how much of each cue window is speech, measures the distance from each cue edge to the nearest real onset/offset, and re-decodes every cue window to compare heard text with cue text.
4. **Deliver** — copy to the destination with PowerShell, then re-read the delivered file.

One shot: `srtkit.py build` does 1+2 and can cache the transcript with `--chunks`.

## Timing knobs

All shifts are global deltas in seconds; **negative means earlier**.

| Flag | Meaning | Typical |
|---|---|---|
| `--start-shift` | move every appearance | `-0.16` to anticipate, `+0.10` to delay |
| `--end-shift` | move every disappearance | independent of start |
| `--floor-dur` | shortest display duration after shifting | `0.60` |
| `--min-dur` | growth applied before shifting | `0.70` |
| `--gap` | minimum silence between cues | `0.06` |
| `--tail` / `--lead-gap` | how far a cue may run into the following pause | `0.30` / `0.05` |

Rules that keep the result usable:

- Requests compose. "字幕往前 0.16 秒" then "出现往后 0.1、消失提前 0.1" means `--start-shift -0.06 --end-shift -0.26` relative to the untimed baseline — recompute from the original alignment instead of stacking edits on a file you already shifted, or say clearly which baseline you used.
- Apply a partial-change request on top of the current file with `srtkit.py retime --srt <file> --start-shift +0.10 --end-shift -0.10`; it rewrites in place and keeps the floor and gap rules.
- When a shift would push a cue below `--floor-dur`, the floor wins; report exactly which cues were kept longer, and offer to merge them into a neighbour instead.
- Trimming both ends (`--start-shift +0.1 --end-shift -0.1`) shortens every cue by 0.2 s. Check the shortest cues afterwards; a two-character cue cannot survive a 0.46 s display.

See `references/timing-knobs.md` for worked arithmetic and a full example session.

## Validation gates

Report all of these; do not deliver on a failed gate without telling the user.

- Character match between script and transcript ≥ 0.90 for a faithful read. Lower means wrong script pairing or missing lines.
- `verify` reports no structural problems: counts equal, text equal, no overlap/negative duration, gaps sane.
- Per-cue re-decode agreement ≥ 0.80 for most cues. Lower scores are usually homophones (`词频`→`持平`, `词云`→`赤运`, `斋月`→`摘月`, `回源`→`回原`); trust the script and say so.
- Spot-check that cue starts land on pauses. Optional visual proof: plot the envelope with cue lines over shaded speech regions.

`references/troubleshooting.md` covers the failure modes seen in practice.

## Files

| File | Purpose |
|---|---|
| `scripts/setup_env.py` | venv + model download/extract (stdlib only) |
| `scripts/srtkit.py` | `transcribe` / `align` / `build` / `retime` / `verify` / `batch` |
| `references/timing-knobs.md` | shift arithmetic, worked example, batch usage |
| `references/troubleshooting.md` | model quirks, sandbox permission workarounds, bad-alignment diagnosis |
