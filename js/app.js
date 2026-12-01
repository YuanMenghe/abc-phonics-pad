/**
 * Main application orchestrator for ABC Phonics Pad.
 * Coordinates responsive Wall-Chart / 5-Col Mobile / QWERTY layouts,
 * the 3 modes (tap = 认一认, learn = 看一看, game = 考一考),
 * ABC Song spotlight animation, physical keyboard events, and FX layer.
 */

import { LETTERS_DATA, LETTERS_MAP, QWERTY_ROWS, SONG_ROWS } from './letters-data.js';
import { AudioEngine } from './audio-engine.js';
import { LetterTracer } from './tracer.js';
import { LetterTheater } from './theater.js';
import { FindGame } from './game.js';

const CONFETTI_COLORS = ['#EE7B5F', '#F0CF75', '#96C6A3', '#93B5DE', '#B19CDB', '#F2C0B1'];

class AbcPhonicsApp {
  constructor() {
    this.mode = 'tap'; // 'tap' | 'learn' | 'game'
    this.boardLayout = 'wall'; // 'wall' | 'qwerty'
    this.selectedLetter = LETTERS_MAP.A;
    this.songRunning = false;
    this.songTimer = null;
    this.songRaf = null;
    this.songIndex = 0;

    this.audio = new AudioEngine();
    this.keyElements = new Map();

    this._cacheElements();
    this._initSubsystems();
    this._renderBoard();
    this._bindEvents();
    this._updateStageBar(this.selectedLetter);
    this._syncLayoutMode();
    this.audio.probeSong();
  }

  _cacheElements() {
    this.elApp = document.getElementById('app');
    this.elBoardGrid = document.getElementById('board-grid');
    this.elModeBtns = document.querySelectorAll('.mode-pill[data-mode]');
    this.elLayoutToggle = document.getElementById('btn-toggle-layout');
    this.elSongBtn = document.getElementById('btn-abc-song');
    this.elRandomBtn = document.getElementById('btn-random');

    // Bottom word strip (in Tap mode)
    this.elStageBar = document.getElementById('stage-bar');
    this.elStagePair = document.getElementById('stage-pair');
    this.elStageEmoji = document.getElementById('stage-emoji');
    this.elStageWord = document.getElementById('stage-word');
    this.elStagePhonics = document.getElementById('stage-phonics');
    this.elStageLearnBtn = document.getElementById('stage-go-learn');
    this.elStageWords = document.getElementById('stage-words');

    // Game banner, Theater page, Write modal, Reward & FX layer
    this.elGameBanner = document.getElementById('game-banner');
    this.elTheaterPanel = document.getElementById('theater-panel');
    this.elWriteModal = document.getElementById('write-modal');
    this.elRewardOverlay = document.getElementById('reward-overlay');
    this.elFxLayer = document.getElementById('fx-layer');
  }

  _initSubsystems() {
    this.tracer = new LetterTracer({
      svgEl: document.getElementById('trace-guide-svg'),
      canvasEl: document.getElementById('trace-canvas'),
      progressFillEl: document.getElementById('trace-progress-fill'),
      progressTextEl: document.getElementById('trace-progress-text'),
      stampEl: document.getElementById('trace-stamp'),
      onStrokeError: (strokeIdx) => this.game.handleWriteError(strokeIdx),
      onComplete: (_letterObj, caseType) => this.game.handleWriteComplete(caseType),
    });

    this.theater = new LetterTheater({
      rootEl: this.elTheaterPanel,
      audio: this.audio,
      onNavigate: (delta) => this._stepLetter(delta),
      onPick: (letter) => this._selectLetterForLearn(LETTERS_MAP[letter]),
    });

    this.game = new FindGame({
      bannerEl: this.elGameBanner,
      audio: this.audio,
      tracer: this.tracer,
      writeModalEl: this.elWriteModal,
      rewardEl: this.elRewardOverlay,
      onCelebrate: () => this.spawnConfetti(30),
      onReward: () => {
        this.spawnConfetti(140);
        setTimeout(() => this.spawnConfetti(80), 1200);
        setTimeout(() => this.spawnConfetti(80), 2400);
      },
      onHighlightHint: (letter) => {
        this.keyElements.get(letter)?.classList.add('hint-pulse');
      },
      onClearHints: () => {
        this.keyElements.forEach((el) => el.classList.remove('hint-pulse', 'is-correct', 'is-wrong'));
      },
    });

    this.theater.showOverview();
  }

  _isWideLandscape() {
    return window.matchMedia('(min-width: 900px) and (min-height: 521px) and (orientation: landscape)').matches;
  }

  _renderBoard() {
    this.elBoardGrid.innerHTML = '';
    this.keyElements.clear();

    const createKey = (item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `letter-key group-${item.group}${item.isVowel ? ' is-vowel' : ''}`;
      btn.dataset.letter = item.letter;
      btn.setAttribute('aria-label', `${item.letter} ${item.lower}, ${item.words[0].word}`);

      btn.innerHTML = `
        ${item.isVowel ? '<span class="vowel-crown" aria-hidden="true">👑</span>' : ''}
        <span class="key-upper">${item.letter}</span>
        <span class="key-lower">${item.lower}</span>
        <span class="key-emoji" aria-hidden="true">${item.words[0].emoji}</span>
      `;

      btn.addEventListener('pointerdown', () => {
        this.audio.unlock();
      });
      btn.addEventListener('click', () => {
        this._handleLetterTap(item, btn, idx);
      });

      this.keyElements.set(item.letter, btn);
      return btn;
    };

    if (this.boardLayout === 'qwerty' && this._isWideLandscape()) {
      this.elBoardGrid.dataset.layout = 'qwerty';
      QWERTY_ROWS.forEach((rowStr, rowIdx) => {
        const rowEl = document.createElement('div');
        rowEl.className = `key-row qwerty-row-${rowIdx}`;
        [...rowStr].forEach((ch) => {
          const item = LETTERS_MAP[ch];
          const idx = LETTERS_DATA.indexOf(item);
          rowEl.appendChild(createKey(item, idx));
        });
        this.elBoardGrid.appendChild(rowEl);
      });
    } else {
      this.elBoardGrid.dataset.layout = 'wall';
      SONG_ROWS.forEach((rowStr, rowIdx) => {
        const rowEl = document.createElement('div');
        rowEl.className = `key-row song-row-${rowIdx}`;
        [...rowStr].forEach((ch) => {
          const item = LETTERS_MAP[ch];
          const idx = LETTERS_DATA.indexOf(item);
          rowEl.appendChild(createKey(item, idx));
        });
        this.elBoardGrid.appendChild(rowEl);
      });

      const songTile = document.createElement('button');
      songTile.type = 'button';
      songTile.className = 'toy-action-key toy-song-key';
      songTile.innerHTML = '<span>🎵</span><span>字母歌</span>';
      songTile.addEventListener('click', () => this.toggleAbcSong());

      const randTile = document.createElement('button');
      randTile.type = 'button';
      randTile.className = 'toy-action-key toy-random-key';
      randTile.innerHTML = '<span>🎲</span><span>随机抽</span>';
      randTile.addEventListener('click', () => this.pickRandomLetter());

      this.elBoardGrid.appendChild(songTile);
      this.elBoardGrid.appendChild(randTile);
    }

    this._markActiveKey(this.selectedLetter.letter);
  }

  _bindEvents() {
    this.elModeBtns.forEach((btn) => {
      btn.addEventListener('click', () => this.setMode(btn.dataset.mode));
    });

    this.elLayoutToggle.addEventListener('click', () => {
      this.boardLayout = this.boardLayout === 'wall' ? 'qwerty' : 'wall';
      this._renderBoard();
      this._syncLayoutMode();
    });

    this.elSongBtn.addEventListener('click', () => this.toggleAbcSong());
    this.elRandomBtn.addEventListener('click', () => this.pickRandomLetter());

    this.elStageLearnBtn.addEventListener('click', () => {
      const target = this.selectedLetter;
      this.setMode('learn');
      this._selectLetterForLearn(target);
    });

    this.elStageBar.addEventListener('click', (e) => {
      if (e.target.closest('#stage-go-learn') || e.target.closest('.stage-word-chip')) return;
      this.audio.speakSound(this.selectedLetter);
      this._pulseKey(this.keyElements.get(this.selectedLetter.letter));
    });

    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toUpperCase();
      if (/^[A-Z]$/.test(key) && LETTERS_MAP[key]) {
        const item = LETTERS_MAP[key];
        const btn = this.keyElements.get(key);
        const idx = LETTERS_DATA.indexOf(item);
        this._handleLetterTap(item, btn, idx);
        return;
      }
      if (this.mode === 'learn' && this.elTheaterPanel.dataset.view === 'detail') {
        if (e.key === 'ArrowRight') {
          this._stepLetter(1);
        } else if (e.key === 'ArrowLeft') {
          this._stepLetter(-1);
        } else if (e.key === 'Escape') {
          this.theater.showOverview();
        }
      }
    });

    window.addEventListener('resize', () => {
      this._syncLayoutMode();
      if (this.boardLayout === 'qwerty' && !this._isWideLandscape()) {
        this.boardLayout = 'wall';
        this._renderBoard();
      } else if (this._isWideLandscape() && this.boardLayout === 'qwerty' && this.elBoardGrid.dataset.layout !== 'qwerty') {
        this._renderBoard();
      }
    });
  }

  _syncLayoutMode() {
    const isWide = this._isWideLandscape();
    this.elApp.classList.toggle('is-wide-landscape', isWide);
    this.elLayoutToggle.textContent = this.boardLayout === 'qwerty' ? '🎵 字母歌排' : '⌨️ 仿真键盘';
  }

  setMode(mode) {
    this.stopAbcSong();
    this.mode = mode;
    this.elApp.dataset.mode = mode;

    this.elModeBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });

    if (mode !== 'learn') {
      this.theater.stop();
    }

    if (mode === 'game') {
      this.game.start();
    } else {
      this.game.stop();
    }

    if (mode === 'learn') {
      this.theater.showOverview();
    }
  }

  _selectLetterForLearn(item) {
    if (!item) return;
    this.selectedLetter = item;
    this._markActiveKey(item.letter);
    this._updateStageBar(item);
    this.theater.setLetter(item, { autoPlayShow: true });
  }

  _handleLetterTap(item, btn, idx) {
    this.stopAbcSong();
    this.selectedLetter = item;
    this._markActiveKey(item.letter);
    this._pulseKey(btn);
    if (btn && this.mode !== 'learn') this.spawnSparkles(btn);

    if (this.mode === 'game') {
      this.game.handleBoardLetterTap(item, btn);
      return;
    }

    this._updateStageBar(item);

    if (this.mode === 'learn') {
      this.audio.playSparkle();
      this._selectLetterForLearn(item);
      return;
    }

    // Mode === 'tap' (认一认)
    this.audio.playKeyPop(idx);
    this.audio.speakName(item.letter);
  }

  _stepLetter(delta) {
    const curIdx = LETTERS_DATA.indexOf(this.selectedLetter);
    const nextIdx = (curIdx + delta + LETTERS_DATA.length) % LETTERS_DATA.length;
    const nextItem = LETTERS_DATA[nextIdx];
    this._selectLetterForLearn(nextItem);
  }

  pickRandomLetter() {
    this.audio.unlock();
    this.stopAbcSong();
    const candidates = LETTERS_DATA.filter((l) => l.letter !== this.selectedLetter.letter);
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    const btn = this.keyElements.get(picked.letter);
    const idx = LETTERS_DATA.indexOf(picked);
    this._handleLetterTap(picked, btn, idx);
  }

  toggleAbcSong() {
    this.audio.unlock();
    if (this.songRunning) {
      this.stopAbcSong();
    } else {
      this.startAbcSong();
    }
  }

  async startAbcSong() {
    if (this.mode !== 'tap') {
      this.setMode('tap');
    }
    this.stopAbcSong();
    const song = await this.audio.probeSong();
    this.songRunning = true;
    this._updateSongButtonState(true);

    if (song.ok && song.timing) {
      let nextIdx = 0;
      const letters = (Array.isArray(song.timing.events) && song.timing.events.length)
        ? song.timing.events
        : song.timing.letters;

      const onFinish = () => {
        if (!this.songRunning) return;
        this.stopAbcSong();
        this.audio.playSuccess();
        this.spawnConfetti(28);
      };

      const startSynced = () => {
        const tick = () => {
          if (!this.songRunning) return;
          const now = this.audio.songTime();
          while (nextIdx < letters.length && now >= letters[nextIdx].t) {
            const item = LETTERS_MAP[letters[nextIdx].letter];
            if (item) {
              this.selectedLetter = item;
              this._markActiveKey(item.letter);
              this._songHighlight(item.letter);
              this._updateStageBar(item);
            }
            nextIdx += 1;
          }
          this.songRaf = requestAnimationFrame(tick);
        };
        this.songRaf = requestAnimationFrame(tick);
      };

      const playPromise = this.audio.playSong(onFinish);
      startSynced();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (!this.songRunning) return;
          this.stopAbcSong();
          this._startTtsAbcCascade();
        });
      }
      return;
    }

    this._startTtsAbcCascade();
  }

  _startTtsAbcCascade() {
    this.songRunning = true;
    this.songIndex = 0;
    this._updateSongButtonState(true);

    const step = () => {
      if (!this.songRunning) return;
      if (this.songIndex >= LETTERS_DATA.length) {
        this.stopAbcSong();
        this.audio.playSuccess();
        this.spawnConfetti(26);
        return;
      }

      const item = LETTERS_DATA[this.songIndex];
      this.selectedLetter = item;
      this._markActiveKey(item.letter);
      this._songHighlight(item.letter);
      this._updateStageBar(item);
      this.audio.playKeyPop(this.songIndex);
      this.audio.speakName(item.letter);

      const isPhraseBreak = item.letter === 'G' || item.letter === 'N' || item.letter === 'T';
      this.songIndex += 1;
      this.songTimer = setTimeout(step, isPhraseBreak ? 1150 : 820);
    };

    step();
  }

  _songHighlight(letter) {
    this.elBoardGrid.classList.add('is-singing');
    this.keyElements.forEach((el, k) => {
      if (k === letter) {
        el.classList.remove('is-song-active');
        void el.offsetWidth;
        el.classList.add('is-song-active');
      } else {
        el.classList.remove('is-song-active');
      }
    });
  }

  stopAbcSong() {
    this.songRunning = false;
    clearTimeout(this.songTimer);
    if (this.songRaf) {
      cancelAnimationFrame(this.songRaf);
      this.songRaf = null;
    }
    this.elBoardGrid.classList.remove('is-singing');
    this.keyElements.forEach((el) => el.classList.remove('is-song-active'));
    this.audio.stopSong();
    this._updateSongButtonState(false);
  }

  _updateSongButtonState(playing) {
    this.elSongBtn.classList.toggle('is-playing', playing);
    this.elSongBtn.textContent = playing ? '⏹ 停下来' : '🎵 字母歌';
    const mobKey = this.elBoardGrid.querySelector('.toy-song-key');
    if (mobKey) {
      mobKey.classList.toggle('is-playing', playing);
      mobKey.innerHTML = playing ? '<span>⏹</span><span>停下来</span>' : '<span>🎵</span><span>字母歌</span>';
    }
  }

  _markActiveKey(letter) {
    this.keyElements.forEach((el, k) => {
      el.classList.toggle('is-selected', k === letter);
    });
  }

  _pulseKey(btn) {
    if (!btn) return;
    btn.classList.remove('is-pressed');
    void btn.offsetWidth;
    btn.classList.add('is-pressed');
    setTimeout(() => btn.classList.remove('is-pressed'), 220);
  }

  _updateStageBar(item) {
    this.elStagePair.innerHTML = `<span class="pair-upper">${item.letter}</span><span class="pair-lower">${item.lower}</span>`;
    this.elStageEmoji.textContent = item.words[0].emoji;
    this.elStageWord.textContent = `${item.words[0].word} · ${item.words[0].zh}`;
    this.elStagePhonics.textContent = item.phonicsLabel;

    if (!this.elStageWords) return;
    this.elStageWords.innerHTML = '';
    const maxWordLen = Math.max(3, ...item.words.map((w) => w.word.length));
    item.words.forEach((w) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'stage-word-chip';
      chip.style.setProperty('--len', String(maxWordLen));
      const wordHtml = [...w.word]
        .map((ch, charIdx) => (charIdx === w.hlIndex ? `<span class="hl-char">${ch}</span>` : ch))
        .join('');
      chip.innerHTML = `
        <span class="chip-inner">
          <span class="chip-emoji" aria-hidden="true">${w.emoji}</span>
          <span class="chip-text">
            <span class="chip-en">${wordHtml}</span>
            <span class="chip-zh">${w.zh}</span>
          </span>
        </span>
      `;
      chip.addEventListener('click', (e) => {
        e.stopPropagation();
        this.audio.speakWord(w);
        chip.classList.remove('pop-pulse');
        void chip.offsetWidth;
        chip.classList.add('pop-pulse');
      });
      this.elStageWords.appendChild(chip);
    });
  }

  spawnSparkles(anchorEl) {
    const rect = anchorEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    for (let i = 0; i < 6; i += 1) {
      const dot = document.createElement('span');
      dot.className = 'fx-sparkle';
      const angle = (Math.PI * 2 * i) / 6 + (Math.random() - 0.5) * 0.4;
      const dist = 26 + Math.random() * 20;
      dot.style.left = `${cx}px`;
      dot.style.top = `${cy}px`;
      dot.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
      dot.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
      dot.style.backgroundColor = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      this.elFxLayer.appendChild(dot);
      setTimeout(() => dot.remove(), 550);
    }
  }

  spawnConfetti(count = 24) {
    const w = window.innerWidth;
    for (let i = 0; i < count; i += 1) {
      const piece = document.createElement('span');
      piece.className = 'fx-confetti';
      piece.style.left = `${Math.random() * w}px`;
      piece.style.top = '-16px';
      piece.style.backgroundColor = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      piece.style.setProperty('--fall-x', `${(Math.random() - 0.5) * 140}px`);
      piece.style.setProperty('--rot', `${Math.random() * 540 - 270}deg`);
      piece.style.animationDelay = `${Math.random() * 0.25}s`;
      this.elFxLayer.appendChild(piece);
      setTimeout(() => piece.remove(), 1700);
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.abcApp = new AbcPhonicsApp();
});
