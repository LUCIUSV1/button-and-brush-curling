// Button & Brush — a complete curling match against a rival skip.
// Three ends, six stones each per end, hammer to the team that did
// not score. Drag to aim and set the weight, release to throw, then
// hold Space (or the mouse) to sweep: sweeping melts a film on the
// ice, the stone runs farther and its curl straightens, so a good
// sweep visibly bends the line and can save a dying draw.

import { HOUSE, SHEET, SHOT, STONES_PER_END, TEAMS, TOTAL_ENDS, VIEW } from "./config.js";
import { anyMoving, makeStone, scoreEnd, speedOf, stepWorld } from "./physics.js";
import { planShot, SHOT_CALLS } from "./ai.js";
import { drawScene } from "./render.js";
import { brushSwish, ensureAudio, scoreChime, setSlide, stoneClick, toggleMute } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");

const assets = { ice: new Image(), arena: new Image() };
assets.ice.src = "./assets/ice.jpg";
assets.arena.src = "./assets/arena.jpg";

const DIFFICULTIES = [
  { label: "CLUB RIVAL", skill: 0.72 },
  { label: "LEAGUE RIVAL", skill: 1.0 },
  { label: "SKIP RIVAL", skill: 1.32 },
];

const state = {
  stones: [],
  turn: 0,
  hammer: 0,
  end: 1,
  score: [0, 0],
  endScores: [],
  remaining: [STONES_PER_END, STONES_PER_END],
  phase: "title", // title | aim | ai-aim | sliding | banner | match-end
  aim: { angle: 0, speed: SHOT.drawSpeed, spin: 1 },
  sweeping: false,
  activeStone: null,
  aiPlan: null,
  aiTimer: 0,
  banner: null,
  bannerTimer: 0,
  message: "Your stone",
  subMessage: "Drag on the ice to aim",
  particles: [],
  brushTrail: [],
  difficulty: DIFFICULTIES[1].skill,
  difficultyLabel: DIFFICULTIES[1].label,
  difficultyIndex: 1,
  muted: false,
};

function say(message, sub = "") {
  state.message = message;
  state.subMessage = sub;
  statusEl.textContent = `${message}. ${sub}`;
}

function resetMatch() {
  state.score = [0, 0];
  state.endScores = [];
  state.end = 1;
  state.hammer = Math.random() < 0.5 ? 0 : 1;
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.remaining = [STONES_PER_END, STONES_PER_END];
  state.brushTrail = [];
  state.particles = [];
  state.banner = null;
  // The team without the hammer throws first.
  state.turn = 1 - state.hammer;
  beginTurn();
}

function beginTurn() {
  state.activeStone = null;
  state.sweeping = false;
  if (state.remaining[0] === 0 && state.remaining[1] === 0) {
    finishEnd();
    return;
  }
  if (state.turn === 0) {
    state.phase = "aim";
    state.aim = { angle: 0, speed: SHOT.drawSpeed, spin: state.aim.spin || 1 };
    const last = state.remaining[0] === 1;
    say(last && state.hammer === 0 ? "Hammer stone — yours" : "Your stone",
      "Drag to aim · release to throw");
  } else {
    state.phase = "ai-aim";
    state.aiPlan = planShot(state);
    state.aim = { angle: state.aiPlan.angle, speed: state.aiPlan.speed, spin: state.aiPlan.spin };
    state.aiTimer = 1.15;
    say("Rival skip calls it", SHOT_CALLS[state.aiPlan.kind]);
  }
}

function throwStone() {
  const stone = makeStone(state.turn, SHEET.hackX, SHEET.centreY);
  stone.vx = Math.cos(state.aim.angle) * state.aim.speed;
  stone.vy = Math.sin(state.aim.angle) * state.aim.speed;
  stone.spin = state.aim.spin;
  stone.moving = true;
  state.stones.push(stone);
  state.activeStone = stone;
  state.remaining[state.turn] -= 1;
  state.phase = "sliding";
  say(state.turn === 0 ? "Away it goes" : "Rival stone away",
    state.turn === 0 ? "Hold SPACE to sweep it home" : "Watch the line…");
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.endScores.push(result);
  if (result.team >= 0) {
    state.score[result.team] += result.points;
    // Hammer passes to the team that did not score.
    state.hammer = 1 - result.team;
  }
  scoreChime(result.points);
  const mine = result.team === 0;
  const title = result.team < 0
    ? `End ${state.end}: blanked`
    : `End ${state.end}: ${TEAMS[result.team].name} +${result.points}`;
  const sub = result.team < 0
    ? "No stone in the house — hammer stays put."
    : mine
      ? `You take ${result.points}. Rival gets the hammer.`
      : `Rival takes ${result.points}. You get the hammer.`;
  state.phase = "banner";
  state.banner = {
    title,
    sub: `${sub}  Score ${state.score[0]} – ${state.score[1]}.`,
    action: state.end >= TOTAL_ENDS ? "Click for the final result" : "Click for the next end",
  };
  state.bannerTimer = 0;
  say(title, sub);
}

function advanceAfterBanner() {
  state.banner = null;
  if (state.end >= TOTAL_ENDS) {
    state.phase = "match-end";
    const [a, b] = state.score;
    const title = a > b ? "YOU WIN THE MATCH" : b > a ? "RIVAL WINS" : "MATCH TIED";
    state.banner = {
      title,
      sub: `Final score ${a} – ${b} over ${TOTAL_ENDS} ends.`,
      action: "Click or press R to play again",
    };
    say(title, state.banner.sub);
  } else {
    state.end += 1;
    startEnd();
  }
}

function burst(x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 30 + Math.random() * 110;
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
      r: 2 + Math.random() * 3, life: 0.9, color,
    });
  }
}

let sweepSoundTimer = 0;

function update(dt, time) {
  // Particles and brush marks fade.
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.life -= dt * 1.4;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const mark of state.brushTrail) mark.alpha -= dt * 0.05;
  state.brushTrail = state.brushTrail.filter((m) => m.alpha > 0.04);
  if (state.brushTrail.length > 260) state.brushTrail.splice(0, state.brushTrail.length - 260);

  if (state.phase === "ai-aim") {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) throwStone();
  }

  if (state.phase === "sliding") {
    const active = state.activeStone;
    // The rival sweeps its own dying draws; you sweep yours.
    let sweeping = false;
    if (active && speedOf(active) > 0) {
      if (active.team === 0) sweeping = state.sweeping;
      else if (state.aiPlan && state.aiPlan.sweepPlan) {
        sweeping = speedOf(active) < 150 && active.x < HOUSE.x - 30;
      }
    }
    state.sweepingVisual = sweeping;
    stepWorld(state.stones, dt, sweeping ? active : null, (strength, x, y) => {
      stoneClick(strength);
      if (strength > 90) burst(x, y, "#eaf6ff", 10);
    });
    if (sweeping && active) {
      const heading = Math.atan2(active.vy, active.vx);
      state.brushTrail.push({
        x: active.x + Math.cos(heading) * 30,
        y: active.y + Math.sin(heading) * 30,
        angle: heading, alpha: 0.5,
      });
      sweepSoundTimer -= dt;
      if (sweepSoundTimer <= 0) { brushSwish(); sweepSoundTimer = 0.22; }
    }
    const fastest = Math.max(0, ...state.stones.map(speedOf));
    setSlide(fastest / 2600);
    if (!anyMoving(state.stones)) {
      setSlide(0);
      // Stones that never crossed the hog line come off (unless they
      // struck another stone — simplified: only untouched short
      // stones are removed, which the active stone check covers).
      if (active && !active.out && active.x < SHEET.hogX &&
          state.stones.filter((s) => !s.out).length > 1) {
        active.out = true;
        say("Short of the hog line", "That stone comes off the ice.");
      }
      state.sweeping = false;
      state.sweepingVisual = false;
      state.turn = 1 - state.turn;
      if (state.remaining[state.turn] === 0 && state.remaining[1 - state.turn] > 0) {
        state.turn = 1 - state.turn;
      }
      setTimeout(beginTurn, 420);
      state.phase = "settling";
    }
  } else {
    setSlide(0);
  }
  // The renderer reads `sweeping` for the brush; mirror the visual.
  if (state.phase === "sliding") state.sweeping = !!state.sweepingVisual;
}

// ---- Input -------------------------------------------------------

function toGameCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * VIEW.width,
    y: (event.clientY - rect.top) / rect.height * VIEW.height,
  };
}

let dragging = false;
let dragMoved = 0;

canvas.addEventListener("pointerdown", (event) => {
  ensureAudio();
  const p = toGameCoords(event);
  if (state.phase === "title") { resetMatch(); return; }
  if (state.phase === "banner" || state.phase === "match-end") {
    if (state.phase === "match-end") resetMatch();
    else advanceAfterBanner();
    return;
  }
  if (state.phase === "aim") {
    dragging = true;
    dragMoved = 0;
    aimAt(p);
  } else if (state.phase === "sliding" && state.activeStone && state.activeStone.team === 0) {
    state.sweeping = true;
  }
});

canvas.addEventListener("pointermove", (event) => {
  if (dragging && state.phase === "aim") {
    dragMoved += 1;
    aimAt(toGameCoords(event));
  }
});

window.addEventListener("pointerup", () => {
  if (dragging && state.phase === "aim") {
    dragging = false;
    if (dragMoved > 2) throwStone();
  }
  if (state.phase === "sliding") state.sweeping = false;
});

function aimAt(p) {
  // Aim line from the hack toward the pointer; weight grows with
  // how far right the pointer is — drag to the house for draw
  // weight, past it for a take-out, short of it for a guard.
  const dx = Math.max(30, p.x - SHEET.hackX);
  const dy = p.y - SHEET.centreY;
  state.aim.angle = Math.max(-0.32, Math.min(0.32, Math.atan2(dy, dx)));
  const frac = Math.max(0, Math.min(1, (p.x - 240) / 760));
  state.aim.speed = SHOT.minSpeed + frac * (SHOT.maxSpeed - SHOT.minSpeed);
}

window.addEventListener("keydown", (event) => {
  ensureAudio();
  const key = event.key.toLowerCase();
  if (key === " ") {
    event.preventDefault();
    if (state.phase === "sliding" && state.activeStone && state.activeStone.team === 0) {
      state.sweeping = true;
    }
  } else if (key === "q") state.aim.spin = -1;
  else if (key === "e") state.aim.spin = 1;
  else if (key === "arrowup") state.aim.angle -= 0.004;
  else if (key === "arrowdown") state.aim.angle += 0.004;
  else if (key === "arrowleft") state.aim.speed = Math.max(SHOT.minSpeed, state.aim.speed - 6);
  else if (key === "arrowright") state.aim.speed = Math.min(SHOT.maxSpeed, state.aim.speed + 6);
  else if (key === "enter") {
    if (state.phase === "title") resetMatch();
    else if (state.phase === "aim") throwStone();
    else if (state.phase === "banner") advanceAfterBanner();
    else if (state.phase === "match-end") resetMatch();
  } else if (key === "r") resetMatch();
  else if (key === "d") {
    state.difficultyIndex = (state.difficultyIndex + 1) % DIFFICULTIES.length;
    const d = DIFFICULTIES[state.difficultyIndex];
    state.difficulty = d.skill;
    state.difficultyLabel = d.label;
    say("Rival level: " + d.label, "Applies from the next rival stone.");
  } else if (key === "m") {
    state.muted = toggleMute();
    say(state.muted ? "Sound off" : "Sound on", "");
  }
});

window.addEventListener("keyup", (event) => {
  if (event.key === " " && state.phase === "sliding") state.sweeping = false;
});

// ---- Screenshot staging (?shot=cover|sweep|score) ----------------
// Real game states, arranged so the maker can photograph the game:
// a mid-end house with both teams, a swept stone with its brush
// trail, and an end result. Play is untouched without the parameter.

function stageShot(name) {
  state.score = [3, 2];
  state.end = 2;
  state.hammer = 0;
  state.remaining = [2, 3];
  state.turn = 0;
  const place = (team, x, y, spin = 1) => {
    const s = makeStone(team, x, y);
    s.spin = spin;
    s.angle = x * 0.01 + y * 0.02;
    state.stones.push(s);
    return s;
  };
  place(0, HOUSE.x - 18, HOUSE.y - 26, 1);          // red shot rock
  place(1, HOUSE.x + 34, HOUSE.y + 30, -1);         // yellow second
  place(0, HOUSE.x - 88, HOUSE.y + 52, 1);
  place(1, HOUSE.x + 96, HOUSE.y - 44, -1);
  place(0, HOUSE.x - 196, HOUSE.y + 64, 1);         // guard
  place(1, HOUSE.x - 150, HOUSE.y + 92, -1);
  if (name === "cover") {
    state.phase = "aim";
    state.aim = { angle: -0.052, speed: 328, spin: 1 };
    say("Hammer stone — yours", "Drag to aim · release to throw");
    for (let i = 0; i < 26; i++) {
      state.brushTrail.push({
        x: 470 + i * 9, y: HOUSE.y + 58 - i * 1.1,
        angle: -0.1, alpha: 0.16 + i * 0.014,
      });
    }
  } else if (name === "sweep") {
    state.phase = "sliding";
    state.turn = 0;
    const stone = place(0, 560, HOUSE.y + 44, 1);
    stone.vx = 150; stone.vy = -12;
    state.activeStone = stone;
    state.sweeping = true;
    state.sweepingVisual = true;
    say("Away it goes", "Hold SPACE to sweep it home");
    for (let i = 0; i < 30; i++) {
      state.brushTrail.push({
        x: 330 + i * 8.4, y: HOUSE.y + 78 - i * 1.05,
        angle: -0.08, alpha: 0.14 + i * 0.015,
      });
    }
  } else if (name === "score") {
    state.phase = "banner";
    state.banner = {
      title: "End 2: YOU +2",
      sub: "You take 2. Rival gets the hammer.  Score 3 – 2.",
      action: "Click for the next end",
    };
    say("End 2: YOU +2", "Shot rock and second shot both red.");
  }
}

const shotParam = new URLSearchParams(location.search).get("shot");
if (shotParam) {
  stageShot(shotParam);
} else {
  state.phase = "title";
  state.banner = {
    title: "BUTTON & BRUSH",
    sub: "Three ends against the rival skip. Hammer throws last.",
    action: "Click or press Enter to play",
  };
  // A dressed house behind the title.
  stageShot("cover");
  state.phase = "title";
  state.banner = {
    title: "BUTTON & BRUSH",
    sub: "Three ends against the rival skip. Hammer throws last.",
    action: "Click or press Enter to play",
  };
}

// ---- Main loop ---------------------------------------------------

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener("resize", resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!shotParam) update(dt, now / 1000);
  else {
    // Keep the staged stone creeping so screenshots catch motion
    // blur-free but alive; the brush trail stays put.
    if (state.phase === "sliding" && state.activeStone) {
      state.activeStone.x += dt * 26;
      state.activeStone.angle += dt * 1.4;
    }
  }
  const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#071426";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate((canvas.width - VIEW.width * scale) / 2, (canvas.height - VIEW.height * scale) / 2);
  ctx.scale(scale, scale);
  drawScene(ctx, state, assets, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
