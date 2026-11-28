"""Build isolated human-voice phonics audio (audio/sound/A..Z.mp3) from bblodget/Letter_Sounds.

Downloads all 26 raw .ogg clips into audio/phonemes_src/bblodget/ (preserving originals),
writes audio/phonemes_src/SOURCES.json, backs up existing audio/sound/ to audio/sound_tts_backup/,
trims & loudnorm-normalizes each human phoneme, pairs it as:
  [phoneme] + 350ms silence + [phoneme] + 400ms silence + [trimmed TTS anchor word] + 100ms tail
and writes 24kHz mono 64kbps MP3s plus objective duration/peak/RMS stats.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
import re
import shutil
import struct
import subprocess
import tempfile
import urllib.request
import wave

ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = ROOT / "audio"
SRC_DIR = AUDIO_DIR / "phonemes_src" / "bblodget"
SOURCES_JSON = AUDIO_DIR / "phonemes_src" / "SOURCES.json"
SOUND_DIR = AUDIO_DIR / "sound"
BACKUP_DIR = AUDIO_DIR / "sound_tts_backup"
WORDS_DIR = AUDIO_DIR / "words"
LETTERS_DATA_JS = ROOT / "js" / "letters-data.js"

REPO_URL = "https://github.com/bblodget/Letter_Sounds"
RAW_BASE = "https://raw.githubusercontent.com/bblodget/Letter_Sounds/main/sounds"
LICENSE_ID = "GPL-3.0"
LICENSE_URL = "https://www.gnu.org/licenses/gpl-3.0.html"
AUTHOR = "Brandon Blodget"

RATE = 24000


def load_anchor_slugs() -> dict[str, str]:
    text = LETTERS_DATA_JS.read_text(encoding="utf-8")
    letters = re.findall(r"letter:\s*'([A-Z])'", text)
    # Match first word object inside each letter's `words: [ { word: ..., slug: '...' }`
    first_slugs = re.findall(r"words:\s*\[\s*\{\s*word:\s*'[^']+',\s*slug:\s*'([^']+)'", text)
    if len(letters) != 26 or len(first_slugs) != 26:
        raise RuntimeError(f"Unexpected anchor parse counts: {len(letters)} letters, {len(first_slugs)} slugs")
    return dict(zip(letters, first_slugs))


def backup_existing_sounds() -> None:
    if BACKUP_DIR.exists() and len(list(BACKUP_DIR.glob("*.mp3"))) == 26:
        return
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    for mp3 in SOUND_DIR.glob("*.mp3"):
        shutil.copy2(mp3, BACKUP_DIR / mp3.name)


def download_sources(anchors: dict[str, str]) -> dict[str, dict[str, str]]:
    SRC_DIR.mkdir(parents=True, exist_ok=True)
    sources: dict[str, dict[str, str]] = {}
    for letter in anchors:
        low = letter.lower()
        url = f"{RAW_BASE}/{low}.ogg"
        dest = SRC_DIR / f"{low}.ogg"
        if not dest.exists() or dest.stat().st_size < 1000:
            req = urllib.request.Request(url, headers={"User-Agent": "AbcPhonicsPad/1.0"})
            with urllib.request.urlopen(req, timeout=20) as resp:
                dest.write_bytes(resp.read())
        sources[letter] = {
            "source_file": f"phonemes_src/bblodget/{low}.ogg",
            "url": url,
            "page_url": REPO_URL,
            "author": AUTHOR,
            "license": LICENSE_ID,
            "license_url": LICENSE_URL,
        }
    SOURCES_JSON.write_text(json.dumps(sources, indent=2, ensure_ascii=False), encoding="utf-8")
    return sources


def _wav_samples(path: Path) -> tuple[list[int], int]:
    with wave.open(str(path), "rb") as wf:
        sr = wf.getframerate()
        raw = wf.readframes(wf.getnframes())
    return list(struct.unpack(f"<{len(raw) // 2}h", raw)), sr


def _write_wav(path: Path, samples: list[int], sr: int = RATE) -> None:
    clamped = [max(-32768, min(32767, int(s))) for s in samples]
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(struct.pack(f"<{len(clamped)}h", *clamped))


def _segment_active_regions(samples: list[int], sr: int, min_gap_ms: int = 120) -> list[tuple[int, int]]:
    if not samples:
        return []
    win = max(1, int(sr * 0.01))  # 10ms RMS windows
    rms_list = []
    for i in range(0, len(samples), win):
        chunk = samples[i : i + win]
        rms_list.append(math.sqrt(sum(s * s for s in chunk) / len(chunk)))
    peak_rms = max(rms_list) if rms_list else 0.0
    # Use low relative floor so unvoiced plosive puffs / fricative edges aren't dropped
    thresh = max(140.0, peak_rms * 0.03)
    active_flags = [r >= thresh for r in rms_list]

    raw_spans: list[tuple[int, int]] = []
    in_seg = False
    seg_start = 0
    for idx, flag in enumerate(active_flags):
        if flag and not in_seg:
            in_seg = True
            seg_start = idx
        elif not flag and in_seg:
            in_seg = False
            raw_spans.append((seg_start, idx))
    if in_seg:
        raw_spans.append((seg_start, len(active_flags)))

    # Merge spans separated by <= min_gap_ms
    gap_windows = max(1, int(min_gap_ms / 10))
    merged: list[tuple[int, int]] = []
    for st, en in raw_spans:
        if merged and st - merged[-1][1] <= gap_windows:
            merged[-1] = (merged[-1][0], en)
        else:
            merged.append((st, en))

    pad = int(sr * 0.03)  # 30 ms pad
    sample_spans: list[tuple[int, int]] = []
    for st_w, en_w in merged:
        s0 = max(0, st_w * win - pad)
        s1 = min(len(samples), en_w * win + pad)
        if s1 - s0 >= int(sr * 0.05):
            sample_spans.append((s0, s1))
    return sample_spans


def _fade_samples(samples: list[int], sr: int, fade_in_ms: int = 10, fade_out_ms: int = 25) -> list[int]:
    out = list(samples)
    n_in = min(len(out) // 3, int(sr * fade_in_ms / 1000))
    n_out = min(len(out) // 2, int(sr * fade_out_ms / 1000))
    for i in range(n_in):
        out[i] = int(out[i] * (i / max(1, n_in)))
    for i in range(n_out):
        idx = len(out) - 1 - i
        out[idx] = int(out[idx] * (i / max(1, n_out)))
    return out


def _peak_dbfs(samples: list[int]) -> float:
    peak = max((abs(s) for s in samples), default=1)
    return 20.0 * math.log10(max(1, peak) / 32768.0)


def _rms_dbfs(samples: list[int]) -> float:
    if not samples:
        return -99.0
    rms = math.sqrt(sum(s * s for s in samples) / len(samples))
    return 20.0 * math.log10(max(1.0, rms) / 32768.0)


def build_all(anchors: dict[str, str]) -> None:
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError("ffmpeg is required on PATH.")

    stats = []
    with tempfile.TemporaryDirectory() as td:
        tmp = Path(td)
        for letter, anchor_slug in anchors.items():
            ogg_path = SRC_DIR / f"{letter.lower()}.ogg"
            anchor_mp3 = WORDS_DIR / f"{anchor_slug}.mp3"
            out_mp3 = SOUND_DIR / f"{letter}.mp3"

            raw_wav = tmp / f"{letter}_raw.wav"
            trim_wav = tmp / f"{letter}_trim.wav"
            norm_wav = tmp / f"{letter}_norm.wav"
            anchor_wav = tmp / f"{letter}_anchor.wav"
            final_wav = tmp / f"{letter}_final.wav"

            # Decode source to 24kHz mono WAV
            subprocess.run(
                [ffmpeg_bin, "-y", "-loglevel", "error", "-i", str(ogg_path), "-ar", str(RATE), "-ac", "1", str(raw_wav)],
                check=True,
            )
            samples, sr = _wav_samples(raw_wav)
            regions = _segment_active_regions(samples, sr, min_gap_ms=120)
            if not regions:
                raise RuntimeError(f"No active phoneme region detected for {letter}")

            # Pick main isolated phoneme segment (longest if multiple, or first)
            chosen = max(regions, key=lambda r: r[1] - r[0]) if len(regions) > 1 else regions[0]
            phoneme_raw = samples[chosen[0] : chosen[1]]
            _write_wav(trim_wav, phoneme_raw, sr)

            # Loudness-normalize phoneme with loudnorm I=-16 TP=-1.5 LRA=11
            subprocess.run(
                [
                    ffmpeg_bin,
                    "-y",
                    "-loglevel",
                    "error",
                    "-i",
                    str(trim_wav),
                    "-af",
                    "loudnorm=I=-16:TP=-1.5:LRA=11",
                    "-ar",
                    str(RATE),
                    "-ac",
                    "1",
                    str(norm_wav),
                ],
                check=True,
            )
            phoneme_norm, _ = _wav_samples(norm_wav)
            phoneme_norm = _fade_samples(phoneme_norm, sr, fade_in_ms=10, fade_out_ms=25)
            phoneme_dur = len(phoneme_norm) / sr

            # Decode & trim anchor word
            subprocess.run(
                [ffmpeg_bin, "-y", "-loglevel", "error", "-i", str(anchor_mp3), "-ar", str(RATE), "-ac", "1", str(anchor_wav)],
                check=True,
            )
            a_samples, _ = _wav_samples(anchor_wav)
            a_regions = _segment_active_regions(a_samples, sr, min_gap_ms=150)
            a_trimmed = a_samples[a_regions[0][0] : a_regions[-1][1]] if a_regions else a_samples
            a_trimmed = _fade_samples(a_trimmed, sr, fade_in_ms=8, fade_out_ms=15)

            gap_1 = [0] * int(sr * 0.35)
            gap_2 = [0] * int(sr * 0.40)
            tail = [0] * int(sr * 0.10)
            combined = phoneme_norm + gap_1 + phoneme_norm + gap_2 + a_trimmed + tail
            _write_wav(final_wav, combined, sr)

            subprocess.run(
                [
                    ffmpeg_bin,
                    "-y",
                    "-loglevel",
                    "error",
                    "-i",
                    str(final_wav),
                    "-ar",
                    str(RATE),
                    "-ac",
                    "1",
                    "-b:a",
                    "64k",
                    str(out_mp3),
                ],
                check=True,
            )

            total_dur = len(combined) / sr
            peak_db = _peak_dbfs(combined)
            rms_db = _rms_dbfs(phoneme_norm)
            stats.append(
                {
                    "letter": letter,
                    "regions": [(round(a / sr, 3), round(b / sr, 3)) for a, b in regions],
                    "chosen_s": (round(chosen[0] / sr, 3), round(chosen[1] / sr, 3)),
                    "phoneme_dur": round(phoneme_dur, 3),
                    "total_dur": round(total_dur, 3),
                    "peak_dbfs": round(peak_db, 2),
                    "phoneme_rms_dbfs": round(rms_db, 2),
                }
            )
            print(
                f"{letter}: seg={stats[-1]['chosen_s']} dur={stats[-1]['phoneme_dur']}s "
                f"total={stats[-1]['total_dur']}s peak={stats[-1]['peak_dbfs']}dB rms={stats[-1]['phoneme_rms_dbfs']}dB"
            )

    (AUDIO_DIR / "phonemes_src" / "build_stats.json").write_text(
        json.dumps(stats, indent=2, ensure_ascii=False), encoding="utf-8"
    )


def main() -> int:
    anchors = load_anchor_slugs()
    backup_existing_sounds()
    download_sources(anchors)
    build_all(anchors)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
