// Stone physics: sliding friction, curl from the handle, sweeping,
// and elastic stone-on-stone collisions. Pure functions over plain
// stone objects so the aim predictor can reuse the same simulation.

import { HOUSE, ICE, SHEET, STONE_R } from "./config.js";

export function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0,
    spin: 0, angle: Math.random() * Math.PI * 2,
    moving: false, out: false, trail: [],
  };
}

export function speedOf(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

// One physics step for a single sliding stone. `sweeping` is true
// while the brush is down in front of this stone: the ice melts a
// film, friction drops and the curl straightens — the line bends.
export function stepStone(stone, dt, sweeping) {
  const speed = speedOf(stone);
  if (speed <= 0) return;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;

  // Curl: lateral acceleration, strongest as the stone slows.
  const curlScale = Math.min(1, 190 / Math.max(speed, 60));
  const curl = stone.spin * ICE.curlAccel * curlScale * (sweeping ? ICE.sweepCurl : 1);
  stone.vx += -uy * curl * dt;
  stone.vy += ux * curl * dt;

  // Friction opposes motion.
  const friction = ICE.friction * (sweeping ? ICE.sweepFriction : 1);
  const next = Math.max(0, speed - friction * dt);
  if (next < ICE.stopSpeed && speed < 26) {
    stone.vx = 0; stone.vy = 0;
  } else {
    const s2 = speedOf(stone) || 1;
    stone.vx = (stone.vx / s2) * next;
    stone.vy = (stone.vy / s2) * next;
  }

  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  stone.angle += stone.spin * dt * 1.6 + dt * 0.25;

  // Side boards: a stone that touches the sideline is out of play.
  if (stone.y < SHEET.top + STONE_R || stone.y > SHEET.bottom - STONE_R) stone.out = true;
  if (stone.x > SHEET.backX + STONE_R) stone.out = true;
  if (stone.x < SHEET.left - STONE_R) stone.out = true;
}

// Elastic collision between two equal-mass granite stones.
export function collide(a, b, onHit) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = STONE_R * 2;
  if (dist === 0 || dist >= min) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = (min - dist) / 2;
  a.x -= nx * overlap; a.y -= ny * overlap;
  b.x += nx * overlap; b.y += ny * overlap;
  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const along = rvx * nx + rvy * ny;
  if (along < 0) {
    const impulse = -(1 + ICE.restitution) * along / 2;
    a.vx -= impulse * nx; a.vy -= impulse * ny;
    b.vx += impulse * nx; b.vy += impulse * ny;
    // A glancing hit transfers a little handle to the struck stone.
    b.spin += a.spin * 0.25;
    if (onHit) onHit(Math.abs(along), (a.x + b.x) / 2, (a.y + b.y) / 2);
  }
  return true;
}

export function stepWorld(stones, dt, sweepingId, onHit) {
  const sub = 4;
  const h = dt / sub;
  for (let i = 0; i < sub; i++) {
    for (const stone of stones) {
      if (!stone.out) stepStone(stone, h, stone === sweepingId);
    }
    for (let a = 0; a < stones.length; a++) {
      for (let b = a + 1; b < stones.length; b++) {
        if (!stones[a].out && !stones[b].out) collide(stones[a], stones[b], onHit);
      }
    }
  }
}

export function anyMoving(stones) {
  return stones.some((s) => !s.out && speedOf(s) > 0.5);
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - HOUSE.x, stone.y - HOUSE.y);
}

export function inHouse(stone) {
  return !stone.out && distanceToButton(stone) <= HOUSE.radii[0] + STONE_R;
}

// Standard curling scoring: only the team with the closest stone
// scores, one point per stone closer than the opponent's best.
export function scoreEnd(stones) {
  const live = stones.filter(inHouse)
    .map((s) => ({ team: s.team, d: distanceToButton(s) }))
    .sort((a, b) => a.d - b.d);
  if (live.length === 0) return { team: -1, points: 0, shotTeam: -1 };
  const winner = live[0].team;
  const bestOther = live.find((s) => s.team !== winner);
  const limit = bestOther ? bestOther.d : Infinity;
  const points = live.filter((s) => s.team === winner && s.d < limit).length;
  return { team: winner, points, shotTeam: winner };
}

// Predict where a thrown stone stops (ignoring collisions, but
// reporting the first stone it would strike) for the aim guide.
export function predictPath(x, y, angle, speed, spin, stones) {
  const ghost = makeStone(-1, x, y);
  ghost.vx = Math.cos(angle) * speed;
  ghost.vy = Math.sin(angle) * speed;
  ghost.spin = spin;
  const points = [{ x, y }];
  let hit = null;
  for (let i = 0; i < 900 && speedOf(ghost) > 0 && !ghost.out; i++) {
    stepStone(ghost, 1 / 60, false);
    if (i % 6 === 0) points.push({ x: ghost.x, y: ghost.y });
    if (!hit) {
      for (const s of stones) {
        if (!s.out && Math.hypot(s.x - ghost.x, s.y - ghost.y) < STONE_R * 2) {
          hit = s;
          break;
        }
      }
    }
    if (hit) break;
  }
  points.push({ x: ghost.x, y: ghost.y });
  return { points, stop: { x: ghost.x, y: ghost.y }, hit };
}
