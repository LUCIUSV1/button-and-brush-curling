// Shared geometry, teams and tuning for Button & Brush.
// The sheet is drawn left-to-right so the whole house, both teams'
// stones, the brush trail and the scoreboard fit a desktop window.

export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 34,
  right: 952,
  top: 84,
  bottom: 652,
  hackX: 118,
  centreY: 368,
  hogX: 300,
  backX: 928,
};

export const HOUSE = { x: 788, y: SHEET.centreY, radii: [148, 102, 56, 20] };

export const STONE_R = 17;
export const STONES_PER_END = 6;
export const TOTAL_ENDS = 3;

export const TEAMS = [
  { id: 0, name: "YOU", label: "Red", main: "#e23b3b", dark: "#8f1d22", light: "#ffb3a7" },
  { id: 1, name: "RIVAL", label: "Yellow", main: "#f5b921", dark: "#9a6a08", light: "#ffe9a8" },
];

// Ice physics, in pixels and seconds. A draw to the button needs
// about 315 px/s; a firm take-out is 470+ px/s.
export const ICE = {
  friction: 72,        // px/s^2 of sliding deceleration
  curlAccel: 9,        // lateral px/s^2 at full handle, fading with speed
  sweepFriction: 0.87, // sweeping multiplies friction by this (~15% more run)
  sweepCurl: 0.34,     // ... and nearly straightens the curl
  restitution: 0.94,   // stone-on-stone bounce
  stopSpeed: 4,
};

export const SHOT = {
  minSpeed: 170,
  maxSpeed: 560,
  drawSpeed: 316,
};

// Weight names shown while aiming, keyed by predicted stopping x.
export function weightName(stopX, hitsStone) {
  if (hitsStone) return "TAKE-OUT";
  if (stopX < SHEET.hogX) return "TOO LIGHT";
  if (stopX < HOUSE.x - HOUSE.radii[0]) return "GUARD";
  if (stopX < HOUSE.x - 40) return "DRAW · FRONT";
  if (stopX < HOUSE.x + 40) return "DRAW · BUTTON";
  if (stopX < HOUSE.x + HOUSE.radii[0]) return "DRAW · BACK";
  if (stopX < SHEET.backX) return "HEAVY";
  return "THROUGH THE HOUSE";
}
