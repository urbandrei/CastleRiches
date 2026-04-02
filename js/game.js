import { CANVAS_WIDTH, CANVAS_HEIGHT, ZONE_BATTLEFIELD, ZONE_WALL, ZONE_MATCH3 } from './constants.js';
import { Match3Grid } from './match3/grid.js';
import { Battlefield } from './battlefield/battlefield.js';
import { WallPanel } from './wall/wall.js';
import { economy } from './systems/economy.js';
import { stats } from './systems/stats.js';
import { particles } from './systems/particles.js';
import { input } from './input.js';

export class Game {
  constructor() {
    this.state = 'playing'; // 'playing' | 'gameover'
    this.match3 = new Match3Grid();
    this.battlefield = new Battlefield();
    this.wall = new WallPanel();
  }

  update(dt) {
    if (this.state === 'gameover' || this.state === 'victory') {
      if (input.isMouseJustPressed()) {
        this._restart();
      }
      return;
    }

    // 1. Update match-3
    const matchEvents = this.match3.update(dt);

    // 2. Process match events
    if (matchEvents.goldEarned > 0) {
      economy.earn(matchEvents.goldEarned);
    }
    if (matchEvents.bombDamage > 0) {
      this.battlefield.launchBomb(matchEvents.bombDamage, matchEvents.bombRadius);
    }
    for (let i = 0; i < matchEvents.archersSpawned; i++) {
      const result = this.battlefield.spawnUnit('archer');
      if (result.capped) {
        economy.earn(25);
        particles.emit(ZONE_WALL.x, 340, 'MAX ARC +25g', '#aa55ff', -30, -25);
      } else {
        particles.emit(ZONE_WALL.x, 360, '+Archer!', '#8844ff', -30, -20);
      }
    }
    for (let i = 0; i < matchEvents.soldiersSpawned; i++) {
      const result = this.battlefield.spawnUnit('soldier');
      if (result.capped) {
        economy.earn(25);
        particles.emit(ZONE_WALL.x, 400, 'MAX SOL +25g', '#ffaa44', -30, -25);
      } else {
        particles.emit(ZONE_WALL.x, 380, '+Soldier!', '#ff8844', -30, -20);
      }
    }

    // 3. Update battlefield
    const battleEvents = this.battlefield.update(dt);

    // 4. Apply wall damage
    if (battleEvents.wallDamage > 0) {
      this.wall.takeDamage(battleEvents.wallDamage);
      particles.emit(
        ZONE_WALL.x + ZONE_WALL.w / 2,
        100,
        `-${Math.ceil(battleEvents.wallDamage)}`,
        '#ff4444',
        0, -30
      );
    }

    // 5. Update wall (upgrades)
    this.wall.update(dt);

    // 6. Update particles
    particles.update(dt);

    // 7. Check game over / victory
    if (this.wall.hp <= 0) {
      this.state = 'gameover';
    } else if (this.battlefield.waveManager.gameComplete && this.battlefield.enemies.length === 0) {
      this.state = 'victory';
    }
  }

  render(ctx) {
    // Clear
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Wall background
    ctx.fillStyle = '#555566';
    ctx.fillRect(ZONE_WALL.x, 0, ZONE_WALL.w, CANVAS_HEIGHT);

    // Match-3 background
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(ZONE_MATCH3.x, 0, ZONE_MATCH3.w, CANVAS_HEIGHT);

    // Render subsystems
    this.battlefield.render(ctx);
    this.wall.render(ctx);
    this.match3.render(ctx);

    // Zone dividers
    ctx.strokeStyle = '#444466';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ZONE_WALL.x, 0);
    ctx.lineTo(ZONE_WALL.x, CANVAS_HEIGHT);
    ctx.moveTo(ZONE_MATCH3.x, 0);
    ctx.lineTo(ZONE_MATCH3.x, CANVAS_HEIGHT);
    ctx.stroke();

    // Particles on top
    particles.render(ctx);

    // Victory overlay
    if (this.state === 'victory') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      ctx.fillStyle = '#44ff44';
      ctx.font = 'bold 48px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('VICTORY!', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 40);

      ctx.fillStyle = '#ffffff';
      ctx.font = '20px monospace';
      ctx.fillText('All rounds cleared!', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 20);

      ctx.fillStyle = '#aaaaaa';
      ctx.font = '16px monospace';
      ctx.fillText('Click to play again', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 60);
    }

    // Game over overlay
    if (this.state === 'gameover') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      ctx.fillStyle = '#ff4444';
      ctx.font = 'bold 48px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GAME OVER', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 40);

      ctx.fillStyle = '#ffffff';
      ctx.font = '20px monospace';
      ctx.fillText(
        `Survived ${this.battlefield.waveManager.waveNumber} waves`,
        CANVAS_WIDTH / 2,
        CANVAS_HEIGHT / 2 + 20
      );

      ctx.fillStyle = '#aaaaaa';
      ctx.font = '16px monospace';
      ctx.fillText('Click to restart', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 60);
    }
  }

  _restart() {
    this.state = 'playing';
    this.match3 = new Match3Grid();
    this.battlefield = new Battlefield();
    this.wall = new WallPanel();
    economy.gold = 0;
    stats.reset();
  }
}
