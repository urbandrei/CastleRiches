import { stats } from '../systems/stats.js';

export const GemType = {
  RED: 'red',
  BLUE: 'blue',
  GREEN: 'green',
  YELLOW: 'yellow',
};

export const GEM_COLORS = {
  red: '#ff4455',
  blue: '#4499ff',
  green: '#44dd55',
  yellow: '#ffcc22',
};

export const GEM_HIGHLIGHT = {
  red: '#ff8899',
  blue: '#88bbff',
  green: '#88ff99',
  yellow: '#ffee88',
};

export const GEM_SHAPES = {
  red: 'circle',
  blue: 'diamond',
  green: 'hexagon',
  yellow: 'star',
};

export const REGULAR_GEMS = [GemType.RED, GemType.BLUE, GemType.GREEN, GemType.YELLOW];

export function randomGemType() {
  return REGULAR_GEMS[Math.floor(Math.random() * REGULAR_GEMS.length)];
}

/** Returns null, 'archer', or 'soldier' based on current stats. */
export function randomOverlay() {
  const roll = Math.random() * 100;
  const arcChance = stats.get('archerGemChance');
  const solChance = stats.get('soldierGemChance');
  if (roll < arcChance) return 'archer';
  if (roll < arcChance + solChance) return 'soldier';
  return null;
}

export class Gem {
  constructor(type, row, col, overlay = null) {
    this.type = type;
    this.overlay = overlay;
    this.row = row;
    this.col = col;
    this.visualX = col;
    this.visualY = row;
    this.scale = 1;
    this.alpha = 1;
  }
}
