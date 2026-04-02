import { ZONE_WALL } from '../constants.js';
import { ENEMY_TYPES } from './enemyTypes.js';

const WALL_X = ZONE_WALL.x;
const MELEE_RANGE = 36;

export class Enemy {
  constructor(typeKey, x, y) {
    const t = ENEMY_TYPES[typeKey];
    this.typeKey = typeKey;
    this.x = x;
    this.y = y;
    this.width = t.w;
    this.height = t.h;
    this.color = t.color || '#cc3333';
    this.label = t.label || typeKey.slice(0, 3);
    this.name = t.name;
    this.speed = t.speed;
    this.damage = t.damage;
    this.attackCooldown = t.cooldown;
    this.cooldownTimer = 0;

    this.boss = t.boss || false;
    this.totalPhases = t.phases || 1;
    this.currentPhase = 1;
    this.maxHP = this.boss ? Math.ceil(t.hp / this.totalPhases) : t.hp;
    this.hp = this.maxHP;
    this.totalHP = t.hp;
    this.phaseTransition = 0;

    this.behavior = t.behavior || null;
    this.onDeathEffect = t.onDeath || null;
    this.spawnType = t.spawnType || null;
    this.spawnInterval = t.spawnInterval || 5;
    this.spawnCount = t.spawnCount || 1;
    this.spawnTimer = this.spawnInterval;
    this.rangedDamage = t.rangedDamage || 0;
    this.rangedInterval = t.rangedInterval || 3;
    this.rangedTimer = this.rangedInterval;
    this.targetsWall = t.targetsWall || false;
    this.charged = false;
    this.chargeSpeed = this.speed * 2.5;

    this.target = null;
    this.state = 'moving';
    this.pendingSpawns = [];
  }

  update(dt) {
    if (this.state === 'dead') return;

    if (this.state === 'phaseTransition') {
      this.phaseTransition -= dt;
      if (this.phaseTransition <= 0) {
        this.currentPhase++;
        this.hp = this.maxHP;
        this.state = 'moving';
        this.target = null;
      }
      return;
    }

    if (this.hp <= 0) {
      if (this.boss && this.currentPhase < this.totalPhases) {
        this.state = 'phaseTransition';
        this.phaseTransition = 1.5;
        this._triggerPhaseSpawns();
        return;
      }
      this.state = 'dead';
      return;
    }

    if (this.target && this.target !== 'wall' && this.target.state === 'dead') {
      this.target = null;
      this.state = 'moving';
    }

    if (this.behavior === 'spawner' && this.spawnType) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        for (let i = 0; i < this.spawnCount; i++) {
          this.pendingSpawns.push({ type: this.spawnType, x: this.x - 20, y: this.y + (Math.random() - 0.5) * 40 });
        }
        this.spawnTimer = this.spawnInterval;
      }
    }

    if (this.behavior === 'ranged' && this.state === 'moving' && this.x >= WALL_X - 250) {
      this.state = 'fighting';
      this.target = 'wall';
    }

    if (this.state === 'fighting' && this.target) {
      this.cooldownTimer -= dt;
      if (this.cooldownTimer <= 0) {
        if (this.target !== 'wall') this.target.hp -= this.damage;
        this.cooldownTimer = this.attackCooldown;
      }
      if (this.target !== 'wall') {
        const dx = this.target.x - this.x, dy = this.target.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > MELEE_RANGE + 10) {
          const ratio = Math.min(this.speed * dt / dist, 1);
          this.x += dx * ratio; this.y += dy * ratio;
        }
      }
    } else if (this.state === 'moving') {
      const moveSpeed = (this.behavior === 'charger' && !this.charged) ? this.chargeSpeed : this.speed;
      this.x += moveSpeed * dt;
      if (this.x >= WALL_X - this.width / 2) {
        this.x = WALL_X - this.width / 2;
        this.target = 'wall';
        this.state = 'fighting';
        this.cooldownTimer = 0;
      }
    }
  }

  engageMelee(unit) {
    this.target = unit;
    this.state = 'fighting';
    this.cooldownTimer = this.attackCooldown * 0.5;
    if (this.behavior === 'charger' && !this.charged) {
      unit.hp -= this.damage;
      this.charged = true;
    }
  }

  _triggerPhaseSpawns() {
    if (this.spawnType) {
      for (let i = 0; i < this.spawnCount + 1; i++) {
        this.pendingSpawns.push({ type: this.spawnType, x: this.x - 30, y: this.y + (Math.random() - 0.5) * 80 });
      }
    }
  }

  getDeathSpawns() {
    if (!this.onDeathEffect) return null;
    const spawns = [];
    for (let i = 0; i < this.onDeathEffect.count; i++) {
      spawns.push({
        type: this.onDeathEffect.split,
        x: this.x + (Math.random() - 0.5) * 30,
        y: this.y + (Math.random() - 0.5) * 30,
      });
    }
    return spawns;
  }

  render(ctx) {
    if (this.state === 'dead') return;

    if (this.state === 'phaseTransition') {
      ctx.globalAlpha = Math.sin(this.phaseTransition * 15) > 0 ? 1 : 0.3;
    }

    ctx.fillStyle = this.color;
    ctx.fillRect(this.x - this.width / 2, this.y - this.height / 2, this.width, this.height);

    if (this.boss) {
      ctx.strokeStyle = '#ffff00';
      ctx.lineWidth = 2;
      ctx.strokeRect(this.x - this.width / 2 - 1, this.y - this.height / 2 - 1, this.width + 2, this.height + 2);
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = this.boss ? 'bold 11px monospace' : 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.label, this.x, this.y);

    const hpRatio = this.hp / this.maxHP;
    const barW = this.width + 4;
    const barH = this.boss ? 6 : 4;
    const barX = this.x - barW / 2;
    const barY = this.y - this.height / 2 - 10;
    ctx.fillStyle = '#333333';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = this.boss ? '#ffcc00' : '#cc4444';
    ctx.fillRect(barX, barY, barW * hpRatio, barH);

    if (this.boss) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '9px monospace';
      ctx.fillText(`P${this.currentPhase}/${this.totalPhases}`, this.x, barY - 5);
    }

    if (this.behavior === 'flyer') {
      ctx.fillStyle = '#aaaaff';
      ctx.font = '8px monospace';
      ctx.fillText('~fly~', this.x, this.y + this.height / 2 + 8);
    }

    ctx.globalAlpha = 1;
  }
}
