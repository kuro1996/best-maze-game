// The run: one firefly carrying a lantern through three floors. The player glides
// tile to tile; each step burns oil, embers refill it, spikes sting, the key opens
// the door, and the Moon Gate ends the floor. The state also keeps the run's
// timer, step count and embers, which the HUD and the victory screen show.

import { FLOORS, PLAYER, SPIKE_DAMAGE, STEP } from './config.js';
import { createMaze, findPath } from './maze.js';

export const EVENT_NONE = 0;
export const EVENT_PICKUP = 1;
export const EVENT_KEY = 2;
export const EVENT_DOOR = 4;
export const EVENT_SPIKE = 8;
export const EVENT_FLOOR = 16;
export const EVENT_WIN = 32;
export const EVENT_OVER = 64;

export function createGame(random, seed) {
  const game = {
    seed,
    floorIndex: 0,
    maze: null,
    floor: FLOORS[0],
    // Position in tiles, plus the glide between tiles (0..1) and its direction.
    x: 1, y: 1, glide: 1, moveDx: 0, moveDy: 0,
    hasKey: false,
    oil: FLOORS[0].oil,
    steps: 0,
    embers: 0,
    embersTotal: 0,
    time: 0,
    stun: 0,
    won: false,
    over: false,
    overReason: '',
    // Queued route from click-to-move; keyboard input overrides it.
    route: [],
    // Flicker phase for the lantern light.
    flicker: 0,

    startFloor(index) {
      this.floorIndex = index;
      this.floor = FLOORS[index];
      this.maze = createMaze(random, this.floor);
      this.x = this.maze.start.x;
      this.y = this.maze.start.y;
      this.glide = 1;
      this.moveDx = 0;
      this.moveDy = 0;
      this.hasKey = false;
      this.oil = this.floor.oil;
      this.embersTotal = this.maze.embers.length;
      this.embers = 0;
      this.route = [];
      this.stun = 0;
      this.maze.reveal(this.x, this.y);
    },

    reset() {
      this.steps = 0;
      this.time = 0;
      this.won = false;
      this.over = false;
      this.overReason = '';
      this.startFloor(0);
    },

    /** Point the firefly at a tile: walk the shortest route there. */
    goTo(tx, ty) {
      if (this.won || this.over || this.glide < 1) return;
      const path = findPath(this.maze, { x: this.x, y: this.y }, { x: tx, y: ty }, this.hasKey);
      if (path && path.length > 0) this.route = path;
    },

    /** Begin one tile step in `dx, dy` when the cell can be entered. */
    tryStep(dx, dy) {
      if (this.glide < 1 || this.stun > 0) return false;
      const nx = this.x + dx;
      const ny = this.y + dy;
      if (!this.maze.walkable(nx, ny, this.hasKey)) return false;
      this.moveDx = dx;
      this.moveDy = dy;
      this.glide = 0;
      return true;
    },

    /** What happens when the glide lands on the new tile. Returns event flags. */
    land() {
      this.x += this.moveDx;
      this.y += this.moveDy;
      this.moveDx = 0;
      this.moveDy = 0;
      this.steps += 1;
      this.oil = Math.max(0, this.oil - this.floor.oilPerStep);
      this.maze.reveal(this.x, this.y);
      let events = EVENT_NONE;
      const maze = this.maze;
      if (this.x === maze.key.x && this.y === maze.key.y && !this.hasKey) {
        this.hasKey = true;
        events |= EVENT_KEY;
      }
      for (const ember of maze.embers) {
        if (!ember.taken && ember.x === this.x && ember.y === this.y) {
          ember.taken = true;
          this.embers += 1;
          this.oil = Math.min(this.floor.oil + 20, this.oil + PLAYER.emberOil);
          events |= EVENT_PICKUP;
        }
      }
      if (this.x === maze.door.x && this.y === maze.door.y) events |= EVENT_DOOR;
      for (const spike of maze.spikes) {
        if (spike.x === this.x && spike.y === this.y) {
          this.oil = Math.max(0, this.oil - SPIKE_DAMAGE);
          this.stun = PLAYER.spikeStun;
          events |= EVENT_SPIKE;
        }
      }
      if (this.oil <= 0) {
        this.over = true;
        this.overReason = 'Lentera padam — minyak habis di kegelapan.';
        return events | EVENT_OVER;
      }
      if (this.hasKey && this.x === maze.exit.x && this.y === maze.exit.y) {
        if (this.floorIndex + 1 >= FLOORS.length) {
          this.won = true;
          return events | EVENT_WIN;
        }
        this.startFloor(this.floorIndex + 1);
        return events | EVENT_FLOOR;
      }
      return events;
    },

    /** Advance the run by one fixed step. `dir` is {dx, dy} from the input. */
    step(dir) {
      if (this.won || this.over) return EVENT_NONE;
      this.time += STEP;
      this.flicker += STEP;
      if (this.stun > 0) this.stun = Math.max(0, this.stun - STEP);
      if (this.glide < 1) {
        this.glide = Math.min(1, this.glide + STEP / PLAYER.moveTime);
        if (this.glide >= 1) return this.land();
        return EVENT_NONE;
      }
      // A fresh keyboard step cancels a clicked route.
      if (dir.dx !== 0 || dir.dy !== 0) {
        this.route = [];
        this.tryStep(dir.dx, dir.dy);
        return EVENT_NONE;
      }
      if (this.route.length > 0) {
        const next = this.route[0];
        if (this.stun > 0) {
          // A spike stun pauses the walk; the route resumes once it wears off.
        } else if (this.tryStep(next.x - this.x, next.y - this.y)) this.route.shift();
        else this.route = [];
      }
      return EVENT_NONE;
    },

    /** Pixel position of the firefly, eased between tiles. */
    pixelPos(tile) {
      const ease = this.glide < 1 ? 1 - (1 - this.glide) * (1 - this.glide) : 1;
      const px = (this.x + this.moveDx * ease + 0.5) * tile;
      const py = (this.y + this.moveDy * ease + 0.5) * tile;
      return { x: px, y: py };
    },
  };

  game.reset();
  return game;
}
