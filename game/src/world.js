// The keeper's run: chapter setup, smooth lantern-lit movement with wall
// collision, star keys, ember wisps on patrol, thorn beds, hints, hearts,
// the chart that inks itself as you walk, and the S/A/B/C verdict.

import { CHAPTERS, TUNING } from './config.js';
import { mulberry32, shuffle } from './rng.js';
import { generateMaze, distancesFrom, findPath, farthestCell, cellAt, openCount } from './maze.js';

export class World {
  constructor(sfx) {
    this.sfx = sfx;
    this.screen = 'title'; // title | play | paused | win
    this.chapterIndex = 0;
    this.campaign = [];    // finished chapter results
    this.time = 0;         // global animation clock
    this.setupChapter(0, CHAPTERS[0].seed);
  }

  setupChapter(index, seedOverride = null) {
    const chapter = CHAPTERS[index];
    this.chapterIndex = index;
    this.chapter = chapter;
    const rng = mulberry32(seedOverride ?? chapter.seed);
    this.grid = generateMaze(chapter, rng);

    this.start = { x: 0, y: chapter.rows - 1 };
    const distStart = distancesFrom(this.grid, this.start.x, this.start.y);
    const taken = new Set([this.start.y * chapter.cols + this.start.x]);

    // The exit gate stands at the far end of the longest route.
    const exitCell = farthestCell(this.grid, distStart, taken);
    this.exit = { x: exitCell.x, y: exitCell.y };
    taken.add(exitCell.y * chapter.cols + exitCell.x);

    // Star keys hide far from both the start and the gate, so the route
    // must bend: a wrong turn on the way costs real time.
    this.keys = [];
    for (let i = 0; i < chapter.keys; i++) {
      const distExit = distancesFrom(this.grid, this.exit.x, this.exit.y);
      let best = null, bestScore = -1;
      for (const c of this.grid.cells) {
        const key = c.y * chapter.cols + c.x;
        if (taken.has(key)) continue;
        const score = Math.min(distStart[key], distExit[key]) + (openCount(c) === 1 ? 6 : 0);
        if (score > bestScore) { bestScore = score; best = c; }
      }
      this.keys.push({ x: best.x, y: best.y, taken: false, phase: rng() * 6.28 });
      taken.add(best.y * chapter.cols + best.x);
    }

    // Fallen stars reward the dead ends a careful keeper explores.
    const starSpots = shuffle(rng, this.grid.cells.filter((c) => {
      const key = c.y * chapter.cols + c.x;
      return !taken.has(key) && distStart[key] > 4;
    })).sort((a, b) =>
      (openCount(b) === 1 ? 1 : 0) - (openCount(a) === 1 ? 1 : 0));
    this.stars = starSpots.slice(0, chapter.stars)
      .map((c) => ({ x: c.x, y: c.y, taken: false, phase: rng() * 6.28 }));
    for (const s of this.stars) taken.add(s.y * chapter.cols + s.x);

    // Thorn beds on open crossings: slow, stinging, avoidable.
    const thornSpots = shuffle(rng, this.grid.cells.filter((c) => {
      const key = c.y * chapter.cols + c.x;
      return !taken.has(key) && distStart[key] > 6 && openCount(c) >= 2;
    }));
    this.thorns = thornSpots.slice(0, chapter.thorns).map((c) => ({ x: c.x, y: c.y }));
    for (const t of this.thorns) taken.add(t.y * chapter.cols + t.x);

    // Ember wisps patrol between far corners; they drift, then hunt when
    // the lantern comes close.
    this.wisps = [];
    for (let i = 0; i < chapter.wisps; i++) {
      const home = farthestCell(this.grid, distStart, taken) || exitCell;
      taken.add(home.y * chapter.cols + home.x);
      this.wisps.push({
        x: home.x + 0.5, y: home.y + 0.5,
        home: { x: home.x, y: home.y },
        path: [], step: 0, phase: rng() * 6.28, hunt: 0,
      });
    }

    this.player = {
      x: this.start.x + 0.5, y: this.start.y + 0.5,
      vx: 0, vy: 0, face: 1, walk: 0, moving: false,
    };
    this.checkpoint = { x: this.start.x, y: this.start.y };
    this.lanterns = [{ x: this.start.x, y: this.start.y }];
    this.chart = new Set();       // cells inked on the keeper's chart
    this.trail = [];              // breadcrumb motes behind the keeper
    this.route = [];              // click-to-walk waypoints
    this.hintPath = null;
    this.hintLeft = 0;
    this.hints = TUNING.hints;
    this.hearts = TUNING.hearts;
    this.elapsed = 0;
    this.steps = 0;
    this.lastCell = { ...this.start };
    this.score = 0;
    this.starsGot = 0;
    this.keysGot = 0;
    this.caught = 0;
    this.stingCooldown = 0;
    this.exitCooldown = 0;
    this.invulnerable = 0;
    this.bumpCooldown = 0;
    this.stepDistance = 0;
    this.message = '';
    this.messageLeft = 0;
    this.banner = chapter.name;
    this.bannerLeft = 2.6;
    this.result = null;
    this.particles = [];
    this.inkChart();
  }

  get objective() {
    const need = this.chapter.keys - this.keysGot;
    if (need > 0) return `Find ${need} star key${need > 1 ? 's' : ''} — the exit gate is sealed`;
    return 'The gate is open — run for the cyan light!';
  }

  exploredPercent() {
    return Math.round((this.chart.size / (this.chapter.cols * this.chapter.rows)) * 100);
  }

  say(text, seconds = 2.6) {
    this.message = text;
    this.messageLeft = seconds;
  }

  inkChart() {
    const px = Math.floor(this.player.x), py = Math.floor(this.player.y);
    const r = TUNING.chartRadius;
    for (let y = Math.floor(py - r); y <= py + r; y++) {
      for (let x = Math.floor(px - r); x <= px + r; x++) {
        if (!cellAt(this.grid, x, y)) continue;
        const dx = x + 0.5 - this.player.x, dy = y + 0.5 - this.player.y;
        if (dx * dx + dy * dy <= (r + 0.4) * (r + 0.4)) this.chart.add(y * this.chapter.cols + x);
      }
    }
  }

  burst(x, y, colour, count = 14, speed = 1.6) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (0.3 + Math.random() * 0.7) * speed;
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.4,
        life: 0.7 + Math.random() * 0.6, age: 0, colour,
        size: 0.03 + Math.random() * 0.05,
      });
    }
  }

  // Circle-vs-walls collision, resolved per axis so the keeper slides
  // along hedges instead of sticking to them.
  collide(nx, ny) {
    const r = 0.21;
    const cx = Math.floor(nx), cy = Math.floor(ny);
    const cell = cellAt(this.grid, cx, cy);
    if (!cell) return { x: this.player.x, y: this.player.y, hit: true };
    let x = nx, y = ny, hit = false;
    if (cell.w && x - cx < r) { x = cx + r; hit = true; }
    if (cell.e && cx + 1 - x < r) { x = cx + 1 - r; hit = true; }
    if (cell.n && y - cy < r) { y = cy + r; hit = true; }
    if (cell.s && cy + 1 - y < r) { y = cy + 1 - r; hit = true; }
    // Corners of neighbouring cells can still clip; clamp to the union.
    x = Math.max(r, Math.min(this.chapter.cols - r, x));
    y = Math.max(r, Math.min(this.chapter.rows - r, y));
    return { x, y, hit };
  }

  walkTo(cellX, cellY) {
    const from = { x: Math.floor(this.player.x), y: Math.floor(this.player.y) };
    const path = findPath(this.grid, from.x, from.y, cellX, cellY);
    if (path && path.length > 1) {
      this.route = path.slice(1).map((c) => ({ x: c.x + 0.5, y: c.y + 0.5 }));
      this.sfx.ui();
    }
  }

  useHint() {
    if (this.screen !== 'play' || this.hints <= 0) return;
    const target = this.keys.find((k) => !k.taken) || this.exit;
    const from = { x: Math.floor(this.player.x), y: Math.floor(this.player.y) };
    this.hintPath = findPath(this.grid, from.x, from.y, target.x, target.y);
    this.hintLeft = TUNING.hintSeconds;
    this.hints--;
    this.sfx.hint();
    this.say(this.keysGot < this.chapter.keys ? 'Starlight shows the way to a key…' : 'Starlight shows the way out…');
  }

  interact() {
    if (this.screen !== 'play') return;
    const cell = { x: Math.floor(this.player.x), y: Math.floor(this.player.y) };
    if (cell.x === this.exit.x && cell.y === this.exit.y) { this.tryExit(); return; }
    // Otherwise plant a checkpoint lantern: wisps send you back here.
    if (!this.lanterns.some((l) => l.x === cell.x && l.y === cell.y)) {
      this.lanterns.push({ ...cell });
      this.checkpoint = { ...cell };
      this.burst(cell.x + 0.5, cell.y + 0.5, '#ffd98a', 16, 1.2);
      this.sfx.lantern();
      this.say('Checkpoint lantern lit. Wisps will send you back here.');
    }
  }

  tryExit() {
    if (this.keysGot < this.chapter.keys) {
      this.sfx.locked();
      this.say(`Sealed. ${this.chapter.keys - this.keysGot} star key(s) still missing.`);
      return;
    }
    this.finishChapter();
  }

  finishChapter() {
    const timeBonus = Math.max(0, Math.round((this.chapter.parTime * 1.6 - this.elapsed) * 4));
    this.score += 500 + timeBonus + this.hearts * 100;
    const pace = this.elapsed / this.chapter.parTime;
    const route = this.steps / this.chapter.parSteps;
    const stars = this.starsGot / Math.max(1, this.chapter.stars);
    let grade = 'C';
    if (pace <= 1 && route <= 1.15 && stars >= 0.5) grade = 'S';
    else if (pace <= 1.35 && route <= 1.5) grade = 'A';
    else if (pace <= 1.9) grade = 'B';
    this.result = {
      chapter: this.chapter, grade,
      time: this.elapsed, steps: this.steps,
      stars: this.starsGot, starsTotal: this.chapter.stars,
      score: this.score, explored: this.exploredPercent(),
      caught: this.caught,
    };
    this.campaign[this.chapterIndex] = this.result;
    this.screen = 'win';
    this.burst(this.exit.x + 0.5, this.exit.y + 0.5, '#59d7ff', 60, 3);
    this.burst(this.exit.x + 0.5, this.exit.y + 0.5, '#ffc857', 40, 2.2);
    this.sfx.gate();
    this.sfx.win();
  }

  caughtByWisp(wisp) {
    this.caught++;
    this.hearts--;
    this.sfx.caught();
    this.burst(this.player.x, this.player.y, '#ff7a59', 26, 2.4);
    if (this.hearts <= 0) {
      this.hearts = TUNING.hearts;
      this.elapsed += 20;
      this.say('The lantern gutters out… +20s. Back to the last lantern.', 3.4);
    } else {
      this.elapsed += 8;
      this.say(`An ember wisp caught you! +8s · ${this.hearts} heart(s) left`, 3);
    }
    this.player.x = this.checkpoint.x + 0.5;
    this.player.y = this.checkpoint.y + 0.5;
    this.route = [];
    this.invulnerable = 2.2;
    wisp.path = [];
    this.inkChart();
  }

  updateWisps(dt) {
    const pc = { x: Math.floor(this.player.x), y: Math.floor(this.player.y) };
    for (const wisp of this.wisps) {
      const wc = { x: Math.floor(wisp.x), y: Math.floor(wisp.y) };
      const dist = Math.hypot(wisp.x - this.player.x, wisp.y - this.player.y);
      wisp.hunt = dist < 3.4 ? Math.min(1, wisp.hunt + dt * 2) : Math.max(0, wisp.hunt - dt);
      if (!wisp.path.length) {
        const target = wisp.hunt > 0.4 ? pc
          : { x: Math.floor(Math.random() * this.chapter.cols), y: Math.floor(Math.random() * this.chapter.rows) };
        const path = findPath(this.grid, wc.x, wc.y, target.x, target.y);
        wisp.path = path ? path.slice(1).map((c) => ({ x: c.x + 0.5, y: c.y + 0.5 })) : [];
      }
      const next = wisp.path[0];
      if (next) {
        const dx = next.x - wisp.x, dy = next.y - wisp.y;
        const d = Math.hypot(dx, dy);
        const speed = TUNING.wispSpeed * (wisp.hunt > 0.4 ? 1.28 : 0.8);
        if (d < 0.05) wisp.path.shift();
        else { wisp.x += (dx / d) * speed * dt; wisp.y += (dy / d) * speed * dt; }
      }
      if (dist < 0.42 && this.invulnerable <= 0) this.caughtByWisp(wisp);
    }
  }

  update(dt, input) {
    this.time += dt;
    for (const p of this.particles) {
      p.age += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += 0.55 * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.life);
    if (this.screen !== 'play') return;

    this.elapsed += dt;
    this.bannerLeft = Math.max(0, this.bannerLeft - dt);
    this.messageLeft = Math.max(0, this.messageLeft - dt);
    this.hintLeft = Math.max(0, this.hintLeft - dt);
    this.stingCooldown = Math.max(0, this.stingCooldown - dt);
    this.exitCooldown = Math.max(0, this.exitCooldown - dt);
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.bumpCooldown = Math.max(0, this.bumpCooldown - dt);

    // Steering: held keys win; otherwise follow a clicked route.
    let mx = input.axisX, my = input.axisY;
    if (mx || my) this.route = [];
    else if (this.route.length) {
      const next = this.route[0];
      const dx = next.x - this.player.x, dy = next.y - this.player.y;
      if (Math.hypot(dx, dy) < 0.09) this.route.shift();
      else { mx = dx; my = dy; }
    }
    const len = Math.hypot(mx, my);
    this.player.moving = len > 0.01;
    if (this.player.moving) {
      mx /= len; my /= len;
      const cell = { x: Math.floor(this.player.x), y: Math.floor(this.player.y) };
      const onThorns = this.thorns.some((t) => t.x === cell.x && t.y === cell.y);
      let speed = input.dash ? TUNING.dashSpeed : TUNING.playerSpeed;
      if (onThorns) {
        speed *= 0.45;
        if (this.stingCooldown <= 0) {
          this.stingCooldown = 1.1;
          this.elapsed += 1;
          this.sfx.sting();
          this.burst(this.player.x, this.player.y, '#ff6b9d', 8, 1.1);
          this.say('Thorns! Slowed, and the clock stings (+1s).', 1.6);
        }
      }
      const before = { x: this.player.x, y: this.player.y };
      const movedX = this.collide(this.player.x + mx * speed * dt, this.player.y);
      this.player.x = movedX.x;
      const movedY = this.collide(this.player.x, this.player.y + my * speed * dt);
      this.player.y = movedY.y;
      if ((movedX.hit || movedY.hit) && (input.axisX || input.axisY) && this.bumpCooldown <= 0) {
        this.bumpCooldown = 0.35;
        this.sfx.bump();
      }
      const travelled = Math.hypot(this.player.x - before.x, this.player.y - before.y);
      this.stepDistance += travelled;
      this.player.walk += travelled * 6.2;
      if (Math.abs(mx) > 0.1) this.player.face = mx > 0 ? 1 : -1;
      if (this.stepDistance > 0.5) { this.stepDistance = 0; this.sfx.step(); }
      if (Math.random() < 0.35) {
        this.trail.push({ x: this.player.x, y: this.player.y, age: 0 });
        if (this.trail.length > 90) this.trail.shift();
      }
    }
    for (const mote of this.trail) mote.age += dt;
    this.trail = this.trail.filter((m) => m.age < 5);

    const cellNow = { x: Math.floor(this.player.x), y: Math.floor(this.player.y) };
    if (cellNow.x !== this.lastCell.x || cellNow.y !== this.lastCell.y) {
      this.steps++;
      this.lastCell = cellNow;
      this.inkChart();
    }

    for (const star of this.stars) {
      if (!star.taken && star.x === cellNow.x && star.y === cellNow.y) {
        star.taken = true;
        this.starsGot++;
        this.score += TUNING.starScore;
        this.burst(star.x + 0.5, star.y + 0.5, '#ffc857', 18, 1.7);
        this.sfx.star();
        this.say(`Fallen star gathered · ${this.starsGot}/${this.chapter.stars} · +${TUNING.starScore}`, 1.8);
      }
    }
    for (const key of this.keys) {
      if (!key.taken && key.x === cellNow.x && key.y === cellNow.y) {
        key.taken = true;
        this.keysGot++;
        this.score += TUNING.keyScore;
        this.burst(key.x + 0.5, key.y + 0.5, '#59d7ff', 30, 2.2);
        this.sfx.key();
        this.say(this.keysGot >= this.chapter.keys
          ? 'Star key! The exit gate blazes open — run for the cyan light!'
          : `Star key ${this.keysGot}/${this.chapter.keys}. One more sleeps in the dark.`, 3.2);
      }
    }
    if (cellNow.x === this.exit.x && cellNow.y === this.exit.y && this.exitCooldown <= 0 &&
        Math.hypot(this.player.x - (this.exit.x + 0.5), this.player.y - (this.exit.y + 0.5)) < 0.34) {
      this.exitCooldown = 1.2;
      this.tryExit();
      if (this.screen !== 'play') return;
      // Sealed gate: nudge the keeper back out of the arch.
      this.player.x += (this.player.x < this.exit.x + 0.5 ? -1 : 1) * 0.02;
    }

    this.updateWisps(dt);
  }
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const tenth = Math.floor((seconds % 1) * 10);
  return `${m}:${String(s).padStart(2, '0')}.${tenth}`;
}
