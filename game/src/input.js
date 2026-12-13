// Keyboard and pointer input. Held keys give a steering direction; one-shot presses
// (start, pause, mute) are queued as bit flags and taken once by the loop, so a
// press between two frames is never lost. A click on the maze walks the firefly
// there; clicks on the on-screen pad steer one tile, for mouse-only play.

import { TILE } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

/** On-screen pad: four round buttons, bottom-left, in screen pixels. */
export const PAD = {
  cx: 108, cy: 612, r: 30, gap: 76,
};
export function padButton(name) {
  const { cx, cy, r, gap } = PAD;
  if (name === 'up') return { x: cx, y: cy - gap, r };
  if (name === 'down') return { x: cx, y: cy + gap, r };
  if (name === 'left') return { x: cx - gap, y: cy, r };
  return { x: cx + gap, y: cy, r };
}

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas, toTile) {
  const held = { left: false, right: false, up: false, down: false };
  let actions = 0;
  let clickedTile = null;
  let padStep = null;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    held.left = false;
    held.right = false;
    held.up = false;
    held.down = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    for (const name of ['up', 'down', 'left', 'right']) {
      const button = padButton(name);
      const dx = x - button.x;
      const dy = y - button.y;
      if (dx * dx + dy * dy <= button.r * button.r) {
        padStep = name === 'up' ? { dx: 0, dy: -1 }
          : name === 'down' ? { dx: 0, dy: 1 }
          : name === 'left' ? { dx: -1, dy: 0 } : { dx: 1, dy: 0 };
        return;
      }
    }
    const tile = toTile(x, y);
    if (tile) clickedTile = tile;
    else actions |= ACTION_CONFIRM;
  });

  return {
    /** Held-key direction as {dx, dy}; one axis at a time, horizontal wins ties. */
    direction() {
      const dx = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const dy = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      if (dx !== 0) return { dx, dy: 0 };
      return { dx: 0, dy };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The maze tile clicked since the last call, or null. */
    takeClick() {
      const tile = clickedTile;
      clickedTile = null;
      return tile;
    },
    /** The pad step pressed since the last call, or null. */
    takePad() {
      const step = padStep;
      padStep = null;
      return step;
    },
  };
}
