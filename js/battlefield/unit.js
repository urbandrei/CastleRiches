import { stats } from '../systems/stats.js';
import { ZONE_WALL } from '../constants.js';

const WALL_X = ZONE_WALL.x;
const MELEE_RANGE = 36;
export const ARCHER_RANGE = 200;

export class PlayerUnit {
  constructor(type, x, y) {
    this.type = type;
    this.x = x;
    this.y = y;
    this.hp = stats.get(type + 'HP');
    this.maxHP = this.hp;
    this.damage = stats.get(type + 'Damage');
    this.speed = stats.get(type + 'Speed');
    this.attackCooldown = stats.get(type + 'Cooldown');
    this.cooldownTimer = 0;
    this.target = null;
    this.state = 'spawning';
    this.formationX = x;
    this.formationY = y;
    this.width = 50;
    this.height = 60;
    this.color = type === 'archer' ? '#8844ff' : '#ff8844';
    this.label = type === 'archer' ? 'ARC' : 'SOL';
    this.attackFlash = 0;
    this.onFire = null;
    this.rallied = 0;
  }

  setFormation(fx, fy) {
    this.formationX = fx;
    this.formationY = fy;
  }

  update(dt) {
    if (this.state === 'dead') return;
    if (this.hp <= 0) { this.state = 'dead'; return; }

    if (this.attackFlash > 0) this.attackFlash -= dt;
    if (this.rallied > 0) this.rallied -= dt;

    if (this.target && this.target.state === 'dead') this.target = null;

    switch (this.state) {
      case 'spawning':
        this._moveToward(this.formationX, this.formationY, dt);
        if (this._nearPos(this.formationX, this.formationY, 5)) this.state = 'idle';
        break;
      case 'idle':
        this._moveToward(this.formationX, this.formationY, dt * 0.5);
        break;
      case 'rushing':
        if (!this.target) { this.state = 'returning'; break; }
        if (this.type === 'soldier') {
          this._moveToward(this.target.x, this.target.y, dt);
          if (this._distTo(this.target) < MELEE_RANGE) {
            this.state = 'fighting'; this.cooldownTimer = this.attackCooldown * 0.3;
          }
        } else {
          this._moveToward(this.formationX, this.formationY, dt);
          if (this.target && this._distXTo(this.target) <= ARCHER_RANGE) {
            this.state = 'fighting'; this.cooldownTimer = this.attackCooldown * 0.3;
          }
        }
        break;
      case 'fighting':
        if (!this.target) { this.state = 'returning'; break; }
        if (this.type === 'soldier') {
          if (this._distTo(this.target) > MELEE_RANGE + 15) this._moveToward(this.target.x, this.target.y, dt);
          this._doMeleeAttack(dt);
        } else {
          if (this._distXTo(this.target) > ARCHER_RANGE + 30) { this.state = 'rushing'; break; }
          if (Math.abs(this.y - this.formationY) > 5) this.y += (this.formationY - this.y) * 2 * dt;
          this._doRangedAttack(dt);
        }
        break;
      case 'kiting':
        if (!this.target) { this.state = 'returning'; break; }
        this.x += this.speed * 0.7 * dt;
        if (this.x > WALL_X - 25) this.x = WALL_X - 25;
        if (this.target && this._distXTo(this.target) <= ARCHER_RANGE) this._doRangedAttack(dt);
        break;
      case 'returning':
        this._moveToward(this.formationX, this.formationY, dt);
        if (this._nearPos(this.formationX, this.formationY, 8)) this.state = 'idle';
        break;
    }
  }

  _doMeleeAttack(dt) {
    this.cooldownTimer -= dt;
    if (this.cooldownTimer <= 0 && this.target) {
      const mult = this.rallied > 0 ? 1.5 : 1;
      this.target.hp -= this.damage * mult;
      this.cooldownTimer = this.attackCooldown / mult;
      this.attackFlash = 0.15;
    }
  }

  _doRangedAttack(dt) {
    this.cooldownTimer -= dt;
    if (this.cooldownTimer <= 0 && this.target) {
      if (this.onFire) this.onFire(this);
      this.cooldownTimer = this.attackCooldown;
      this.attackFlash = 0.1;
    }
  }

  _moveToward(tx, ty, dt) {
    const dx = tx - this.x, dy = ty - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 2) { this.x = tx; this.y = ty; return; }
    const ratio = Math.min(this.speed * dt / dist, 1);
    this.x += dx * ratio;
    this.y += dy * ratio;
  }

  _distTo(o) { return Math.sqrt((this.x - o.x) ** 2 + (this.y - o.y) ** 2); }
  _distXTo(o) { return Math.abs(this.x - o.x); }
  _nearPos(tx, ty, t) { return Math.abs(this.x - tx) < t && Math.abs(this.y - ty) < t; }

  render(ctx) {
    if (this.state === 'dead') return;

    ctx.fillStyle = this.color;
    ctx.fillRect(this.x - this.width / 2, this.y - this.height / 2, this.width, this.height);

    // Rally glow
    if (this.rallied > 0) {
      ctx.strokeStyle = '#4488ff';
      ctx.lineWidth = 2;
      ctx.strokeRect(this.x - this.width / 2 - 2, this.y - this.height / 2 - 2, this.width + 4, this.height + 4);
    }

    if (this.attackFlash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(this.x - this.width / 2, this.y - this.height / 2, this.width, this.height);
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.label, this.x, this.y);

    // HP bar
    const hpRatio = this.hp / this.maxHP;
    const barW = this.width + 4;
    const barH = 5;
    const barX = this.x - barW / 2;
    const barY = this.y - this.height / 2 - 9;
    ctx.fillStyle = '#333333';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = '#44cc44';
    ctx.fillRect(barX, barY, barW * hpRatio, barH);
  }
}
