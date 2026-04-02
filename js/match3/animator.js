/**
 * Handles the clearing animation only.
 * Gems pop (scale up briefly) then shrink and fade.
 */
export class Match3Animator {
  constructor() {
    this.state = 'idle';
    this._gems = [];
    this._timer = 0;
    this._duration = 0;
  }

  get isIdle() {
    return this.state === 'idle';
  }

  startClearing(gems, duration) {
    this.state = 'clearing';
    this._gems = gems;
    this._duration = duration;
    this._timer = 0;
    for (const gem of gems) {
      gem.scale = 1;
      gem.alpha = 1;
    }
  }

  update(dt) {
    if (this.state !== 'clearing') return;

    this._timer += dt;
    const t = Math.min(this._timer / this._duration, 1);

    // Pop then shrink: scale up to 1.25 in first 25%, then shrink to 0
    let scale, alpha;
    if (t < 0.25) {
      scale = 1 + 0.25 * (t / 0.25);
      alpha = 1;
    } else {
      const t2 = (t - 0.25) / 0.75;
      scale = 1.25 * (1 - t2);
      alpha = 1 - t2;
    }

    for (const gem of this._gems) {
      gem.scale = Math.max(0, scale);
      gem.alpha = Math.max(0, alpha);
    }

    if (t >= 1) {
      for (const gem of this._gems) {
        gem.scale = 0;
        gem.alpha = 0;
      }
      this.state = 'idle';
      this._gems = [];
    }
  }
}
