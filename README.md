[![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/LUCIUSV1/button-and-brush-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/LUCIUSV1/button-and-brush-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

# Button & Brush — Curling

A complete curling match in the browser: three ends against a rival
skip, six stones each per end, hammer to the team that did not score.

## Play

Open `game/index.html` through any static server, or run
`node serve.ts` and visit http://localhost:8080.

- **Drag on the ice** to aim and set the weight — the dotted line
  predicts the curl, and the label names the shot (guard, draw to
  the button, take-out). **Release to throw.**
- **Q / E** set the handle (curl left / right). Arrow keys fine-tune
  line and weight; Enter throws.
- **Hold Space or the mouse** while your stone slides to **sweep**:
  sweeping melts a film on the ice, so the stone runs farther and
  its curl straightens — a good sweep visibly bends the line and
  can save a dying draw. The brush trail stays on the ice.
- **R** restarts, **D** changes the rival's level (club / league /
  skip), **M** mutes the procedural arena audio.

## The game

- Real curling structure: alternating stones, hammer advantage,
  standard scoring (only the team with shot rock scores), blanked
  ends keep the hammer, stones short of the hog line come off.
- Physics: sliding friction, handle curl that grows as the stone
  slows, elastic stone-on-stone collisions with take-outs, freezes
  and guards all worth playing.
- The rival skip reads the house and calls draws, guards, freezes
  and take-outs, sweeps its own dying draws, and throws with
  human-sized error that shrinks at higher levels.
- Source is split by job: `config.js` (sheet and tuning),
  `physics.js` (ice, curl, collisions, scoring), `ai.js` (the
  rival skip), `render.js` (sheet, stones, brush, scoreboard),
  `audio.js` (synthesised granite, slide and brush sounds) and
  `main.js` (match flow and input). Ice and arena art are AI
  generated for this game; everything runs offline from `game/`.
