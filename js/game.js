/**
 * Game Controller ("考一考") supporting 4 challenges:
 * - letter: Hear letter name -> tap key on board (+2)
 * - sound:  Hear phonics sound -> tap key on board (+2)
 * - baby:   See Uppercase Mom + tap matching Lowercase Baby (+2)
 * - write:  Full-screen finger trace modal (uppercase +1, lowercase +1) with corrective demo
 * Persists score in localStorage and celebrates 100 points with a full-screen trophy reward.
 */

import { LETTERS_DATA } from './letters-data.js';

const SCORE_STORAGE_KEY = 'abc-game-score';

export class FindGame {
  constructor({ bannerEl, audio, tracer, writeModalEl, rewardEl, onCelebrate, onReward, onHighlightHint, onClearHints }) {
    this.bannerEl = bannerEl;
    this.audio = audio;
    this.tracer = tracer;
    this.writeModalEl = writeModalEl;
    this.rewardEl = rewardEl;
    this.onCelebrate = onCelebrate;
    this.onReward = onReward;
    this.onHighlightHint = onHighlightHint;
    this.onClearHints = onClearHints;

    this.challenge = 'letter'; // 'letter' | 'sound' | 'baby' | 'write'
    this.target = null;
    this.score = this._loadScore();
    this.wrongCount = 0;
    this.locked = false;
    this.active = false;
    this.writeStep = 'upper';
    this._nextTimer = null;
    this._writeTimer = null;
    this._rewardTimer = null;
    this._rewardClosing = false;

    this._cacheElements();
    this._bindEvents();
    this._syncScoreUI();
  }

  _loadScore() {
    try {
      const raw = parseInt(localStorage.getItem(SCORE_STORAGE_KEY) || '0', 10);
      return Number.isFinite(raw) && raw > 0 && raw < 100 ? raw : 0;
    } catch {
      return 0;
    }
  }

  _saveScore(value = this.score) {
    try {
      localStorage.setItem(SCORE_STORAGE_KEY, String(value));
    } catch {
      // Ignore storage failures
    }
  }

  _syncScoreUI() {
    if (this.elScore) this.elScore.textContent = String(this.score);
    if (this.elWriteScore) this.elWriteScore.textContent = String(this.score);
  }

  _cacheElements() {
    this.elTypeBtns = this.bannerEl.querySelectorAll('[data-challenge]');
    this.elPromptText = this.bannerEl.querySelector('#game-prompt-text');
    this.elScore = this.bannerEl.querySelector('#game-score');
    this.elRepeatBtn = this.bannerEl.querySelector('#game-repeat-btn');
    this.elBabyTray = this.bannerEl.querySelector('#game-baby-tray');
    this.elBabyMom = this.bannerEl.querySelector('#game-baby-mom');
    this.elBabyChoices = this.bannerEl.querySelector('#game-baby-choices');

    this.elWriteScore = this.writeModalEl.querySelector('#write-score');
    this.elWriteRepeatBtn = this.writeModalEl.querySelector('#write-repeat-btn');
    this.elWriteCloseBtn = this.writeModalEl.querySelector('#write-close-btn');
    this.elWritePrompt = this.writeModalEl.querySelector('#write-prompt-text');
    this.elWriteStepUpper = this.writeModalEl.querySelector('#write-step-upper');
    this.elWriteStepLower = this.writeModalEl.querySelector('#write-step-lower');
    this.elWriteClearBtn = this.writeModalEl.querySelector('#trace-clear-btn');
  }

  _bindEvents() {
    this.elTypeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setChallenge(btn.dataset.challenge);
      });
    });

    this.elRepeatBtn.addEventListener('click', () => {
      if (this.target) {
        this.audio.speakGamePrompt(this.challenge, this.target);
      }
    });

    this.elWriteRepeatBtn.addEventListener('click', () => {
      if (this.target) {
        this.audio.speakGamePrompt('write', this.target);
      }
    });

    this.elWriteCloseBtn.addEventListener('click', () => {
      this._closeWriteModal();
      this.setChallenge('letter');
    });

    this.elWriteClearBtn.addEventListener('click', () => {
      if (this.target) {
        this.tracer.setLetter(this.target, this.writeStep);
        requestAnimationFrame(() => this.tracer.resize());
      }
    });

    this.rewardEl.addEventListener('click', () => this._dismissReward());
  }

  start() {
    this.active = true;
    this._syncScoreUI();
    this.nextRound();
  }

  stop() {
    this.active = false;
    this.locked = false;
    clearTimeout(this._nextTimer);
    clearTimeout(this._writeTimer);
    clearTimeout(this._rewardTimer);
    this._closeWriteModal();
    this.rewardEl.classList.remove('visible');
    if (this.score >= 100) {
      this.score = 0;
      this._saveScore(0);
      this._syncScoreUI();
    }
    this.onClearHints();
  }

  setChallenge(challenge) {
    this.challenge = challenge;
    this.elTypeBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.challenge === challenge);
    });
    if (challenge !== 'write') {
      this._closeWriteModal();
    }
    this.nextRound();
  }

  _closeWriteModal() {
    clearTimeout(this._writeTimer);
    this.writeModalEl.classList.remove('visible');
  }

  _updateWriteSteps(step) {
    if (!this.target) return;
    if (step === 'upper') {
      this.elWriteStepUpper.textContent = `1. 写大写 ${this.target.letter}`;
      this.elWriteStepUpper.classList.add('is-current');
      this.elWriteStepUpper.classList.remove('is-done');
      this.elWriteStepLower.textContent = `2. 写小写 ${this.target.lower}`;
      this.elWriteStepLower.classList.remove('is-current', 'is-done');
    } else if (step === 'lower') {
      this.elWriteStepUpper.textContent = `✔ 1. 大写 ${this.target.letter}`;
      this.elWriteStepUpper.classList.remove('is-current');
      this.elWriteStepUpper.classList.add('is-done');
      this.elWriteStepLower.textContent = `2. 写小写 ${this.target.lower}`;
      this.elWriteStepLower.classList.add('is-current');
      this.elWriteStepLower.classList.remove('is-done');
    } else {
      this.elWriteStepUpper.textContent = `✔ 1. 大写 ${this.target.letter}`;
      this.elWriteStepUpper.classList.remove('is-current');
      this.elWriteStepUpper.classList.add('is-done');
      this.elWriteStepLower.textContent = `✔ 2. 小写 ${this.target.lower}`;
      this.elWriteStepLower.classList.remove('is-current');
      this.elWriteStepLower.classList.add('is-done');
    }
  }

  addScore(points) {
    if (!points || points <= 0) return false;
    const reachedGoal = this.score + points >= 100;
    this.score = reachedGoal ? 100 : this.score + points;
    this._syncScoreUI();
    if (reachedGoal) {
      this._saveScore(0);
      this._showReward();
      return true;
    }
    this._saveScore();
    return false;
  }

  _showReward() {
    this.locked = true;
    this._rewardClosing = false;
    clearTimeout(this._nextTimer);
    clearTimeout(this._writeTimer);
    clearTimeout(this._rewardTimer);

    this.rewardEl.classList.add('visible');
    this.audio.playSuccess();
    this.audio.speakCheer();
    if (typeof this.onReward === 'function') {
      this.onReward();
    }

    this._rewardTimer = setTimeout(() => {
      this._dismissReward();
    }, 4000);
  }

  _dismissReward() {
    if (this._rewardClosing) return;
    this._rewardClosing = true;
    clearTimeout(this._rewardTimer);
    this.rewardEl.classList.remove('visible');
    this.score = 0;
    this._saveScore();
    this._syncScoreUI();
    this.locked = false;
    if (this.active) {
      this.nextRound();
    }
  }

  nextRound() {
    if (!this.active) return;
    clearTimeout(this._nextTimer);
    clearTimeout(this._writeTimer);
    this.locked = false;
    this.wrongCount = 0;
    this.onClearHints();
    this._syncScoreUI();

    const pool = LETTERS_DATA.filter((item) => !this.target || item.letter !== this.target.letter);
    this.target = pool[Math.floor(Math.random() * pool.length)];

    this.elBabyTray.classList.toggle('active', this.challenge === 'baby');

    if (this.challenge === 'write') {
      this.elPromptText.textContent = `写一写字母 ${this.target.letter} ${this.target.lower}！`;
      this.writeStep = 'upper';
      this.writeModalEl.classList.add('visible');
      this.elWritePrompt.textContent = `听一听，先写大写 ${this.target.letter}，再写小写 ${this.target.lower}`;
      this._updateWriteSteps('upper');
      this.tracer.setLetter(this.target, 'upper');
      requestAnimationFrame(() => this.tracer.resize());
      this.audio.speakGamePrompt('write', this.target);
      return;
    }

    this._closeWriteModal();
    if (this.challenge === 'letter') {
      this.elPromptText.textContent = '仔细听一听，在键盘上找出这个字母吧！';
    } else if (this.challenge === 'sound') {
      this.elPromptText.textContent = '听听看是谁的发音？点出发出这个音的字母！';
    } else {
      this.elPromptText.textContent = `大字母 ${this.target.letter} 找不到它的小宝宝了，快帮帮它！`;
      this._renderBabyChoices();
    }

    this.audio.speakGamePrompt(this.challenge, this.target);
  }

  _renderBabyChoices() {
    this.elBabyMom.textContent = this.target.letter;
    this.elBabyChoices.innerHTML = '';

    const distractors = this.target.confusables.slice(0, 2);
    const options = [this.target.lower, ...distractors];
    for (let i = options.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }

    options.forEach((ch) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'baby-bubble';
      btn.dataset.lower = ch;
      btn.textContent = ch;
      btn.addEventListener('click', () => this.handleBabyTap(ch, btn));
      this.elBabyChoices.appendChild(btn);
    });
  }

  handleBoardLetterTap(letterObj, keyEl) {
    if (!this.active || this.locked || !this.target || this.challenge === 'write') return;

    if (this.challenge === 'baby') {
      this.audio.speakName(letterObj.letter);
      return;
    }

    if (letterObj.letter === this.target.letter) {
      this._winRound(keyEl);
    } else {
      this._missRound(keyEl);
    }
  }

  handleBabyTap(lowerChar, bubbleEl) {
    if (!this.active || this.locked || !this.target) return;
    if (lowerChar === this.target.lower) {
      this._winRound(bubbleEl);
    } else {
      this._missRound(bubbleEl);
    }
  }

  handleWriteComplete(caseType) {
    if (!this.active || this.locked || !this.target || this.challenge !== 'write') return;
    if (caseType === 'upper') {
      this._updateWriteSteps('lower');
      if (this.addScore(1)) return;
      this.audio.playSparkle();
      this._writeTimer = setTimeout(() => {
        if (!this.active || this.challenge !== 'write' || !this.target) return;
        this.writeStep = 'lower';
        this.tracer.setLetter(this.target, 'lower');
        requestAnimationFrame(() => this.tracer.resize());
      }, 900);
    } else {
      this._updateWriteSteps('done');
      if (this.addScore(1)) return;
      this.audio.playSuccess();
      this.audio.speakCheer();
      if (typeof this.onCelebrate === 'function') {
        this.onCelebrate();
      }
      this._writeTimer = setTimeout(() => {
        this.nextRound();
      }, 1600);
    }
  }

  handleWriteError(strokeIdx) {
    if (!this.active || !this.target || this.challenge !== 'write') return;
    this.audio.playGentleBoing();
    this.audio.speakTryAgain();
    this.tracer.playDemo(strokeIdx);
  }

  _winRound(correctEl) {
    this.locked = true;
    const points = this.wrongCount === 0 ? 2 : this.wrongCount === 1 ? 1 : 0;
    if (points === 2) {
      this.elPromptText.textContent = `太棒啦！一次答对，就是 ${this.target.letter} ${this.target.lower}！+2分 🎉`;
    } else if (points === 1) {
      this.elPromptText.textContent = `答对啦！就是 ${this.target.letter} ${this.target.lower}！+1分 👍`;
    } else {
      this.elPromptText.textContent = `找到啦！就是 ${this.target.letter} ${this.target.lower}！（提示后不加分，下一题加油）`;
    }

    if (correctEl) {
      correctEl.classList.add('is-correct');
    }
    this.audio.playSuccess();
    this.audio.speakCheer();
    if (typeof this.onCelebrate === 'function') {
      this.onCelebrate();
    }

    if (points > 0 && this.addScore(points)) return;

    this._nextTimer = setTimeout(() => {
      this.nextRound();
    }, 1950);
  }

  _missRound(wrongEl) {
    this.wrongCount += 1;
    if (wrongEl) {
      wrongEl.classList.remove('is-wrong');
      void wrongEl.offsetWidth;
      wrongEl.classList.add('is-wrong');
    }
    this.audio.playGentleBoing();
    this.audio.speakTryAgain();

    if (this.wrongCount >= 2) {
      if (this.challenge === 'baby') {
        const rightBubble = this.elBabyChoices.querySelector(
          `[data-lower="${this.target.lower}"]`
        );
        if (rightBubble) rightBubble.classList.add('hint-pulse');
      } else {
        this.onHighlightHint(this.target.letter);
      }
    }
  }
}
