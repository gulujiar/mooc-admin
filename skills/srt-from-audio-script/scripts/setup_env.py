"""One-time environment setup for the srt-from-audio-script skill.

Creates a virtual environment next to the work directory, installs
sherpa-onnx / numpy / soundfile, then downloads and extracts the Paraformer-zh
int8 ONNX model.

Run it with any Python 3.9+ that is on PATH; it does not need packages of its own
(standard library only). Keep --work-dir inside the agent workspace: in some
sandboxes a Python process cannot write inside the user profile (Documents,
%USERPROFILE%) even though PowerShell can, and the model is ~240 MB.

    python scripts/setup_env.py --work-dir C:\\work\\srt
    python scripts/setup_env.py --work-dir C:\\work\\srt --skip-model
"""
from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
import tarfile
import time
import urllib.request

MODEL_NAME = "sherpa-onnx-paraformer-zh-int8-2025-10-07"
MODEL_URL = ("https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/"
             + MODEL_NAME + ".tar.bz2")


def step(text: str) -> None:
    print(f"== {text}", flush=True)


def venv_python(work_dir: str) -> str:
    venv = os.path.join(work_dir, ".venv-srt")
    return os.path.join(venv, "Scripts", "python.exe") if os.name == "nt" \
        else os.path.join(venv, "bin", "python")


def ensure_venv(work_dir: str, force: bool) -> str:
    step("python virtual environment")
    venv = os.path.join(work_dir, ".venv-srt")
    py = venv_python(work_dir)
    if force and os.path.isdir(venv):
        shutil.rmtree(venv)
    if not os.path.exists(py):
        subprocess.run([sys.executable, "-m", "venv", venv], check=True)
    if not os.path.exists(py):
        raise SystemExit(f"venv creation failed: {py}")
    subprocess.run([py, "-m", "pip", "install", "--upgrade", "pip", "--quiet"],
                   check=False)
    print(f"   python: {py}", flush=True)
    return py


def ensure_packages(py: str) -> None:
    step("installing sherpa-onnx, numpy, soundfile")
    r = subprocess.run([py, "-m", "pip", "install", "--only-binary=:all:", "--quiet",
                        "sherpa-onnx", "numpy", "soundfile"])
    if r.returncode != 0:
        raise SystemExit("pip install failed")
    ver = subprocess.run(
        [py, "-c", "import importlib.metadata as m; print(m.version('sherpa-onnx'))"],
        capture_output=True, text=True)
    if ver.returncode != 0:
        raise SystemExit("sherpa-onnx import check failed")
    print(f"   sherpa-onnx {ver.stdout.strip()}", flush=True)


def download(url: str, dest: str, retries: int = 4) -> None:
    for attempt in range(1, retries + 1):
        try:
            with urllib.request.urlopen(url, timeout=60) as resp:
                total = int(resp.headers.get("Content-Length") or 0)
                done = 0
                t0 = time.time()
                with open(dest, "wb") as f:
                    while True:
                        block = resp.read(1 << 20)
                        if not block:
                            break
                        f.write(block)
                        done += len(block)
                        if total:
                            pct = done * 100 // total
                            mb = done / 1e6
                            sys.stdout.write(f"\r   {mb:7.1f} MB / {total / 1e6:.1f} MB ({pct:3d}%)")
                            sys.stdout.flush()
                print(f"\r   {done / 1e6:.1f} MB in {time.time() - t0:.0f}s"
                      + " " * 20, flush=True)
            if total and os.path.getsize(dest) != total:
                raise IOError("size mismatch after download")
            return
        except Exception as exc:  # noqa: BLE001 - reported and retried
            print(f"\n   download attempt {attempt} failed: {exc}", flush=True)
            if attempt == retries:
                raise
            time.sleep(2 * attempt)


def ensure_model(work_dir: str, name: str, url: str) -> str:
    models_root = os.path.join(work_dir, "models")
    model_dir = os.path.join(models_root, name)
    onnx = os.path.join(model_dir, "model.int8.onnx")
    tokens = os.path.join(model_dir, "tokens.txt")
    if os.path.exists(onnx) and os.path.exists(tokens):
        step(f"model already present: {model_dir}")
        return model_dir

    step("downloading model (~240 MB)")
    os.makedirs(models_root, exist_ok=True)
    archive = os.path.join(models_root, name + ".tar.bz2")
    if not os.path.exists(archive):
        download(url, archive)
    step("extracting")
    with tarfile.open(archive, "r:bz2") as t:
        t.extractall(models_root)

    if not os.path.exists(onnx):
        alt = os.path.join(model_dir, "model.onnx")
        if os.path.exists(alt):
            return model_dir
        raise SystemExit(f"model file missing under {model_dir}")
    return model_dir


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__,
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--work-dir", required=True,
                   help="writable directory that will hold .venv-srt and models/")
    p.add_argument("--model-name", default=MODEL_NAME)
    p.add_argument("--model-url", default=MODEL_URL)
    p.add_argument("--skip-model", action="store_true", help="only build the venv")
    p.add_argument("--force", action="store_true", help="recreate the venv")
    args = p.parse_args()

    work_dir = os.path.abspath(args.work_dir)
    os.makedirs(work_dir, exist_ok=True)

    py = ensure_venv(work_dir, args.force)
    ensure_packages(py)
    model_dir = "" if args.skip_model else ensure_model(work_dir, args.model_name, args.model_url)

    print()
    print("env ready")
    print(f"  PY    = {py}")
    print(f"  MODEL = {model_dir}")
    print()
    print("next:")
    print(f'  & "{py}" scripts/srtkit.py build --wav <audio.wav> --script <script.txt> '
          f'--out <out.srt> --model-dir "{model_dir}"')
    return 0


if __name__ == "__main__":
    sys.exit(main())
