class Stats {
  constructor() {
    this._base = {
      archerDamage: 5,
      archerHP: 20,
      archerSpeed: 160,
      archerCooldown: 0.7,
      soldierDamage: 8,
      soldierHP: 40,
      soldierSpeed: 120,
      soldierCooldown: 0.55,
      wallMaxHP: 200,
      soldierCap: 8,
      archerCap: 6,
      soldierCoordination: 1,
      archerGemChance: 3,   // percent
      soldierGemChance: 3,  // percent
      castleArcherRate: 0.7, // seconds between shots per parapet
      castleArcherDamage: 10, // much stronger than troops
      rallyBoost: 2.0,      // multiplier during rally
      healAmount: 12,        // HP per heal tick
    };
    this._bonuses = {};
  }

  get(stat) {
    return (this._base[stat] || 0) + (this._bonuses[stat] || 0);
  }

  addBonus(stat, amount) {
    this._bonuses[stat] = (this._bonuses[stat] || 0) + amount;
  }

  reset() {
    this._bonuses = {};
  }
}

export const stats = new Stats();
