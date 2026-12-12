// Maze generation and route-finding.
// Cells carry four walls (N/E/S/W). Three generators give the chapters
// their character: a winding recursive backtracker, a braided maze full
// of loops to outwit wisps in, and a Prim maze of short, branching runs.

import { shuffle } from './rng.js';

export const DIRS = [
  { name: 'N', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'E', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'S', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'W', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function makeGrid(cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, n: true, e: true, s: true, w: true, visited: false });
    }
  }
  return { cols, rows, cells };
}

export const cellAt = (grid, x, y) =>
  x < 0 || y < 0 || x >= grid.cols || y >= grid.rows ? null : grid.cells[y * grid.cols + x];

function knock(grid, a, dir) {
  const b = cellAt(grid, a.x + dir.dx, a.y + dir.dy);
  if (!b) return null;
  a[dir.wall] = false;
  b[dir.opposite] = false;
  return b;
}

function backtracker(grid, rng) {
  const start = cellAt(grid, 0, grid.rows - 1);
  const stack = [start];
  start.visited = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const n = cellAt(grid, cur.x + d.dx, cur.y + d.dy);
      return n && !n.visited;
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = options[Math.floor(rng() * options.length)];
    const next = knock(grid, cur, dir);
    next.visited = true;
    stack.push(next);
  }
}

function prim(grid, rng) {
  const start = cellAt(grid, 0, grid.rows - 1);
  start.visited = true;
  let frontier = [];
  const addFrontier = (c) => {
    for (const d of DIRS) {
      const n = cellAt(grid, c.x + d.dx, c.y + d.dy);
      if (n && !n.visited && !frontier.includes(n)) frontier.push(n);
    }
  };
  addFrontier(start);
  while (frontier.length) {
    const i = Math.floor(rng() * frontier.length);
    const cell = frontier.splice(i, 1)[0];
    const links = DIRS.filter((d) => {
      const n = cellAt(grid, cell.x + d.dx, cell.y + d.dy);
      return n && n.visited;
    });
    if (links.length) knock(grid, cell, links[Math.floor(rng() * links.length)]);
    cell.visited = true;
    addFrontier(cell);
  }
}

// Braiding knocks out dead-end walls, turning cul-de-sacs into loops:
// more routes, more ways to shake a wisp off your trail.
function braid(grid, rng, amount) {
  const deadEnds = shuffle(rng, grid.cells.filter((c) => openCount(c) === 1));
  for (const cell of deadEnds) {
    if (openCount(cell) !== 1 || rng() > amount) continue;
    const walls = DIRS.filter((d) => cell[d.wall] && cellAt(grid, cell.x + d.dx, cell.y + d.dy));
    if (walls.length) knock(grid, cell, walls[Math.floor(rng() * walls.length)]);
  }
}

export function openCount(cell) {
  return (cell.n ? 0 : 1) + (cell.e ? 0 : 1) + (cell.s ? 0 : 1) + (cell.w ? 0 : 1);
}

export function generateMaze(chapter, rng) {
  const grid = makeGrid(chapter.cols, chapter.rows);
  if (chapter.algorithm === 'prim') prim(grid, rng);
  else backtracker(grid, rng);
  if (chapter.braid > 0) braid(grid, rng, chapter.braid);
  for (const c of grid.cells) c.visited = false;
  return grid;
}

// Breadth-first distances from a cell, honouring walls. -1 = unreachable.
export function distancesFrom(grid, sx, sy) {
  const dist = new Array(grid.cols * grid.rows).fill(-1);
  const queue = [{ x: sx, y: sy }];
  dist[sy * grid.cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const cell = cellAt(grid, cur.x, cur.y);
    for (const d of DIRS) {
      if (cell[d.wall]) continue;
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      if (dist[ny * grid.cols + nx] !== -1) continue;
      dist[ny * grid.cols + nx] = dist[cur.y * grid.cols + cur.x] + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

// Shortest open route between two cells, as a list of cells (inclusive).
export function findPath(grid, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [{ x: sx, y: sy }];
  const prev = new Map();
  const seen = new Set([sy * grid.cols + sx]);
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const cell = cellAt(grid, cur.x, cur.y);
    for (const d of DIRS) {
      if (cell[d.wall]) continue;
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      const key = ny * grid.cols + nx;
      if (seen.has(key)) continue;
      seen.add(key);
      prev.set(key, cur);
      if (nx === tx && ny === ty) {
        const path = [{ x: tx, y: ty }];
        let p = cur;
        while (p) {
          path.unshift({ x: p.x, y: p.y });
          p = prev.get(p.y * grid.cols + p.x);
        }
        return path;
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

export function farthestCell(grid, dist, taken = new Set()) {
  let best = null, bestD = -1;
  for (const c of grid.cells) {
    const d = dist[c.y * grid.cols + c.x];
    if (d > bestD && !taken.has(c.y * grid.cols + c.x)) { bestD = d; best = c; }
  }
  return best;
}
