// All drawing: the sheet seen from above, house rings, granite
// stones with coloured handles, the brush trail, aim guide and the
// scoreboard panel (end, hammer and score always on screen).

import { HOUSE, SHEET, STONE_R, TEAMS, TOTAL_ENDS, VIEW, weightName } from "./config.js";
import { distanceToButton, inHouse, predictPath, speedOf } from "./physics.js";

const FONT = '"Avenir Next","Segoe UI",system-ui,sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = "left", weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

export function drawSheet(ctx, assets) {
  // Arena darkness around the sheet.
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  bg.addColorStop(0, "rgba(4,14,30,0.88)");
  bg.addColorStop(1, "rgba(4,14,30,0.96)");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Boards and ice.
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.65)";
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 10;
  roundRect(ctx, SHEET.left - 12, SHEET.top - 12,
    SHEET.right - SHEET.left + 24, SHEET.bottom - SHEET.top + 24, 26);
  ctx.fillStyle = "#0d2c52";
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 18);
  ctx.clip();
  if (assets.ice && assets.ice.complete) {
    ctx.drawImage(assets.ice, SHEET.left, SHEET.top,
      SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  } else {
    ctx.fillStyle = "#dceef8";
    ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  }
  const sheen = ctx.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  sheen.addColorStop(0, "rgba(255,255,255,0.20)");
  sheen.addColorStop(0.5, "rgba(255,255,255,0)");
  sheen.addColorStop(1, "rgba(90,150,210,0.16)");
  ctx.fillStyle = sheen;
  ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  ctx.restore();

  drawLines(ctx);
  drawHouse(ctx);
}

function drawLines(ctx) {
  ctx.save();
  ctx.strokeStyle = "rgba(38,84,140,0.55)";
  ctx.lineWidth = 2;
  // Centre line.
  ctx.beginPath();
  ctx.moveTo(SHEET.left + 8, SHEET.centreY);
  ctx.lineTo(SHEET.right - 8, SHEET.centreY);
  ctx.stroke();
  // Tee line through the button.
  ctx.beginPath();
  ctx.moveTo(HOUSE.x, SHEET.top + 10);
  ctx.lineTo(HOUSE.x, SHEET.bottom - 10);
  ctx.stroke();
  // Hog line (red) and back line.
  ctx.strokeStyle = "rgba(205,45,45,0.8)";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(SHEET.hogX, SHEET.top + 6);
  ctx.lineTo(SHEET.hogX, SHEET.bottom - 6);
  ctx.stroke();
  ctx.strokeStyle = "rgba(38,84,140,0.7)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(SHEET.backX, SHEET.top + 6);
  ctx.lineTo(SHEET.backX, SHEET.bottom - 6);
  ctx.stroke();
  text(ctx, "HOG LINE", SHEET.hogX, SHEET.top + 24, 12, "rgba(150,30,30,0.85)", "center", 800);
  text(ctx, "BACK LINE", SHEET.right - 10, SHEET.bottom - 22, 11, "rgba(38,84,140,0.85)", "right", 800);

  // The hack: rubber footholds the thrower pushes from.
  ctx.fillStyle = "#173a63";
  roundRect(ctx, SHEET.hackX - 26, SHEET.centreY - 34, 14, 26, 5); ctx.fill();
  roundRect(ctx, SHEET.hackX - 26, SHEET.centreY + 8, 14, 26, 5); ctx.fill();
  ctx.restore();
}

function drawHouse(ctx) {
  const rings = ["#2b6cb8", "#f4f9fd", "#d63a35", "#f4f9fd"];
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, HOUSE.radii[i], 0, Math.PI * 2);
    ctx.fillStyle = rings[i];
    ctx.globalAlpha = i === 1 || i === 3 ? 0.92 : 0.88;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(20,50,90,0.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // The button.
  ctx.beginPath();
  ctx.arc(HOUSE.x, HOUSE.y, 7, 0, Math.PI * 2);
  ctx.fillStyle = "#173a63";
  ctx.fill();
  text(ctx, "BUTTON", HOUSE.x, HOUSE.y + HOUSE.radii[0] + 20, 12, "rgba(23,58,99,0.9)", "center", 800);
}

export function drawStone(ctx, stone, time, isShot) {
  const team = TEAMS[stone.team];
  ctx.save();
  ctx.translate(stone.x, stone.y);
  // Shadow.
  ctx.beginPath();
  ctx.ellipse(3, 6, STONE_R, STONE_R * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(15,45,80,0.30)";
  ctx.fill();
  // Granite body.
  const body = ctx.createRadialGradient(-6, -7, 3, 0, 0, STONE_R + 2);
  body.addColorStop(0, "#aeb9c2");
  body.addColorStop(0.55, "#6d7882");
  body.addColorStop(1, "#3d454e");
  ctx.beginPath();
  ctx.arc(0, 0, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "rgba(20,28,36,0.75)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Running band speckle.
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, STONE_R - 3.5, stone.angle, stone.angle + 4.2);
  ctx.stroke();
  // Coloured handle, rotating with the stone's handle.
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.dark;
  roundRect(ctx, -11, -4.5, 22, 9, 4.5);
  ctx.fill();
  const handle = ctx.createLinearGradient(0, -6, 0, 6);
  handle.addColorStop(0, team.light);
  handle.addColorStop(0.45, team.main);
  handle.addColorStop(1, team.dark);
  ctx.fillStyle = handle;
  roundRect(ctx, -11, -6, 22, 9, 4.5);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -1.5, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = "#e8edf1";
  ctx.fill();
  ctx.restore();

  if (isShot) {
    const pulse = 3 + Math.sin(time * 4) * 1.6;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE_R + 6 + pulse, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,190,40,0.95)";
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, "SHOT ROCK", stone.x, stone.y - STONE_R - 20, 12, "#8a5a00", "center", 900);
  }
}

function drawBrushTrail(ctx, state, time) {
  // Polished streaks the brush leaves in front of a swept stone.
  for (const mark of state.brushTrail) {
    ctx.save();
    ctx.translate(mark.x, mark.y);
    ctx.rotate(mark.angle);
    ctx.globalAlpha = mark.alpha;
    ctx.fillStyle = "#ffffff";
    roundRect(ctx, -4, -20, 8, 40, 4);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  const stone = state.activeStone;
  if (!state.sweeping || !stone || speedOf(stone) <= 0) return;
  const heading = Math.atan2(stone.vy, stone.vx);
  for (const side of [-1, 1]) {
    const wiggle = Math.sin(time * 26 + side * 2.4) * 9;
    const bx = stone.x + Math.cos(heading) * 44 - Math.sin(heading) * side * 21;
    const by = stone.y + Math.sin(heading) * 44 + Math.cos(heading) * side * 21 + wiggle * 0.4;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(heading + Math.PI / 2 + Math.sin(time * 26 + side) * 0.35);
    // Brush shaft trailing back toward the sweeper, then the head.
    ctx.strokeStyle = "#5b3a1a";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(side * 16, -52);
    ctx.stroke();
    ctx.fillStyle = "#8a5a2b";
    roundRect(ctx, -24, -6, 48, 12, 5);
    ctx.fill();
    ctx.strokeStyle = "rgba(245,220,170,0.95)";
    ctx.lineWidth = 2;
    for (let i = -18; i <= 18; i += 6) {
      ctx.beginPath();
      ctx.moveTo(i, 5);
      ctx.lineTo(i + Math.sin(time * 30 + i) * 2, 13);
      ctx.stroke();
    }
    ctx.restore();
  }
  text(ctx, "SWEEP!  HURRY HARD!", stone.x, stone.y - 58, 18, "#0d4d8f", "center", 900);
}

function drawAim(ctx, state) {
  if (state.phase !== "aim" && state.phase !== "ai-aim") return;
  const { angle, speed, spin } = state.aim;
  const pred = predictPath(SHEET.hackX, SHEET.centreY, angle, speed, spin, state.stones);
  ctx.save();
  ctx.strokeStyle = state.turn === 0 ? "rgba(226,59,59,0.85)" : "rgba(200,140,10,0.9)";
  ctx.lineWidth = 3;
  ctx.setLineDash([2, 10]);
  ctx.lineCap = "round";
  ctx.beginPath();
  pred.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.setLineDash([]);
  // Predicted resting place / impact point.
  const end = pred.hit ? { x: pred.hit.x, y: pred.hit.y } : pred.stop;
  ctx.beginPath();
  ctx.arc(end.x, end.y, STONE_R + 4, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(13,77,143,0.9)";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(end.x - 8, end.y); ctx.lineTo(end.x + 8, end.y);
  ctx.moveTo(end.x, end.y - 8); ctx.lineTo(end.x, end.y + 8);
  ctx.stroke();
  const label = weightName(pred.stop.x, !!pred.hit);
  ctx.font = `900 16px ${FONT}`;
  const w = ctx.measureText(label).width + 26;
  ctx.fillStyle = "rgba(8,32,62,0.92)";
  roundRect(ctx, end.x - w / 2, end.y - STONE_R - 64, w, 30, 15);
  ctx.fill();
  text(ctx, label, end.x, end.y - STONE_R - 49, 16, "#ffffff", "center", 900);
  ctx.restore();
}

function miniStone(ctx, x, y, teamId, filled) {
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fillStyle = filled ? "#78838d" : "rgba(255,255,255,0.14)";
  ctx.fill();
  if (filled) {
    ctx.fillStyle = TEAMS[teamId].main;
    roundRect(ctx, x - 7, y - 3, 14, 6, 3);
    ctx.fill();
  }
}

function drawPanel(ctx, state) {
  const x = 976;
  const w = 272;
  ctx.save();
  roundRect(ctx, x, 84, w, 568, 20);
  ctx.fillStyle = "rgba(7,26,50,0.94)";
  ctx.fill();
  ctx.strokeStyle = "rgba(140,190,240,0.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  text(ctx, `END ${Math.min(state.end, TOTAL_ENDS)} / ${TOTAL_ENDS}`, x + 24, 118, 21, "#ffffff");
  // Hammer marker.
  const hammerTeam = TEAMS[state.hammer];
  ctx.fillStyle = hammerTeam.main;
  roundRect(ctx, x + 150, 102, 98, 32, 16);
  ctx.fill();
  text(ctx, `HAMMER ${hammerTeam.name}`, x + 199, 119, 13.5, "#ffffff", "center", 900);

  // Score rows.
  TEAMS.forEach((team, i) => {
    const y = 170 + i * 84;
    const active = state.turn === i && state.phase !== "match-end";
    roundRect(ctx, x + 18, y - 32, w - 36, 64, 14);
    ctx.fillStyle = active ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.06)";
    ctx.fill();
    ctx.fillStyle = team.main;
    ctx.beginPath();
    ctx.arc(x + 44, y, 13, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, team.name, x + 68, y - 11, 19, "#ffffff");
    text(ctx, team.label + " stones", x + 68, y + 14, 13, "rgba(200,222,245,0.85)", "left", 600);
    text(ctx, String(state.score[i]), x + w - 42, y, 42, "#ffffff", "center", 900);
    // Stones still to throw this end.
    for (let s = 0; s < 6; s++) {
      miniStone(ctx, x + 40 + s * 26, y + 42, i, s < state.remaining[i]);
    }
  });

  // Turn / shot call.
  const callY = 356;
  roundRect(ctx, x + 18, callY - 30, w - 36, 60, 14);
  ctx.fillStyle = "rgba(43,108,184,0.35)";
  ctx.fill();
  text(ctx, state.message, x + w / 2, callY - 9, 16.5, "#ffffff", "center", 850);
  text(ctx, state.subMessage, x + w / 2, callY + 15, 13, "rgba(205,228,250,0.9)", "center", 600);

  // Weight meter.
  const meterY = 432;
  text(ctx, "WEIGHT", x + 24, meterY - 18, 13, "rgba(200,222,245,0.9)", "left", 800);
  const frac = Math.max(0, Math.min(1, (state.aim.speed - 170) / 390));
  roundRect(ctx, x + 24, meterY, w - 48, 16, 8);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.fill();
  const grad = ctx.createLinearGradient(x + 24, 0, x + w - 24, 0);
  grad.addColorStop(0, "#57b7e8");
  grad.addColorStop(0.55, "#ffd23e");
  grad.addColorStop(1, "#e23b3b");
  ctx.fillStyle = grad;
  if (frac > 0.02) {
    roundRect(ctx, x + 24, meterY, (w - 48) * frac, 16, 8);
    ctx.fill();
  }
  // Draw-weight tick.
  const drawFrac = (316 - 170) / 390;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x + 24 + (w - 48) * drawFrac - 1.5, meterY - 5, 3, 26);
  text(ctx, "draw", x + 24 + (w - 48) * drawFrac, meterY + 30, 11.5, "rgba(200,222,245,0.85)", "center", 700);
  text(ctx, "guard", x + 48, meterY + 30, 11.5, "rgba(200,222,245,0.85)", "center", 700);
  text(ctx, "take-out", x + w - 52, meterY + 30, 11.5, "rgba(200,222,245,0.85)", "center", 700);

  // Handle (curl direction).
  const spinY = 512;
  text(ctx, "HANDLE", x + 24, spinY, 13, "rgba(200,222,245,0.9)", "left", 800);
  const spinLabel = state.aim.spin < 0 ? "◀ curls left" : state.aim.spin > 0 ? "curls right ▶" : "no handle";
  text(ctx, spinLabel, x + w - 24, spinY, 15, "#ffd23e", "right", 850);

  // Controls.
  const lines = [
    "Drag on the ice: aim + weight",
    "Release: throw   ·   Q / E: handle",
    "Hold SPACE / mouse: SWEEP",
    "Arrows fine-tune · Enter throws",
    "R restart · D difficulty · M mute",
  ];
  lines.forEach((line, i) => {
    text(ctx, line, x + 24, 552 + i * 21, 13.5, "rgba(215,233,250,0.92)", "left", 600);
  });
  ctx.restore();
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const cx = (SHEET.left + SHEET.right) / 2;
  const cy = SHEET.centreY;
  ctx.save();
  ctx.fillStyle = "rgba(5,20,42,0.55)";
  ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  roundRect(ctx, cx - 300, cy - 108, 600, 216, 24);
  ctx.fillStyle = "rgba(8,32,62,0.96)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,210,62,0.8)";
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, state.banner.title, cx, cy - 52, 40, "#ffffff", "center", 900);
  text(ctx, state.banner.sub, cx, cy + 2, 19, "rgba(210,230,250,0.95)", "center", 650);
  text(ctx, state.banner.action, cx, cy + 56, 16, "#ffd23e", "center", 850);
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawScene(ctx, state, assets, time) {
  drawSheet(ctx, assets);

  // Title strip.
  text(ctx, "BUTTON & BRUSH", 36, 40, 31, "#ffffff", "left", 900);
  text(ctx, "curling · draw, guard, freeze, take out — last stone wins ends", 38, 66, 14.5,
    "rgba(205,228,250,0.92)", "left", 600);
  text(ctx, state.difficultyLabel, 952, 40, 15, "#ffd23e", "right", 850);

  drawBrushTrail(ctx, state, time);
  drawAim(ctx, state);

  const live = state.stones.filter((s) => !s.out);
  const shot = live.filter(inHouse)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
  for (const stone of live) drawStone(ctx, stone, time, stone === shot);

  // The stone about to be thrown sits in the hack.
  if (state.phase === "aim" || state.phase === "ai-aim") {
    drawStone(ctx, {
      team: state.turn, x: SHEET.hackX, y: SHEET.centreY,
      angle: state.aim.spin * 0.7,
    }, time, false);
  }

  drawParticles(ctx, state);
  drawPanel(ctx, state);
  drawBanner(ctx, state);
}
