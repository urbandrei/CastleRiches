import { ZONE_BATTLEFIELD, ZONE_WALL, CANVAS_HEIGHT } from '../constants.js';
import { PlayerUnit, ARCHER_RANGE } from './unit.js';
import { Enemy } from './enemy.js';
import { WaveManager } from './wave.js';
import { Projectile } from './projectile.js';
import { stats } from '../systems/stats.js';
import { input } from '../input.js';

const WALL_X = ZONE_WALL.x;
const MELEE_RANGE = 36;
const MIN_Y = 60;
const MAX_Y = CANVAS_HEIGHT - 60;

// Formation columns
const COL_SPACING = 55;
const SOLDIER_COLS = 5;
const ARCHER_COLS = 2;
const SOLDIER_COL_START = WALL_X - 165;
const ARCHER_COL_START = WALL_X - 58;

// Castle parapets (3 positions on the wall)
const PARAPET_X = WALL_X + 10;
const PARAPET_POSITIONS = [
  { x: WALL_X - 5, y: 160 },
  { x: WALL_X - 5, y: 360 },
  { x: WALL_X - 5, y: 560 },
];

// Abilities
const ABILITIES = ['shoot', 'heal', 'rally'];
const ABILITY_LABELS = { shoot: 'SHOOT', heal: 'HEAL', rally: 'RALLY' };
const ABILITY_COLORS = { shoot: '#cc4444', heal: '#44cc44', rally: '#4488ff' };
const ABILITY_BTN_SIZE = 50;
const ABILITY_BTN_GAP = 10;
const ABILITY_BTN_Y = CANVAS_HEIGHT - ABILITY_BTN_SIZE - 10;
const ABILITY_BTN_START_X = 10;

export class Battlefield {
  constructor() {
    this.units = [];
    this.enemies = [];
    this.projectiles = [];
    this.waveManager = new WaveManager();

    // Castle archers
    this.castleCooldowns = PARAPET_POSITIONS.map(() => 0);

    // Active ability
    this.selectedAbility = 'shoot';
    this.healTickTimer = 0;
    this.rallyTickTimer = 0;

    // Combo bombs
    this.bombs = [];
  }

  spawnUnit(type) {
    const cap = stats.get(type + 'Cap');
    const count = this.units.filter(u => u.type === type && u.state !== 'dead').length;
    if (count >= cap) return { capped: true };

    const unit = new PlayerUnit(type, WALL_X - 15, CANVAS_HEIGHT / 2);
    if (type === 'archer') {
      unit.onFire = (archer) => this._fireArrow(archer);
    }
    this.units.push(unit);
    this._recalcFormations();
    return { capped: false };
  }

  /** Called by game.js when a combo bomb should be launched. */
  launchBomb(damage, maxRadius) {
    const startX = WALL_X + 100;
    const startY = 50;

    // Find the densest cluster of enemies to target
    const target = this._findEnemyCluster(maxRadius);
    const targetX = target.x;
    const targetY = target.y;

    const ft = 0.8;
    this.bombs.push({
      x: startX, y: startY,
      vx: (targetX - startX) / ft,
      vy: (targetY - startY) / ft - 0.5 * 500 * ft,
      damage, maxRadius: maxRadius || 350,
      alive: true, age: 0,
      exploding: false, explodeTimer: 0, explodeRadius: 0,
      targetY,
    });
  }

  /** Find the point on the battlefield with the most enemies nearby. */
  _findEnemyCluster(radius) {
    const living = this.enemies.filter(e => e.state !== 'dead');
    if (living.length === 0) {
      return { x: 250, y: CANVAS_HEIGHT / 2 };
    }

    let bestX = living[0].x, bestY = living[0].y, bestScore = 0;

    // Check each enemy as a potential cluster center
    for (const candidate of living) {
      let score = 0;
      for (const other of living) {
        const dx = candidate.x - other.x, dy = candidate.y - other.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < radius) {
          // Closer enemies contribute more to the score
          score += 1 + (1 - dist / radius);
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestX = candidate.x;
        bestY = candidate.y;
      }
    }

    return { x: bestX, y: bestY };
  }

  _fireArrow(archer) {
    if (!archer.target || archer.target.state === 'dead') return;
    const t = archer.target;
    this.projectiles.push(new Projectile(archer.x, archer.y - 10, t.x, t.y, archer.damage));
  }

  update(dt) {
    let wallDamage = 0;

    // 1. Wave spawns
    const spawns = this.waveManager.update(dt);
    for (const s of spawns) this.enemies.push(new Enemy(s.typeKey, -10, s.y));

    // 2. Spawner enemy outputs
    for (const e of this.enemies) {
      if (e.pendingSpawns.length > 0) {
        for (const s of e.pendingSpawns) this.enemies.push(new Enemy(s.type, s.x, s.y));
        e.pendingSpawns = [];
      }
    }

    const liveSoldiers = this.units.filter(u => u.type === 'soldier' && u.state !== 'dead');
    const liveArchers = this.units.filter(u => u.type === 'archer' && u.state !== 'dead');
    const liveEnemies = this.enemies.filter(e => e.state !== 'dead');

    // 3. Assignments
    this._assignSoldiers(liveSoldiers, liveEnemies);
    this._assignArchers(liveArchers, liveSoldiers, liveEnemies);
    this._handleEnemyTargets(liveEnemies, liveSoldiers, liveArchers);

    // 4. Update entities
    for (const u of this.units) u.update(dt);
    for (const e of this.enemies) {
      e.update(dt);
      if (e.state === 'fighting' && e.target === 'wall' && e.cooldownTimer <= 0) {
        wallDamage += e.damage;
      }
      if (e.behavior === 'ranged' && e.targetsWall && e.state === 'fighting') {
        e.rangedTimer -= dt;
        if (e.rangedTimer <= 0) { wallDamage += e.rangedDamage; e.rangedTimer = e.rangedInterval; }
      }
    }

    // 5. Projectiles
    for (const p of this.projectiles) p.update(dt, this.enemies);
    this.projectiles = this.projectiles.filter(p => p.alive);

    // 6. Castle archer abilities (mouse-over)
    this._updateAbilities(dt);

    // 7. Bombs
    this._updateBombs(dt);

    // 8. Death handling (splits)
    const newFromDeath = [];
    for (const e of this.enemies) {
      if (e.state === 'dead') {
        const ds = e.getDeathSpawns();
        if (ds) for (const s of ds) newFromDeath.push(new Enemy(s.type, s.x, s.y));
      }
    }
    this.enemies = this.enemies.filter(e => e.state !== 'dead');
    for (const e of newFromDeath) this.enemies.push(e);

    const hadDeaths = this.units.some(u => u.state === 'dead');
    this.units = this.units.filter(u => u.state !== 'dead');
    if (hadDeaths) this._recalcFormations();

    // 9. Wave cleared
    if (this.waveManager.waveActive && this.enemies.length === 0 && this.waveManager.enemiesRemaining === 0) {
      this.waveManager.notifyWaveCleared();
    }

    return { wallDamage };
  }

  // ── Abilities ──

  _updateAbilities(dt) {
    const pos = input.getMousePos();
    const inBattlefield = pos.x >= 0 && pos.x < WALL_X && pos.y >= 0 && pos.y < CANVAS_HEIGHT;

    // Check ability button clicks
    if (input.isMouseJustPressed()) {
      for (let i = 0; i < ABILITIES.length; i++) {
        const bx = ABILITY_BTN_START_X + i * (ABILITY_BTN_SIZE + ABILITY_BTN_GAP);
        if (pos.x >= bx && pos.x <= bx + ABILITY_BTN_SIZE &&
            pos.y >= ABILITY_BTN_Y && pos.y <= ABILITY_BTN_Y + ABILITY_BTN_SIZE) {
          this.selectedAbility = ABILITIES[i];
          return;
        }
      }
    }

    if (!inBattlefield) return;

    const rate = Math.max(0.3, stats.get('castleArcherRate'));

    if (this.selectedAbility === 'shoot') {
      for (let i = 0; i < PARAPET_POSITIONS.length; i++) {
        this.castleCooldowns[i] -= dt;
        if (this.castleCooldowns[i] <= 0) {
          const p = PARAPET_POSITIONS[i];
          this.projectiles.push(new Projectile(p.x, p.y, pos.x, pos.y, stats.get('castleArcherDamage')));
          this.castleCooldowns[i] = rate;
        }
      }
    } else if (this.selectedAbility === 'heal') {
      this.healTickTimer -= dt;
      if (this.healTickTimer <= 0) {
        const healAmt = stats.get('healAmount');
        for (const u of this.units) {
          if (u.state === 'dead') continue;
          const dx = u.x - pos.x, dy = u.y - pos.y;
          if (dx * dx + dy * dy < 80 * 80) {
            u.hp = Math.min(u.hp + healAmt, u.maxHP);
          }
        }
        this.healTickTimer = 0.5;
      }
    } else if (this.selectedAbility === 'rally') {
      this.rallyTickTimer -= dt;
      if (this.rallyTickTimer <= 0) {
        for (const u of this.units) {
          if (u.state === 'dead') continue;
          const dx = u.x - pos.x, dy = u.y - pos.y;
          if (dx * dx + dy * dy < 90 * 90) {
            u.rallied = 2.0; // 2 seconds of boost
          }
        }
        this.rallyTickTimer = 0.3;
      }
    }
  }

  // ── Bombs ──

  _updateBombs(dt) {
    for (const b of this.bombs) {
      if (!b.alive) continue;
      if (b.exploding) {
        b.explodeTimer -= dt;
        b.explodeRadius += (b.maxRadius * 2) * dt; // expand to maxRadius over ~0.5s
        if (b.explodeTimer <= 0) b.alive = false;
        continue;
      }
      b.age += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 500 * dt;
      if (b.y >= b.targetY) {
        b.exploding = true;
        b.explodeTimer = 0.5;
        b.explodeRadius = 20;
        b.y = b.targetY;
        // Area-based damage: only enemies within maxRadius
        const r2 = b.maxRadius * b.maxRadius;
        for (const e of this.enemies) {
          if (e.state === 'dead') continue;
          const dx = e.x - b.x, dy = e.y - b.y;
          if (dx * dx + dy * dy < r2) e.hp -= b.damage;
        }
      }
    }
    this.bombs = this.bombs.filter(b => b.alive);
  }

  // ── Soldier assignment ──

  _assignSoldiers(soldiers, enemies) {
    const groundEnemies = enemies.filter(e => e.behavior !== 'flyer');
    if (groundEnemies.length === 0) {
      for (const s of soldiers) {
        if ((s.state === 'rushing' || s.state === 'fighting') && (!s.target || s.target.state === 'dead')) {
          s.target = null; s.state = 'returning';
        }
      }
      return;
    }

    const coordination = stats.get('soldierCoordination');
    const sortedEnemies = [...groundEnemies].sort((a, b) => b.x - a.x);
    const assignCount = new Map();

    for (const s of soldiers) {
      if ((s.state === 'fighting' || s.state === 'rushing') && s.target && s.target.state !== 'dead') {
        assignCount.set(s.target, (assignCount.get(s.target) || 0) + 1);
      }
    }

    const available = soldiers.filter(s => {
      if (s.state === 'spawning') return false;
      if ((s.state === 'fighting' || s.state === 'rushing') && s.target && s.target.state !== 'dead') return false;
      return true;
    });

    for (const soldier of available) {
      let best = null, bestDist = Infinity;
      for (const enemy of sortedEnemies) {
        if ((assignCount.get(enemy) || 0) >= coordination) continue;
        const dist = Math.abs(soldier.x - enemy.x);
        if (dist < bestDist) { bestDist = dist; best = enemy; }
      }
      if (best) {
        soldier.target = best; soldier.state = 'rushing';
        assignCount.set(best, (assignCount.get(best) || 0) + 1);
      } else {
        soldier.target = null;
        if (soldier.state !== 'idle' && soldier.state !== 'returning' && soldier.state !== 'spawning') soldier.state = 'returning';
      }
    }
  }

  // ── Archer assignment ──

  _assignArchers(archers, soldiers, enemies) {
    if (archers.length === 0) return;

    let frontLineX = SOLDIER_COL_START;
    for (const s of soldiers) {
      if ((s.state === 'fighting' || s.state === 'rushing') && s.x < frontLineX) frontLineX = s.x;
    }
    const archerDesiredX = Math.min(frontLineX + 110, ARCHER_COL_START);

    const maxPerCol = Math.ceil(archers.length / ARCHER_COLS);
    for (let i = 0; i < archers.length; i++) {
      const colIdx = Math.floor(i / maxPerCol);
      const rowIdx = i % maxPerCol;
      const inCol = Math.min(maxPerCol, archers.length - colIdx * maxPerCol);
      archers[i].setFormation(archerDesiredX - colIdx * COL_SPACING, this._formationY(rowIdx, inCol));
    }

    if (enemies.length === 0) {
      for (const a of archers) {
        if (a.state !== 'spawning' && a.state !== 'idle' && a.state !== 'returning') { a.target = null; a.state = 'returning'; }
      }
      return;
    }

    for (const a of archers) {
      if (a.state === 'spawning') continue;
      const enemyPast = enemies.some(e => e.x > a.x - 20);
      if (enemyPast && a.state !== 'kiting') { a.target = this._nearestTo(a, enemies); a.state = 'kiting'; }
      else if (a.state === 'kiting') { a.target = this._nearestTo(a, enemies); if (!enemyPast) { a.state = 'returning'; a.target = null; } }
      else { a.target = this._nearestTo(a, enemies); if (a.state === 'idle' || a.state === 'returning') a.state = 'rushing'; }
    }
  }

  _nearestTo(unit, enemies) {
    let best = null, bestD = Infinity;
    for (const e of enemies) {
      const dx = unit.x - e.x, dy = unit.y - e.y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  // ── Enemy targeting ──

  _handleEnemyTargets(enemies, soldiers, archers) {
    for (const enemy of enemies) {
      if (enemy.state === 'dead' || enemy.state === 'phaseTransition') continue;
      if (enemy.state === 'fighting' && enemy.target) {
        if (enemy.target === 'wall') continue;
        if (enemy.target.state !== 'dead') continue;
        enemy.target = null; enemy.state = 'moving';
      }
      if (enemy.state !== 'moving') continue;

      if (enemy.behavior === 'flyer') {
        for (const a of archers) {
          if (a.state === 'dead') continue;
          if (Math.sqrt((enemy.x - a.x) ** 2 + (enemy.y - a.y) ** 2) < MELEE_RANGE + 5) { enemy.engageMelee(a); break; }
        }
        continue;
      }

      let engaged = false;
      for (const s of soldiers) {
        if (s.target === enemy && (s.state === 'fighting' || s.state === 'rushing') && Math.abs(s.x - enemy.x) < MELEE_RANGE + 5) {
          enemy.engageMelee(s); engaged = true; break;
        }
      }
      if (engaged) continue;

      for (const a of archers) {
        if (a.state === 'dead') continue;
        if (Math.sqrt((enemy.x - a.x) ** 2 + (enemy.y - a.y) ** 2) < MELEE_RANGE + 5) { enemy.engageMelee(a); break; }
      }
    }
  }

  // ── Formation ──

  _recalcFormations() {
    const liveSoldiers = this.units.filter(u => u.type === 'soldier' && u.state !== 'dead');
    const liveArchers = this.units.filter(u => u.type === 'archer' && u.state !== 'dead');
    this._assignColumnFormation(liveSoldiers, SOLDIER_COL_START, SOLDIER_COLS);
    this._assignColumnFormation(liveArchers, ARCHER_COL_START, ARCHER_COLS);
  }

  _assignColumnFormation(units, colStartX, maxCols) {
    const n = units.length;
    if (n === 0) return;
    const maxPerCol = Math.ceil(n / maxCols);
    for (let i = 0; i < n; i++) {
      const colIdx = Math.floor(i / maxPerCol);
      const rowIdx = i % maxPerCol;
      const inCol = Math.min(maxPerCol, n - colIdx * maxPerCol);
      units[i].setFormation(colStartX - colIdx * COL_SPACING, this._formationY(rowIdx, inCol));
    }
  }

  _formationY(rowIdx, rowCount) {
    if (rowCount <= 0) return CANVAS_HEIGHT / 2;
    const spacing = Math.min(68, (MAX_Y - MIN_Y) / Math.max(rowCount, 1));
    const total = (rowCount - 1) * spacing;
    return (CANVAS_HEIGHT - total) / 2 + rowIdx * spacing;
  }

  // ── Render ──

  render(ctx) {
    // Battlefield background
    ctx.fillStyle = '#2a3a2a';
    ctx.fillRect(ZONE_BATTLEFIELD.x, 0, ZONE_BATTLEFIELD.w, CANVAS_HEIGHT);

    ctx.strokeStyle = '#3a4a3a';
    ctx.lineWidth = 1;
    for (let y = 80; y < CANVAS_HEIGHT; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(ZONE_BATTLEFIELD.w, y); ctx.stroke();
    }

    // Castle parapets
    for (const p of PARAPET_POSITIONS) {
      ctx.fillStyle = '#666677';
      ctx.fillRect(p.x - 12, p.y - 20, 24, 40);
      ctx.fillStyle = '#888899';
      ctx.fillRect(p.x - 14, p.y - 24, 8, 8);
      ctx.fillRect(p.x + 6, p.y - 24, 8, 8);
      ctx.fillStyle = '#aa88ff';
      ctx.fillRect(p.x - 5, p.y - 10, 10, 18);
    }

    // Ability cursor effect
    const pos = input.getMousePos();
    const inBF = pos.x >= 0 && pos.x < WALL_X;
    if (inBF) {
      if (this.selectedAbility === 'heal') {
        ctx.strokeStyle = 'rgba(68,204,68,0.3)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(pos.x, pos.y, 80, 0, Math.PI * 2); ctx.stroke();
      } else if (this.selectedAbility === 'rally') {
        ctx.strokeStyle = 'rgba(68,136,255,0.3)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(pos.x, pos.y, 90, 0, Math.PI * 2); ctx.stroke();
      } else if (this.selectedAbility === 'shoot') {
        ctx.strokeStyle = 'rgba(204,68,68,0.4)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pos.x - 10, pos.y); ctx.lineTo(pos.x + 10, pos.y);
        ctx.moveTo(pos.x, pos.y - 10); ctx.lineTo(pos.x, pos.y + 10);
        ctx.stroke();
      }
    }

    // Entities
    for (const e of this.enemies) e.render(ctx);
    for (const u of this.units) u.render(ctx);
    for (const p of this.projectiles) p.render(ctx);

    // Bombs
    for (const b of this.bombs) {
      if (!b.alive) continue;
      if (b.exploding) {
        const alpha = Math.max(0, b.explodeTimer / 0.5);
        ctx.globalAlpha = alpha * 0.6;
        ctx.fillStyle = '#ff8800';
        ctx.beginPath(); ctx.arc(b.x, b.y, b.explodeRadius, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = alpha * 0.3;
        ctx.fillStyle = '#ffff00';
        ctx.beginPath(); ctx.arc(b.x, b.y, b.explodeRadius * 0.6, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = '#ff4400';
        ctx.beginPath(); ctx.arc(b.x, b.y, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffcc00';
        ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, Math.PI * 2); ctx.fill();
      }
    }

    // ── Wave tracker (top bar) ──
    this._renderWaveTracker(ctx);

    // ── Ability buttons (bottom) ──
    this._renderAbilityButtons(ctx);

    // Unit counts
    const sc = this.units.filter(u => u.type === 'soldier' && u.state !== 'dead').length;
    const ac = this.units.filter(u => u.type === 'archer' && u.state !== 'dead').length;
    ctx.font = '11px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ff8844';
    ctx.fillText(`SOL ${sc}/${stats.get('soldierCap')}`, ABILITY_BTN_START_X + (ABILITY_BTN_SIZE + ABILITY_BTN_GAP) * 3 + 10, ABILITY_BTN_Y + 20);
    ctx.fillStyle = '#8844ff';
    ctx.fillText(`ARC ${ac}/${stats.get('archerCap')}`, ABILITY_BTN_START_X + (ABILITY_BTN_SIZE + ABILITY_BTN_GAP) * 3 + 10, ABILITY_BTN_Y + 38);
  }

  _renderWaveTracker(ctx) {
    const wm = this.waveManager;
    const cx = ZONE_BATTLEFIELD.w / 2;
    const y = 22;
    const dotR = 9;
    const dotGap = 28;

    // Round name
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(wm.gameComplete ? 'VICTORY' : wm.roundName, cx, y - 2);

    // 5 dots for waves
    const startX = cx - 2 * dotGap;
    for (let i = 0; i < 5; i++) {
      const dx = startX + i * dotGap;
      const dy = y + 18;
      const isCurrent = i === wm.waveIndex;
      const isComplete = i < wm.waveIndex || (wm.betweenWaves && i <= wm.waveIndex);
      const isBoss = i === 4;

      ctx.beginPath();
      ctx.arc(dx, dy, isBoss ? dotR + 2 : dotR, 0, Math.PI * 2);

      if (isComplete) {
        ctx.fillStyle = '#44cc44';
        ctx.fill();
      } else if (isCurrent && !wm.betweenWaves) {
        ctx.fillStyle = '#ffcc22';
        ctx.fill();
        // Pulse
        ctx.strokeStyle = '#ffee66';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.fillStyle = '#333344';
        ctx.fill();
        ctx.strokeStyle = '#555566';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Boss skull indicator
      if (isBoss) {
        ctx.fillStyle = isComplete ? '#228822' : '#888888';
        ctx.font = '9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('B', dx, dy + 3);
      }
    }

    // Timer between waves
    if (wm.betweenWaves && !wm.gameComplete) {
      ctx.fillStyle = '#aaaaaa';
      ctx.font = '11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.ceil(wm.betweenWaveTimer)}s`, cx, y + 40);
    }
  }

  _renderAbilityButtons(ctx) {
    for (let i = 0; i < ABILITIES.length; i++) {
      const ab = ABILITIES[i];
      const bx = ABILITY_BTN_START_X + i * (ABILITY_BTN_SIZE + ABILITY_BTN_GAP);
      const selected = ab === this.selectedAbility;

      ctx.fillStyle = selected ? ABILITY_COLORS[ab] : '#222233';
      ctx.fillRect(bx, ABILITY_BTN_Y, ABILITY_BTN_SIZE, ABILITY_BTN_SIZE);
      ctx.strokeStyle = selected ? '#ffffff' : '#555566';
      ctx.lineWidth = selected ? 2 : 1;
      ctx.strokeRect(bx, ABILITY_BTN_Y, ABILITY_BTN_SIZE, ABILITY_BTN_SIZE);

      ctx.fillStyle = selected ? '#ffffff' : '#888888';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(ABILITY_LABELS[ab], bx + ABILITY_BTN_SIZE / 2, ABILITY_BTN_Y + ABILITY_BTN_SIZE / 2 + 3);
    }
  }
}
