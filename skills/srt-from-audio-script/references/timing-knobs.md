# Timing knobs and worked arithmetic

## Baseline

`srtkit.py build` produces the **baseline** layout:

- cue start = the speech onset of the line's first character,
- cue end = the speech offset of the line's last character, extended into the following pause by at most `--tail` (0.30 s), never closer than `--lead-gap` (0.05 s) to the next cue,
- short cues grown to `--min-dur` (0.70 s) where the next cue leaves room.

Record that baseline once. Every later request is a delta against it, or a delta against the delivered file — but be explicit about which, because deltas are not idempotent.

## Formula

```
new_start = old_start + start_shift
new_end   = old_end   + end_shift
```

Negative = earlier. After shifting:

1. `end - start < floor_dur` → `end = start + floor_dur`, capped at `next_start - 0.02`.
2. `start < previous_end + gap` → `start = previous_end + gap`.

Both repairs are reported by `retime` as notes.

## Worked example (a real session)

Baseline from `build` on a 2:00 narration:

| step | request | command flags | first cue | last cue |
|---|---|---|---|---|
| 0 | baseline | — | `03,230 → 04,260` | `1:56,530 → 1:57,560` |
| 1 | 字幕往前 0.16 秒 | `--start-shift -0.16 --end-shift -0.16` | `03,070 → 04,100` | `1:56,370 → 1:57,400` |
| 2 | 出现往后 0.1 s，消失提前 0.1 s | `--start-shift -0.06 --end-shift -0.26` | `03,170 → 04,000` | `1:56,470 → 1:57,300` |
| 3 | 消失再往后 0.06 s | `--start-shift -0.06 --end-shift -0.20` | `03,170 → 04,060` | `1:56,470 → 1:57,360` |

Step 2 is the sum of step 1 and the new request, not a new baseline: `-0.16 + 0.10 = -0.06` for starts, `-0.16 - 0.10 = -0.26` for ends.

Note how step 2 shortens every cue by 0.20 s. A baseline 0.66 s cue (`分词`, two characters) would drop to 0.46 s; `--floor-dur 0.60` keeps it at 0.60 s and the run lists it:

```
note: cue 14: kept 0.60s minimum
```

Always surface those notes — the user may prefer to merge that cue into its neighbour instead of holding it longer than the speech.

## Editing an already delivered file

```powershell
& $PY scripts/srtkit.py retime --srt out\demo.srt --start-shift +0.10 --end-shift -0.10
```

- Writes in place unless `--out` is given.
- Re-reads the SRT, so it works without the transcript or the model.
- Keeps text, cue count and ordering; only timecodes move.
- Prints the minimum duration and minimum gap after the edit, which is the fastest sanity check.

Typical deltas people ask for: appear 0.1–0.2 s early (viewers start reading before the syllable lands), disappear 0.1–0.3 s early (avoid trailing over silence), or the reverse for a "beat" after speech. Stay between −0.5 s and +0.3 s; beyond that, re-align instead of shifting.

## Batch

```powershell
& $PY scripts/srtkit.py batch --input-dir C:\work\pairs --output-dir C:\work\out `
    --model-dir C:\work\srt\models\sherpa-onnx-paraformer-zh-int8-2025-10-07 `
    --start-shift -0.06 --end-shift -0.20
```

Pairs `<stem>.wav` with `<stem>.txt` (also `.mp3/.m4a/.flac/.aac`), skips unmatched stems with a message, writes `<stem>.srt`. Prints per-file cue count and character match — scan for any file below ~0.85 and inspect it individually.

## Choosing values

- Display duration for CJK: ~4 characters/second is comfortable; never below `floor_dur` 0.60 s.
- Max characters per cue: 20 keeps a single line readable at typical subtitle font sizes.
- Max gap: extend ends into silence up to `--tail` 0.30 s; gaps over ~2 s read as a missing subtitle, so verify flags them.
- Anticipation is safer than lag: a cue that appears 0.1 s early is invisible to viewers; one that appears 0.1 s late is noticed.
