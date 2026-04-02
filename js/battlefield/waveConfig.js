export const ROUNDS = [
  {
    name: 'Orc Raiding Party',
    restBetweenWaves: 5,
    waves: [
      { spawnInterval: 1.0, enemies: [{ type: 'ORC_SCOUT', count: 12 }] },
      { spawnInterval: 0.8, enemies: [{ type: 'ORC_SCOUT', count: 8 }, { type: 'ORC_WARRIOR', count: 5 }] },
      { spawnInterval: 0.7, enemies: [{ type: 'ORC_WARRIOR', count: 7 }, { type: 'ORC_FLYER', count: 4 }] },
      { spawnInterval: 0.6, enemies: [{ type: 'ORC_BRUTE', count: 4 }, { type: 'ORC_WARRIOR', count: 6 }, { type: 'ORC_FLYER', count: 5 }] },
      { spawnInterval: 1.0, boss: 'ORC_WARLORD', enemies: [{ type: 'ORC_BRUTE', count: 3 }, { type: 'ORC_WARRIOR', count: 5 }] },
    ],
  },
  {
    name: 'Orc Warband',
    restBetweenWaves: 5,
    waves: [
      { spawnInterval: 0.9, enemies: [{ type: 'ORC_WARRIOR', count: 10 }, { type: 'ORC_BERSERKER', count: 5 }] },
      { spawnInterval: 0.7, enemies: [{ type: 'ORC_WARRIOR', count: 6 }, { type: 'ORC_BERSERKER', count: 6 }, { type: 'ORC_SHAMAN', count: 2 }] },
      { spawnInterval: 0.6, enemies: [{ type: 'ORC_BRUTE', count: 5 }, { type: 'ORC_FLYER', count: 5 }, { type: 'ORC_FIRECASTER', count: 3 }] },
      { spawnInterval: 0.5, enemies: [{ type: 'ORC_BERSERKER', count: 8 }, { type: 'ORC_SHAMAN', count: 3 }, { type: 'ORC_FLYER', count: 5 }] },
      { spawnInterval: 1.0, boss: 'ORC_OVERLORD', enemies: [{ type: 'ORC_BRUTE', count: 4 }, { type: 'ORC_SHAMAN', count: 2 }, { type: 'ORC_BERSERKER', count: 4 }] },
    ],
  },
  {
    name: 'Orc Siege',
    restBetweenWaves: 5,
    waves: [
      { spawnInterval: 0.7, enemies: [{ type: 'ORC_BERSERKER', count: 10 }, { type: 'ORC_FIRECASTER', count: 5 }] },
      { spawnInterval: 0.6, enemies: [{ type: 'ORC_BRUTE', count: 6 }, { type: 'ORC_FLYER', count: 6 }, { type: 'ORC_SHAMAN', count: 3 }] },
      { spawnInterval: 0.5, enemies: [{ type: 'ORC_BRUTE', count: 7 }, { type: 'ORC_FIRECASTER', count: 5 }, { type: 'ORC_BERSERKER', count: 6 }] },
      { spawnInterval: 0.4, enemies: [{ type: 'ORC_FLYER', count: 8 }, { type: 'ORC_SHAMAN', count: 4 }, { type: 'ORC_BRUTE', count: 5 }, { type: 'ORC_FIRECASTER', count: 4 }] },
      { spawnInterval: 0.8, boss: 'ORC_TITAN', enemies: [{ type: 'ORC_BRUTE', count: 5 }, { type: 'ORC_BERSERKER', count: 5 }, { type: 'ORC_FLYER', count: 4 }, { type: 'ORC_SHAMAN', count: 3 }] },
    ],
  },
];

export const REST_BETWEEN_ROUNDS = 8;
export const INITIAL_REST = 7;
