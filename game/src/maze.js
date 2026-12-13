// The maze itself: a grid carved by a recursive backtracker, plus the key, the
// locked door, the embers and the spike traps placed on it. Cells hold 0 for a
// corridor and 1 for a wall; the door is a corridor cell flagged `door` that only
// opens once the key is carried. Explored cells feed the minimap's fog of war.

export const CELL_OPEN = 0;
export const CELL_WALL = 1;

const DIRS = [
  { dx: 0, dy: -1 },
  { dx: 1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 0 },
];

/** Manhattan distance between two cells. */
function distance(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/**
 * Carve a perfect maze of `cols` x `rows` (both odd) with a seeded random source.
 * Returns the cell grid, start and exit cells, and the placed objects.
 */
export function createMaze(random, floor) {
  const cols = floor.cols;
  const rows = floor.rows;
  const grid = [];
  for (let y = 0; y < rows; y += 1) grid.push(new Array(cols).fill(CELL_WALL));

  // Recursive backtracker over the odd cells; the even cells become the walls between.
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = CELL_OPEN;
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const neighbours = [];
    for (const dir of DIRS) {
      const nx = cell.x + dir.dx * 2;
      const ny = cell.y + dir.dy * 2;
      if (nx > 0 && nx < cols - 1 && ny > 0 && ny < rows - 1 && grid[ny][nx] === CELL_WALL) {
        neighbours.push({ x: nx, y: ny, wx: cell.x + dir.dx, wy: cell.y + dir.dy });
      }
    }
    if (neighbours.length === 0) {
      stack.pop();
      continue;
    }
    const next = random.pick(neighbours);
    grid[next.wy][next.wx] = CELL_OPEN;
    grid[next.y][next.x] = CELL_OPEN;
    stack.push({ x: next.x, y: next.y });
  }

  const start = { x: 1, y: 1 };
  const exit = { x: cols - 2, y: rows - 2 };
  grid[exit.y][exit.x] = CELL_OPEN;

  // Open cells, farthest first, are the fair spots for the key, the door and loot.
  const openCells = [];
  for (let y = 1; y < rows - 1; y += 1) {
    for (let x = 1; x < cols - 1; x += 1) {
      if (grid[y][x] === CELL_OPEN) openCells.push({ x, y });
    }
  }
  // The Moon Gate stays sealed until the key is carried, so the route to the key
  // must never need to step on the exit cell. Pick the farthest key whose
  // shortest route from the start avoids the exit.
  const gridOnly = {
    walkable(x, y) {
      if (x < 0 || y < 0 || x >= cols || y >= rows) return false;
      return grid[y][x] === CELL_OPEN;
    },
  };
  const farFromStart = openCells
    .filter((c) => distance(c, start) > Math.floor((cols + rows) / 4) && distance(c, exit) > 4)
    .sort((a, b) => distance(b, start) - distance(a, start));
  let keyCell = farFromStart.length > 0 ? farFromStart[0] : { x: cols - 2, y: 1 };
  for (const candidate of farFromStart) {
    const route = findPath(gridOnly, start, candidate, true);
    if (route && !route.some((c) => c.x === exit.x && c.y === exit.y)) {
      keyCell = candidate;
      break;
    }
  }

  // The door sits ON the route from the key to the Moon Gate, a few steps before
  // it, so the player must pass the door to finish — and the route to the door
  // never steps on the exit itself. (In a perfect maze the start-to-key route
  // and the key-to-exit route share only the key cell, so the door can never
  // block the key; the probe check below still verifies it.)
  const keyToExit = findPath(gridOnly, keyCell, exit, true) || [];
  let doorCell = { x: exit.x - 1, y: exit.y };
  for (let i = keyToExit.length - 1; i >= 0; i -= 1) {
    const cell = keyToExit[i];
    const d = distance(cell, exit);
    if (d >= 1 && d <= 4) {
      doorCell = cell;
      break;
    }
  }
  const probe = {
    cols, rows, grid,
    walkable(x, y, hasKey) {
      if (x < 0 || y < 0 || x >= cols || y >= rows) return false;
      if (grid[y][x] !== CELL_OPEN) return false;
      if (x === doorCell.x && y === doorCell.y && !hasKey) return false;
      if (x === exit.x && y === exit.y && !hasKey) return false;
      return true;
    },
  };
  // Safety net: if the chosen door somehow blocks the key, fall back to a cell
  // beside the exit that the route to the key never uses.
  if (findPath(probe, start, keyCell, false) === null || findPath(probe, keyCell, exit, true) === null) {
    const keyRoute = new Set((findPath(probe, start, keyCell, true) || []).map((c) => `${c.x},${c.y}`));
    const besideExit = openCells.filter((c) => distance(c, exit) === 1 && !keyRoute.has(`${c.x},${c.y}`));
    if (besideExit.length > 0) doorCell = besideExit[0];
  }

  // Embers spread out; spikes sit in dead ends so a wrong turn can sting.
  const taken = new Set([`${start.x},${start.y}`, `${exit.x},${exit.y}`, `${keyCell.x},${keyCell.y}`, `${doorCell.x},${doorCell.y}`]);
  const keyOf = (c) => `${c.x},${c.y}`;
  const freeCells = random.shuffle(openCells.filter((c) => !taken.has(keyOf(c))));
  const embers = [];
  for (let i = 0; i < floor.embers && i < freeCells.length; i += 1) {
    const cell = freeCells[i];
    embers.push({ x: cell.x, y: cell.y, taken: false });
    taken.add(keyOf(cell));
  }
  const deadEnds = openCells.filter((c) => {
    let open = 0;
    for (const dir of DIRS) if (grid[c.y + dir.dy][c.x + dir.dx] === CELL_OPEN) open += 1;
    return open === 1 && !taken.has(keyOf(c));
  });
  const spikePool = random.shuffle(deadEnds.length > 0 ? deadEnds : freeCells.slice(floor.embers));
  const spikes = [];
  for (let i = 0; i < floor.spikes && i < spikePool.length; i += 1) {
    spikes.push({ x: spikePool[i].x, y: spikePool[i].y });
  }

  const explored = [];
  for (let y = 0; y < rows; y += 1) explored.push(new Array(cols).fill(false));

  return {
    cols, rows, grid, start, exit, key: keyCell, door: doorCell, embers, spikes, explored,
    /** True when the cell can be walked on (the door and the Moon Gate count only with the key). */
    walkable(x, y, hasKey) {
      if (x < 0 || y < 0 || x >= cols || y >= rows) return false;
      if (grid[y][x] !== CELL_OPEN) return false;
      if (x === doorCell.x && y === doorCell.y && !hasKey) return false;
      if (x === exit.x && y === exit.y && !hasKey) return false;
      return true;
    },
    /** Mark a cell and its neighbours as seen, for the minimap. */
    reveal(cx, cy) {
      for (let y = cy - 1; y <= cy + 1; y += 1) {
        for (let x = cx - 1; x <= cx + 1; x += 1) {
          if (x >= 0 && y >= 0 && x < cols && y < rows) explored[y][x] = true;
        }
      }
    },
  };
}

/**
 * Shortest path between two cells with a breadth-first search, honouring the door
 * rule. Returns the list of cells to step through (without the start), or null
 * when no route exists. Used by click-to-move and by the screenshot autopilot.
 */
export function findPath(maze, from, to, hasKey) {
  const keyOf = (x, y) => `${x},${y}`;
  const cameFrom = new Map();
  const queue = [{ x: from.x, y: from.y }];
  cameFrom.set(keyOf(from.x, from.y), null);
  while (queue.length > 0) {
    const cell = queue.shift();
    if (cell.x === to.x && cell.y === to.y) {
      const path = [];
      let cursor = cell;
      while (cursor && !(cursor.x === from.x && cursor.y === from.y)) {
        path.unshift(cursor);
        cursor = cameFrom.get(keyOf(cursor.x, cursor.y));
      }
      return path;
    }
    for (const dir of DIRS) {
      const nx = cell.x + dir.dx;
      const ny = cell.y + dir.dy;
      if (!maze.walkable(nx, ny, hasKey)) continue;
      if (cameFrom.has(keyOf(nx, ny))) continue;
      cameFrom.set(keyOf(nx, ny), cell);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}
