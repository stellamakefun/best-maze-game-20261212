// Starlantern Labyrinth — boot, screens and the main loop.
// Title cards pick a chapter; the run itself lives in world.js, the
// painting in render.js, and ?shot= scenes stage the screenshots.

import { VIEW, CHAPTERS } from './config.js';
import { Sfx } from './audio.js';
import { World } from './world.js';
import { Input } from './input.js';
import { render, mazeGeometry, chapterCardRects, winButtonRects } from './render.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const sfx = new Sfx();
const world = new World(sfx);
const input = new Input(canvas, VIEW);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) setupShot(world, shot);
else world.screen = 'title';

function announce() {
  status.textContent = world.screen === 'play'
    ? `${world.chapter.name}. ${world.objective}.`
    : 'Starlantern Labyrinth title screen. Press 1, 2 or 3 to choose a chapter.';
}

function startChapter(index) {
  world.setupChapter(index);
  world.screen = 'play';
  sfx.wake();
  sfx.lantern();
  announce();
}

function toTitle() {
  world.screen = 'title';
  announce();
}

input.onKey = (code) => {
  sfx.wake();
  if (code === 'KeyM') {
    sfx.muted = !sfx.muted;
    if (world.screen === 'play') world.say(sfx.muted ? 'Sound off.' : 'Sound on.', 1.4);
    return;
  }
  if (world.screen === 'title') {
    if (code === 'Digit1') startChapter(0);
    if (code === 'Digit2') startChapter(1);
    if (code === 'Digit3') startChapter(2);
    if (code === 'Enter' || code === 'Space') startChapter(0);
    return;
  }
  if (world.screen === 'win') {
    if (code === 'Enter' || code === 'Space') {
      if (world.chapterIndex < CHAPTERS.length - 1) startChapter(world.chapterIndex + 1);
      else startChapter(world.chapterIndex);
    }
    if (code === 'KeyR') startChapter(world.chapterIndex);
    if (code === 'KeyT' || code === 'Escape') toTitle();
    return;
  }
  if (code === 'KeyP' || code === 'Escape') {
    world.screen = world.screen === 'paused' ? 'play' : 'paused';
    sfx.ui();
    return;
  }
  if (world.screen === 'paused') {
    if (code === 'KeyR') startChapter(world.chapterIndex);
    if (code === 'KeyT') toTitle();
    return;
  }
  if (code === 'Space') world.interact();
  if (code === 'KeyH') world.useHint();
  if (code === 'KeyR') startChapter(world.chapterIndex);
  if (code === 'KeyT') toTitle();
};

input.onClick = (x, y) => {
  sfx.wake();
  const inside = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  if (world.screen === 'title') {
    const index = chapterCardRects().findIndex(inside);
    if (index >= 0) startChapter(index);
    return;
  }
  if (world.screen === 'win') {
    const button = winButtonRects(world).find(inside);
    if (button?.id === 'next') startChapter(world.chapterIndex + 1);
    else if (button?.id === 'again') startChapter(world.chapterIndex);
    else if (button?.id === 'title') toTitle();
    return;
  }
  if (world.screen !== 'play') return;
  const geo = mazeGeometry(world);
  const cx = Math.floor((x - geo.x) / geo.cell);
  const cy = Math.floor((y - geo.y) / geo.cell);
  if (cx >= 0 && cy >= 0 && cx < world.chapter.cols && cy < world.chapter.rows) {
    world.walkTo(cx, cy);
  }
};

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.style.width = `${Math.floor(VIEW.w * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.h * scale)}px`;
  canvas.style.left = `${Math.floor((window.innerWidth - VIEW.w * scale) / 2)}px`;
  canvas.style.top = `${Math.floor((window.innerHeight - VIEW.h * scale) / 2)}px`;
  canvas.style.position = 'fixed';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();
announce();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  world.update(dt, input);
  let hover = -1;
  if (world.screen === 'title') {
    hover = chapterCardRects().findIndex((r) =>
      input.mouse.x >= r.x && input.mouse.x <= r.x + r.w &&
      input.mouse.y >= r.y && input.mouse.y <= r.y + r.h);
    canvas.style.cursor = hover >= 0 ? 'pointer' : 'default';
  } else {
    canvas.style.cursor = world.screen === 'play' ? 'crosshair' : 'pointer';
  }
  render(ctx, world, hover);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
