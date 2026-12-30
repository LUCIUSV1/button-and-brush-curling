// The rival skip: reads the house, then picks a draw, a guard, a
// freeze or a take-out, and throws it with human-sized error. The
// hammer (last stone) plays for the button; without it, the rival
// tries to steal or to keep the end blank.

import { HOUSE, SHEET, SHOT, STONE_R } from "./config.js";
import { distanceToButton, inHouse } from "./physics.js";

function gauss(scale) {
  return (Math.random() + Math.random() + Math.random() - 1.5) * scale;
}

// Speed that stops a stone at targetX under the ice model, found by
// bisection against the same friction the physics uses.
function speedToReach(fromX, targetX) {
  const dist = Math.max(40, targetX - fromX);
  // v^2 = 2 * a * d, with a small allowance for curl losses.
  return Math.sqrt(2 * 72 * dist) * 1.015;
}

export function planShot(state) {
  const team = state.turn;
  const stones = state.stones.filter((s) => !s.out);
  const mine = stones.filter((s) => s.team === team && inHouse(s));
  const theirs = stones.filter((s) => s.team !== team && inHouse(s));
  const shot = [...mine, ...theirs].sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
  const stonesLeft = state.remaining[team];
  const lastStone = stonesLeft === 1;
  const hasHammer = state.hammer === team;

  let kind = "draw";
  let target = { x: HOUSE.x + gauss(18), y: HOUSE.y + gauss(26) };
  let speed = speedToReach(SHEET.hackX, target.x);
  let spin = Math.random() < 0.5 ? -1 : 1;

  if (shot && shot.team !== team) {
    // Opponent holds shot rock.
    if (distanceToButton(shot) < 46 && (lastStone || Math.random() < 0.72)) {
      kind = "takeout";
      target = { x: shot.x, y: shot.y };
      speed = Math.min(SHOT.maxSpeed, speedToReach(SHEET.hackX, shot.x) + 150);
      spin = shot.y > HOUSE.y ? 1 : -1;
    } else if (Math.random() < 0.5) {
      kind = "freeze";
      target = { x: shot.x - STONE_R * 2 - 4, y: shot.y };
      speed = speedToReach(SHEET.hackX, target.x);
    } else {
      kind = "draw";
      target = { x: HOUSE.x - 24, y: HOUSE.y + (shot.y > HOUSE.y ? -58 : 58) };
      speed = speedToReach(SHEET.hackX, target.x);
    }
  } else if (shot && shot.team === team && !lastStone && Math.random() < 0.62) {
    // We hold shot: put a guard in front of it.
    kind = "guard";
    target = { x: HOUSE.x - HOUSE.radii[0] - 62, y: shot.y + gauss(10) };
    speed = speedToReach(SHEET.hackX, target.x);
  } else if (!shot && stonesLeft > 3 && Math.random() < 0.4) {
    kind = "guard";
    target = { x: HOUSE.x - HOUSE.radii[0] - 70, y: HOUSE.y + gauss(46) };
    speed = speedToReach(SHEET.hackX, target.x);
  } else if (hasHammer && lastStone && shot && shot.team === team) {
    kind = "draw";
    target = { x: HOUSE.x + 30, y: HOUSE.y + gauss(40) };
    speed = speedToReach(SHEET.hackX, target.x);
  }

  // Aim off for the curl: the stone bends toward its handle side,
  // so start it on the opposite side of the target line.
  const curlAllowance = kind === "takeout" ? 14 : 34;
  const aimY = target.y - spin * curlAllowance;
  const angle = Math.atan2(aimY - SHEET.centreY, target.x - SHEET.hackX);

  const skill = state.difficulty; // 0.7 club, 1.0 league, 1.3 skip
  return {
    kind,
    angle: angle + gauss(0.011 / skill),
    speed: speed * (1 + gauss(0.028 / skill)),
    spin,
    // The rival sweeps a draw that is dying, never a take-out.
    sweepPlan: kind !== "takeout",
  };
}

export const SHOT_CALLS = {
  draw: "Draw to the button",
  guard: "Guard out front",
  freeze: "Freeze onto shot rock",
  takeout: "Take-out!",
};
