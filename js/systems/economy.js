class Economy {
  constructor() {
    this.gold = 0;
  }

  earn(amount) {
    this.gold += amount;
  }

  spend(amount) {
    if (this.gold >= amount) {
      this.gold -= amount;
      return true;
    }
    return false;
  }

  canAfford(amount) {
    return this.gold >= amount;
  }
}

export const economy = new Economy();
