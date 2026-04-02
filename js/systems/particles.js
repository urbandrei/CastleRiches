class Particle {
  constructor(x, y, text, color, vx, vy, lifetime) {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.vx = vx;
    this.vy = vy;
    this.lifetime = lifetime;
    this.maxLifetime = lifetime;
  }
}

class ParticleSystem {
  constructor() {
    this.particles = [];
  }

  emit(x, y, text, color, vx = 0, vy = -40, lifetime = 1.0) {
    this.particles.push(new Particle(x, y, text, color, vx, vy, lifetime));
  }

  update(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.lifetime -= dt;
    }
    this.particles = this.particles.filter(p => p.lifetime > 0);
  }

  render(ctx) {
    for (const p of this.particles) {
      const alpha = Math.max(0, p.lifetime / p.maxLifetime);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }
}

export const particles = new ParticleSystem();
