import { CANVAS_WIDTH, CANVAS_HEIGHT } from './constants.js';
import { Game } from './game.js';
import { input } from './input.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

input.init(canvas);

const game = new Game();

const MAX_DT = 1 / 30;
let lastTime = performance.now();

function gameLoop(now) {
  const dt = Math.min((now - lastTime) / 1000, MAX_DT);
  lastTime = now;

  game.update(dt);
  game.render(ctx);

  input.endFrame();
  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
