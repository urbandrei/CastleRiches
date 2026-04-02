import { Gem, GEM_COLORS, GEM_HIGHLIGHT, GEM_SHAPES, REGULAR_GEMS, randomGemType, randomOverlay } from './gem.js';
import { findMatches } from './matcher.js';
import { Match3Animator } from './animator.js';
import { ZONE_MATCH3, CANVAS_HEIGHT } from '../constants.js';
import { input } from '../input.js';

const GRID_COLS = 6;
const CELL_SIZE = Math.floor(ZONE_MATCH3.w / GRID_COLS);         // 71
const GRID_ROWS = Math.floor(CANVAS_HEIGHT / CELL_SIZE);          // 10
const GRID_W = GRID_COLS * CELL_SIZE;
const GRID_H = GRID_ROWS * CELL_SIZE;
const GRID_X = ZONE_MATCH3.x + Math.floor((ZONE_MATCH3.w - GRID_W) / 2);
const GRID_Y = Math.floor((CANVAS_HEIGHT - GRID_H) / 2);
const HIT_RADIUS = CELL_SIZE / 2;  // Circular hitbox, tangent to neighbors
const GEM_RADIUS = CELL_SIZE / 2 - 2; // Tiny visual gap
const LERP_SPEED = 20;
const SETTLE_TIME = 0.3;
const CLEAR_TIME = 0.25;

export class Match3Grid {
  constructor() {
    this.rows = GRID_ROWS;
    this.cols = GRID_COLS;
    this.cells = [];
    this.animator = new Match3Animator();

    this.gridState = 'idle';

    // Drag
    this.dragGem = null;
    this.dragRow = -1;
    this.dragCol = -1;
    this.dragMouseX = 0;
    this.dragMouseY = 0;
    this.dragTrail = [];

    // Resolution
    this.settleTimer = 0;
    this.comboCount = 0;

    // Juice
    this.shakeX = 0;
    this.shakeY = 0;
    this.shakeIntensity = 0;
    this.flashAlpha = 0;
    this.floatingTexts = [];

    this._pendingEvents = { goldEarned: 0, archersSpawned: 0, soldiersSpawned: 0, bombDamage: 0, bombRadius: 0 };
    this.goldArcs = []; // { x, y, tx, ty, timer, maxTimer, text }
    this._initGrid();
  }

  // ── Init ──

  _initGrid() {
    this.cells = Array.from({ length: this.rows }, () => Array(this.cols).fill(null));
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        this.cells[r][c] = this._createGemNoMatch(r, c);
      }
    }
  }

  _newGem(row, col) {
    return new Gem(randomGemType(), row, col, randomOverlay());
  }

  _createGemNoMatch(row, col) {
    for (let i = 0; i < 50; i++) {
      const gem = this._newGem(row, col);
      this.cells[row][col] = gem;
      if (findMatches(this.cells, this.rows, this.cols).length === 0) return gem;
      this.cells[row][col] = null;
    }
    const type = this._safeFallback(row, col);
    return new Gem(type, row, col, randomOverlay());
  }

  _safeFallback(row, col) {
    const avoid = new Set();
    for (const [dr, dc] of [[-1,0],[-2,0],[0,-1],[0,-2]]) {
      const r = row + dr, c = col + dc;
      if (r >= 0 && c >= 0 && this.cells[r]?.[c]) avoid.add(this.cells[r][c].type);
    }
    for (const t of REGULAR_GEMS) {
      if (!avoid.has(t)) return t;
    }
    return REGULAR_GEMS[0];
  }

  // ── Update ──

  update(dt) {
    this._pendingEvents = { goldEarned: 0, archersSpawned: 0, soldiersSpawned: 0, bombDamage: 0, bombRadius: 0 };
    this._updateGemVisuals(dt);
    this._updateGoldArcs(dt);
    this._updateJuice(dt);

    switch (this.gridState) {
      case 'idle':     this._handleDragStart(); break;
      case 'dragging': this._handleDragging();  break;
      case 'clearing':
        this.animator.update(dt);
        if (this.animator.isIdle) this._onClearDone();
        break;
      case 'settling':
        this.settleTimer -= dt;
        if (this.settleTimer <= 0) this._checkCascade();
        break;
    }
    return this._pendingEvents;
  }

  _updateGemVisuals(dt) {
    const f = Math.min(LERP_SPEED * dt, 1);
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const gem = this.cells[r][c];
        if (!gem) continue;
        gem.visualX += (gem.col - gem.visualX) * f;
        gem.visualY += (gem.row - gem.visualY) * f;
        if (Math.abs(gem.visualX - gem.col) < 0.01) gem.visualX = gem.col;
        if (Math.abs(gem.visualY - gem.row) < 0.01) gem.visualY = gem.row;
      }
    }
  }

  _updateJuice(dt) {
    if (this.shakeIntensity > 0) {
      this.shakeX = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeY = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.pow(0.02, dt);
      if (this.shakeIntensity < 0.3) {
        this.shakeIntensity = 0; this.shakeX = 0; this.shakeY = 0;
      }
    }
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 3);

    for (const ft of this.floatingTexts) {
      ft.y += ft.vy * dt;
      ft.timer -= dt;
      ft.scale += ft.scaleVel * dt;
      if (ft.scaleVel > 0) ft.scaleVel *= Math.pow(0.1, dt);
    }
    this.floatingTexts = this.floatingTexts.filter(ft => ft.timer > 0);
  }

  _updateGoldArcs(dt) {
    for (const ga of this.goldArcs) {
      ga.timer += dt;
      const t = Math.min(ga.timer / ga.maxTimer, 1);
      // Parabolic arc from start to gold counter
      ga.cx = ga.sx + (ga.tx - ga.sx) * t;
      ga.cy = ga.sy + (ga.ty - ga.sy) * t - 120 * Math.sin(Math.PI * t);
    }
    this.goldArcs = this.goldArcs.filter(ga => ga.timer < ga.maxTimer);
  }

  // ── Drag ──

  _handleDragStart() {
    if (!input.isMouseJustPressed()) return;
    const pos = input.getMousePos();
    const gc = this._pixelToGrid(pos, true); // circular hitbox for pickup
    if (!gc || !this.cells[gc.row][gc.col]) return;

    this.gridState = 'dragging';
    this.dragGem = this.cells[gc.row][gc.col];
    this.cells[gc.row][gc.col] = null;
    this.dragRow = gc.row;
    this.dragCol = gc.col;
    this.dragMouseX = pos.x;
    this.dragMouseY = pos.y;
    this.dragTrail = [];
  }

  _handleDragging() {
    const pos = input.getMousePos();
    this.dragMouseX = pos.x;
    this.dragMouseY = pos.y;

    this.dragTrail.push({ x: pos.x, y: pos.y });
    if (this.dragTrail.length > 18) this.dragTrail.shift();

    if (!input.isMouseDown()) { this._dropGem(); return; }

    const gc = this._pixelToGrid(pos, false); // rectangular during drag for smooth feel
    if (!gc || (gc.row === this.dragRow && gc.col === this.dragCol)) return;

    const displaced = this.cells[gc.row][gc.col];
    if (displaced) {
      this.cells[this.dragRow][this.dragCol] = displaced;
      displaced.visualX = gc.col;
      displaced.visualY = gc.row;
      displaced.row = this.dragRow;
      displaced.col = this.dragCol;
    } else {
      this.cells[this.dragRow][this.dragCol] = null;
    }
    this.cells[gc.row][gc.col] = null;
    this.dragRow = gc.row;
    this.dragCol = gc.col;
  }

  _dropGem() {
    this.cells[this.dragRow][this.dragCol] = this.dragGem;
    this.dragGem.row = this.dragRow;
    this.dragGem.col = this.dragCol;
    this.dragGem.visualX = this.dragCol;
    this.dragGem.visualY = this.dragRow;
    this.dragGem = null;
    this.dragTrail = [];
    this.comboCount = 0;
    this._checkCascade();
  }

  // ── Resolution ──

  _checkCascade() {
    const matches = findMatches(this.cells, this.rows, this.cols);
    if (matches.length === 0) {
      this.gridState = 'idle';
      if (this.comboCount > 1) {
        this._addText(`${this.comboCount} COMBO!`, GRID_X + GRID_W / 2, GRID_Y + GRID_H / 2,
          this._comboColor(this.comboCount), 26 + this.comboCount * 3, 1.8, -25);
        this.shakeIntensity = Math.min(4 + this.comboCount * 3, 16);
      }
      // Combo bombs: scale from small/local to enormous/screen-wide
      if (this.comboCount >= 7) {
        this._pendingEvents.bombDamage = 120;
        this._pendingEvents.bombRadius = 400;
        this._addText('MEGA BOMB!', GRID_X + GRID_W / 2, GRID_Y + GRID_H / 2 + 40, '#ff4400', 30, 1.5, -20);
      } else if (this.comboCount >= 5) {
        this._pendingEvents.bombDamage = 60;
        this._pendingEvents.bombRadius = 220;
        this._addText('BOMB!', GRID_X + GRID_W / 2, GRID_Y + GRID_H / 2 + 40, '#ff8800', 24, 1.3, -20);
      } else if (this.comboCount >= 3) {
        this._pendingEvents.bombDamage = 30;
        this._pendingEvents.bombRadius = 120;
        this._addText('bomb!', GRID_X + GRID_W / 2, GRID_Y + GRID_H / 2 + 40, '#ffaa44', 18, 1.0, -20);
      }
      return;
    }

    this.comboCount++;
    this._processRewards(matches);

    const toClear = new Map();
    for (const m of matches)
      for (const c of m.cells)
        toClear.set(`${c.row},${c.col}`, this.cells[c.row][c.col]);
    const gems = [...toClear.values()].filter(Boolean);

    this.shakeIntensity = Math.min(3 + this.comboCount * 2, 14);
    if (this.comboCount > 1) this.flashAlpha = Math.min(0.1 + this.comboCount * 0.06, 0.4);

    this.gridState = 'clearing';
    this.animator.startClearing(gems, CLEAR_TIME);
  }

  _onClearDone() {
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++)
        if (this.cells[r][c]?.alpha <= 0) this.cells[r][c] = null;
    this._applyGravity();
    this.gridState = 'settling';
    this.settleTimer = SETTLE_TIME;
  }

  _applyGravity() {
    for (let c = 0; c < this.cols; c++) {
      let wr = this.rows - 1;
      for (let r = this.rows - 1; r >= 0; r--) {
        if (this.cells[r][c]) {
          if (r !== wr) {
            const gem = this.cells[r][c];
            this.cells[wr][c] = gem;
            this.cells[r][c] = null;
            gem.visualY = gem.row;
            gem.row = wr;
            gem.col = c;
          }
          wr--;
        }
      }
      for (let r = wr; r >= 0; r--) {
        const gem = this._newGem(r, c);
        gem.visualY = r - (wr - r + 1);
        gem.visualX = c;
        this.cells[r][c] = gem;
      }
    }
  }

  // ── Rewards ──

  _processRewards(matches) {
    const comboMult = 1 + 0.25 * (this.comboCount - 1);
    for (const match of matches) {
      const len = match.length;
      const goldPerGem = len >= 6 ? 40 : len >= 5 ? 25 : len >= 4 ? 15 : 10;
      const gold = Math.floor(goldPerGem * match.regularCount * comboMult);

      this._pendingEvents.goldEarned += gold;
      if (match.hasArcher) this._pendingEvents.archersSpawned++;
      if (match.hasSoldier) this._pendingEvents.soldiersSpawned++;

      const avgC = match.cells.reduce((s, c) => s + c.col, 0) / len;
      const avgR = match.cells.reduce((s, c) => s + c.row, 0) / len;
      const cx = GRID_X + avgC * CELL_SIZE + CELL_SIZE / 2;
      const cy = GRID_Y + avgR * CELL_SIZE + CELL_SIZE / 2;

      if (gold > 0) {
        // Gold arc toward the counter (wall panel gold display ~746, 72)
        this.goldArcs.push({
          sx: cx, sy: cy,
          tx: 746, ty: 72,
          cx: cx, cy: cy,
          timer: 0, maxTimer: 0.6,
          text: `+${gold}`,
        });
      }
      if (len >= 6) this._addText('MEGA!', cx, cy - 22, '#ff44ff', 24, 1.3, -30);
      else if (len >= 5) this._addText('5-MATCH!', cx, cy - 22, '#ff44ff', 20, 1.2, -30);
      else if (len >= 4) this._addText('4-MATCH!', cx, cy - 22, '#44ffff', 17, 1.0, -30);
      if (match.hasArcher) this._addText('+ARCHER', cx, cy + 18, '#aa55ff', 14, 1.0, -40);
      if (match.hasSoldier) this._addText('+SOLDIER', cx, cy + 18, '#ff8844', 14, 1.0, -40);
    }
    if (this.comboCount > 1) {
      this._addText(`COMBO x${this.comboCount}`, GRID_X + GRID_W / 2, GRID_Y + 30,
        this._comboColor(this.comboCount), 22 + this.comboCount * 2, 1.0, -18);
    }
  }

  _addText(text, x, y, color, fontSize, duration, vy) {
    this.floatingTexts.push({ text, x, y, color, fontSize,
      timer: duration, maxTimer: duration, vy, scale: 1, scaleVel: 0.2 });
  }

  _comboColor(n) {
    const c = ['#ffffff','#44ffff','#44ff44','#ffff44','#ff88ff','#ff4444'];
    return c[Math.min(n - 1, c.length - 1)];
  }

  // ── Hit detection ──

  _pixelToGrid(pos, circular) {
    const col = Math.floor((pos.x - GRID_X) / CELL_SIZE);
    const row = Math.floor((pos.y - GRID_Y) / CELL_SIZE);
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return null;
    if (circular) {
      const cx = GRID_X + col * CELL_SIZE + CELL_SIZE / 2;
      const cy = GRID_Y + row * CELL_SIZE + CELL_SIZE / 2;
      const dx = pos.x - cx, dy = pos.y - cy;
      if (dx * dx + dy * dy > HIT_RADIUS * HIT_RADIUS) return null;
    }
    return { row, col };
  }

  // ── Rendering ──

  render(ctx) {
    ctx.save();
    ctx.translate(this.shakeX, this.shakeY);

    // Background
    ctx.fillStyle = '#0a0e1a';
    ctx.fillRect(GRID_X, GRID_Y, GRID_W, GRID_H);

    // Checkerboard
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const x = GRID_X + c * CELL_SIZE;
        const y = GRID_Y + r * CELL_SIZE;
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111a30' : '#0d1528';
        ctx.fillRect(x, y, CELL_SIZE, CELL_SIZE);
      }
    }

    // Drop-zone highlight
    if (this.gridState === 'dragging') {
      const cx = GRID_X + this.dragCol * CELL_SIZE + CELL_SIZE / 2;
      const cy = GRID_Y + this.dragRow * CELL_SIZE + CELL_SIZE / 2;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.arc(cx, cy, HIT_RADIUS, 0, Math.PI * 2);
      ctx.fill();
    }

    // Flash
    if (this.flashAlpha > 0) {
      ctx.fillStyle = `rgba(255,255,255,${this.flashAlpha})`;
      ctx.fillRect(GRID_X, GRID_Y, GRID_W, GRID_H);
    }

    // Drag trail
    if (this.gridState === 'dragging' && this.dragTrail.length > 1 && this.dragGem) {
      const color = GEM_COLORS[this.dragGem.type];
      for (let i = 0; i < this.dragTrail.length; i++) {
        ctx.globalAlpha = (i / this.dragTrail.length) * 0.25;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(this.dragTrail[i].x, this.dragTrail[i].y, GEM_RADIUS * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Grid gems
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const gem = this.cells[r][c];
        if (!gem || gem.alpha <= 0 || gem.scale <= 0) continue;
        const cx = GRID_X + gem.visualX * CELL_SIZE + CELL_SIZE / 2;
        const cy = GRID_Y + gem.visualY * CELL_SIZE + CELL_SIZE / 2;
        this._drawGem(ctx, gem, cx, cy, GEM_RADIUS * gem.scale, gem.alpha);
      }
    }

    // Held gem
    if (this.gridState === 'dragging' && this.dragGem) {
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.arc(this.dragMouseX + 3, this.dragMouseY + 4, GEM_RADIUS + 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      this._drawGem(ctx, this.dragGem, this.dragMouseX, this.dragMouseY, GEM_RADIUS * 1.15, 1);
    }

    // Gold arcs
    for (const ga of this.goldArcs) {
      const t = ga.timer / ga.maxTimer;
      const alpha = t < 0.8 ? 1 : 1 - (t - 0.8) / 0.2;
      const sz = 12 + 4 * (1 - t);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#ffcc22';
      ctx.font = `bold ${Math.round(sz)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 3;
      ctx.strokeText(ga.text, ga.cx, ga.cy);
      ctx.fillText(ga.text, ga.cx, ga.cy);
    }
    ctx.globalAlpha = 1;

    // Floating texts
    for (const ft of this.floatingTexts) {
      const a = Math.max(0, Math.min(1, ft.timer / ft.maxTimer * 1.5));
      ctx.globalAlpha = a;
      const sz = Math.round(ft.fontSize * Math.min(ft.scale, 2));
      ctx.font = `bold ${sz}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 4;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    // Combo border glow
    if (this.comboCount > 1 && this.gridState !== 'idle') {
      ctx.strokeStyle = this._comboColor(this.comboCount);
      ctx.lineWidth = 3;
      ctx.globalAlpha = Math.min(0.15 + 0.05 * this.comboCount, 0.5);
      ctx.strokeRect(GRID_X - 1, GRID_Y - 1, GRID_W + 2, GRID_H + 2);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  // ── Gem drawing ──

  _drawGem(ctx, gem, cx, cy, R, alpha) {
    ctx.globalAlpha = alpha;
    const color = GEM_COLORS[gem.type];
    const hl = GEM_HIGHLIGHT[gem.type];
    const shape = GEM_SHAPES[gem.type];

    // Main shape
    ctx.fillStyle = color;
    this._shapePath(ctx, shape, cx, cy, R);
    ctx.fill();

    // Top highlight
    ctx.fillStyle = hl;
    ctx.globalAlpha = alpha * 0.25;
    ctx.beginPath();
    ctx.ellipse(cx, cy - R * 0.2, R * 0.65, R * 0.38, 0, Math.PI, 0);
    ctx.fill();
    ctx.globalAlpha = alpha;

    // Overlay icon (sword / bow)
    if (gem.overlay) {
      this._drawOverlay(ctx, gem.overlay, cx, cy, R);
    }

    ctx.globalAlpha = 1;
  }

  _shapePath(ctx, shape, cx, cy, R) {
    ctx.beginPath();
    switch (shape) {
      case 'circle':
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        break;

      case 'diamond': {
        const d = R * 0.95;
        ctx.moveTo(cx, cy - d);
        ctx.lineTo(cx + d, cy);
        ctx.lineTo(cx, cy + d);
        ctx.lineTo(cx - d, cy);
        ctx.closePath();
        break;
      }

      case 'hexagon':
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI / 2 + i * Math.PI / 3;
          const x = cx + R * 0.95 * Math.cos(a);
          const y = cy + R * 0.95 * Math.sin(a);
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.closePath();
        break;

      case 'star': {
        const outer = R * 0.95;
        const inner = R * 0.42;
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + i * Math.PI / 5;
          const r = i % 2 === 0 ? outer : inner;
          const x = cx + r * Math.cos(a);
          const y = cy + r * Math.sin(a);
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.closePath();
        break;
      }
    }
  }

  // ── Overlay icons ──

  _drawOverlay(ctx, overlay, cx, cy, R) {
    ctx.strokeStyle = '#fff';
    ctx.fillStyle = '#fff';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha *= 0.85;

    if (overlay === 'soldier') {
      this._drawSword(ctx, cx, cy, R);
    } else {
      this._drawBow(ctx, cx, cy, R);
    }
  }

  _drawSword(ctx, cx, cy, R) {
    const s = R * 0.55;
    // Blade
    ctx.beginPath();
    ctx.moveTo(cx, cy - s);
    ctx.lineTo(cx, cy + s * 0.35);
    ctx.stroke();
    // Tip
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.15, cy - s * 0.7);
    ctx.lineTo(cx, cy - s);
    ctx.lineTo(cx + s * 0.15, cy - s * 0.7);
    ctx.fill();
    // Crossguard
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.45, cy + s * 0.15);
    ctx.lineTo(cx + s * 0.45, cy + s * 0.15);
    ctx.stroke();
    // Handle
    ctx.beginPath();
    ctx.moveTo(cx, cy + s * 0.35);
    ctx.lineTo(cx, cy + s * 0.7);
    ctx.stroke();
    // Pommel
    ctx.beginPath();
    ctx.arc(cx, cy + s * 0.78, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawBow(ctx, cx, cy, R) {
    const s = R * 0.55;
    // Bow arc
    ctx.beginPath();
    ctx.arc(cx + s * 0.15, cy, s * 0.85, -Math.PI * 0.55, Math.PI * 0.55, true);
    ctx.stroke();
    // String
    const topX = cx + s * 0.15 + s * 0.85 * Math.cos(-Math.PI * 0.55);
    const topY = cy + s * 0.85 * Math.sin(-Math.PI * 0.55);
    const botX = cx + s * 0.15 + s * 0.85 * Math.cos(Math.PI * 0.55);
    const botY = cy + s * 0.85 * Math.sin(Math.PI * 0.55);
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.lineTo(botX, botY);
    ctx.stroke();
    // Arrow
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.8, cy);
    ctx.lineTo(cx + s * 0.15, cy);
    ctx.stroke();
    // Arrowhead
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.8, cy);
    ctx.lineTo(cx - s * 0.55, cy - s * 0.15);
    ctx.lineTo(cx - s * 0.55, cy + s * 0.15);
    ctx.closePath();
    ctx.fill();
  }
}
