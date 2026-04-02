export const ENEMY_TYPES = {
  ORC_SCOUT: {
    name: 'Scout', color: '#88aa44', label: 'SCT', w: 40, h: 48,
    hp: 15, damage: 3, speed: 110, cooldown: 0.7,
  },
  ORC_WARRIOR: {
    name: 'Warrior', color: '#669933', label: 'WAR', w: 50, h: 60,
    hp: 35, damage: 5, speed: 70, cooldown: 0.9,
  },
  ORC_BRUTE: {
    name: 'Brute', color: '#446622', label: 'BRT', w: 65, h: 72,
    hp: 80, damage: 10, speed: 45, cooldown: 1.0,
  },
  ORC_BERSERKER: {
    name: 'Berserker', color: '#cc6633', label: 'BZK', w: 55, h: 60,
    hp: 30, damage: 8, speed: 140, cooldown: 0.5,
    behavior: 'charger',
  },
  ORC_SHAMAN: {
    name: 'Shaman', color: '#886644', label: 'SHM', w: 48, h: 58,
    hp: 25, damage: 2, speed: 40, cooldown: 1.5,
    behavior: 'spawner', spawnType: 'ORC_SCOUT', spawnInterval: 4, spawnCount: 2,
  },
  ORC_FLYER: {
    name: 'Flyer', color: '#77bb55', label: 'FLY', w: 45, h: 50,
    hp: 20, damage: 6, speed: 100, cooldown: 0.7,
    behavior: 'flyer',
  },
  ORC_FIRECASTER: {
    name: 'Firecaster', color: '#dd5522', label: 'FRC', w: 48, h: 58,
    hp: 20, damage: 2, speed: 40, cooldown: 1.5,
    behavior: 'ranged', rangedDamage: 8, rangedInterval: 2.0, targetsWall: true,
  },
  ORC_WARLORD: {
    name: 'WARLORD', color: '#44aa22', label: 'WLRD', w: 80, h: 85,
    hp: 350, damage: 12, speed: 30, cooldown: 0.8,
    boss: true, phases: 3,
    behavior: 'spawner', spawnType: 'ORC_WARRIOR', spawnInterval: 3, spawnCount: 2,
  },
  ORC_OVERLORD: {
    name: 'OVERLORD', color: '#338811', label: 'OVLD', w: 85, h: 90,
    hp: 500, damage: 14, speed: 25, cooldown: 0.7,
    boss: true, phases: 3,
    behavior: 'spawner', spawnType: 'ORC_BERSERKER', spawnInterval: 2.5, spawnCount: 2,
  },
  ORC_TITAN: {
    name: 'TITAN', color: '#226600', label: 'TITN', w: 100, h: 105,
    hp: 800, damage: 18, speed: 20, cooldown: 0.6,
    boss: true, phases: 4,
    onDeath: { split: 'ORC_BRUTE', count: 3 },
    behavior: 'spawner', spawnType: 'ORC_FLYER', spawnInterval: 2.5, spawnCount: 2,
  },
};
