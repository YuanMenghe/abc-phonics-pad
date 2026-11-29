/**
 * Touch-friendly AudioEngine using one persistent HTMLAudioElement (unlocked on first user gesture)
 * plus Web Audio API marimba/chime feedback and Web Speech API fallback.
 */

const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
const VOICE_RATE = 0.8;

export class AudioEngine {
  constructor() {
    this.voiceRate = VOICE_RATE;
    this.voiceEl = new Audio();
    this.voiceEl.preload = 'auto';
    this.voiceEl.defaultPlaybackRate = VOICE_RATE;
    this.voiceEl.playbackRate = VOICE_RATE;
    this.voiceEl.preservesPitch = true;
    this.voiceEl.webkitPreservesPitch = true;
    this.voiceEl.mozPreservesPitch = true;

    this.songEl = new Audio();
    this.songEl.preload = 'auto';
    this.songEl.defaultPlaybackRate = 1.0;
    this.songEl.playbackRate = 1.0;
    this._songProbePromise = null;
    this._songAssets = null;

    this.ctx = null;
    this.playToken = 0;
    this.unlocked = false;
    this.missingClips = new Set();
  }

  /**
   * Must be called inside a user gesture (pointerdown / keydown) to unlock iOS/Android audio.
   */
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx && !this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  stopVoice() {
    this.playToken += 1;
    try {
      this.voiceEl.pause();
      this.voiceEl.currentTime = 0;
    } catch {
      // Ignore audio reset errors before source load
    }
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech synthesis errors
      }
    }
  }

  /**
   * Interrupt current speech and play an ordered list of clips [{ mp3, fallbackText }].
   */
  async playSequence(items, onFinish) {
    this.unlock();
    this.stopSong();
    this.stopVoice();
    const myToken = this.playToken;

    for (const item of items) {
      if (this.playToken !== myToken) return false;
      if (item && Number.isFinite(item.pauseMs) && item.pauseMs > 0) {
        await new Promise((r) => setTimeout(r, item.pauseMs));
        if (this.playToken !== myToken) return false;
        continue;
      }
      const ok = await this._playSingle(item.mp3, item.fallbackText, myToken, item.rate);
      if (!ok || this.playToken !== myToken) return false;
    }

    if (this.playToken === myToken && typeof onFinish === 'function') {
      onFinish();
    }
    return true;
  }

  _playSingle(mp3Path, fallbackText, myToken, rate = VOICE_RATE) {
    if (!mp3Path || this.missingClips.has(mp3Path)) {
      return this._speakFallback(fallbackText, myToken, rate);
    }

    return new Promise((resolve) => {
      let settled = false;
      const done = (val) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(val);
      };

      const onEnded = () => done(true);
      const onError = () => {
        this.missingClips.add(mp3Path);
        cleanup();
        this._speakFallback(fallbackText, myToken, rate).then((ok) => {
          settled = true;
          resolve(ok);
        });
      };
      const onMeta = () => {
        this.voiceEl.playbackRate = rate;
      };

      const checkInterrupt = setInterval(() => {
        if (this.playToken !== myToken) {
          done(false);
        }
      }, 60);

      const cleanup = () => {
        clearInterval(checkInterrupt);
        this.voiceEl.removeEventListener('ended', onEnded);
        this.voiceEl.removeEventListener('error', onError);
        this.voiceEl.removeEventListener('loadedmetadata', onMeta);
      };

      this.voiceEl.addEventListener('ended', onEnded, { once: true });
      this.voiceEl.addEventListener('error', onError, { once: true });
      this.voiceEl.addEventListener('loadedmetadata', onMeta, { once: true });
      this.voiceEl.src = mp3Path;
      this.voiceEl.defaultPlaybackRate = rate;
      this.voiceEl.playbackRate = rate;
      this.voiceEl.preservesPitch = true;
      this.voiceEl.webkitPreservesPitch = true;
      this.voiceEl.mozPreservesPitch = true;

      const playPromise = this.voiceEl.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (this.playToken !== myToken) {
            done(false);
            return;
          }
          onError();
        });
      }
    });
  }

  _speakFallback(text, myToken, rate = VOICE_RATE) {
    if (!text || !('speechSynthesis' in window) || this.playToken !== myToken) {
      return Promise.resolve(this.playToken === myToken);
    }

    return new Promise((resolve) => {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.rate = rate >= 1 ? 0.9 : 0.7;
      utter.pitch = 1.08;
      utter.onend = () => resolve(this.playToken === myToken);
      utter.onerror = () => resolve(false);
      try {
        window.speechSynthesis.speak(utter);
      } catch {
        resolve(false);
      }
    });
  }

  // --- Convenience Speech Triggers ---

  speakName(letter) {
    return this.playSequence([
      { mp3: `./audio/name/${letter}.mp3`, fallbackText: letter },
    ]);
  }

  speakSound(letterObj) {
    return this.playSequence([
      { mp3: `./audio/sound/${letterObj.letter}.mp3`, fallbackText: letterObj.phonicsLabel },
    ]);
  }

  speakWord(wordObj) {
    return this.playSequence([
      { mp3: `./audio/words/${wordObj.slug}.mp3`, fallbackText: wordObj.word },
    ]);
  }

  speakGamePrompt(challengeType, letterObj) {
    const L = letterObj.letter;
    const twice = (mp3, fallbackText) => [
      { mp3, fallbackText, rate: 1.0 },
      { pauseMs: 450 },
      { mp3, fallbackText, rate: 0.8 },
    ];
    if (challengeType === 'write') {
      return this.playSequence(twice(`./audio/name/${L}.mp3`, L));
    }
    if (challengeType === 'letter') {
      return this.playSequence([
        { mp3: './audio/sfx/find_letter.mp3', fallbackText: 'Can you find the letter', rate: 1.0 },
        { pauseMs: 200 },
        ...twice(`./audio/name/${L}.mp3`, L),
      ]);
    }
    if (challengeType === 'sound') {
      return this.playSequence([
        { mp3: './audio/sfx/find_sound.mp3', fallbackText: 'Which letter makes this sound?', rate: 1.0 },
        { pauseMs: 200 },
        ...twice(`./audio/sound/${L}.mp3`, letterObj.phonicsLabel),
      ]);
    }
    return this.playSequence([
      { mp3: './audio/sfx/find_baby.mp3', fallbackText: 'Find the little baby for', rate: 1.0 },
      { pauseMs: 200 },
      ...twice(`./audio/name/${L}.mp3`, L),
    ]);
  }

  speakCheer() {
    const idx = Math.floor(Math.random() * 3) + 1;
    const fallbacks = ['Awesome!', 'Great job!', 'You did it!'];
    return this.playSequence([
      { mp3: `./audio/sfx/yay${idx}.mp3`, fallbackText: fallbacks[idx - 1] },
    ]);
  }

  speakTraceDone() {
    return this.playSequence([
      { mp3: './audio/sfx/trace_done.mp3', fallbackText: 'Super writing!' },
    ]);
  }

  speakTryAgain() {
    return this.playSequence([
      { mp3: './audio/sfx/try_again.mp3', fallbackText: 'Try again!' },
    ]);
  }

  // --- Optional Local ABC Song Track (never uses 0.8x voice rate) ---

  async probeSong() {
    if (this._songAssets) return this._songAssets;
    if (this._songProbePromise) return this._songProbePromise;

    this._songProbePromise = (async () => {
      try {
        const timingResp = await fetch('./audio/song/abc-song-timing.json', { cache: 'no-cache' });
        if (!timingResp.ok) {
          this._songAssets = { ok: false, timing: null };
          return this._songAssets;
        }
        const timing = await timingResp.json();
        if (!timing || !Array.isArray(timing.letters) || timing.letters.length !== 26) {
          this._songAssets = { ok: false, timing: null };
          return this._songAssets;
        }

        let audioOk = false;
        try {
          const headResp = await fetch('./audio/song/abc-song.mp3', { method: 'HEAD', cache: 'no-cache' });
          audioOk = headResp.ok;
        } catch {
          audioOk = false;
        }
        if (!audioOk) {
          try {
            const getResp = await fetch('./audio/song/abc-song.mp3', {
              headers: { Range: 'bytes=0-0' },
              cache: 'no-cache',
            });
            audioOk = getResp.ok || getResp.status === 206;
          } catch {
            audioOk = false;
          }
        }

        this._songAssets = { ok: audioOk, timing: audioOk ? timing : null };
        return this._songAssets;
      } catch {
        this._songAssets = { ok: false, timing: null };
        return this._songAssets;
      }
    })();

    return this._songProbePromise;
  }

  playSong(onEnded) {
    this.unlock();
    this.stopVoice();
    this.stopSong();
    this.songEl.src = './audio/song/abc-song.mp3';
    this.songEl.defaultPlaybackRate = 1.0;
    this.songEl.playbackRate = 1.0;
    this.songEl.currentTime = 0;
    if (typeof onEnded === 'function') {
      this.songEl.addEventListener('ended', onEnded, { once: true });
    }
    return this.songEl.play();
  }

  stopSong() {
    try {
      this.songEl.pause();
      this.songEl.currentTime = 0;
    } catch {
      // Ignore audio reset errors before source load
    }
  }

  songTime() {
    return this.songEl.currentTime || 0;
  }

  // --- Gentle Web Audio Toy-Pad SFX ---

  _tone(freq, duration = 0.14, type = 'sine', gainPeak = 0.1, delay = 0) {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  playKeyPop(index = 0) {
    this.unlock();
    const freq = PENTATONIC_HZ[index % PENTATONIC_HZ.length];
    this._tone(freq, 0.12, 'triangle', 0.09);
  }

  playSparkle() {
    this.unlock();
    this._tone(783.99, 0.1, 'sine', 0.07, 0);
    this._tone(1046.5, 0.14, 'sine', 0.07, 0.06);
  }

  playSuccess() {
    this.unlock();
    this._tone(523.25, 0.12, 'triangle', 0.11, 0);
    this._tone(659.25, 0.12, 'triangle', 0.11, 0.08);
    this._tone(783.99, 0.12, 'triangle', 0.11, 0.16);
    this._tone(1046.5, 0.22, 'triangle', 0.12, 0.24);
  }

  playGentleBoing() {
    this.unlock();
    this._tone(310, 0.12, 'sine', 0.08, 0);
    this._tone(245, 0.16, 'sine', 0.07, 0.07);
  }
}
