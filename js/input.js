import { CANVAS_WIDTH, CANVAS_HEIGHT } from './constants.js';

class InputManager {
  constructor() {
    this._mousePos = { x: 0, y: 0 };
    this._mouseDown = false;
    this._mouseJustPressed = false;
    this._canvas = null;
  }

  init(canvas) {
    this._canvas = canvas;

    canvas.addEventListener('mousemove', (e) => {
      this._updateMousePos(e);
    });

    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this._mouseDown = true;
        this._mouseJustPressed = true;
        this._updateMousePos(e);
      }
    });

    canvas.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this._mouseDown = false;
      }
    });

    // Touch support
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const touch = e.touches[0];
      this._updateMousePos(touch);
      this._mouseDown = true;
      this._mouseJustPressed = true;
    });

    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const touch = e.touches[0];
      this._updateMousePos(touch);
    });

    canvas.addEventListener('touchend', (e) => {
      e.preventDefault();
      this._mouseDown = false;
    });
  }

  _updateMousePos(e) {
    const rect = this._canvas.getBoundingClientRect();
    this._mousePos.x = ((e.clientX - rect.left) / rect.width) * CANVAS_WIDTH;
    this._mousePos.y = ((e.clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
  }

  getMousePos() {
    return { x: this._mousePos.x, y: this._mousePos.y };
  }

  isMouseJustPressed() {
    return this._mouseJustPressed;
  }

  isMouseDown() {
    return this._mouseDown;
  }

  endFrame() {
    this._mouseJustPressed = false;
  }
}

export const input = new InputManager();
