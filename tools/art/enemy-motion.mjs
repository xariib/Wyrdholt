// Distances are native atlas pixels. A low forequarter bows, a high one lifts.
// The back legs, roots and the bottom edge of an ooze stay on the trail.
export const enemyMotion = {
  slime:      { lean: 1, breath: 4, fore: -1, reach: 4, recoil: 3, fall: .34 },
  boar:       { lean: 2, breath: 1, fore: 3, reach: 5, recoil: 3, fall: .17 },
  wolf:       { lean: 2, breath: 2, fore: -3, reach: 7, recoil: 4, fall: .23 },
  boar_elite: { lean: 3, breath: 2, fore: 4, reach: 5, recoil: 2, fall: .19 },
  root_boss:  { lean: 4, breath: 1, fore: -1, reach: 4, recoil: 2, fall: .12 },
  sprout:     { lean: 3, breath: 2, fore: -2, reach: 4, recoil: 4, fall: .25 },
  spider:     { lean: 1, breath: 3, fore: 2, reach: 7, recoil: 3, fall: .30 },
  wisp:       { lean: 4, breath: 4, fore: -3, reach: 5, recoil: 4, fall: .32 },
  brute:      { lean: 2, breath: 2, fore: 1, reach: 5, recoil: 3, fall: .19 },
  warden:     { lean: 3, breath: 1, fore: -2, reach: 4, recoil: 2, fall: .15 },
  matron:     { lean: 2, breath: 3, fore: 3, reach: 5, recoil: 3, fall: .29 },
  imp:        { lean: 3, breath: 3, fore: -3, reach: 6, recoil: 5, fall: .26 },
  hound:      { lean: 3, breath: 2, fore: 2, reach: 7, recoil: 4, fall: .22 },
  golem:      { lean: 1, breath: 1, fore: 2, reach: 4, recoil: 2, fall: .14 },
  warlord:    { lean: 2, breath: 2, fore: -1, reach: 6, recoil: 3, fall: .21 },
  drake:      { lean: 3, breath: 3, fore: -4, reach: 6, recoil: 4, fall: .24 },
  harvest_hart: { lean: 3, breath: 2, fore: 3, reach: 7, recoil: 3, fall: .28 },
  shuttlewidow: { lean: 2, breath: 2, fore: 2, reach: 6, recoil: 4, fall: .30 },
  kilnback:     { lean: 1, breath: 1, fore: 2, reach: 4, recoil: 2, fall: .15 },
  marsh_lantern:{ lean: 4, breath: 3, fore: -2, reach: 5, recoil: 4, fall: .36 },
  bell_keeper:  { lean: 2, breath: 1, fore: -2, reach: 6, recoil: 2, fall: .22 },
};

// Each column follows the same connected silhouette. The nose and shoulders
// can dip independently of the rump without cutting apart the illustration.
export function drawEnemyPose(ctx, body, anchorX, ground, motion, pose, frame) {
  const { lean, breath, fore, reach, recoil, fall } = motion;
  let shift = 0, dip = 0, nose = 0;
  switch (pose) {
    case "idle": {
      const inhale = [0, .65, 1, .3][frame];
      shift = [0, .4, 1, -.25][frame] * lean;
      dip = -inhale * breath;
      nose = [0, 1, .35, -.5][frame] * fore;
      break;
    }
    case "attack":
      shift = [reach * .7, -reach, -reach * .65, reach * .2][frame];
      dip = [2, -2, 1, 0][frame];
      nose = [Math.abs(fore), -Math.abs(fore), 2, 0][frame];
      break;
    case "hit":
      shift = frame ? recoil * .35 : recoil;
      dip = frame ? 1 : -2;
      nose = frame ? 0 : -2;
      break;
    case "death":
      shift = [recoil, recoil * .7, 0, -lean][frame];
      dip = [-1, body.height * fall * .38, body.height * fall * .84, body.height * fall][frame];
      nose = [-1, 1, 3, 4][frame];
      break;
  }
  const left = anchorX - Math.round(body.width / 2);
  for (let x = 0; x < body.width; x++) {
    const front = 1 - x / Math.max(1, body.width - 1);
    const height = body.height - dip - nose * front * front;
    // Draw by bands so the shoulders lead while the weight stays over the feet.
    for (let y = 0; y < body.height; y++) {
      const above = 1 - y / body.height;
      const top = ground - Math.round(above * height);
      const bottom = ground - Math.round((1 - (y + 1) / body.height) * height);
      if (bottom === top) continue;
      const dx = Math.round(shift * above);
      ctx.drawImage(body, x, y, 1, 1, left + x + dx, top, 1, bottom - top);
    }
  }
}
