"""srtkit - script-aligned SRT subtitles from speech audio.

Subcommands
-----------
transcribe  audio -> chunk-level transcript with real speech boundaries
align       chunk transcript + script text file -> SRT (line-per-cue)
build       transcribe + align in one shot (caches chunks JSON next to the SRT)
retime      shift/trim an existing SRT (appear later, disappear earlier, floor)
verify      structural + script + audio + re-decode check of an SRT
batch       run build over a directory of <stem>.wav + <stem>.txt pairs

Every command writes UTF-8 (no BOM) and CRLF, which is what subtitle players
and most NLEs expect on Windows.
"""
from __future__ import annotations

import argparse
import difflib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

import numpy as np
import soundfile as sf

KEEP = re.compile(r"[\u4e00-\u9fff\u3400-\u4dbfA-Za-z0-9]")

SRT_TIME = re.compile(r"(\d+):(\d+):(\d+),(\d+)\s*-->\s*(\d+):(\d+):(\d+),(\d+)")

# VAD defaults; they are deliberately fine-grained (10 ms hop) because cue
# boundaries must sit on real pauses, not on a 0.1 s grid.
FRAME = 0.02
HOP = 0.01
ABS_FLOOR = 0.006


# --------------------------------------------------------------------------- #
# helpers
# --------------------------------------------------------------------------- #
def normalize(text: str) -> str:
    """Keep only characters that carry phonetics: CJK, latin letters, digits."""
    return "".join(KEEP.findall(text))


def load_script(path: str) -> list[str]:
    """Non-empty, stripped lines. Each line becomes exactly one cue."""
    lines = []
    with open(path, encoding="utf-8-sig") as f:
        for raw in f:
            t = raw.strip()
            if t:
                lines.append(t)
    return lines


def srt_time(sec: float) -> str:
    ms = int(round(max(0.0, sec) * 1000))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def short_time(sec: float) -> str:
    ms = int(round(max(0.0, sec) * 1000))
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{m:02d}:{s:02d}.{ms // 10:02d}"


def ensure_wav16k(path: str, workdir: str) -> str:
    """Return a 16 kHz mono WAV; shells out to ffmpeg only when needed."""
    info = sf.info(path)
    if info.samplerate == 16000 and info.channels == 1 and info.format == "WAV":
        return path
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise SystemExit("ffmpeg is required to resample this file to 16 kHz mono WAV")
    out = os.path.join(workdir, "audio16k.wav")
    subprocess.run(
        [ffmpeg, "-y", "-v", "error", "-i", path, "-ac", "1", "-ar", "16000",
         "-c:a", "pcm_s16le", out],
        check=True,
    )
    return out


# --------------------------------------------------------------------------- #
# VAD
# --------------------------------------------------------------------------- #
def frame_rms(x: np.ndarray, sr: int):
    n = int(sr * FRAME)
    h = int(sr * HOP)
    if len(x) < n:
        return np.array([float(np.sqrt(np.mean(x ** 2)))]), h
    count = 1 + (len(x) - n) // h
    idx = np.arange(n)[None, :] + h * np.arange(count)[:, None]
    return np.sqrt((x[idx] ** 2).mean(axis=1)), h


def speech_regions(x: np.ndarray, sr: int, floor_ratio: float = 0.02) -> list[list[float]]:
    rms, _ = frame_rms(x, sr)
    thr = max(ABS_FLOOR, floor_ratio * float(rms.max()))
    mask = rms > thr
    times = np.arange(len(mask)) * HOP
    regions, i = [], 0
    while i < len(mask):
        if mask[i]:
            j = i
            while j + 1 < len(mask) and mask[j + 1]:
                j += 1
            regions.append([float(times[i]), float(times[j] + FRAME)])
            i = j + 1
        else:
            i += 1
    return regions


def merge_regions(regions: list[list[float]], max_gap: float) -> list[list[float]]:
    out: list[list[float]] = []
    for r in regions:
        if out and r[0] - out[-1][1] < max_gap:
            out[-1][1] = r[1]
        else:
            out.append(list(r))
    return out


def split_long(x: np.ndarray, sr: int, regions, max_len: float, min_len: float):
    out = []
    for a, b in regions:
        if b - a <= max_len:
            out.append([a, b])
            continue
        stack = [[a, b]]
        while stack:
            s, e = stack.pop(0)
            if e - s <= max_len:
                out.append([s, e])
                continue
            lo, hi = s + min_len, e - min_len
            if hi <= lo:
                out.append([s, e])
                continue
            ia, ib = int(lo * sr), int(hi * sr)
            fr, hop = frame_rms(x[ia:ib], sr)
            mid = len(fr) / 2
            weight = 1.0 + 0.002 * np.abs(np.arange(len(fr)) - mid)
            cut = ia + int(np.argmin(fr * weight) * hop)
            stack.extend([[s, cut / sr], [cut / sr, e]])
        out.sort()
    return out


# --------------------------------------------------------------------------- #
# transcribe
# --------------------------------------------------------------------------- #
def transcribe(wav: str, model_dir: str, *, merge_gap: float = 0.07,
               max_len: float = 7.0, min_len: float = 2.0,
               threads: int = 6, workdir: str | None = None) -> list[dict]:
    """Decode the audio in short VAD chunks.

    A single 2-minute decode with Paraformer produces shuffled, repeated text;
    chunk-level decoding is both accurate and gives real speech boundaries.
    """
    try:
        import sherpa_onnx
    except ImportError:
        raise SystemExit("sherpa-onnx is not installed; run scripts/setup_env.ps1 first")

    workdir = workdir or tempfile.mkdtemp(prefix="srtkit-")
    wav16 = ensure_wav16k(wav, workdir)
    samples, sr = sf.read(wav16, dtype="float32")
    if samples.ndim > 1:
        samples = samples[:, 0]

    regions = merge_regions(speech_regions(samples, sr), merge_gap)
    regions = split_long(samples, sr, regions, max_len, min_len)

    onnx = os.path.join(model_dir, "model.int8.onnx")
    if not os.path.exists(onnx):
        onnx = os.path.join(model_dir, "model.onnx")
    tokens = os.path.join(model_dir, "tokens.txt")
    if not (os.path.exists(onnx) and os.path.exists(tokens)):
        raise SystemExit(f"model files not found under {model_dir}")

    rec = sherpa_onnx.OfflineRecognizer.from_paraformer(
        paraformer=onnx,
        tokens=tokens,
        num_threads=threads,
        sample_rate=sr,
        feature_dim=80,
        decoding_method="greedy_search",
    )

    chunks = []
    for a, b in regions:
        pad = 0.05
        ia = max(0, int((a - pad) * sr))
        ib = min(len(samples), int((b + pad) * sr))
        seg = samples[ia:ib]
        s = rec.create_stream()
        s.accept_waveform(sr, seg)
        rec.decode_stream(s)
        chunks.append({
            "start": round(ia / sr, 3),
            "end": round(ia / sr + len(seg) / sr, 3),
            "speech_start": round(float(a), 3),
            "speech_end": round(float(b), 3),
            "text": s.result.text,
        })
    return chunks


# --------------------------------------------------------------------------- #
# align
# --------------------------------------------------------------------------- #
def align(script_lines: list[str], chunks: list[dict], *,
          min_dur: float = 0.70, gap: float = 0.06, tail: float = 0.30,
          lead_gap: float = 0.05, start_shift: float = 0.0,
          end_shift: float = 0.0, floor_dur: float = 0.60) -> tuple[list[dict], float]:
    """Map every script character to audio time, then cut one cue per line."""
    asr_chars: list[tuple[str, float, float]] = []
    for seg in chunks:
        text = normalize(seg["text"])
        n = len(text)
        if not n:
            continue
        ss, se = seg["speech_start"], seg["speech_end"]
        for i, c in enumerate(text):
            asr_chars.append((c, ss + (se - ss) * i / n, ss + (se - ss) * (i + 1) / n))

    script_chars: list[str] = []
    bounds: list[tuple[int, int]] = []
    for line in script_lines:
        a = len(script_chars)
        script_chars.extend(normalize(line))
        bounds.append((a, len(script_chars)))

    s_str = "".join(script_chars)
    a_str = "".join(c for c, _, _ in asr_chars)
    if not s_str:
        raise SystemExit("script has no transcribable characters")

    sm = difflib.SequenceMatcher(None, s_str, a_str, autojunk=False)
    times: list[tuple[float, float] | None] = [None] * len(s_str)
    matched = 0
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for k in range(i2 - i1):
                times[i1 + k] = (asr_chars[j1 + k][1], asr_chars[j1 + k][2])
                matched += 1
        elif tag == "replace":
            n_s, n_a = i2 - i1, j2 - j1
            for k in range(n_s):
                ai = j1 + min(n_a - 1, int((k + 0.5) / n_s * n_a))
                times[i1 + k] = (asr_chars[ai][1], asr_chars[ai][2])

    for i, t in enumerate(times):
        if t is None:
            prv = next((times[j] for j in range(i - 1, -1, -1) if times[j]), None)
            nxt = next((times[j] for j in range(i + 1, len(times)) if times[j]), None)
            if prv and nxt:
                times[i] = ((prv[0] + nxt[0]) / 2, (prv[1] + nxt[1]) / 2)
            elif prv:
                times[i] = prv
            elif nxt:
                times[i] = nxt
            else:
                times[i] = (0.0, 0.0)

    rows = []
    for idx, (line, (a, b)) in enumerate(zip(script_lines, bounds), 1):
        if a >= b:
            continue
        rows.append({"idx": idx, "text": line,
                     "start": times[a][0], "end": times[b - 1][1]})

    for i, r in enumerate(rows):
        nxt = rows[i + 1] if i + 1 < len(rows) else None
        prv = rows[i - 1] if i > 0 else None
        if prv and r["start"] < prv["end"] + gap:
            r["start"] = prv["end"] + gap
        if r["end"] - r["start"] < min_dur:
            limit = (nxt["start"] - lead_gap) if nxt else 1e9
            r["end"] = min(r["start"] + min_dur, limit)
        if nxt:
            room = nxt["start"] - r["end"]
            if room > lead_gap:
                r["end"] += min(tail, room - lead_gap)
        if r["end"] <= r["start"]:
            r["end"] = r["start"] + 0.3

    if start_shift or end_shift:
        retime_rows(rows, start_shift=start_shift, end_shift=end_shift,
                    floor_dur=floor_dur, gap=gap)

    ratio = matched / max(1, len(s_str))
    return rows, ratio


def retime_rows(rows: list[dict], *, start_shift: float = 0.0, end_shift: float = 0.0,
                floor_dur: float = 0.60, gap: float = 0.06) -> list[str]:
    """Apply a global appear/disappear shift in place. Negative = earlier."""
    notes = []
    for r in rows:
        r["start"] = max(0.0, r["start"] + start_shift)
        r["end"] = max(0.0, r["end"] + end_shift)
    for i, r in enumerate(rows):
        nxt = rows[i + 1] if i + 1 < len(rows) else None
        limit = (nxt["start"] - 0.02) if nxt else 1e9
        if r["end"] - r["start"] < floor_dur:
            r["end"] = min(r["start"] + floor_dur, limit)
            notes.append(f"cue {r['idx']}: kept {r['end'] - r['start']:.2f}s minimum")
        if r["end"] <= r["start"]:
            r["end"] = r["start"] + floor_dur
    for i in range(1, len(rows)):
        if rows[i]["start"] < rows[i - 1]["end"] + gap:
            rows[i]["start"] = rows[i - 1]["end"] + gap
    return notes


# --------------------------------------------------------------------------- #
# SRT io
# --------------------------------------------------------------------------- #
def write_srt(rows: list[dict], path: str) -> None:
    parts = [f"{n}\n{srt_time(r['start'])} --> {srt_time(r['end'])}\n{r['text'].strip()}\n"
             for n, r in enumerate(rows, 1)]
    with open(path, "w", encoding="utf-8", newline="\r\n") as f:
        f.write("\n".join(parts))


def read_srt(path: str) -> list[dict]:
    with open(path, encoding="utf-8-sig") as f:
        raw = f.read().replace("\r\n", "\n")
    cues = []
    for block in [b for b in re.split(r"\n\s*\n", raw.strip()) if b.strip()]:
        lines = block.split("\n")
        m = SRT_TIME.search(lines[1]) if len(lines) > 1 else None
        if not m:
            raise SystemExit(f"{path}: cannot parse timecode in block {lines[:2]!r}")
        g = [int(x) for x in m.groups()]
        start = g[0] * 3600 + g[1] * 60 + g[2] + g[3] / 1000
        end = g[4] * 3600 + g[5] * 60 + g[6] + g[7] / 1000
        cues.append({"idx": int(lines[0].strip()), "start": start, "end": end,
                     "text": "\n".join(lines[2:])})
    return cues


# --------------------------------------------------------------------------- #
# verify
# --------------------------------------------------------------------------- #
def verify(wav: str, script_path: str, srt_path: str, *,
           model_dir: str | None = None,
           min_dur: float = 0.50, max_chars: int = 20, max_rate: float = 12.0,
           onset_tol: float = 0.45, threads: int = 6) -> int:
    """Print a QA report; returns the number of problems found."""
    lines = load_script(script_path)
    cues = read_srt(srt_path)
    problems: list[str] = []

    if len(cues) != len(lines):
        problems.append(f"cue count {len(cues)} != script line count {len(lines)}")

    for i, (c, s) in enumerate(zip(cues, lines)):
        if c["idx"] != i + 1:
            problems.append(f"cue {i + 1}: bad index {c['idx']}")
        if c["text"].strip() != s:
            problems.append(f"cue {i + 1}: text != script line ({c['text']!r} vs {s!r})")
        if c["end"] <= c["start"]:
            problems.append(f"cue {i + 1}: end <= start")
        d = c["end"] - c["start"]
        if d < min_dur:
            problems.append(f"cue {i + 1}: only {d:.2f}s")
        if d > 8.0:
            problems.append(f"cue {i + 1}: {d:.2f}s is long")
        chars = len(normalize(c["text"]))
        if chars > max_chars:
            problems.append(f"cue {i + 1}: {chars} chars > {max_chars}")
        if chars / max(0.001, d) > max_rate:
            problems.append(f"cue {i + 1}: {chars / d:.1f} chars/s > {max_rate}")
        if i + 1 < len(cues):
            gap = cues[i + 1]["start"] - c["end"]
            if gap < 0:
                problems.append(f"cue {i + 1}/{i + 2}: overlap {-gap:.3f}s")
            elif gap > 2.5:
                problems.append(f"cue {i + 1}/{i + 2}: {gap:.2f}s gap")

    samples, sr = sf.read(wav, dtype="float32")
    if samples.ndim > 1:
        samples = samples[:, 0]
    rms, _ = frame_rms(samples, sr)
    thr = max(ABS_FLOOR, 0.02 * float(rms.max()))
    mask = rms > thr
    hop_t = HOP
    onsets = [i * hop_t for i in range(len(mask)) if mask[i] and (i == 0 or not mask[i - 1])]
    offsets = [i * hop_t + FRAME for i in range(len(mask)) if mask[i] and (i == len(mask) - 1 or not mask[i + 1])]

    def nearest(ts, t):
        return min((abs(x - t) for x in ts), default=None)

    for c in cues:
        a, b = int(c["start"] / hop_t), int(c["end"] / hop_t)
        cover = float(mask[a:b].mean()) if b > a else 0.0
        if cover < 0.5:
            problems.append(f"cue {c['idx']}: {cover:.0%} of window is speech")
        d_on = nearest(onsets, c["start"])
        d_off = nearest(offsets, c["end"])
        if d_on is not None and d_on > onset_tol:
            problems.append(f"cue {c['idx']}: start {c['start']:.2f}s is {d_on:.2f}s off speech onset")
        if d_off is not None and d_off > onset_tol:
            problems.append(f"cue {c['idx']}: end {c['end']:.2f}s is {d_off:.2f}s off speech offset")

    print(f"{srt_path}: {len(cues)} cues, {len(lines)} script lines")
    rows = []
    for c, s in zip(cues, lines):
        rows.append((c["idx"], c["start"], c["end"], c["end"] - c["start"],
                     len(normalize(s)), s))
    print(f"{'#':>3} {'start':>7} {'end':>7} {'dur':>5} {'chars/s':>7}")
    for idx, a, b, d, n, _ in rows:
        print(f"{idx:3d} {a:7.2f} {b:7.2f} {d:5.2f} {n / max(0.001, d):7.1f}")

    if model_dir:
        try:
            import sherpa_onnx

            workdir = tempfile.mkdtemp(prefix="srtkit-verify-")
            wav16 = ensure_wav16k(wav, workdir)
            xs, sr2 = sf.read(wav16, dtype="float32")
            if xs.ndim > 1:
                xs = xs[:, 0]
            onnx = os.path.join(model_dir, "model.int8.onnx")
            if not os.path.exists(onnx):
                onnx = os.path.join(model_dir, "model.onnx")
            rec = sherpa_onnx.OfflineRecognizer.from_paraformer(
                paraformer=onnx, tokens=os.path.join(model_dir, "tokens.txt"),
                num_threads=threads, sample_rate=sr2, feature_dim=80,
                decoding_method="greedy_search")
            print("\nper-cue re-decode (heard vs cue text):")
            weak = 0
            for c, s in zip(cues, lines):
                a = max(0, int((c["start"] - 0.08) * sr2))
                b = min(len(xs), int((c["end"] + 0.08) * sr2))
                st = rec.create_stream()
                st.accept_waveform(sr2, xs[a:b])
                rec.decode_stream(st)
                heard = normalize(st.result.text)
                r = difflib.SequenceMatcher(None, normalize(s), heard).ratio()
                flag = "" if r >= 0.8 else "  <-- review"
                if r < 0.8:
                    weak += 1
                print(f"{c['idx']:3d} {r:4.2f}  script={normalize(s)}  heard={heard}{flag}")
            print(f"{len(cues) - weak}/{len(cues)} cues >= 0.80 agreement"
                  " (lower matches are usually homophone ASR errors; trust the script)")
        except Exception as exc:  # keep the structural report even if ASR fails
            print(f"\n(skipped re-decode: {exc})")

    print("\nproblems:")
    if problems:
        for p in problems:
            print("  !", p)
    else:
        print("  none")
    return len(problems)


# --------------------------------------------------------------------------- #
# commands
# --------------------------------------------------------------------------- #
def cmd_transcribe(args):
    chunks = transcribe(args.wav, args.model_dir, merge_gap=args.merge_gap,
                        max_len=args.max_len, min_len=args.min_len,
                        threads=args.threads)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(chunks, f, ensure_ascii=False, indent=1)
    for c in chunks:
        print(f"[{short_time(c['speech_start'])}-{short_time(c['speech_end'])}] {c['text']}")
    print(f"{len(chunks)} chunks -> {args.out}")


def cmd_align(args):
    chunks = json.load(open(args.chunks, encoding="utf-8"))
    rows, ratio = align(load_script(args.script), chunks,
                        min_dur=args.min_dur, gap=args.gap, tail=args.tail,
                        lead_gap=args.lead_gap, start_shift=args.start_shift,
                        end_shift=args.end_shift, floor_dur=args.floor_dur)
    write_srt(rows, args.out)
    print(f"char match {ratio:.1%}; {len(rows)} cues -> {args.out}")
    if ratio < 0.75:
        print("WARNING: low character match - check that the script really matches the audio")


def cmd_build(args):
    chunks = transcribe(args.wav, args.model_dir, merge_gap=args.merge_gap,
                        max_len=args.max_len, min_len=args.min_len,
                        threads=args.threads)
    if args.chunks:
        with open(args.chunks, "w", encoding="utf-8") as f:
            json.dump(chunks, f, ensure_ascii=False, indent=1)
    rows, ratio = align(load_script(args.script), chunks,
                        min_dur=args.min_dur, gap=args.gap, tail=args.tail,
                        lead_gap=args.lead_gap, start_shift=args.start_shift,
                        end_shift=args.end_shift, floor_dur=args.floor_dur)
    write_srt(rows, args.out)
    for r in rows:
        print(f"{r['idx']:3d} {srt_time(r['start'])} -> {srt_time(r['end'])} "
              f"({r['end'] - r['start']:4.2f}s)  {r['text']}")
    print(f"char match {ratio:.1%}; {len(rows)} cues -> {args.out}")


def cmd_retime(args):
    rows = read_srt(args.srt)
    notes = retime_rows(rows, start_shift=args.start_shift, end_shift=args.end_shift,
                        floor_dur=args.floor_dur, gap=args.gap)
    write_srt(rows, args.out or args.srt)
    print(f"{len(rows)} cues, start {args.start_shift:+.2f}s, end {args.end_shift:+.2f}s"
          f" -> {args.out or args.srt}")
    for n in notes:
        print("  note:", n)
    print(f"min dur {min(r['end'] - r['start'] for r in rows):.2f}s, "
          f"min gap {min((b['start'] - a['end']) for a, b in zip(rows, rows[1:])):.2f}s")


def cmd_verify(args):
    n = verify(args.wav, args.script, args.srt,
               model_dir=None if args.no_redecode else args.model_dir,
               min_dur=args.min_dur, threads=args.threads)
    print("\nOK" if n == 0 else f"\n{n} problem(s)")
    return 0 if n == 0 else 1


def cmd_batch(args):
    wavs = {}
    for name in sorted(os.listdir(args.input_dir)):
        stem, ext = os.path.splitext(name)
        if ext.lower() in (".wav", ".mp3", ".m4a", ".flac", ".aac"):
            wavs.setdefault(stem, {})["audio"] = os.path.join(args.input_dir, name)
        elif ext.lower() == ".txt":
            wavs.setdefault(stem, {})["script"] = os.path.join(args.input_dir, name)

    os.makedirs(args.output_dir, exist_ok=True)
    done, skipped = 0, 0
    for stem, pair in wavs.items():
        if "audio" not in pair or "script" not in pair:
            print(f"skip {stem}: missing {'audio' if 'audio' not in pair else 'script'}")
            skipped += 1
            continue
        out = os.path.join(args.output_dir, stem + ".srt")
        chunks = transcribe(pair["audio"], args.model_dir, merge_gap=args.merge_gap,
                            max_len=args.max_len, min_len=args.min_len, threads=args.threads)
        rows, ratio = align(load_script(pair["script"]), chunks,
                            min_dur=args.min_dur, gap=args.gap, tail=args.tail,
                            lead_gap=args.lead_gap, start_shift=args.start_shift,
                            end_shift=args.end_shift, floor_dur=args.floor_dur)
        write_srt(rows, out)
        print(f"{stem}: {len(rows)} cues, char match {ratio:.1%} -> {out}")
        done += 1
    print(f"\n{done} written, {skipped} skipped")


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description=__doc__,
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)

    def common_asr(sp):
        sp.add_argument("--model-dir", default=os.path.join("models",
                        "sherpa-onnx-paraformer-zh-int8-2025-10-07"))
        sp.add_argument("--merge-gap", type=float, default=0.07,
                        help="silence shorter than this does not split a chunk (s)")
        sp.add_argument("--max-len", type=float, default=7.0, help="split chunks longer than this (s)")
        sp.add_argument("--min-len", type=float, default=2.0, help="min piece length when splitting (s)")
        sp.add_argument("--threads", type=int, default=6)

    def common_timing(sp):
        sp.add_argument("--min-dur", type=float, default=0.70, help="grow short cues to this (s)")
        sp.add_argument("--gap", type=float, default=0.06, help="minimum gap between cues (s)")
        sp.add_argument("--tail", type=float, default=0.30, help="max extension into a following pause (s)")
        sp.add_argument("--lead-gap", type=float, default=0.05, help="never get closer than this to next cue (s)")
        sp.add_argument("--start-shift", type=float, default=0.0,
                        help="appear shift, negative = earlier (s)")
        sp.add_argument("--end-shift", type=float, default=0.0,
                        help="disappear shift, negative = earlier (s)")
        sp.add_argument("--floor-dur", type=float, default=0.60,
                        help="shortest display duration after shifting (s)")

    sp = sub.add_parser("transcribe", help="audio -> chunk transcript")
    sp.add_argument("--wav", required=True)
    sp.add_argument("--out", required=True)
    common_asr(sp)
    sp.set_defaults(func=cmd_transcribe)

    sp = sub.add_parser("align", help="chunks + script -> srt")
    sp.add_argument("--script", required=True)
    sp.add_argument("--chunks", required=True)
    sp.add_argument("--out", required=True)
    common_timing(sp)
    sp.set_defaults(func=cmd_align)

    sp = sub.add_parser("build", help="transcribe + align in one shot")
    sp.add_argument("--wav", required=True)
    sp.add_argument("--script", required=True)
    sp.add_argument("--out", required=True)
    sp.add_argument("--chunks", default=None, help="optional transcript cache path")
    common_asr(sp)
    common_timing(sp)
    sp.set_defaults(func=cmd_build)

    sp = sub.add_parser("retime", help="shift an existing srt")
    sp.add_argument("--srt", required=True)
    sp.add_argument("--out", default=None, help="default: overwrite --srt")
    sp.add_argument("--start-shift", type=float, default=0.0)
    sp.add_argument("--end-shift", type=float, default=0.0)
    sp.add_argument("--floor-dur", type=float, default=0.60)
    sp.add_argument("--gap", type=float, default=0.06)
    sp.set_defaults(func=cmd_retime)

    sp = sub.add_parser("verify", help="QA an srt against script + audio")
    sp.add_argument("--wav", required=True)
    sp.add_argument("--script", required=True)
    sp.add_argument("--srt", required=True)
    sp.add_argument("--model-dir", default=os.path.join("models",
                    "sherpa-onnx-paraformer-zh-int8-2025-10-07"))
    sp.add_argument("--no-redecode", action="store_true", help="skip per-cue ASR comparison")
    sp.add_argument("--min-dur", type=float, default=0.50)
    sp.add_argument("--threads", type=int, default=6)
    sp.set_defaults(func=cmd_verify)

    sp = sub.add_parser("batch", help="run build over a directory of pairs")
    sp.add_argument("--input-dir", required=True)
    sp.add_argument("--output-dir", required=True)
    common_asr(sp)
    common_timing(sp)
    sp.set_defaults(func=cmd_batch)
    return p


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    return args.func(args) or 0


if __name__ == "__main__":
    sys.exit(main())
