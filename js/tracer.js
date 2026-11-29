/**
 * Interactive Touch & Mouse Finger Tracer on a normalized 200x200 coordinate space.
 * Enforces sequential per-stroke validation (coverage, off-track, wrong order, wrong direction)
 * and animates a corrective stroke demo when a child draws a stroke incorrectly.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

export class LetterTracer {
  constructor({ svgEl, canvasEl, progressFillEl, progressTextEl, stampEl, onComplete, onStrokeError }) {
    this.svgEl = svgEl;
    this.canvasEl = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this.progressFillEl = progressFillEl;
    this.progressTextEl = progressTextEl;
    this.stampEl = stampEl;
    this.onComplete = onComplete;
    this.onStrokeError = onStrokeError;

    this.letterObj = null;
    this.caseType = 'upper';
    this.strokeCps = [];
    this.strokeLens = [];
    this.strokeEnds = [];
    this.strokeCovered = [];
    this.badgeEls = [];
    this.currentStroke = 0;
    this.userPaths = [];
    this.activePath = null;
    this.isDrawing = false;
    this.completed = false;
    this.locked = false;
    this.inkColor = '#EE7B5F';
    this.dpr = window.devicePixelRatio || 1;
    this.canvasCssSize = 240;
    this._demoTimer = null;

    this._bindEvents();
  }

  _getInkColor(group) {
    try {
      const val = getComputedStyle(document.documentElement).getPropertyValue(`--g${group}-upper`).trim();
      if (val) return val;
    } catch {
      // Ignore style read errors
    }
    return '#CF5236';
  }

  _bindEvents() {
    this.canvasEl.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    this.canvasEl.addEventListener('pointermove', (e) => this._onPointerMove(e));
    window.addEventListener('pointerup', (e) => this._onPointerUp(e));
    window.addEventListener('pointercancel', (e) => this._onPointerUp(e));

    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(this.canvasEl.parentElement);
    }
  }

  setLetter(letterObj, caseType = 'upper') {
    this.letterObj = letterObj;
    this.caseType = caseType;
    this.inkColor = this._getInkColor(letterObj.group % 5);
    this._resetState();
    this._renderGuide();
    this._updateProgress();
    this.resize();
  }

  clear() {
    this._resetState();
    this._renderBadges();
    this._updateProgress();
    this.resize();
  }

  _resetState() {
    clearTimeout(this._demoTimer);
    this.locked = false;
    this.isDrawing = false;
    this.completed = false;
    this.currentStroke = 0;
    this.userPaths = [];
    this.activePath = null;
    this.strokeCovered = this.strokeCps.map(() => new Set());
    this.stampEl.classList.remove('visible');
    const demoGroup = this.svgEl.querySelector('.trace-demo-group');
    if (demoGroup) demoGroup.remove();
    this.ctx.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);
  }

  resize() {
    const parent = this.canvasEl.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;

    const side = Math.floor(Math.min(rect.width - 16, rect.height - 16));
    if (side < 20) return;

    const offX = Math.round((parent.clientWidth - side) / 2);
    const offY = Math.round((parent.clientHeight - side) / 2);
    const leftPx = `${offX}px`;
    const topPx = `${offY}px`;
    this.svgEl.style.left = leftPx;
    this.svgEl.style.top = topPx;
    this.canvasEl.style.left = leftPx;
    this.canvasEl.style.top = topPx;

    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const targetPx = Math.round(side * this.dpr);
    if (this.canvasCssSize === side && this.canvasEl.width === targetPx && this.canvasEl.height === targetPx) {
      return;
    }

    this.canvasCssSize = side;
    this.svgEl.style.width = `${side}px`;
    this.svgEl.style.height = `${side}px`;
    this.canvasEl.style.width = `${side}px`;
    this.canvasEl.style.height = `${side}px`;

    this.canvasEl.width = targetPx;
    this.canvasEl.height = targetPx;
    this._redrawAllUserPaths();
  }

  _renderGuide() {
    this.svgEl.innerHTML = '';
    this.strokeCps = [];
    this.strokeLens = [];
    this.strokeEnds = [];
    this.strokeCovered = [];
    this.badgeEls = [];
    if (!this.letterObj) return;

    const strokes = this.letterObj.strokes[this.caseType] || [];

    const guidesGroup = document.createElementNS(SVG_NS, 'g');
    guidesGroup.setAttribute('class', 'trace-ruled-lines');
    for (const [y, dash] of [
      [34, '6 6'],
      [82, '4 6'],
      [166, 'none'],
    ]) {
      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', '18');
      line.setAttribute('x2', '182');
      line.setAttribute('y1', String(y));
      line.setAttribute('y2', String(y));
      line.setAttribute('stroke', y === 166 ? '#D9C8B2' : '#EAE0D0');
      line.setAttribute('stroke-width', y === 166 ? '2.5' : '1.5');
      if (dash !== 'none') line.setAttribute('stroke-dasharray', dash);
      guidesGroup.appendChild(line);
    }
    this.svgEl.appendChild(guidesGroup);

    strokes.forEach((d) => {
      const bg = document.createElementNS(SVG_NS, 'path');
      bg.setAttribute('d', d);
      bg.setAttribute('fill', 'none');
      bg.setAttribute('stroke', '#F1EAE0');
      bg.setAttribute('stroke-width', '26');
      bg.setAttribute('stroke-linecap', 'round');
      bg.setAttribute('stroke-linejoin', 'round');
      this.svgEl.appendChild(bg);

      const dash = document.createElementNS(SVG_NS, 'path');
      dash.setAttribute('d', d);
      dash.setAttribute('fill', 'none');
      dash.setAttribute('stroke', '#CBB9A0');
      dash.setAttribute('stroke-width', '4.5');
      dash.setAttribute('stroke-dasharray', '9 9');
      dash.setAttribute('stroke-linecap', 'round');
      dash.setAttribute('stroke-linejoin', 'round');
      this.svgEl.appendChild(dash);

      const len = Math.max(1, dash.getTotalLength());
      const samples = len < 20 ? 3 : Math.max(8, Math.round(len / 13));
      const cps = [];
      for (let i = 0; i <= samples; i += 1) {
        const pt = dash.getPointAtLength((len * i) / samples);
        cps.push({ x: pt.x, y: pt.y });
      }
      this.strokeCps.push(cps);
      this.strokeLens.push(len);
      this.strokeCovered.push(new Set());
      const startPt = dash.getPointAtLength(0);
      const endPt = dash.getPointAtLength(len);
      this.strokeEnds.push({
        start: { x: startPt.x, y: startPt.y },
        end: { x: endPt.x, y: endPt.y },
      });
    });

    this._renderBadges();
  }

  _renderBadges() {
    this.badgeEls.forEach((el) => el.remove());
    this.badgeEls = [];
    if (!this.letterObj) return;

    const strokes = this.letterObj.strokes[this.caseType] || [];
    strokes.forEach((_, idx) => {
      const startPt = this.strokeEnds[idx]?.start;
      if (!startPt) return;

      const isCurrent = !this.completed && idx === this.currentStroke;
      const isDone = this.completed || idx < this.currentStroke;

      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('class', isCurrent ? 'trace-start-badge is-first' : 'trace-start-badge');

      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('cx', String(startPt.x));
      circle.setAttribute('cy', String(startPt.y));
      circle.setAttribute('r', isCurrent ? '11' : '9');
      circle.setAttribute('fill', isCurrent ? '#EE7B5F' : (isDone ? '#55A877' : '#A89B8C'));
      circle.setAttribute('stroke', '#FFFDF8');
      circle.setAttribute('stroke-width', '2.5');
      g.appendChild(circle);

      const num = document.createElementNS(SVG_NS, 'text');
      num.setAttribute('x', String(startPt.x));
      num.setAttribute('y', String(startPt.y + 3.8));
      num.setAttribute('text-anchor', 'middle');
      num.setAttribute('fill', '#FFFFFF');
      num.setAttribute('font-size', '11');
      num.setAttribute('font-weight', '800');
      num.textContent = String(idx + 1);
      g.appendChild(num);

      this.svgEl.appendChild(g);
      this.badgeEls.push(g);
    });
  }

  _toLogicalPoint(event) {
    if (
      event.target === this.canvasEl &&
      Number.isFinite(event.offsetX) &&
      Number.isFinite(event.offsetY) &&
      this.canvasCssSize > 0
    ) {
      return {
        x: (event.offsetX / this.canvasCssSize) * 200,
        y: (event.offsetY / this.canvasCssSize) * 200,
      };
    }
    const rect = this.canvasEl.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 200;
    const y = ((event.clientY - rect.top) / rect.height) * 200;
    return { x, y };
  }

  _onPointerDown(event) {
    if (!this.letterObj || this.locked || this.completed) return;
    event.preventDefault();
    this.resize();
    this.isDrawing = true;
    try {
      this.canvasEl.setPointerCapture(event.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
    const pt = this._toLogicalPoint(event);
    this.activePath = [pt];
    this.userPaths.push(this.activePath);
    this._drawDot(pt);
  }

  _onPointerMove(event) {
    if (!this.isDrawing || !this.activePath || this.locked) return;
    event.preventDefault();
    const pt = this._toLogicalPoint(event);
    const prev = this.activePath[this.activePath.length - 1];
    this.activePath.push(pt);
    this._drawSegment(prev, pt);
  }

  _onPointerUp() {
    if (!this.isDrawing) return;
    this.isDrawing = false;
    const path = this.activePath;
    this.activePath = null;
    this._evaluatePath(path);
  }

  _dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  _near(p, cps, r) {
    for (let i = 0; i < cps.length; i += 1) {
      if (this._dist(p, cps[i]) <= r) return true;
    }
    return false;
  }

  _completeCurrentStroke() {
    this.currentStroke += 1;
    this._renderBadges();
    this._updateProgress();
    if (this.currentStroke >= this.strokeCps.length) {
      this.completed = true;
      this._renderBadges();
      this.stampEl.classList.add('visible');
      if (typeof this.onComplete === 'function') {
        this.onComplete(this.letterObj, this.caseType);
      }
    }
  }

  _evaluatePath(path) {
    const cur = this.currentStroke;
    const curCps = this.strokeCps[cur];
    if (!curCps || !curCps.length) return;

    if (path && path.length >= 1 && (this.strokeLens[cur] || 0) < 20) {
      const hitDot = path.some((p) => this._near(p, curCps, 26));
      if (hitDot) {
        this._completeCurrentStroke();
        return;
      }
      if (this.userPaths[this.userPaths.length - 1] === path) {
        this.userPaths.pop();
        this._redrawAllUserPaths();
      }
      return;
    }

    if (!path || path.length < 3) {
      if (path && this.userPaths[this.userPaths.length - 1] === path) {
        this.userPaths.pop();
        this._redrawAllUserPaths();
      }
      return;
    }

    let totalLen = 0;
    for (let i = 1; i < path.length; i += 1) {
      totalLen += this._dist(path[i - 1], path[i]);
    }
    if (totalLen < 8) {
      if (this.userPaths[this.userPaths.length - 1] === path) {
        this.userPaths.pop();
        this._redrawAllUserPaths();
      }
      return;
    }

    const hitCur = new Set();
    curCps.forEach((cp, idx) => {
      if (this._near(cp, path, 24)) {
        hitCur.add(idx);
      }
    });
    const cov = hitCur.size / curCps.length;

    let offCount = 0;
    path.forEach((p) => {
      const nearAny = this.strokeCps.some((cps) => this._near(p, cps, 30));
      if (!nearAny) offCount += 1;
    });
    const off = offCount / path.length;

    let laterHit = false;
    for (let s = cur + 1; s < this.strokeCps.length; s += 1) {
      const otherCps = this.strokeCps[s];
      let hits = 0;
      otherCps.forEach((cp) => {
        if (this._near(cp, path, 24)) hits += 1;
      });
      if (otherCps.length > 0 && hits / otherCps.length >= 0.5 && cov < 0.5) {
        laterHit = true;
        break;
      }
    }

    let dirWrong = false;
    const ends = this.strokeEnds[cur];
    if (ends && this._dist(ends.start, ends.end) > 40) {
      const dStart = this._dist(path[0], ends.start);
      const dEnd = this._dist(path[0], ends.end);
      if (dEnd + 20 < dStart) {
        dirWrong = true;
      }
    }

    if (off > 0.35 || laterHit || dirWrong) {
      if (this.userPaths[this.userPaths.length - 1] === path) {
        this.userPaths.pop();
      }
      this._redrawAllUserPaths();
      if (typeof this.onStrokeError === 'function') {
        this.onStrokeError(cur);
      }
      return;
    }

    hitCur.forEach((idx) => this.strokeCovered[cur].add(idx));
    if (this.strokeCovered[cur].size / curCps.length >= 0.72) {
      this._completeCurrentStroke();
    }
  }

  playDemo(strokeIdx, done) {
    clearTimeout(this._demoTimer);
    const oldDemo = this.svgEl.querySelector('.trace-demo-group');
    if (oldDemo) oldDemo.remove();

    const d = this.letterObj?.strokes?.[this.caseType]?.[strokeIdx];
    if (!d) {
      this.locked = false;
      if (typeof done === 'function') done();
      return;
    }

    this.locked = true;
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', 'trace-demo-group');

    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#EE7B5F');
    path.setAttribute('stroke-width', '14');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    g.appendChild(path);
    this.svgEl.appendChild(g);

    const len = Math.max(10, path.getTotalLength());
    path.style.strokeDasharray = `${len}`;
    path.style.strokeDashoffset = `${len}`;
    path.style.transition = 'stroke-dashoffset 0.9s cubic-bezier(.3, .8, .3, 1)';
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        path.style.strokeDashoffset = '0';
      });
    });

    this._demoTimer = setTimeout(() => {
      g.remove();
      this.locked = false;
      if (typeof done === 'function') done();
    }, 1300);
  }

  _drawDot(pt) {
    const scale = this.canvasCssSize / 200;
    this.ctx.save();
    this.ctx.scale(this.dpr, this.dpr);
    this.ctx.fillStyle = this.inkColor;
    this.ctx.beginPath();
    this.ctx.arc(pt.x * scale, pt.y * scale, 10.5 * scale, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();
  }

  _drawSegment(a, b) {
    const scale = this.canvasCssSize / 200;
    this.ctx.save();
    this.ctx.scale(this.dpr, this.dpr);
    this.ctx.strokeStyle = this.inkColor;
    this.ctx.lineWidth = 21 * scale;
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
    this.ctx.beginPath();
    this.ctx.moveTo(a.x * scale, a.y * scale);
    this.ctx.lineTo(b.x * scale, b.y * scale);
    this.ctx.stroke();
    this.ctx.restore();
  }

  _redrawAllUserPaths() {
    this.ctx.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);
    for (const path of this.userPaths) {
      if (path.length === 0) continue;
      this._drawDot(path[0]);
      for (let i = 1; i < path.length; i += 1) {
        this._drawSegment(path[i - 1], path[i]);
      }
    }
  }

  _updateProgress() {
    const total = this.strokeCps.length;
    const ratio = total > 0 ? Math.min(1, this.currentStroke / total) : 0;
    const pct = Math.round(ratio * 100);
    if (this.progressFillEl) {
      this.progressFillEl.style.width = `${pct}%`;
    }
    if (this.progressTextEl) {
      this.progressTextEl.textContent = pct >= 100 ? '完成啦！⭐' : `${pct}%`;
    }
  }
}
