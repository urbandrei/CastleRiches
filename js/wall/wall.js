import { ZONE_WALL, CANVAS_HEIGHT } from '../constants.js';
import { input } from '../input.js';
import { economy } from '../systems/economy.js';
import { stats } from '../systems/stats.js';
import { UPGRADE_POOL } from './upgrades.js';

const BUTTON_W = ZONE_WALL.w - 20;
const BUTTON_H = 52;
const BUTTON_GAP = 5;
const BUTTON_X = ZONE_WALL.x + 10;
const BUTTON_START_Y = 100;
const MAX_SLOTS = Math.floor((CANVAS_HEIGHT - BUTTON_START_Y - 10) / (BUTTON_H + BUTTON_GAP));
const CENTER_X = ZONE_WALL.x + ZONE_WALL.w / 2;
const LERP_SPEED = 14;
const SPAWN_Y = BUTTON_START_Y + (MAX_SLOTS + 1) * (BUTTON_H + BUTTON_GAP);

export class WallPanel {
  constructor() {
    this.maxHP = stats.get('wallMaxHP');
    this.hp = this.maxHP;
    this.totalBought = 0;
    this.slots = [];
    this._fillSlots();
  }

  takeDamage(amount) {
    this.hp = Math.max(0, this.hp - amount);
  }

  // ── Slot management ──

  _fillSlots() {
    while (this.slots.length < MAX_SLOTS) {
      this.slots.push(this._generateSlot());
    }
    this._sortAndRecalc();
  }

  _generateSlot() {
    const tmpl = UPGRADE_POOL[Math.floor(Math.random() * UPGRADE_POOL.length)];
    const costMult = 1 + this.totalBought * 0.2;
    const cost = Math.floor(tmpl.baseCost * costMult + Math.random() * tmpl.baseCost * 0.3);
    return {
      label: tmpl.label,
      stat: tmpl.stat || null,
      effect: tmpl.effect || 0,
      healsWall: tmpl.healsWall || false,
      heal: tmpl.heal || 0,
      cost,
      revealed: false,   // once true, stays true
      visualY: SPAWN_Y,
      targetY: 0,
    };
  }

  /** Sort slots by cost (cheapest first), then assign target Y positions. */
  _sortAndRecalc() {
    this.slots.sort((a, b) => a.cost - b.cost);
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].targetY = BUTTON_START_Y + i * (BUTTON_H + BUTTON_GAP);
    }
  }

  // ── Update ──

  update(dt) {
    // Animate slot positions
    const f = Math.min(LERP_SPEED * dt, 1);
    for (const slot of this.slots) {
      slot.visualY += (slot.targetY - slot.visualY) * f;
      if (Math.abs(slot.visualY - slot.targetY) < 0.5) slot.visualY = slot.targetY;
    }

    // Reveal upgrades at 50% of cost (sticky — never goes back to hidden)
    for (const slot of this.slots) {
      if (!slot.revealed && economy.gold >= slot.cost * 0.5) {
        slot.revealed = true;
      }
    }

    // Fill gaps
    if (this.slots.length < MAX_SLOTS) this._fillSlots();

    // Click
    if (input.isMouseJustPressed()) {
      const pos = input.getMousePos();
      this._handleClick(pos.x, pos.y);
    }
  }

  _handleClick(mx, my) {
    for (let i = 0; i < this.slots.length; i++) {
      const by = this.slots[i].visualY;
      if (mx >= BUTTON_X && mx <= BUTTON_X + BUTTON_W &&
          my >= by && my <= by + BUTTON_H) {
        this._tryPurchase(i);
        return;
      }
    }
  }

  _tryPurchase(index) {
    const slot = this.slots[index];
    if (!economy.canAfford(slot.cost)) return;

    economy.spend(slot.cost);
    this.totalBought++;

    if (slot.stat) {
      stats.addBonus(slot.stat, slot.effect);
      if (slot.healsWall) {
        this.maxHP = stats.get('wallMaxHP');
        this.hp = Math.min(this.hp + slot.effect, this.maxHP);
      }
    }

    if (slot.heal) {
      this.hp = Math.min(this.hp + slot.heal, this.maxHP);
    }

    this.slots.splice(index, 1);
    this._sortAndRecalc();
  }

  // ── Render ──

  render(ctx) {
    // Title
    ctx.fillStyle = '#cccccc';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CASTLE WALL', CENTER_X, 20);

    // HP bar
    const hpBarX = ZONE_WALL.x + 10;
    const hpBarW = ZONE_WALL.w - 20;
    const hpBarY = 32;
    const hpBarH = 18;
    const hpRatio = this.hp / this.maxHP;

    ctx.fillStyle = '#333333';
    ctx.fillRect(hpBarX, hpBarY, hpBarW, hpBarH);
    ctx.fillStyle = hpRatio > 0.5 ? '#44cc44' : hpRatio > 0.25 ? '#cccc44' : '#cc4444';
    ctx.fillRect(hpBarX, hpBarY, hpBarW * hpRatio, hpBarH);
    ctx.strokeStyle = '#666666';
    ctx.lineWidth = 1;
    ctx.strokeRect(hpBarX, hpBarY, hpBarW, hpBarH);

    ctx.fillStyle = '#ffffff';
    ctx.font = '11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.ceil(this.hp)} / ${this.maxHP}`, CENTER_X, hpBarY + 13);

    // Gold
    ctx.fillStyle = '#ffcc22';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(`Gold: ${economy.gold}`, CENTER_X, 72);

    // Upgrades label
    ctx.fillStyle = '#888888';
    ctx.font = '10px monospace';
    ctx.fillText('UPGRADES', CENTER_X, 92);

    // Clip
    ctx.save();
    ctx.beginPath();
    ctx.rect(ZONE_WALL.x, BUTTON_START_Y - 2, ZONE_WALL.w, CANVAS_HEIGHT - BUTTON_START_Y);
    ctx.clip();

    // Buttons
    for (const slot of this.slots) {
      const by = slot.visualY;
      const affordable = economy.canAfford(slot.cost);

      // Background: green if affordable, dark-blue if revealed but not affordable, dark if hidden
      if (affordable) {
        ctx.fillStyle = '#2a4a2a';
        ctx.strokeStyle = '#3a6a3a';
      } else if (slot.revealed) {
        ctx.fillStyle = '#1a2a38';
        ctx.strokeStyle = '#2a4455';
      } else {
        ctx.fillStyle = '#1a1a28';
        ctx.strokeStyle = '#333344';
      }
      ctx.fillRect(BUTTON_X, by, BUTTON_W, BUTTON_H);
      ctx.lineWidth = 1;
      ctx.strokeRect(BUTTON_X, by, BUTTON_W, BUTTON_H);

      ctx.textAlign = 'center';

      if (slot.revealed) {
        // Show label (white if affordable, dimmed if not)
        ctx.fillStyle = affordable ? '#ffffff' : '#8899aa';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(slot.label, CENTER_X, by + 20);

        // Cost
        ctx.fillStyle = affordable ? '#ffcc22' : '#667788';
        ctx.font = '11px monospace';
        ctx.fillText(`${slot.cost}g`, CENTER_X, by + 40);
      } else {
        // Hidden: ???
        ctx.fillStyle = '#555566';
        ctx.font = 'bold 16px monospace';
        ctx.fillText('???', CENTER_X, by + 22);

        ctx.fillStyle = '#444455';
        ctx.font = '11px monospace';
        ctx.fillText(`${slot.cost}g`, CENTER_X, by + 40);
      }
    }

    ctx.restore();
  }
}
