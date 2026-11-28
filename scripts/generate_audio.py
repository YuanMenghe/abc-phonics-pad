"""Generate all 138 MP3 audio clips for ABC Phonics Pad using edge-tts.

Outputs:
- audio/name/A.mp3 .. Z.mp3 (26 files)
- audio/sound/A.mp3 .. Z.mp3 (26 files)
- audio/words/<slug>.mp3 (78 files)
- audio/sfx/<name>.mp3 (8 files)
"""

from __future__ import annotations

import argparse
import asyncio
import json
import math
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import tempfile
import wave

import edge_tts

VOICE = "en-US-AvaNeural"
RATE = "-8%"
CONCURRENCY = 6

ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = ROOT / "audio"

LETTER_NAMES: dict[str, str] = {
    "A": "Ay.",
    "B": "Bee.",
    "C": "See.",
    "D": "Dee.",
    "E": "Ee.",
    "F": "Eff.",
    "G": "Jee.",
    "H": "Aitch.",
    "I": "Eye.",
    "J": "Jay.",
    "K": "Kay.",
    "L": "Ell.",
    "M": "Em.",
    "N": "En.",
    "O": "Oh.",
    "P": "Pee.",
    "Q": "Cue.",
    "R": "Are.",
    "S": "Ess.",
    "T": "Tee.",
    "U": "You.",
    "V": "Vee.",
    "W": "Double you.",
    "X": "Ex.",
    "Y": "Why.",
    "Z": "Zee.",
}

LETTER_SOUNDS: dict[str, str] = {
    "A": "ah, ah, apple!",
    "B": "buh, buh, ball!",
    "C": "kuh, kuh, cat!",
    "D": "duh, duh, dog!",
    "E": "eh, eh, egg!",
    "F": "fff, fff, fish!",
    "G": "guh, guh, goat!",
    "H": "huh, huh, hat!",
    "I": "ih, ih, igloo!",
    "J": "juh, juh, jam!",
    "K": "kuh, kuh, kite!",
    "L": "lll, lll, lion!",
    "M": "mmm, mmm, monkey!",
    "N": "nnn, nnn, nest!",
    "O": "aw, aw, octopus!",
    "P": "puh, puh, pig!",
    "Q": "kwuh, kwuh, queen!",
    "R": "rrr, rrr, rabbit!",
    "S": "sss, sss, sun!",
    "T": "tuh, tuh, tiger!",
    "U": "uh, uh, umbrella!",
    "V": "vvv, vvv, van!",
    "W": "wuh, wuh, whale!",
    "X": "ks, ks, fox!",
    "Y": "yuh, yuh, yo-yo!",
    "Z": "zzz, zzz, zebra!",
}

# Canonical word list matching js/letters-data.js 1-to-1: (slug, spoken_text)
WORDS: list[tuple[str, str]] = [
    # A
    ("apple", "Apple."),
    ("ant", "Ant."),
    ("alligator", "Alligator."),
    # B
    ("ball", "Ball."),
    ("bear", "Bear."),
    ("banana", "Banana."),
    # C
    ("cat", "Cat."),
    ("car", "Car."),
    ("cake", "Cake."),
    # D
    ("dog", "Dog."),
    ("duck", "Duck."),
    ("drum", "Drum."),
    # E
    ("egg", "Egg."),
    ("elephant", "Elephant."),
    ("elbow", "Elbow."),
    # F
    ("fish", "Fish."),
    ("frog", "Frog."),
    ("flower", "Flower."),
    # G
    ("goat", "Goat."),
    ("grapes", "Grapes."),
    ("gift", "Gift."),
    # H
    ("hat", "Hat."),
    ("horse", "Horse."),
    ("house", "House."),
    # I
    ("igloo", "Igloo."),
    ("iguana", "Iguana."),
    ("insect", "Insect."),
    # J
    ("jam", "Jam."),
    ("jet", "Jet."),
    ("jellyfish", "Jellyfish."),
    # K
    ("kite", "Kite."),
    ("king", "King."),
    ("kangaroo", "Kangaroo."),
    # L
    ("lion", "Lion."),
    ("lemon", "Lemon."),
    ("leaf", "Leaf."),
    # M
    ("monkey", "Monkey."),
    ("moon", "Moon."),
    ("milk", "Milk."),
    # N
    ("nest", "Nest."),
    ("nose", "Nose."),
    ("nut", "Nut."),
    # O
    ("octopus", "Octopus."),
    ("orange", "Orange."),
    ("otter", "Otter."),
    # P
    ("pig", "Pig."),
    ("panda", "Panda."),
    ("pear", "Pear."),
    # Q
    ("queen", "Queen."),
    ("quilt", "Quilt."),
    ("quack", "Quack."),
    # R
    ("rabbit", "Rabbit."),
    ("rainbow", "Rainbow."),
    ("robot", "Robot."),
    # S
    ("sun", "Sun."),
    ("snake", "Snake."),
    ("star", "Star."),
    # T
    ("tiger", "Tiger."),
    ("train", "Train."),
    ("turtle", "Turtle."),
    # U
    ("umbrella", "Umbrella."),
    ("up", "Up."),
    ("unlock", "Unlock."),
    # V
    ("van", "Van."),
    ("violin", "Violin."),
    ("volcano", "Volcano."),
    # W
    ("whale", "Whale."),
    ("watermelon", "Watermelon."),
    ("web", "Web."),
    # X
    ("fox", "Fox."),
    ("box", "Box."),
    ("six", "Six."),
    # Y
    ("yo-yo", "Yo-yo."),
    ("yak", "Yak."),
    ("yellow", "Yellow."),
    # Z
    ("zebra", "Zebra."),
    ("zoo", "Zoo."),
    ("zipper", "Zipper."),
]

SFX: dict[str, str] = {
    "find_letter": "Can you find the letter",
    "find_sound": "Which letter makes this sound?",
    "find_baby": "Find the little baby for",
    "yay1": "Awesome!",
    "yay2": "Great job!",
    "yay3": "You did it!",
    "trace_done": "Super writing!",
    "try_again": "Try again!",
}


WORD_BOUNDARY_NAMES = {"A", "F"}

# Acoustic phoneme extraction recipes for consonants & short vowels that edge-tts
# cannot pronounce cleanly from pseudo-phonetic spelling alone:
# (carrier_word, mode ['onset'|'coda'], duration_ms, anchor_slug)
PHONEME_RECIPES: dict[str, tuple[str, str, int, str]] = {
    "A": ("at", "onset", 160, "apple"),
    "B": ("bug", "onset", 140, "ball"),
    "C": ("cup", "onset", 130, "cat"),
    "F": ("off", "coda", 230, "fish"),
    "G": ("gum", "onset", 135, "goat"),
    "I": ("it", "onset", 145, "igloo"),
    "J": ("jug", "onset", 150, "jam"),
    "K": ("cup", "onset", 130, "kite"),
    "L": ("love", "onset", 160, "lion"),
    "M": ("hum", "coda", 240, "monkey"),
    "N": ("sun", "coda", 230, "nest"),
    "P": ("pup", "onset", 130, "pig"),
    "R": ("rug", "onset", 155, "rabbit"),
    "S": ("hiss", "coda", 250, "sun"),
    "V": ("vivid", "onset", 110, "van"),
    "X": ("fox", "coda", 265, "fox"),
    "Z": ("zoo", "onset", 170, "zebra"),
}


def all_clip_specs() -> list[tuple[str, Path]]:
    specs: list[tuple[str, Path]] = []
    for letter, spoken in LETTER_NAMES.items():
        specs.append((spoken, AUDIO_DIR / "name" / f"{letter}.mp3"))
    for letter, spoken in LETTER_SOUNDS.items():
        specs.append((spoken, AUDIO_DIR / "sound" / f"{letter}.mp3"))
    for slug, spoken in WORDS:
        specs.append((spoken, AUDIO_DIR / "words" / f"{slug}.mp3"))
    for key, spoken in SFX.items():
        specs.append((spoken, AUDIO_DIR / "sfx" / f"{key}.mp3"))
    return specs


async def synth_one_edge(
    sem: asyncio.Semaphore, text: str, dest: Path
) -> tuple[Path, bool]:
    dest.parent.mkdir(parents=True, exist_ok=True)
    async with sem:
        for attempt in range(2):
            try:
                communicate = edge_tts.Communicate(text, VOICE, rate=RATE)
                await communicate.save(str(dest))
                if dest.exists() and dest.stat().st_size > 1000:
                    return dest, True
            except Exception as exc:  # noqa: BLE001
                if attempt == 1:
                    raise RuntimeError(f"Failed synthesizing {dest}: {exc}") from exc
                await asyncio.sleep(0.8 + attempt)
    return dest, True


def _wav_samples(wav_path: Path) -> tuple[list[int], int]:
    with wave.open(str(wav_path), "rb") as wf:
        rate = wf.getframerate()
        raw = wf.readframes(wf.getnframes())
    samples = list(struct.unpack(f"<{len(raw) // 2}h", raw))
    return samples, rate


def _write_wav(wav_path: Path, samples: list[int], rate: int = 24000) -> None:
    clamped = [max(-32768, min(32767, int(s))) for s in samples]
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(rate)
        wf.writeframes(struct.pack(f"<{len(clamped)}h", *clamped))


def _trim_silence(samples: list[int], rate: int, thresh_ratio: float = 0.018) -> list[int]:
    if not samples:
        return samples
    win = max(1, int(rate * 0.005))
    rms_vals = []
    for i in range(0, len(samples), win):
        chunk = samples[i : i + win]
        rms = math.sqrt(sum(s * s for s in chunk) / len(chunk))
        rms_vals.append(rms)
    peak = max(rms_vals) if rms_vals else 0.0
    thresh = max(75.0, peak * thresh_ratio)
    active = [idx for idx, val in enumerate(rms_vals) if val >= thresh]
    if not active:
        return samples
    start = max(0, active[0] * win - int(rate * 0.01))
    end = min(len(samples), (active[-1] + 1) * win + int(rate * 0.015))
    return samples[start:end]


def _fade_samples(samples: list[int], rate: int, fade_in_ms: int = 12, fade_out_ms: int = 18) -> list[int]:
    out = list(samples)
    n_in = min(len(out) // 2, int(rate * fade_in_ms / 1000))
    n_out = min(len(out) // 2, int(rate * fade_out_ms / 1000))
    for i in range(n_in):
        out[i] = int(out[i] * (i / max(1, n_in)))
    for i in range(n_out):
        idx = len(out) - 1 - i
        out[idx] = int(out[idx] * (i / max(1, n_out)))
    return out


async def synth_name_word_boundary(letter: str, dest: Path) -> None:
    """Slice isolated letter name from 'Say, X.' using WordBoundary metadata."""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError("ffmpeg is required on PATH for WordBoundary name slicing.")

    communicate = edge_tts.Communicate(
        f"Say, {letter}.",
        VOICE,
        rate="-8%",
        boundary="WordBoundary",
    )
    audio_buf = bytearray()
    target_span: tuple[float, float] | None = None

    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            audio_buf.extend(chunk["data"])
        elif chunk["type"] == "WordBoundary":
            word = chunk["text"].strip(".,!? ").upper()
            if word == letter:
                start_s = chunk["offset"] / 10_000_000.0
                dur_s = chunk["duration"] / 10_000_000.0
                target_span = (start_s, dur_s)

    if not target_span:
        raise RuntimeError(f"WordBoundary not found for letter {letter}")

    start_s = max(0.0, target_span[0] - 0.005)
    clip_dur = max(0.32, target_span[1] + 0.16)
    fade_out_st = max(0.08, clip_dur - 0.03)

    with tempfile.TemporaryDirectory() as tmp:
        raw_mp3 = Path(tmp) / "raw.mp3"
        raw_mp3.write_bytes(bytes(audio_buf))
        dest.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(
            [
                ffmpeg_bin,
                "-y",
                "-loglevel",
                "error",
                "-ss",
                f"{start_s:.4f}",
                "-t",
                f"{clip_dur:.4f}",
                "-i",
                str(raw_mp3),
                "-af",
                f"afade=t=in:st=0:d=0.015,afade=t=out:st={fade_out_st:.4f}:d=0.03",
                "-ar",
                "24000",
                "-ac",
                "1",
                "-b:a",
                "48k",
                str(dest),
            ],
            check=True,
        )


async def synth_phoneme_sound(letter: str, dest: Path) -> None:
    """Extract pure phoneme from slow real English carrier word and pair with anchor word."""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError("ffmpeg is required on PATH for phoneme extraction.")

    carrier, mode, dur_ms, anchor_slug = PHONEME_RECIPES[letter]
    anchor_mp3 = AUDIO_DIR / "words" / f"{anchor_slug}.mp3"
    if not anchor_mp3.exists():
        await edge_tts.Communicate(f"{anchor_slug.capitalize()}.", VOICE, rate=RATE).save(
            str(anchor_mp3)
        )

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        carrier_mp3 = tmp_dir / "carrier.mp3"
        carrier_wav = tmp_dir / "carrier.wav"
        anchor_wav = tmp_dir / "anchor.wav"
        combined_wav = tmp_dir / "combined.wav"

        await edge_tts.Communicate(f"{carrier}.", VOICE, rate="-28%").save(str(carrier_mp3))

        for src, dst in ((carrier_mp3, carrier_wav), (anchor_mp3, anchor_wav)):
            subprocess.run(
                [
                    ffmpeg_bin,
                    "-y",
                    "-loglevel",
                    "error",
                    "-i",
                    str(src),
                    "-ar",
                    "24000",
                    "-ac",
                    "1",
                    "-f",
                    "wav",
                    str(dst),
                ],
                check=True,
            )

        c_samples, rate = _wav_samples(carrier_wav)
        # Keep tight onset/coda threshold so quiet unvoiced consonants (f, s, p, k) aren't trimmed
        c_trimmed = _trim_silence(c_samples, rate, thresh_ratio=0.014)
        slice_len = int(rate * dur_ms / 1000)

        if mode == "onset":
            phoneme = c_trimmed[: min(len(c_trimmed), slice_len)]
        else:
            phoneme = c_trimmed[max(0, len(c_trimmed) - slice_len) :]

        phoneme = _fade_samples(phoneme, rate, fade_in_ms=12, fade_out_ms=20)
        a_samples, _ = _wav_samples(anchor_wav)
        a_trimmed = _trim_silence(a_samples, rate, thresh_ratio=0.02)

        gap_mid = [0] * int(rate * 0.16)
        gap_word = [0] * int(rate * 0.22)
        tail = [0] * int(rate * 0.08)

        full = phoneme + gap_mid + phoneme + gap_word + a_trimmed + tail
        _write_wav(combined_wav, full, rate=rate)

        dest.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(
            [
                ffmpeg_bin,
                "-y",
                "-loglevel",
                "error",
                "-i",
                str(combined_wav),
                "-ar",
                "24000",
                "-ac",
                "1",
                "-b:a",
                "48k",
                str(dest),
            ],
            check=True,
        )


async def run_edge(pending: list[tuple[str, Path]]) -> int:
    if not pending:
        return 0
    sem = asyncio.Semaphore(CONCURRENCY)

    async def handle_one(text: str, dest: Path) -> tuple[Path, bool]:
        rel = dest.relative_to(AUDIO_DIR)
        parts = rel.parts
        if len(parts) == 2 and parts[0] == "name":
            letter = dest.stem
            if letter in WORD_BOUNDARY_NAMES:
                async with sem:
                    await synth_name_word_boundary(letter, dest)
                return dest, True
        if len(parts) == 2 and parts[0] == "sound":
            letter = dest.stem
            if letter in PHONEME_RECIPES:
                async with sem:
                    await synth_phoneme_sound(letter, dest)
                return dest, True
        return await synth_one_edge(sem, text, dest)

    # Probe first item before fanning out
    await handle_one(pending[0][0], pending[0][1])
    rest = [asyncio.create_task(handle_one(text, dest)) for text, dest in pending[1:]]
    if rest:
        await asyncio.gather(*rest)
    return len(pending)


def run_sapi_offline(pending: list[tuple[str, Path]]) -> int:
    if not pending:
        return 0
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError("ffmpeg is required on PATH for offline SAPI MP3 encoding.")

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        manifest_path = tmp_dir / "jobs.json"
        jobs = []
        for idx, (text, dest) in enumerate(pending):
            dest.parent.mkdir(parents=True, exist_ok=True)
            wav_path = tmp_dir / f"clip_{idx}.wav"
            jobs.append({"text": text, "wav": str(wav_path), "mp3": str(dest)})
        manifest_path.write_text(json.dumps(jobs, ensure_ascii=False), encoding="utf-8")

        ps_script = tmp_dir / "synth.ps1"
        ps_script.write_text(
            f"""
Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$zira = $synth.GetInstalledVoices() | Where-Object {{ $_.VoiceInfo.Name -like '*Zira*' }} | Select-Object -First 1
if ($zira) {{ $synth.SelectVoice($zira.VoiceInfo.Name) }}
$synth.Rate = -1
$jobs = Get-Content -Raw -Encoding UTF8 "{manifest_path}" | ConvertFrom-Json
foreach ($job in $jobs) {{
  $synth.SetOutputToWaveFile($job.wav)
  $synth.Speak($job.text)
}}
$synth.Dispose()
""",
            encoding="utf-8",
        )
        subprocess.run(
            ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(ps_script)],
            check=True,
        )

        for job in jobs:
            subprocess.run(
                [
                    ffmpeg_bin,
                    "-y",
                    "-loglevel",
                    "error",
                    "-i",
                    job["wav"],
                    "-ar",
                    "24000",
                    "-ac",
                    "1",
                    "-b:a",
                    "48k",
                    job["mp3"],
                ],
                check=True,
            )
    return len(pending)


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate ABC Phonics Pad MP3 clips.")
    parser.add_argument("--force", action="store_true", help="Overwrite existing MP3 files.")
    parser.add_argument(
        "--force-tts-sound",
        action="store_true",
        help="Allow overwriting human-sourced audio/sound/*.mp3 listed in SOURCES.json.",
    )
    parser.add_argument(
        "--fix-phonics",
        action="store_true",
        help="Regenerate fixed WordBoundary names (A, F) and non-human-sourced phonics clips.",
    )
    parser.add_argument(
        "--engine",
        choices=["auto", "edge", "sapi"],
        default="auto",
        help="TTS backend: auto (edge-tts with Windows SAPI fallback), edge, or sapi.",
    )
    args = parser.parse_args()

    sources_path = AUDIO_DIR / "phonemes_src" / "SOURCES.json"
    human_sourced_letters: set[str] = set()
    if sources_path.exists():
        try:
            human_sourced_letters = set(json.loads(sources_path.read_text(encoding="utf-8")).keys())
        except Exception:  # noqa: BLE001
            human_sourced_letters = set()

    specs = all_clip_specs()

    def should_regen(dest: Path) -> bool:
        rel = dest.relative_to(AUDIO_DIR).parts
        if rel[0] == "sound" and dest.stem in human_sourced_letters and not args.force_tts_sound:
            return False
        if args.force:
            return True
        if args.fix_phonics:
            if rel[0] == "name" and dest.stem in WORD_BOUNDARY_NAMES:
                return True
            if rel[0] == "sound" and dest.stem in PHONEME_RECIPES:
                return True
        return not (dest.exists() and dest.stat().st_size > 1000)

    pending = [(text, dest) for text, dest in specs if should_regen(dest)]

    created = 0
    used_engine = args.engine
    if pending:
        if args.engine == "sapi":
            created = run_sapi_offline(pending)
        elif args.engine == "edge":
            created = asyncio.run(run_edge(pending))
        else:
            try:
                used_engine = "edge"
                created = asyncio.run(run_edge(pending))
            except Exception as exc:  # noqa: BLE001
                print(f"edge-tts unavailable ({exc}); falling back to offline Windows SAPI + ffmpeg...")
                used_engine = "sapi"
                remaining = [
                    (text, dest)
                    for text, dest in specs
                    if args.force or not (dest.exists() and dest.stat().st_size > 1000)
                ]
                created = run_sapi_offline(remaining)

    print(f"Total clips: {len(specs)} (newly synthesized: {created}, engine: {used_engine})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
