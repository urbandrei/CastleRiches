import { ROUNDS, REST_BETWEEN_ROUNDS, INITIAL_REST } from './waveConfig.js';

export class WaveManager {
  constructor() {
    this.roundIndex = 0;
    this.waveIndex = -1; // -1 = before first wave
    this.betweenWaves = true;
    this.betweenWaveTimer = INITIAL_REST;
    this.waveActive = false;
    this.gameComplete = false;

    // Current wave spawn state
    this._spawnQueue = [];     // { type, delay } entries waiting to spawn
    this._spawnTimer = 0;
    this._bossSpawned = false;
  }

  get roundName() {
    if (this.roundIndex < ROUNDS.length) return ROUNDS[this.roundIndex].name;
    return 'Complete';
  }

  get waveNumber() {
    return this.roundIndex * 5 + this.waveIndex + 1;
  }

  get totalWaves() {
    return ROUNDS.length * 5;
  }

  get enemiesRemaining() {
    return this._spawnQueue.length;
  }

  update(dt) {
    const toSpawn = [];

    if (this.gameComplete) return toSpawn;

    if (this.betweenWaves) {
      this.betweenWaveTimer -= dt;
      if (this.betweenWaveTimer <= 0) {
        this._startNextWave();
      }
      return toSpawn;
    }

    // Spawn from queue
    if (this._spawnQueue.length > 0) {
      this._spawnTimer -= dt;
      if (this._spawnTimer <= 0) {
        const entry = this._spawnQueue.shift();
        const y = 80 + Math.random() * 560;
        toSpawn.push({ typeKey: entry.type, y });
        if (this._spawnQueue.length > 0) {
          this._spawnTimer = this._currentSpawnInterval();
        }
      }
    }

    // Check if wave is over (queue empty and no flag for ongoing)
    // Wave completion is checked by battlefield (no enemies left)
    return toSpawn;
  }

  /** Called by battlefield when all enemies from this wave are dead */
  notifyWaveCleared() {
    if (this.gameComplete) return;

    const round = ROUNDS[this.roundIndex];
    if (this.waveIndex >= round.waves.length - 1) {
      // Round complete
      this.roundIndex++;
      this.waveIndex = -1;
      if (this.roundIndex >= ROUNDS.length) {
        this.gameComplete = true;
        return;
      }
      this.betweenWaves = true;
      this.betweenWaveTimer = REST_BETWEEN_ROUNDS;
    } else {
      this.betweenWaves = true;
      this.betweenWaveTimer = round.restBetweenWaves;
    }
    this.waveActive = false;
  }

  _startNextWave() {
    this.waveIndex++;
    const round = ROUNDS[this.roundIndex];
    const wave = round.waves[this.waveIndex];

    // Build spawn queue
    this._spawnQueue = [];
    this._bossSpawned = false;

    // Regular enemies
    for (const entry of wave.enemies) {
      for (let i = 0; i < entry.count; i++) {
        this._spawnQueue.push({ type: entry.type });
      }
    }

    // Shuffle queue for variety
    for (let i = this._spawnQueue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this._spawnQueue[i], this._spawnQueue[j]] = [this._spawnQueue[j], this._spawnQueue[i]];
    }

    // Boss at the end
    if (wave.boss) {
      this._spawnQueue.push({ type: wave.boss });
    }

    this._spawnTimer = 0.5;
    this.betweenWaves = false;
    this.waveActive = true;
  }

  _currentSpawnInterval() {
    const round = ROUNDS[this.roundIndex];
    const wave = round.waves[this.waveIndex];
    return wave.spawnInterval || 1.0;
  }
}
