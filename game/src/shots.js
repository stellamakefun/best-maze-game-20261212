// Screenshot scenes (?shot=title|play|late|win): real moments of the game,
// staged deterministically — a keeper mid-run with the chart half-inked,
// wisps on patrol, a key in hand and the gate beacon burning.

import { findPath } from './maze.js';

function walkAlong(world, path, fraction) {
  if (!path || path.length < 2) return;
  const upto = Math.max(1, Math.floor(path.length * fraction));
  for (let i = 0; i < upto; i++) {
    world.player.x = path[i].x + 0.5;
    world.player.y = path[i].y + 0.5;
    world.steps++;
    world.inkChart();
    if (i % 2 === 0) world.trail.push({ x: world.player.x, y: world.player.y, age: i * 0.08 });
  }
  const cell = path[upto - 1];
  world.lastCell = { x: cell.x, y: cell.y };
  world.player.face = 1;
  world.player.moving = true;
  world.player.walk = 2.4;
}

function gatherSomeStars(world, count) {
  let got = 0;
  for (const star of world.stars) {
    if (got >= count) break;
    star.taken = true;
    world.starsGot++;
    world.score += 100;
    got++;
  }
}

export function setupShot(world, name) {
  world.time = 3.7;
  if (name === 'title') {
    world.setupChapter(1);
    world.screen = 'title';
    // Ink a glowing route behind the title cards.
    const path = findPath(world.grid, world.start.x, world.start.y, world.exit.x, world.exit.y);
    walkAlong(world, path, 0.72);
    world.bannerLeft = 0;
    return;
  }
  if (name === 'play') {
    world.setupChapter(1);
    world.screen = 'play';
    const key = world.keys[0];
    const toKey = findPath(world.grid, world.start.x, world.start.y, key.x, key.y);
    walkAlong(world, toKey, 1);
    key.taken = true;
    world.keysGot = 1;
    world.score += 250;
    const toExit = findPath(world.grid, key.x, key.y, world.exit.x, world.exit.y);
    walkAlong(world, toExit, 0.42);
    gatherSomeStars(world, 5);
    world.elapsed = 83.4;
    world.invulnerable = 30;
    world.hints = 2;
    world.bannerLeft = 0;
    world.useHint();
    world.hintLeft = 9;
    world.hints = 2;
    world.say('Star key! The exit gate blazes open — run for the cyan light!', 9);
    // Bring a wisp into frame, hunting.
    if (world.wisps[0]) {
      const near = toExit[Math.min(toExit.length - 1, Math.floor(toExit.length * 0.42) + 4)];
      world.wisps[0].x = near.x + 0.5;
      world.wisps[0].y = near.y + 0.5;
      world.wisps[0].hunt = 1;
      world.wisps[0].path = [];
    }
    if (world.wisps[1]) world.wisps[1].hunt = 0.2;
    world.burst(world.player.x, world.player.y - 0.3, '#ffc857', 10, 1.1);
    return;
  }
  if (name === 'late') {
    world.setupChapter(2);
    world.screen = 'play';
    let from = world.start;
    for (const key of world.keys) {
      const path = findPath(world.grid, from.x, from.y, key.x, key.y);
      walkAlong(world, path, 1);
      key.taken = true;
      world.keysGot++;
      world.score += 250;
      from = key;
    }
    const toExit = findPath(world.grid, from.x, from.y, world.exit.x, world.exit.y);
    walkAlong(world, toExit, 0.55);
    gatherSomeStars(world, 9);
    world.elapsed = 128.7;
    world.invulnerable = 30;
    world.hearts = 2;
    world.hints = 1;
    world.bannerLeft = 0;
    world.say('Both keys turned — the Eclipse gate is open!', 9);
    world.wisps.forEach((wisp, i) => {
      const idx = Math.min(toExit.length - 1, Math.floor(toExit.length * 0.55) + 3 + i * 5);
      wisp.x = toExit[idx].x + 0.5;
      wisp.y = toExit[idx].y + 0.5;
      wisp.hunt = i === 0 ? 1 : 0.3;
      wisp.path = [];
    });
    return;
  }
  if (name === 'win') {
    world.setupChapter(1);
    world.screen = 'play';
    const key = world.keys[0];
    walkAlong(world, findPath(world.grid, world.start.x, world.start.y, key.x, key.y), 1);
    key.taken = true;
    world.keysGot = 1;
    walkAlong(world, findPath(world.grid, key.x, key.y, world.exit.x, world.exit.y), 1);
    gatherSomeStars(world, 7);
    world.elapsed = 96.2;
    world.bannerLeft = 0;
    world.finishChapter();
  }
}
