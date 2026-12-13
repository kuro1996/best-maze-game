// The screenshot scenes behind ?shot=cover|floor2|key|victory. Each one plays the
// real rules forward from a fresh run, steered by the same shortest-path walking
// the player uses for click-to-move, so the frame is what a real game looks like
// and the same seed always gives the same frame.

import { findPath } from './maze.js';
import { SCREEN_PLAY, SCREEN_WIN } from './render.js';

/** Hard cap on simulated steps so a scene can never loop forever. */
const MAX_STEPS = 20000;

/** Walk the clicked route toward `target` until we arrive, the run ends, or the cap hits. */
function walkTo(game, target, cap = MAX_STEPS) {
  let replans = 0;
  game.goTo(target.x, target.y);
  let guard = 0;
  while (guard < cap && !game.won && !game.over) {
    const before = { x: game.x, y: game.y, floor: game.floorIndex };
    game.step({ dx: 0, dy: 0 });
    guard += 1;
    if (game.x === target.x && game.y === target.y) return true;
    if (game.floorIndex !== before.floor) return true;
    if (game.x === before.x && game.y === before.y && game.glide >= 1 && game.route.length === 0) {
      // A spike stun clears the route: wait it out, then plan the route again.
      if (game.stun > 0) continue;
      if (replans >= 8) return false;
      replans += 1;
      game.goTo(target.x, target.y);
      if (game.route.length === 0) return false;
    }
  }
  return game.x === target.x && game.y === target.y;
}

/** Walk `count` more tiles forward along the current route, if any. */
function walkTiles(game, count) {
  const goal = game.steps + count;
  const floor = game.floorIndex;
  const destination = game.route.length > 0 ? game.route[game.route.length - 1] : null;
  let replans = 0;
  let guard = 0;
  while (guard < MAX_STEPS && game.steps < goal && !game.won && !game.over && game.floorIndex === floor) {
    game.step({ dx: 0, dy: 0 });
    guard += 1;
    if (game.route.length === 0 && game.glide >= 1) {
      if (game.stun > 0 || !destination) break;
      if (replans >= 8) break;
      replans += 1;
      game.goTo(destination.x, destination.y);
      if (game.route.length === 0) break;
    }
  }
}

/** Play one whole floor: fetch the key, then reach the Moon Gate. */
function playFloor(game) {
  const maze = game.maze;
  walkTo(game, maze.key);
  if (game.over || game.won) return;
  walkTo(game, maze.exit);
}

/**
 * Set `game` to the named scene and return the screen to draw over it.
 * cover: mid-floor-1 with the minimap partly filled. floor2: mid-floor-2.
 * key: just after the key is taken, heading for the door. victory: the win screen.
 */
export function stageShot(name, game) {
  game.reset();
  if (name === 'victory') {
    for (let floor = 0; floor < 3; floor += 1) {
      playFloor(game);
      if (game.over) break;
      if (game.won) break;
    }
    return { screen: game.won ? SCREEN_WIN : SCREEN_PLAY, best: game.won ? game.time : 0 };
  }
  if (name === 'floor2') {
    playFloor(game);
    if (game.over || game.won) return { screen: SCREEN_PLAY, best: 0 };
    game.goTo(game.maze.key.x, game.maze.key.y);
    walkTiles(game, 30);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'key') {
    const maze = game.maze;
    walkTo(game, maze.key);
    if (game.over) return { screen: SCREEN_PLAY, best: 0 };
    // Stop one tile short of the door, so the golden bars stay in the frame.
    const route = findPath(game.maze, { x: game.x, y: game.y }, game.maze.door, true);
    const steps = route ? Math.max(0, Math.min(6, route.length - 1)) : 0;
    game.goTo(maze.door.x, maze.door.y);
    walkTiles(game, steps);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // cover: walk to the key, then a stretch toward the exit, stopping short of it
  // so the scene stays on floor 1 with the maze, HUD and minimap in view.
  const maze = game.maze;
  walkTo(game, maze.key);
  if (!game.over) {
    const route = findPath(game.maze, { x: game.x, y: game.y }, game.maze.exit, true);
    const stretch = route ? Math.max(0, Math.min(10, route.length - 3)) : 0;
    game.goTo(maze.exit.x, maze.exit.y);
    walkTiles(game, stretch);
  }
  return { screen: SCREEN_PLAY, best: 0 };
}
