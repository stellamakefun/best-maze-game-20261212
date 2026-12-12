// Rendering: a lantern-lit night maze on canvas. Star-dust floors, mossy
// hedge-stone walls, a keeper with a swinging lantern, ember wisps, a
// cyan exit gate with a beacon of light, and the keeper's chart panel
// that inks itself cell by cell as the run unfolds.

import { VIEW, FIELD, PANEL, TOPBAR, PALETTE, CHAPTERS, TUNING } from './config.js';
import { cellHash } from './rng.js';
import { formatTime } from './world.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = '"Segoe UI", system-ui, -apple-system, sans-serif';

export function mazeGeometry(world) {
  const cell = Math.min(FIELD.w / world.chapter.cols, FIELD.h / world.chapter.rows);
  const w = cell * world.chapter.cols;
  const h = cell * world.chapter.rows;
  return { cell, x: FIELD.x + (FIELD.w - w) / 2, y: FIELD.y + (FIELD.h - h) / 2, w, h };
}

export function chapterCardRects() {
  return CHAPTERS.map((_, i) => ({ x: 150 + i * 340, y: 430, w: 300, h: 168 }));
}

export function winButtonRects(world) {
  const hasNext = world.chapterIndex < CHAPTERS.length - 1;
  return [
    { id: hasNext ? 'next' : 'again', label: hasNext ? 'Next chapter ▸' : 'Run it again ▸', x: 430, y: 552, w: 200, h: 48 },
    { id: 'title', label: 'Title screen', x: 650, y: 552, w: 200, h: 48 },
  ];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, world, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, world.chapter.sky[0]);
  grad.addColorStop(1, world.chapter.sky[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Fixed starfield with a slow twinkle, plus one pale moon.
  for (let i = 0; i < 190; i++) {
    const x = cellHash(i, 7, 1) * VIEW.w;
    const y = cellHash(i, 13, 2) * VIEW.h;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + i * 1.7));
    ctx.globalAlpha = tw * (0.25 + cellHash(i, 3, 3) * 0.75);
    ctx.fillStyle = i % 9 === 0 ? '#ffe9b0' : '#dfe8ff';
    const r = cellHash(i, 5, 4) * 1.6 + 0.5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const moon = ctx.createRadialGradient(1188, 52, 6, 1188, 52, 70);
  moon.addColorStop(0, 'rgba(255,244,200,0.9)');
  moon.addColorStop(0.35, 'rgba(255,238,180,0.28)');
  moon.addColorStop(1, 'rgba(255,238,180,0)');
  ctx.fillStyle = moon;
  ctx.fillRect(1100, 0, 180, 140);
  ctx.fillStyle = '#fdf3cf';
  ctx.beginPath(); ctx.arc(1188, 52, 21, 0, 6.29); ctx.fill();
  ctx.fillStyle = world.chapter.sky[0];
  ctx.beginPath(); ctx.arc(1198, 45, 18, 0, 6.29); ctx.fill();
}

function drawStarShape(ctx, x, y, r, colour, glow = true) {
  if (glow) {
    const g = ctx.createRadialGradient(x, y, 1, x, y, r * 2.6);
    g.addColorStop(0, 'rgba(255,200,87,0.55)');
    g.addColorStop(1, 'rgba(255,200,87,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
}

function drawKeyShape(ctx, x, y, s, t) {
  const bob = Math.sin(t * 2.4) * s * 0.08;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(Math.sin(t * 1.6) * 0.18 - 0.5);
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, s * 1.7);
  g.addColorStop(0, 'rgba(89,215,255,0.6)');
  g.addColorStop(1, 'rgba(89,215,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, s * 1.7, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#bff1ff';
  ctx.lineWidth = s * 0.16;
  ctx.beginPath(); ctx.arc(-s * 0.42, 0, s * 0.34, 0, 6.29); ctx.stroke();
  ctx.strokeStyle = PALETTE.cyan;
  ctx.beginPath(); ctx.moveTo(-s * 0.1, 0); ctx.lineTo(s * 0.72, 0); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(s * 0.42, 0); ctx.lineTo(s * 0.42, s * 0.34);
  ctx.moveTo(s * 0.7, 0); ctx.lineTo(s * 0.7, s * 0.44);
  ctx.stroke();
  ctx.restore();
}

function drawKeeper(ctx, x, y, s, world, t) {
  const p = world.player;
  const bob = p.moving ? Math.abs(Math.sin(p.walk * 2.2)) * s * 0.07 : Math.sin(t * 2) * s * 0.02;
  const flicker = world.invulnerable > 0 && world.invulnerable < 2.2 && Math.floor(t * 10) % 2 === 0;
  ctx.save();
  ctx.translate(x, y - bob);
  ctx.globalAlpha = flicker ? 0.35 : 1;
  // Lantern glow, the heart of the scene.
  const glow = ctx.createRadialGradient(s * 0.42 * p.face, -s * 0.1, 2, s * 0.42 * p.face, -s * 0.1, s * 2.5);
  glow.addColorStop(0, 'rgba(255,205,110,0.5)');
  glow.addColorStop(0.5, 'rgba(255,170,80,0.16)');
  glow.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(s * 0.42 * p.face, -s * 0.1, s * 2.5, 0, 6.29); ctx.fill();
  // Shadow and cloak.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, s * 0.52 + bob, s * 0.34, s * 0.11, 0, 0, 6.29); ctx.fill();
  const cloak = ctx.createLinearGradient(0, -s * 0.6, 0, s * 0.55);
  cloak.addColorStop(0, '#2fbfa5');
  cloak.addColorStop(1, '#14665e');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.62);
  ctx.quadraticCurveTo(s * 0.42, -s * 0.2, s * 0.36, s * 0.5);
  ctx.quadraticCurveTo(0, s * 0.62, -s * 0.36, s * 0.5);
  ctx.quadraticCurveTo(-s * 0.42, -s * 0.2, 0, -s * 0.62);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,140,0.75)';
  ctx.lineWidth = Math.max(1.4, s * 0.045);
  ctx.beginPath();
  ctx.moveTo(-s * 0.3, s * 0.44);
  ctx.quadraticCurveTo(0, s * 0.56, s * 0.3, s * 0.44);
  ctx.stroke();
  // Hood and face.
  ctx.fillStyle = '#1d8a79';
  ctx.beginPath(); ctx.arc(0, -s * 0.42, s * 0.3, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ffe3c2';
  ctx.beginPath(); ctx.arc(s * 0.05 * p.face, -s * 0.4, s * 0.2, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#26304f';
  ctx.beginPath(); ctx.arc(s * 0.13 * p.face, -s * 0.42, s * 0.035, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#7a4a2b';
  ctx.beginPath(); ctx.arc(s * 0.02 * p.face, -s * 0.52, s * 0.17, Math.PI, 6.29); ctx.fill();
  // Scarf.
  ctx.fillStyle = PALETTE.gold;
  roundRect(ctx, -s * 0.22, -s * 0.24, s * 0.44, s * 0.13, s * 0.06); ctx.fill();
  // Swinging lantern on its little pole.
  const swing = Math.sin((p.moving ? p.walk * 2.2 : t * 2)) * 0.22;
  const lx = s * 0.46 * p.face, ly = -s * 0.05 + Math.sin(swing) * s * 0.1;
  ctx.strokeStyle = '#8a6a3f';
  ctx.lineWidth = Math.max(1.6, s * 0.05);
  ctx.beginPath();
  ctx.moveTo(s * 0.14 * p.face, -s * 0.12);
  ctx.quadraticCurveTo(s * 0.38 * p.face, -s * 0.34, lx, ly - s * 0.2);
  ctx.stroke();
  ctx.fillStyle = '#3a2c18';
  roundRect(ctx, lx - s * 0.13, ly - s * 0.2, s * 0.26, s * 0.36, s * 0.05); ctx.fill();
  ctx.fillStyle = PALETTE.lantern;
  roundRect(ctx, lx - s * 0.09, ly - s * 0.15, s * 0.18, s * 0.26, s * 0.04); ctx.fill();
  ctx.fillStyle = '#fff7dd';
  ctx.beginPath(); ctx.arc(lx, ly - s * 0.02, s * 0.055, 0, 6.29); ctx.fill();
  ctx.restore();
}

function drawWisp(ctx, x, y, s, wisp, t) {
  const flick = Math.sin(t * 11 + wisp.phase * 7) * 0.12;
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 3 + wisp.phase) * s * 0.07);
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, s * 1.5);
  g.addColorStop(0, wisp.hunt > 0.4 ? 'rgba(255,90,70,0.65)' : 'rgba(255,122,89,0.45)');
  g.addColorStop(1, 'rgba(255,122,89,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, s * 1.5, 0, 6.29); ctx.fill();
  // Flame body with a licking tail.
  const flame = ctx.createLinearGradient(0, -s * 0.55, 0, s * 0.5);
  flame.addColorStop(0, '#ffd166');
  flame.addColorStop(0.55, '#ff7a59');
  flame.addColorStop(1, '#c93b4e');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(0, -s * (0.58 + flick));
  ctx.quadraticCurveTo(s * 0.42, -s * 0.1, s * 0.3, s * 0.28);
  ctx.quadraticCurveTo(s * 0.18, s * 0.52, 0, s * 0.4);
  ctx.quadraticCurveTo(-s * 0.18, s * 0.52, -s * 0.3, s * 0.28);
  ctx.quadraticCurveTo(-s * 0.42, -s * 0.1, 0, -s * (0.58 + flick));
  ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.ellipse(0, s * 0.12, s * 0.16, s * 0.22, 0, 0, 6.29); ctx.fill();
  // Eyes: sleepy on patrol, furious on the hunt.
  ctx.fillStyle = '#40202a';
  const eyeY = -s * 0.08;
  if (wisp.hunt > 0.4) {
    ctx.save();
    ctx.rotate(0.5); ctx.fillRect(-s * 0.2, eyeY, s * 0.16, s * 0.05); ctx.restore();
    ctx.save();
    ctx.rotate(-0.5); ctx.fillRect(s * 0.05, eyeY, s * 0.16, s * 0.05); ctx.restore();
  }
  ctx.beginPath(); ctx.arc(-s * 0.11, eyeY + s * 0.06, s * 0.045, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(s * 0.11, eyeY + s * 0.06, s * 0.045, 0, 6.29); ctx.fill();
  ctx.restore();
}

function drawExitGate(ctx, x, y, s, world, t) {
  const open = world.keysGot >= world.chapter.keys;
  ctx.save();
  ctx.translate(x, y);
  // Beacon: the exit is always findable, even through fog.
  const beam = ctx.createLinearGradient(0, -s * 3.4, 0, 0);
  beam.addColorStop(0, 'rgba(89,215,255,0)');
  beam.addColorStop(1, open ? 'rgba(89,215,255,0.5)' : 'rgba(89,215,255,0.22)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(-s * 0.16, 0); ctx.lineTo(-s * 0.05, -s * 3.4);
  ctx.lineTo(s * 0.05, -s * 3.4); ctx.lineTo(s * 0.16, 0);
  ctx.closePath(); ctx.fill();
  const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, s * 1.35);
  halo.addColorStop(0, open ? 'rgba(89,215,255,0.65)' : 'rgba(120,140,220,0.4)');
  halo.addColorStop(1, 'rgba(89,215,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(0, 0, s * 1.35, 0, 6.29); ctx.fill();
  // Stone arch.
  ctx.fillStyle = '#39468a';
  roundRect(ctx, -s * 0.46, -s * 0.52, s * 0.18, s * 1.04, s * 0.06); ctx.fill();
  roundRect(ctx, s * 0.28, -s * 0.52, s * 0.18, s * 1.04, s * 0.06); ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -s * 0.34, s * 0.46, Math.PI, 0);
  ctx.lineTo(s * 0.3, -s * 0.34);
  ctx.arc(0, -s * 0.34, s * 0.3, 0, Math.PI, true);
  ctx.closePath();
  ctx.fillStyle = '#46539c';
  ctx.fill();
  // Portal swirl, or sealed bars with a keyhole.
  ctx.save();
  roundRect(ctx, -s * 0.28, -s * 0.62, s * 0.56, s * 1.14, s * 0.26);
  ctx.clip();
  const portal = ctx.createLinearGradient(0, -s * 0.6, 0, s * 0.55);
  if (open) {
    portal.addColorStop(0, '#bff6ff');
    portal.addColorStop(0.55, '#3fc7e8');
    portal.addColorStop(1, '#1d6fb8');
  } else {
    portal.addColorStop(0, '#2a3468');
    portal.addColorStop(1, '#141b40');
  }
  ctx.fillStyle = portal;
  ctx.fillRect(-s * 0.3, -s * 0.65, s * 0.6, s * 1.2);
  if (open) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = Math.max(1.4, s * 0.045);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, -s * 0.05, s * (0.1 + i * 0.09), t * (1.4 + i * 0.4) + i * 2, t * (1.4 + i * 0.4) + i * 2 + 3.6);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = '#8b7bff';
    ctx.lineWidth = Math.max(2, s * 0.07);
    for (const bx of [-0.17, 0, 0.17]) {
      ctx.beginPath(); ctx.moveTo(s * bx, -s * 0.6); ctx.lineTo(s * bx, s * 0.52); ctx.stroke();
    }
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath(); ctx.arc(0, -s * 0.08, s * 0.1, 0, 6.29); ctx.fill();
    ctx.fillRect(-s * 0.035, -s * 0.08, s * 0.07, s * 0.2);
  }
  ctx.restore();
  // Crown star.
  drawStarShape(ctx, 0, -s * 0.86 + Math.sin(t * 2.2) * s * 0.04, s * 0.17,
    open ? PALETTE.gold : '#7d86c4');
  ctx.restore();
}

function drawMaze(ctx, world, t) {
  const geo = mazeGeometry(world);
  const { cell } = geo;
  const { cols, rows } = world.chapter;
  const px = (cx) => geo.x + cx * cell;
  const py = (cy) => geo.y + cy * cell;

  // Field frame and floor.
  ctx.fillStyle = 'rgba(5,8,24,0.72)';
  roundRect(ctx, FIELD.x - 8, FIELD.y - 8, FIELD.w + 16, FIELD.h + 16, 18); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, FIELD.x - 8, FIELD.y - 8, FIELD.w + 16, FIELD.h + 16, 18); ctx.stroke();

  ctx.save();
  roundRect(ctx, geo.x, geo.y, geo.w, geo.h, 10);
  ctx.clip();
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const charted = world.chart.has(y * cols + x);
      const d = Math.hypot(x + 0.5 - world.player.x, y + 0.5 - world.player.y);
      const lit = Math.max(0, 1 - d / (TUNING.revealRadius + 1.2));
      ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.floorA : PALETTE.floorB;
      ctx.fillRect(px(x), py(y), cell + 1, cell + 1);
      if (lit > 0) {
        ctx.fillStyle = `rgba(255,190,100,${(lit * 0.2).toFixed(3)})`;
        ctx.fillRect(px(x), py(y), cell + 1, cell + 1);
      }
      // Star-dust flecks in the stone.
      const flecks = charted ? 3 : 1;
      for (let i = 0; i < flecks; i++) {
        const fx = px(x) + cellHash(x, y, 10 + i) * cell;
        const fy = py(y) + cellHash(x, y, 20 + i) * cell;
        ctx.globalAlpha = 0.16 + lit * 0.5;
        ctx.fillStyle = i === 0 ? '#ffe9b0' : '#9fb4ff';
        ctx.beginPath(); ctx.arc(fx, fy, 1.3, 0, 6.29); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  // Breadcrumb motes: the route you actually walked.
  for (const mote of world.trail) {
    ctx.globalAlpha = Math.max(0, 0.55 - mote.age * 0.1);
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(px(mote.x), py(mote.y), 2.4, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Hint: a river of starlight along the true route.
  if (world.hintLeft > 0 && world.hintPath) {
    const fade = Math.min(1, world.hintLeft / 0.8);
    world.hintPath.forEach((c, i) => {
      const pulse = 0.55 + 0.45 * Math.sin(t * 6 - i * 0.7);
      ctx.globalAlpha = fade * pulse;
      drawStarShape(ctx, px(c.x + 0.5), py(c.y + 0.5), cell * 0.14, '#aef3ff', false);
    });
    ctx.globalAlpha = 1;
  }

  // Checkpoint lanterns.
  for (const l of world.lanterns) {
    const x = px(l.x + 0.5), y = py(l.y + 0.5);
    const g = ctx.createRadialGradient(x, y, 1, x, y, cell * 0.85);
    g.addColorStop(0, 'rgba(255,205,110,0.5)');
    g.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, cell * 0.85, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#3a2c18';
    roundRect(ctx, x - cell * 0.11, y - cell * 0.16, cell * 0.22, cell * 0.32, 3); ctx.fill();
    ctx.fillStyle = PALETTE.lantern;
    roundRect(ctx, x - cell * 0.07, y - cell * 0.11, cell * 0.14, cell * 0.22, 2); ctx.fill();
  }

  // Thorn beds.
  for (const thorn of world.thorns) {
    const x = px(thorn.x), y = py(thorn.y);
    ctx.fillStyle = 'rgba(70,20,50,0.55)';
    roundRect(ctx, x + cell * 0.08, y + cell * 0.14, cell * 0.84, cell * 0.72, cell * 0.2); ctx.fill();
    ctx.strokeStyle = '#c94f7c';
    ctx.lineWidth = Math.max(1.6, cell * 0.045);
    for (let i = 0; i < 7; i++) {
      const bx = x + cell * (0.18 + cellHash(thorn.x, thorn.y, 30 + i) * 0.64);
      const by = y + cell * (0.3 + cellHash(thorn.x, thorn.y, 40 + i) * 0.45);
      ctx.beginPath();
      ctx.moveTo(bx - cell * 0.07, by + cell * 0.12);
      ctx.quadraticCurveTo(bx, by - cell * 0.16, bx + cell * 0.07, by + cell * 0.12);
      ctx.stroke();
    }
    ctx.fillStyle = '#ff8fb5';
    for (let i = 0; i < 3; i++) {
      const bx = x + cell * (0.25 + cellHash(thorn.x, thorn.y, 50 + i) * 0.5);
      const by = y + cell * (0.3 + cellHash(thorn.x, thorn.y, 60 + i) * 0.4);
      ctx.beginPath(); ctx.arc(bx, by, cell * 0.045, 0, 6.29); ctx.fill();
    }
  }

  // Fallen stars and star keys (dim until charted, then they shine).
  for (const star of world.stars) {
    if (star.taken) continue;
    const charted = world.chart.has(star.y * cols + star.x);
    ctx.globalAlpha = charted ? 1 : 0.16;
    const bobY = Math.sin(t * 2.6 + star.phase) * cell * 0.05;
    drawStarShape(ctx, px(star.x + 0.5), py(star.y + 0.5) + bobY, cell * 0.24, PALETTE.gold);
    ctx.globalAlpha = 1;
  }
  for (const key of world.keys) {
    if (!key.taken) drawKeyShape(ctx, px(key.x + 0.5), py(key.y + 0.5), cell * 0.62, t + key.phase);
  }

  drawExitGate(ctx, px(world.exit.x + 0.5), py(world.exit.y + 0.5), cell, world, t);

  // Walls: hedge-stone with a mossy lit top edge, drawn over the floor.
  const wallW = Math.max(5, cell * 0.17);
  const segments = [];
  for (const c of world.grid.cells) {
    if (c.n) segments.push([px(c.x), py(c.y), px(c.x + 1), py(c.y)]);
    if (c.w) segments.push([px(c.x), py(c.y), px(c.x), py(c.y + 1)]);
    if (c.x === cols - 1 && c.e) segments.push([px(c.x + 1), py(c.y), px(c.x + 1), py(c.y + 1)]);
    if (c.y === rows - 1 && c.s) segments.push([px(c.x), py(c.y + 1), px(c.x + 1), py(c.y + 1)]);
  }
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(3,5,16,0.65)';
  ctx.lineWidth = wallW + 3;
  ctx.beginPath();
  for (const [x1, y1, x2, y2] of segments) { ctx.moveTo(x1, y1 + 3); ctx.lineTo(x2, y2 + 3); }
  ctx.stroke();
  ctx.strokeStyle = PALETTE.wallFace;
  ctx.lineWidth = wallW;
  ctx.beginPath();
  for (const [x1, y1, x2, y2] of segments) { ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); }
  ctx.stroke();
  ctx.strokeStyle = PALETTE.wallTop;
  ctx.lineWidth = Math.max(2, wallW * 0.42);
  ctx.beginPath();
  for (const [x1, y1, x2, y2] of segments) { ctx.moveTo(x1, y1 - wallW * 0.22); ctx.lineTo(x2, y2 - wallW * 0.22); }
  ctx.stroke();
  // Moss tufts and tiny wall-flowers where the lantern has been.
  for (const c of world.grid.cells) {
    if (!world.chart.has(c.y * cols + c.x)) continue;
    if (cellHash(c.x, c.y, 77) > 0.42) continue;
    const mx = px(c.x + cellHash(c.x, c.y, 78));
    const my = py(c.y);
    ctx.fillStyle = PALETTE.wallMoss;
    ctx.globalAlpha = 0.8;
    ctx.beginPath(); ctx.arc(mx, my - wallW * 0.3, Math.max(1.8, cell * 0.05), 0, 6.29); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Fog of night: uncharted corridors sleep under starlight; the chart
  // remembers where you have been, the lantern lights where you are.
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const d = Math.hypot(x + 0.5 - world.player.x, y + 0.5 - world.player.y);
      const charted = world.chart.has(y * cols + x);
      let alpha = charted ? 0.16 : 0.52;
      alpha *= Math.max(0, Math.min(1, (d - TUNING.revealRadius * 0.55) / 1.6));
      if (alpha > 0.01) {
        ctx.fillStyle = `rgba(6,9,28,${alpha.toFixed(3)})`;
        ctx.fillRect(px(x), py(y), cell + 1, cell + 1);
      }
    }
  }

  for (const wisp of world.wisps) drawWisp(ctx, px(wisp.x), py(wisp.y), cell * 0.92, wisp, t);
  drawKeeper(ctx, px(world.player.x), py(world.player.y), cell * 0.98, world, t);

  // Compass spark: points the way to the next key, then to the gate.
  const target = world.keys.find((k) => !k.taken) || world.exit;
  const ang = Math.atan2(target.y + 0.5 - world.player.y, target.x + 0.5 - world.player.x);
  const cxp = px(world.player.x) + Math.cos(ang) * cell * 0.85;
  const cyp = py(world.player.y) - cell * 0.95 + Math.sin(ang) * cell * 0.3;
  ctx.save();
  ctx.translate(cxp, cyp + Math.sin(t * 3) * 2);
  ctx.rotate(ang);
  ctx.fillStyle = world.keysGot >= world.chapter.keys ? PALETTE.cyan : PALETTE.gold;
  ctx.beginPath();
  ctx.moveTo(9, 0); ctx.lineTo(-6, -5); ctx.lineTo(-3, 0); ctx.lineTo(-6, 5);
  ctx.closePath(); ctx.fill();
  ctx.restore();

  // Particles.
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(px(p.x), py(p.y), Math.max(1.4, p.size * cell), 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Chapter banner and keeper's messages.
  if (world.bannerLeft > 0 && world.screen === 'play') {
    ctx.globalAlpha = Math.min(1, world.bannerLeft / 0.7);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(7,11,29,0.55)';
    roundRect(ctx, FIELD.x + 150, FIELD.y + 26, FIELD.w - 300, 64, 14); ctx.fill();
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = `600 30px ${SERIF}`;
    ctx.fillText(world.chapter.name, FIELD.x + FIELD.w / 2, FIELD.y + 58);
    ctx.font = `15px ${SANS}`;
    ctx.fillStyle = PALETTE.parchmentDim;
    ctx.fillText(world.chapter.blurb, FIELD.x + FIELD.w / 2, FIELD.y + 80);
    ctx.globalAlpha = 1;
  }
  if (world.messageLeft > 0) {
    ctx.globalAlpha = Math.min(1, world.messageLeft / 0.5);
    ctx.font = `600 17px ${SANS}`;
    const w = ctx.measureText(world.message).width + 44;
    ctx.fillStyle = 'rgba(10,15,40,0.88)';
    roundRect(ctx, FIELD.x + (FIELD.w - w) / 2, FIELD.y + FIELD.h - 52, w, 38, 19); ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.4;
    roundRect(ctx, FIELD.x + (FIELD.w - w) / 2, FIELD.y + FIELD.h - 52, w, 38, 19); ctx.stroke();
    ctx.fillStyle = PALETTE.parchment;
    ctx.textAlign = 'center';
    ctx.fillText(world.message, FIELD.x + FIELD.w / 2, FIELD.y + FIELD.h - 27);
    ctx.globalAlpha = 1;
  }
}

function drawTopBar(ctx, world) {
  ctx.fillStyle = 'rgba(10,15,40,0.78)';
  roundRect(ctx, TOPBAR.x - 8, TOPBAR.y - 8, TOPBAR.w + 16, TOPBAR.h + 12, 16); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.6;
  roundRect(ctx, TOPBAR.x - 8, TOPBAR.y - 8, TOPBAR.w + 16, TOPBAR.h + 12, 16); ctx.stroke();
  ctx.textAlign = 'left';
  drawStarShape(ctx, TOPBAR.x + 22, TOPBAR.y + 24, 15, PALETTE.gold);
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = `700 27px ${SERIF}`;
  ctx.fillText('Starlantern Labyrinth', TOPBAR.x + 48, TOPBAR.y + 33);
  ctx.font = `600 16px ${SANS}`;
  ctx.fillStyle = world.chapter.accent;
  ctx.fillText(world.chapter.name, TOPBAR.x + 50, TOPBAR.y + 54);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = `600 19px ${SANS}`;
  ctx.fillText(`◆ ${world.objective}`, VIEW.w / 2 + 90, TOPBAR.y + 38);
  ctx.textAlign = 'right';
  ctx.font = `700 30px ${SANS}`;
  ctx.fillStyle = PALETTE.lantern;
  ctx.fillText(`⏱ ${formatTime(world.elapsed)}`, TOPBAR.x + TOPBAR.w - 6, TOPBAR.y + 40);
}

function drawChartPanel(ctx, world, t) {
  const { x, y, w } = PANEL;
  ctx.fillStyle = 'rgba(13,19,48,0.88)';
  roundRect(ctx, PANEL.x - 8, PANEL.y - 8, PANEL.w + 16, PANEL.h + 16, 18); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, PANEL.x - 8, PANEL.y - 8, PANEL.w + 16, PANEL.h + 16, 18); ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = `700 19px ${SERIF}`;
  ctx.fillText("✦ Keeper's Chart", x + 6, y + 24);
  ctx.textAlign = 'right';
  ctx.font = `600 15px ${SANS}`;
  ctx.fillStyle = world.chapter.accent;
  ctx.fillText(`${world.exploredPercent()}% inked`, x + w - 6, y + 24);

  // The chart itself: only walked corridors are inked in.
  const { cols, rows } = world.chapter;
  const mapW = w - 12;
  const cell = Math.min(mapW / cols, 216 / rows);
  const mw = cell * cols, mh = cell * rows;
  const mx = x + (w - mw) / 2, my = y + 38;
  ctx.fillStyle = '#0a0f2c';
  roundRect(ctx, mx - 6, my - 6, mw + 12, mh + 12, 10); ctx.fill();
  ctx.strokeStyle = '#2c3a78';
  ctx.lineWidth = 1.4;
  roundRect(ctx, mx - 6, my - 6, mw + 12, mh + 12, 10); ctx.stroke();
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      if (!world.chart.has(cy * cols + cx)) {
        ctx.fillStyle = 'rgba(120,135,200,0.13)';
        ctx.beginPath();
        ctx.arc(mx + (cx + 0.5) * cell, my + (cy + 0.5) * cell, 1.2, 0, 6.29);
        ctx.fill();
        continue;
      }
      ctx.fillStyle = '#31407e';
      ctx.fillRect(mx + cx * cell, my + cy * cell, cell, cell);
      const c = world.grid.cells[cy * cols + cx];
      ctx.strokeStyle = '#aebaff';
      ctx.lineWidth = Math.max(1.2, cell * 0.14);
      ctx.beginPath();
      if (c.n) { ctx.moveTo(mx + cx * cell, my + cy * cell); ctx.lineTo(mx + (cx + 1) * cell, my + cy * cell); }
      if (c.w) { ctx.moveTo(mx + cx * cell, my + cy * cell); ctx.lineTo(mx + cx * cell, my + (cy + 1) * cell); }
      if (cx === cols - 1 && c.e) { ctx.moveTo(mx + (cx + 1) * cell, my + cy * cell); ctx.lineTo(mx + (cx + 1) * cell, my + (cy + 1) * cell); }
      if (cy === rows - 1 && c.s) { ctx.moveTo(mx + cx * cell, my + (cy + 1) * cell); ctx.lineTo(mx + (cx + 1) * cell, my + (cy + 1) * cell); }
      ctx.stroke();
    }
  }
  const mark = (cx, cy, colour, r = cell * 0.3) => {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(mx + (cx + 0.5) * cell, my + (cy + 0.5) * cell, r, 0, 6.29); ctx.fill();
  };
  for (const s of world.stars) {
    if (!s.taken && world.chart.has(s.y * cols + s.x)) {
      drawStarShape(ctx, mx + (s.x + 0.5) * cell, my + (s.y + 0.5) * cell, cell * 0.34, PALETTE.gold, false);
    }
  }
  for (const k of world.keys) if (!k.taken) mark(k.x, k.y, PALETTE.cyan, cell * 0.36);
  mark(world.exit.x, world.exit.y, world.keysGot >= world.chapter.keys ? '#7df3ff' : '#59d7ff', cell * (0.42 + Math.sin(t * 4) * 0.07));
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(mx + (world.exit.x + 0.5) * cell, my + (world.exit.y + 0.5) * cell, cell * 0.55, 0, 6.29);
  ctx.stroke();
  // Keeper dot with a lantern ring.
  const kx = mx + world.player.x * cell, ky = my + world.player.y * cell;
  ctx.strokeStyle = 'rgba(255,205,110,0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(kx, ky, cell * (0.62 + Math.sin(t * 3.4) * 0.1), 0, 6.29); ctx.stroke();
  mark(Math.floor(world.player.x), Math.floor(world.player.y), '#ffd98a', cell * 0.34);
  ctx.textAlign = 'center';
  ctx.font = `13px ${SANS}`;
  ctx.fillStyle = PALETTE.parchmentDim;
  ctx.fillText('the chart inks itself as you walk', x + w / 2, my + mh + 24);

  // Run ledger: the run is timed and counted, in big readable numbers.
  const stats = [
    ['⏱ TIME', formatTime(world.elapsed)],
    ['👣 STEPS', String(world.steps)],
    ['★ STARS', `${world.starsGot} / ${world.chapter.stars}`],
    ['◆ STAR KEYS', `${world.keysGot} / ${world.chapter.keys}`],
    ['♥ HEARTS', '♥'.repeat(world.hearts) + '♡'.repeat(Math.max(0, TUNING.hearts - world.hearts))],
    ['✦ HINTS', `${world.hints} left (H)`],
  ];
  const sy = my + mh + 44;
  stats.forEach(([label, value], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const sx = x + 6 + col * (w / 2), yy = sy + row * 56;
    ctx.fillStyle = 'rgba(24,32,74,0.85)';
    roundRect(ctx, sx, yy, w / 2 - 12, 48, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(90,110,200,0.5)';
    ctx.lineWidth = 1.2;
    roundRect(ctx, sx, yy, w / 2 - 12, 48, 10); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = `700 12px ${SANS}`;
    ctx.fillStyle = PALETTE.parchmentDim;
    ctx.fillText(label, sx + 12, yy + 19);
    ctx.font = `700 22px ${SANS}`;
    ctx.fillStyle = label.includes('HEARTS') ? PALETTE.rose : PALETTE.parchment;
    ctx.fillText(value, sx + 12, yy + 42);
  });

  ctx.textAlign = 'left';
  ctx.font = `600 15px ${SANS}`;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(`Score ${world.score.toLocaleString('en-US')}`, x + 6, sy + 3 * 56 + 22);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.parchmentDim;
  ctx.font = `14px ${SANS}`;
  ctx.fillText(`par ${formatTime(world.chapter.parTime)} · ${world.chapter.parSteps} steps`, x + w - 6, sy + 3 * 56 + 22);

  ctx.textAlign = 'left';
  ctx.font = `14.5px ${SANS}`;
  ctx.fillStyle = '#c9cff2';
  const lines = [
    'WASD / arrows — walk · Shift — dash',
    'Click a corridor — walk there',
    'Space — light checkpoint lantern',
    'H — starlight hint · P — pause · M — mute',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 6, PANEL.y + PANEL.h - 58 + i * 19));
}

function drawTitleBackdrop(ctx, world, t) {
  // The Braided Nebula itself, stretched wall-to-wall behind the title:
  // hedge-stone corridors, the inked route glowing gold, wisps drifting.
  const { cols, rows } = world.chapter;
  const cell = Math.max(VIEW.w / cols, VIEW.h / rows) * 1.04;
  const ox = (VIEW.w - cell * cols) / 2;
  const oy = (VIEW.h - cell * rows) / 2;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? 'rgba(24,32,74,0.85)' : 'rgba(19,26,62,0.85)';
      ctx.fillRect(ox + x * cell, oy + y * cell, cell + 1, cell + 1);
      if (world.chart.has(y * cols + x)) {
        ctx.fillStyle = 'rgba(255,190,100,0.13)';
        ctx.fillRect(ox + x * cell, oy + y * cell, cell + 1, cell + 1);
      }
    }
  }
  for (const mote of world.trail) {
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(ox + mote.x * cell, oy + mote.y * cell, 3, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(70,83,156,0.9)';
  ctx.lineWidth = cell * 0.16;
  ctx.beginPath();
  for (const c of world.grid.cells) {
    if (c.n) { ctx.moveTo(ox + c.x * cell, oy + c.y * cell); ctx.lineTo(ox + (c.x + 1) * cell, oy + c.y * cell); }
    if (c.w) { ctx.moveTo(ox + c.x * cell, oy + c.y * cell); ctx.lineTo(ox + c.x * cell, oy + (c.y + 1) * cell); }
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(139,123,255,0.55)';
  ctx.lineWidth = cell * 0.06;
  ctx.beginPath();
  for (const c of world.grid.cells) {
    if (c.n) { ctx.moveTo(ox + c.x * cell, oy + c.y * cell - 4); ctx.lineTo(ox + (c.x + 1) * cell, oy + c.y * cell - 4); }
    if (c.w) { ctx.moveTo(ox + c.x * cell, oy + c.y * cell - 4); ctx.lineTo(ox + c.x * cell, oy + (c.y + 1) * cell - 4); }
  }
  ctx.stroke();
  for (const star of world.stars) {
    if (!star.taken) drawStarShape(ctx, ox + (star.x + 0.5) * cell, oy + (star.y + 0.5) * cell, cell * 0.2, PALETTE.gold);
  }
  drawExitGate(ctx, ox + (world.exit.x + 0.5) * cell, oy + (world.exit.y + 0.5) * cell, cell, world, t);
  for (const wisp of world.wisps) drawWisp(ctx, ox + wisp.x * cell, oy + wisp.y * cell, cell * 0.9, wisp, t);
  drawKeeper(ctx, ox + world.player.x * cell, oy + world.player.y * cell, cell * 1.05, world, t);
}

function drawTitle(ctx, world, t, hoverChapter = -1) {
  drawTitleBackdrop(ctx, world, t);
  ctx.fillStyle = 'rgba(6,9,28,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const vig = ctx.createRadialGradient(640, 300, 120, 640, 340, 760);
  vig.addColorStop(0, 'rgba(10,16,48,0)');
  vig.addColorStop(1, 'rgba(4,6,20,0.75)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  ctx.textAlign = 'center';
  drawStarShape(ctx, 640, 92 + Math.sin(t * 2) * 4, 26, PALETTE.gold);
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = `700 84px ${SERIF}`;
  ctx.shadowColor = 'rgba(255,190,90,0.45)';
  ctx.shadowBlur = 26;
  ctx.fillText('STARLANTERN', 640, 192);
  ctx.fillText('LABYRINTH', 640, 276);
  ctx.shadowBlur = 0;
  ctx.font = `italic 600 21px ${SERIF}`;
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('three night mazes · star keys · ember wisps · one small lantern', 640, 318);
  ctx.font = `16.5px ${SANS}`;
  ctx.fillStyle = '#d7dcf7';
  ctx.fillText('Find the star keys, ink your chart as you walk, and open the cyan exit gate — timed, counted, graded S to C.', 640, 348);
  ctx.fillText('WASD / arrows or click to walk · Shift dash · Space checkpoint lantern · H hint · P pause · M mute', 640, 374);

  const rects = chapterCardRects();
  CHAPTERS.forEach((chapter, i) => {
    const r = rects[i];
    const done = world.campaign[i];
    ctx.fillStyle = hoverChapter === i ? 'rgba(38,50,110,0.95)' : 'rgba(16,23,54,0.92)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 16); ctx.fill();
    ctx.strokeStyle = chapter.accent;
    ctx.lineWidth = hoverChapter === i ? 3 : 2;
    roundRect(ctx, r.x, r.y, r.w, r.h, 16); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = chapter.accent;
    ctx.font = `700 15px ${SANS}`;
    ctx.fillText(`CHAPTER ${['I', 'II', 'III'][i]} · press ${i + 1}`, r.x + 20, r.y + 34);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = `700 27px ${SERIF}`;
    ctx.fillText(chapter.short, r.x + 20, r.y + 68);
    ctx.font = `14.5px ${SANS}`;
    ctx.fillStyle = '#c9cff2';
    const words = chapter.blurb.split(' ');
    let line = '', ly = r.y + 94;
    for (const word of words) {
      if (ctx.measureText(`${line} ${word}`).width > r.w - 40) {
        ctx.fillText(line, r.x + 20, ly); ly += 20; line = word;
      } else line = line ? `${line} ${word}` : word;
    }
    if (line) ctx.fillText(line, r.x + 20, ly);
    ctx.font = `600 14px ${SANS}`;
    ctx.fillStyle = '#9fb4ff';
    ctx.fillText(`${chapter.cols}×${chapter.rows} maze · ${chapter.keys} key${chapter.keys > 1 ? 's' : ''} · ${chapter.stars} stars · ${chapter.wisps} wisps`, r.x + 20, r.y + r.h - 20);
    if (done) {
      ctx.textAlign = 'right';
      ctx.font = `700 30px ${SERIF}`;
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText(done.grade, r.x + r.w - 20, r.y + 42);
    }
  });
  ctx.textAlign = 'center';
  ctx.font = `15px ${SANS}`;
  ctx.fillStyle = PALETTE.parchmentDim;
  ctx.fillText('Click a chapter to begin — wrong turns cost time, wisps cost hearts, and the chart remembers.', 640, 648);
}

function drawWin(ctx, world, t) {
  drawMaze(ctx, world, t);
  drawChartPanel(ctx, world, t);
  drawTopBar(ctx, world);
  ctx.fillStyle = 'rgba(5,8,24,0.58)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const r = world.result;
  const x = 340, y = 80, w = 600, h = 560;
  ctx.fillStyle = 'rgba(15,21,52,0.96)';
  roundRect(ctx, x, y, w, h, 22); ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2.4;
  roundRect(ctx, x, y, w, h, 22); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = `700 17px ${SANS}`;
  ctx.fillText('✦ THE GATE OPENS ✦', 640, y + 42);
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = `700 40px ${SERIF}`;
  ctx.fillText(`${r.chapter.short} — escaped!`, 640, y + 86);

  // Grade medallion with a laurel ring.
  const gy = y + 176;
  const halo = ctx.createRadialGradient(640, gy, 8, 640, gy, 96);
  halo.addColorStop(0, 'rgba(255,200,87,0.55)');
  halo.addColorStop(1, 'rgba(255,200,87,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(640, gy, 96, 0, 6.29); ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(640, gy, 62, 0, 6.29); ctx.stroke();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + t * 0.15;
    drawStarShape(ctx, 640 + Math.cos(a) * 76, gy + Math.sin(a) * 76, 7, PALETTE.gold, false);
  }
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `700 76px ${SERIF}`;
  ctx.fillText(r.grade, 640, gy + 27);
  ctx.font = `600 15px ${SANS}`;
  ctx.fillStyle = PALETTE.parchmentDim;
  ctx.fillText(r.grade === 'S' ? 'a keeper of legend' : r.grade === 'A' ? 'swift and sure' : r.grade === 'B' ? 'the lantern held' : 'out, by a flicker', 640, gy + 96);

  const rows = [
    ['⏱ Time', `${formatTime(r.time)}  (par ${formatTime(r.chapter.parTime)})`],
    ['👣 Steps', `${r.steps}  (par ${r.chapter.parSteps})`],
    ['★ Fallen stars', `${r.stars} / ${r.starsTotal}`],
    ['✦ Chart inked', `${r.explored}% of the maze`],
    ['♥ Wisp catches', String(r.caught)],
    ['◆ Score', r.score.toLocaleString('en-US')],
  ];
  rows.forEach(([label, value], i) => {
    const ry = y + 308 + i * 30;
    ctx.textAlign = 'left';
    ctx.font = `600 17px ${SANS}`;
    ctx.fillStyle = PALETTE.parchmentDim;
    ctx.fillText(label, x + 90, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = `700 18px ${SANS}`;
    ctx.fillText(value, x + w - 90, ry);
  });

  for (const b of winButtonRects(world)) {
    ctx.fillStyle = b.id === 'title' ? 'rgba(30,40,90,0.95)' : '#b97a1e';
    roundRect(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.6;
    roundRect(ctx, b.x, b.y, b.w, b.h, 12); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff6dd';
    ctx.font = `700 18px ${SANS}`;
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 31);
  }
  ctx.font = `14px ${SANS}`;
  ctx.fillStyle = PALETTE.parchmentDim;
  ctx.fillText('Enter — continue · R — run this chapter again', 640, y + h - 16);
}

function drawPause(ctx, world) {
  ctx.fillStyle = 'rgba(5,8,24,0.66)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = `700 52px ${SERIF}`;
  ctx.fillText('The lantern rests', 640, 320);
  ctx.font = `18px ${SANS}`;
  ctx.fillStyle = '#d7dcf7';
  ctx.fillText(`${world.chapter.name} · ${formatTime(world.elapsed)} · ${world.steps} steps · chart ${world.exploredPercent()}% inked`, 640, 362);
  ctx.fillText('P / Esc — keep walking · R — restart chapter · T — title screen', 640, 398);
}

export function render(ctx, world, hoverChapter = -1) {
  const t = world.time;
  drawSky(ctx, world, t);
  if (world.screen === 'title') { drawTitle(ctx, world, t, hoverChapter); return; }
  if (world.screen === 'win') { drawWin(ctx, world, t); return; }
  drawMaze(ctx, world, t);
  drawChartPanel(ctx, world, t);
  drawTopBar(ctx, world);
  if (world.screen === 'paused') drawPause(ctx, world);
}
