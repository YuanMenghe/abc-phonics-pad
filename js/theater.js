/**
 * Independent "看一看" (Learn) page controller:
 * - Overview view: 26 handwritten (stroke-path) uppercase + lowercase letters grid; zero playback until user taps a letter
 * - Detail view: Header (< A a 👑 ⊞ >), center stroke animation + letter video + bottom multi-row A-Z picker bar
 */

import { LETTERS_DATA } from './letters-data.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

export class LetterTheater {
  constructor({ rootEl, audio, onNavigate, onPick }) {
    this.rootEl = rootEl;
    this.audio = audio;
    this.onNavigate = onNavigate;
    this.onPick = onPick;

    this.currentLetter = null;
    this.videoManifest = { segments: {} };
    this.showTimers = [];
    this.activeSegment = null;
    this.showToken = 0;
    this._loadedVideoSrc = null;
    this._videoActive = false;
    this._preloadFailed = false;
    this._videoStallTimer = null;

    this._cacheElements();
    this._renderOverview();
    this._renderPicker();
    this._bindEvents();
    this._loadVideoManifest();
    this.rootEl.dataset.view = 'overview';
  }

  _cacheElements() {
    this.elPair = this.rootEl.querySelector('#theater-letter-pair');
    this.elBadge = this.rootEl.querySelector('#theater-type-badge');
    this.elPrevBtn = this.rootEl.querySelector('#theater-prev');
    this.elHomeBtn = this.rootEl.querySelector('#theater-home');
    this.elNextBtn = this.rootEl.querySelector('#theater-next');
    this.elOverviewGrid = this.rootEl.querySelector('#overview-grid');

    this.elVideo = this.rootEl.querySelector('#theater-video');
    this.elVideoWrap = this.rootEl.querySelector('#video-player-wrap');
    this.elVideoLoading = this.rootEl.querySelector('#video-loading');
    this.elVideoLoadingText = this.rootEl.querySelector('#video-loading-text');
    this.elVideoPlayBtn = this.rootEl.querySelector('#video-play-btn');
    this.elSvgShowWrap = this.rootEl.querySelector('#svg-show-stage');
    this.elSvgShow = this.rootEl.querySelector('#show-strokes-svg');
    this.elReplayBtn = this.rootEl.querySelector('#show-replay-btn');
    this.elEmojiPop = this.rootEl.querySelector('#show-emoji-pop');
    this.elPhonicsPop = this.rootEl.querySelector('#show-phonics-pop');

    this.elPicker = this.rootEl.querySelector('#learn-picker');
    this.pickerButtons = new Map();
  }

  _renderOverview() {
    if (!this.elOverviewGrid) return;
    this.elOverviewGrid.innerHTML = '';

    LETTERS_DATA.forEach((item) => {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = `overview-cell group-${item.group}${item.isVowel ? ' is-vowel' : ''}`;
      cell.dataset.letter = item.letter;
      cell.setAttribute('aria-label', `查看字母 ${item.letter} ${item.lower}`);

      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('viewBox', '0 12 400 212');
      svg.setAttribute('class', 'ov-svg');
      svg.setAttribute('aria-hidden', 'true');

      for (const [y, cls] of [
        [88, 'ov-guide-mid'],
        [172, 'ov-guide-base'],
      ]) {
        const line = document.createElementNS(SVG_NS, 'line');
        line.setAttribute('x1', '12');
        line.setAttribute('x2', '388');
        line.setAttribute('y1', String(y));
        line.setAttribute('y2', String(y));
        line.setAttribute('class', cls);
        svg.appendChild(line);
      }

      const appendStrokes = (strokes, transformStr, pathClass) => {
        const group = document.createElementNS(SVG_NS, 'g');
        group.setAttribute('transform', transformStr);
        strokes.forEach((d) => {
          const path = document.createElementNS(SVG_NS, 'path');
          path.setAttribute('d', d);
          path.setAttribute('class', pathClass);
          path.setAttribute('fill', 'none');
          path.setAttribute('stroke-width', '22');
          path.setAttribute('stroke-linecap', 'round');
          path.setAttribute('stroke-linejoin', 'round');
          group.appendChild(path);
        });
        svg.appendChild(group);
      };

      appendStrokes(item.strokes.upper, 'translate(8, 6)', 'ov-path-upper');
      appendStrokes(item.strokes.lower, 'translate(188, 6)', 'ov-path-lower');

      cell.appendChild(svg);
      cell.addEventListener('click', () => {
        if (typeof this.onPick === 'function') {
          this.onPick(item.letter);
        }
      });
      this.elOverviewGrid.appendChild(cell);
    });
  }

  _renderPicker() {
    this.elPicker.innerHTML = '';
    this.pickerButtons.clear();

    LETTERS_DATA.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `picker-key group-${item.group}${item.isVowel ? ' is-vowel' : ''}`;
      btn.dataset.letter = item.letter;
      btn.innerHTML = `<b>${item.letter}</b><i>${item.lower}</i>`;
      btn.addEventListener('click', () => {
        if (typeof this.onPick === 'function') {
          this.onPick(item.letter);
        }
      });
      this.pickerButtons.set(item.letter, btn);
      this.elPicker.appendChild(btn);
    });
  }

  _bindEvents() {
    this.elPrevBtn.addEventListener('click', () => this.onNavigate(-1));
    if (this.elHomeBtn) {
      this.elHomeBtn.addEventListener('click', () => this.showOverview());
    }
    this.elNextBtn.addEventListener('click', () => this.onNavigate(1));
    this.elReplayBtn.addEventListener('click', () => this._startShow());

    this.elVideo.addEventListener('timeupdate', () => {
      if (this.activeSegment && this.elVideo.currentTime >= this.activeSegment.end) {
        this.elVideo.pause();
        this._renderStaticCard();
      }
    });

    this.elVideo.addEventListener('loadedmetadata', () => {
      if (this._videoActive && this.activeSegment && typeof this.activeSegment.start === 'number') {
        this.elVideo.currentTime = this.activeSegment.start;
      }
    });

    this.elVideo.addEventListener('playing', () => {
      this._clearVideoStallTimer();
      this._setVideoLoading(false);
      if (this.elVideoPlayBtn) {
        this.elVideoPlayBtn.classList.remove('visible');
      }
    });

    this.elVideo.addEventListener('canplay', () => {
      if (!this.elVideo.paused) {
        this._setVideoLoading(false);
      }
    });

    this.elVideo.addEventListener('waiting', () => {
      if (this._videoActive && !this.elVideo.paused) {
        this._setVideoLoading(true, '视频缓冲中…');
      }
    });

    this.elVideo.addEventListener('pause', () => {
      this._setVideoLoading(false);
    });

    this.elVideo.addEventListener('ended', () => {
      this._videoActive = false;
      this._clearVideoStallTimer();
      this._setVideoLoading(false);
      this._renderStaticCard();
    });

    this.elVideo.addEventListener('error', () => {
      if (!this._videoActive) {
        this._preloadFailed = true;
        return;
      }
      this._clearVideoStallTimer();
      this._setVideoLoading(false);
      this._showVideoPlayBtn('↻ 视频加载失败，点我重试');
    });

    if (this.elVideoPlayBtn) {
      this.elVideoPlayBtn.addEventListener('click', () => {
        if (!this.currentLetter) return;
        const token = this.showToken;
        const { videoSrc, seg } = this._resolveVideo(this.currentLetter);
        this.elVideoPlayBtn.classList.remove('visible');
        this.elVideoPlayBtn.textContent = '▶ 点我看视频';
        this.audio.stopVoice();
        this._videoActive = true;
        this.activeSegment = seg;
        const needReload =
          this._loadedVideoSrc !== videoSrc ||
          this._preloadFailed ||
          !!this.elVideo.error ||
          this.elVideo.networkState === 3 ||
          this.elVideo.readyState < 2;
        if (needReload) {
          this._ensureVideoLoaded(videoSrc, true);
        } else if (this.elVideo.ended) {
          this.elVideo.currentTime = seg && typeof seg.start === 'number' ? seg.start : 0;
        }
        if (this.elVideo.readyState < 3) {
          this._setVideoLoading(true, '视频加载中…');
        }
        this._startVideoStallTimer(token);
        const playPromise = this.elVideo.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch((err) => {
            if (this.showToken !== token) return;
            this._clearVideoStallTimer();
            this._setVideoLoading(false);
            const label = err && err.name === 'NotAllowedError' ? '▶ 点我看视频' : '↻ 点我重试';
            this._showVideoPlayBtn(label);
          });
        }
      });
    }

    if (typeof ResizeObserver !== 'undefined' && this.elSvgShowWrap) {
      let rafId = null;
      this._ro = new ResizeObserver(() => {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          rafId = null;
          if (
            this.currentLetter &&
            this.elReplayBtn.classList.contains('visible') &&
            !this.elVideoWrap.classList.contains('active')
          ) {
            this._buildShowSvg(this.currentLetter, false);
          }
        });
      });
      this._ro.observe(this.elSvgShowWrap);
    }
  }

  async _loadVideoManifest() {
    try {
      const resp = await fetch('./videos/manifest.json', { cache: 'no-cache' });
      if (resp.ok) {
        const data = await resp.json();
        if (data && typeof data === 'object' && data.segments) {
          this.videoManifest = data;
        }
      }
    } catch {
      // Offline / no manifest fallback
    }
  }

  showOverview() {
    this._stopMedia();
    this.audio.stopVoice();
    this.rootEl.dataset.view = 'overview';
  }

  stop() {
    this._stopMedia();
    this.audio.stopVoice();
  }

  setLetter(letterObj, { autoPlayShow = true } = {}) {
    if (!letterObj) return;
    this._stopMedia();
    this.currentLetter = letterObj;

    this.rootEl.dataset.view = 'detail';
    this.rootEl.dataset.group = String(letterObj.group);
    this.elPair.innerHTML = `<span class="pair-upper">${letterObj.letter}</span><span class="pair-lower">${letterObj.lower}</span>`;
    this.elBadge.textContent = letterObj.isVowel ? '👑 元音宝宝' : '✨ 辅音伙伴';
    this.elBadge.classList.toggle('is-vowel', letterObj.isVowel);

    this.pickerButtons.forEach((btn, key) => {
      btn.classList.toggle('is-active', key === letterObj.letter);
    });

    if (autoPlayShow) {
      this._startShow();
    } else {
      this._renderStaticCard();
    }
  }

  _resolveVideo(letterObj) {
    const key = letterObj.letter;
    const seg = this.videoManifest.segments?.[key];
    return {
      videoSrc: seg ? `./videos/${seg.file}` : `./videos/${key}.mp4`,
      seg: seg || null,
    };
  }

  _setVideoLoading(visible, text = '视频加载中…') {
    if (this.elVideoLoadingText && text) {
      this.elVideoLoadingText.textContent = text;
    }
    if (this.elVideoLoading) {
      this.elVideoLoading.classList.toggle('visible', Boolean(visible));
    }
  }

  _showVideoPlayBtn(label = '▶ 点我看视频') {
    this._clearVideoStallTimer();
    this._setVideoLoading(false);
    if (this.elVideoPlayBtn) {
      this.elVideoPlayBtn.textContent = label;
      this.elVideoPlayBtn.classList.add('visible');
    }
  }

  _clearVideoStallTimer() {
    clearTimeout(this._videoStallTimer);
    this._videoStallTimer = null;
  }

  _startVideoStallTimer(token) {
    this._clearVideoStallTimer();
    this._videoStallTimer = setTimeout(() => {
      if (
        this.showToken === token &&
        this._videoActive &&
        this.elVideo.readyState < 2 &&
        !(this.elVideoPlayBtn && this.elVideoPlayBtn.classList.contains('visible'))
      ) {
        this._showVideoPlayBtn('↻ 网络较慢，点我重试');
      }
    }, 10000);
  }

  _ensureVideoLoaded(videoSrc, forceReload = false) {
    if (
      forceReload ||
      this._loadedVideoSrc !== videoSrc ||
      this._preloadFailed ||
      this.elVideo.error ||
      this.elVideo.networkState === 3
    ) {
      this._loadedVideoSrc = videoSrc;
      this._preloadFailed = false;
      this.elVideo.preload = 'auto';
      this.elVideo.src = videoSrc;
      this.elVideo.load();
    }
  }

  _stopMedia() {
    this.showToken += 1;
    this._videoActive = false;
    this._clearVideoStallTimer();
    this._setVideoLoading(false);
    for (const timer of this.showTimers) {
      clearTimeout(timer);
    }
    this.showTimers = [];
    this.activeSegment = null;
    if (this.elVideoPlayBtn) {
      this.elVideoPlayBtn.classList.remove('visible');
      this.elVideoPlayBtn.textContent = '▶ 点我看视频';
    }
    try {
      this.elVideo.pause();
    } catch {
      // Ignore video pause error
    }
  }

  _getCssColor(varName, fallback) {
    try {
      const v = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
      if (v) return v;
    } catch {
      // Ignore read error
    }
    return fallback;
  }

  _startShow() {
    if (!this.currentLetter) return;
    this._stopMedia();
    const token = this.showToken;
    const letterObj = this.currentLetter;
    const { videoSrc } = this._resolveVideo(letterObj);
    this._ensureVideoLoaded(videoSrc, false);

    this.elVideoWrap.classList.remove('active');
    this.elSvgShowWrap.classList.add('active');
    this.elReplayBtn.classList.remove('visible');
    this.elEmojiPop.classList.remove('visible');
    this.elPhonicsPop.classList.remove('visible');

    const { upperEnd, totalDur } = this._buildShowSvg(letterObj, true);

    this.audio.speakName(letterObj.letter);
    const soundDelayMs = Math.max(1350, Math.round(upperEnd * 1000));
    this.showTimers.push(
      setTimeout(() => {
        if (this.showToken !== token) return;
        this.audio.speakSound(letterObj);
      }, soundDelayMs)
    );

    const videoStartMs = Math.round((Math.max(totalDur, 4.5) + 1.0) * 1000);
    this.showTimers.push(
      setTimeout(() => {
        if (this.showToken !== token) return;
        this._playVideoOrFallback(letterObj, token);
      }, videoStartMs)
    );
  }

  _playVideoOrFallback(letterObj, token) {
    if (this.showToken !== token) return;
    const { videoSrc, seg } = this._resolveVideo(letterObj);

    this.audio.stopVoice();
    this.elVideoWrap.classList.add('active');
    this.elSvgShowWrap.classList.remove('active');
    this.elReplayBtn.classList.remove('visible');
    if (this.elVideoPlayBtn) {
      this.elVideoPlayBtn.classList.remove('visible');
      this.elVideoPlayBtn.textContent = '▶ 点我看视频';
    }

    this._videoActive = true;
    this.activeSegment = seg;
    this._ensureVideoLoaded(videoSrc, false);

    if (this.elVideo.readyState >= 1) {
      this.elVideo.currentTime = seg && typeof seg.start === 'number' ? seg.start : 0;
    }
    if (this.elVideo.readyState < 3) {
      this._setVideoLoading(true, '视频加载中…');
    }
    this._startVideoStallTimer(token);

    const playPromise = this.elVideo.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch((err) => {
        if (this.showToken !== token) return;
        this._clearVideoStallTimer();
        this._setVideoLoading(false);
        const label = err && err.name === 'NotAllowedError' ? '▶ 点我看视频' : '↻ 视频加载失败，点我重试';
        this._showVideoPlayBtn(label);
      });
    }
  }

  _runEmojiFallback(letterObj, token) {
    this._videoActive = false;
    this._clearVideoStallTimer();
    this._setVideoLoading(false);
    this.elVideoWrap.classList.remove('active');
    this.elSvgShowWrap.classList.add('active');
    this._buildShowSvg(letterObj, false);

    this.elEmojiPop.textContent = letterObj.words[0].emoji;
    this.elPhonicsPop.textContent = `${letterObj.ipa} · ${letterObj.words[0].word}`;
    this.elEmojiPop.classList.add('visible');
    this.elPhonicsPop.classList.add('visible');
    this.audio.speakWord(letterObj.words[0]);

    this.showTimers.push(
      setTimeout(() => {
        if (this.showToken !== token) return;
        this._renderStaticCard();
      }, 2800)
    );
  }

  _renderStaticCard() {
    if (!this.currentLetter) return;
    this._videoActive = false;
    this._clearVideoStallTimer();
    this._setVideoLoading(false);
    this.elVideoWrap.classList.remove('active');
    this.elSvgShowWrap.classList.add('active');
    this.elEmojiPop.classList.remove('visible');
    this.elPhonicsPop.classList.remove('visible');
    this._buildShowSvg(this.currentLetter, false);
    this.elReplayBtn.classList.add('visible');
  }

  _buildShowSvg(letterObj, animate) {
    this.elSvgShow.innerHTML = '';
    const stageRect = this.elSvgShowWrap.getBoundingClientRect();
    const isVertical = stageRect.width > 20 && stageRect.height > stageRect.width * 0.9;
    const vbWidth = isVertical ? 205 : 400;
    this.elSvgShow.setAttribute('viewBox', isVertical ? '0 0 205 420' : '0 0 400 205');

    const upperInk = this._getCssColor(`--g${letterObj.group}-upper`, '#CF5236');
    const lowerInk = this._getCssColor('--ink-main', '#33303F');

    const defs = document.createElementNS(SVG_NS, 'defs');
    [
      ['show-arrow-upper', upperInk],
      ['show-arrow-lower', lowerInk],
    ].forEach(([id, color]) => {
      const marker = document.createElementNS(SVG_NS, 'marker');
      marker.setAttribute('id', id);
      marker.setAttribute('viewBox', '0 0 8 8');
      marker.setAttribute('refX', '5');
      marker.setAttribute('refY', '4');
      marker.setAttribute('markerWidth', '5');
      marker.setAttribute('markerHeight', '5');
      marker.setAttribute('orient', 'auto');
      const poly = document.createElementNS(SVG_NS, 'path');
      poly.setAttribute('d', 'M 0 1 L 7 4 L 0 7 Z');
      poly.setAttribute('fill', color);
      marker.appendChild(poly);
      defs.appendChild(marker);
    });
    this.elSvgShow.appendChild(defs);

    const guidesLayer = document.createElementNS(SVG_NS, 'g');
    const guideOffsets = isVertical ? [4, 214] : [6];
    guideOffsets.forEach((offY) => {
      for (const [y, stroke, width, dash] of [
        [34, '#E9DCC6', '1.5', '6 6'],
        [82, '#E9DCC6', '1.5', '4 6'],
        [166, '#D9AA6E', '2.5', 'none'],
        [192, '#EFE5D5', '1.2', '3 6'],
      ]) {
        const line = document.createElementNS(SVG_NS, 'line');
        line.setAttribute('x1', '0');
        line.setAttribute('x2', String(vbWidth));
        line.setAttribute('y1', String(y + offY));
        line.setAttribute('y2', String(y + offY));
        line.setAttribute('stroke', stroke);
        line.setAttribute('stroke-width', width);
        if (dash !== 'none') line.setAttribute('stroke-dasharray', dash);
        guidesLayer.appendChild(line);
      }
    });
    this.elSvgShow.appendChild(guidesLayer);

    const ghostLayer = document.createElementNS(SVG_NS, 'g');
    const inkLayer = document.createElementNS(SVG_NS, 'g');
    const badgeLayer = document.createElementNS(SVG_NS, 'g');
    this.elSvgShow.appendChild(ghostLayer);
    this.elSvgShow.appendChild(inkLayer);
    this.elSvgShow.appendChild(badgeLayer);

    const strokeDur = 0.8;
    const strokeGap = 0.25;

    const makeGroup = (strokes, transformStr, strokeColor, markerId, startDelay) => {
      const ghostGroup = document.createElementNS(SVG_NS, 'g');
      ghostGroup.setAttribute('transform', transformStr);

      const inkGroup = document.createElementNS(SVG_NS, 'g');
      inkGroup.setAttribute('transform', transformStr);

      const bGroup = document.createElementNS(SVG_NS, 'g');
      bGroup.setAttribute('transform', transformStr);

      let cursor = startDelay;
      let finishAt = startDelay;

      strokes.forEach((d, idx) => {
        const ghost = document.createElementNS(SVG_NS, 'path');
        ghost.setAttribute('d', d);
        ghost.setAttribute('fill', 'none');
        ghost.setAttribute('stroke', '#EFE5D5');
        ghost.setAttribute('stroke-width', '26');
        ghost.setAttribute('stroke-linecap', 'round');
        ghost.setAttribute('stroke-linejoin', 'round');
        ghostGroup.appendChild(ghost);

        const path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', d);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', strokeColor);
        path.setAttribute('stroke-width', '20');
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('stroke-linejoin', 'round');
        inkGroup.appendChild(path);

        const len = Math.max(10, path.getTotalLength());
        const p0 = path.getPointAtLength(0);
        const p1 = path.getPointAtLength(Math.min(16, len));
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const segD = Math.hypot(dx, dy);

        const bgBadge = document.createElementNS(SVG_NS, 'g');
        if (segD > 2) {
          const ux = dx / segD;
          const uy = dy / segD;
          const arrowLine = document.createElementNS(SVG_NS, 'line');
          arrowLine.setAttribute('x1', String(p0.x + ux * 10));
          arrowLine.setAttribute('y1', String(p0.y + uy * 10));
          arrowLine.setAttribute('x2', String(p0.x + ux * Math.max(18, Math.min(24, segD + 8))));
          arrowLine.setAttribute('y2', String(p0.y + uy * Math.max(18, Math.min(24, segD + 8))));
          arrowLine.setAttribute('stroke', strokeColor);
          arrowLine.setAttribute('stroke-width', '2.8');
          arrowLine.setAttribute('stroke-linecap', 'round');
          arrowLine.setAttribute('marker-end', `url(#${markerId})`);
          bgBadge.appendChild(arrowLine);
        }

        const circle = document.createElementNS(SVG_NS, 'circle');
        circle.setAttribute('cx', String(p0.x));
        circle.setAttribute('cy', String(p0.y));
        circle.setAttribute('r', '9.5');
        circle.setAttribute('fill', strokeColor);
        circle.setAttribute('stroke', '#FFFFFF');
        circle.setAttribute('stroke-width', '2.2');
        bgBadge.appendChild(circle);

        const num = document.createElementNS(SVG_NS, 'text');
        num.setAttribute('x', String(p0.x));
        num.setAttribute('y', String(p0.y + 3.5));
        num.setAttribute('text-anchor', 'middle');
        num.setAttribute('fill', '#FFFFFF');
        num.setAttribute('font-size', '10.5');
        num.setAttribute('font-weight', '800');
        num.textContent = String(idx + 1);
        bgBadge.appendChild(num);

        if (animate) {
          path.style.strokeDasharray = `${len}`;
          path.style.strokeDashoffset = `${len}`;
          path.style.transition = `stroke-dashoffset ${strokeDur}s cubic-bezier(.3, .8, .3, 1) ${cursor}s`;

          bgBadge.style.opacity = '0';
          bgBadge.style.transition = `opacity 0.25s ease ${cursor}s`;

          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              path.style.strokeDashoffset = '0';
              bgBadge.style.opacity = '1';
            });
          });
        }

        bGroup.appendChild(bgBadge);
        finishAt = cursor + strokeDur;
        cursor = finishAt + strokeGap;
      });

      ghostLayer.appendChild(ghostGroup);
      inkLayer.appendChild(inkGroup);
      badgeLayer.appendChild(bGroup);
      return finishAt;
    };

    const upperTransform = isVertical ? 'translate(2, 4)' : 'translate(10, 6) scale(1.0)';
    const lowerTransform = isVertical ? 'translate(2, 214)' : 'translate(184, 6) scale(1.0)';
    const upperEnd = makeGroup(letterObj.strokes.upper, upperTransform, upperInk, 'show-arrow-upper', 0.15);
    const totalDur = makeGroup(letterObj.strokes.lower, lowerTransform, lowerInk, 'show-arrow-lower', upperEnd + 0.35);
    return { upperEnd, totalDur };
  }
}
