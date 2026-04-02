const GRAVITY = 600;
const FLIGHT_TIME = 0.55;
const ARROW_SIZE = 8;
const HIT_RADIUS = 20;
const GROUND_LINGER = 2.0;

export class Projectile {
  constructor(startX, startY, targetX, targetY, damage) {
    this.x = startX;
    this.y = startY;
    this.damage = damage;
    this.alive = true;
    this.grounded = false;
    this.groundX = targetX + (Math.random() - 0.5) * 20;
    this.groundY = targetY + (Math.random() - 0.5) * 20;
    this.groundTimer = GROUND_LINGER;
    this.age = 0;
    this.angle = 0;

    this.vx = (targetX - startX) / FLIGHT_TIME;
    this.vy = (targetY - startY) / FLIGHT_TIME - 0.5 * GRAVITY * FLIGHT_TIME;
  }

  update(dt, enemies) {
    if (!this.alive) return;

    if (this.grounded) {
      this.groundTimer -= dt;
      if (this.groundTimer <= 0) this.alive = false;
      return;
    }

    this.age += dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vy += GRAVITY * dt;
    this.angle = Math.atan2(this.vy, this.vx);

    for (const enemy of enemies) {
      if (enemy.state === 'dead' || enemy.state === 'phaseTransition') continue;
      const dx = this.x - enemy.x;
      const dy = this.y - enemy.y;
      if (dx * dx + dy * dy < HIT_RADIUS * HIT_RADIUS) {
        enemy.hp -= this.damage;
        this.alive = false;
        return;
      }
    }

    if (this.age >= FLIGHT_TIME || this.x < -50 || this.x > 660 || this.age > 2.5) {
      this.grounded = true;
      this.x = this.age >= FLIGHT_TIME ? this.groundX : this.x;
      this.y = this.age >= FLIGHT_TIME ? this.groundY : this.y;
    }
  }

  render(ctx) {
    if (!this.alive) return;

    const alpha = this.grounded ? Math.max(0, this.groundTimer / GROUND_LINGER) : 1;
    ctx.globalAlpha = alpha;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    const half = ARROW_SIZE / 2;

    ctx.fillStyle = '#ddaa44';
    ctx.fillRect(-half * 1.5, -half * 0.35, ARROW_SIZE * 1.5, ARROW_SIZE * 0.35);

    ctx.fillStyle = '#cccccc';
    ctx.beginPath();
    ctx.moveTo(half * 1.5, 0);
    ctx.lineTo(half * 0.5, -half * 0.6);
    ctx.lineTo(half * 0.5, half * 0.6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#886644';
    ctx.fillRect(-half * 1.5, -half * 0.5, half * 0.4, half);

    ctx.restore();
    ctx.globalAlpha = 1;
  }
}
