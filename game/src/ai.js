// Aurora Curling — the Frost skip. It reads the house and picks a shot:
// draw to the button, guard the front, freeze onto a rival stone, or take
// out the shot stone when Ember is sitting pretty. Skill adds human error.

import { SHEET, CENTRE_Y, speedForDistance } from './physics.js';

const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

export function planShot(stones, team, stonesLeft, skill = 0.82) {
  const live = stones.filter(s => !s.out);
  const dist = s => Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY);
  const mine = live.filter(s => s.team === team).sort((a, b) => dist(a) - dist(b));
  const theirs = live.filter(s => s.team !== team).sort((a, b) => dist(a) - dist(b));
  const inHouse = s => dist(s) <= SHEET.houseR + SHEET.stoneR;
  const err = 1 - skill;

  let kind = 'draw', tx = SHEET.houseX, ty = SHEET.houseY, extra = 0;
  const rivalShot = theirs[0] && inHouse(theirs[0]);
  const iAmShot = mine[0] && inHouse(mine[0]) && (!theirs[0] || dist(mine[0]) < dist(theirs[0]));

  if (rivalShot && !iAmShot && theirs.length >= 1 && Math.random() < 0.78) {
    // Takeout: hit the shot stone hard enough to remove it and stay near.
    kind = 'takeout'; tx = theirs[0].x; ty = theirs[0].y; extra = 150 + Math.random() * 90;
  } else if (iAmShot && stonesLeft > 2 && Math.random() < 0.55) {
    // Guard: park one in front of the house to protect the shot stone.
    kind = 'guard';
    tx = SHEET.hogX + 46 + Math.random() * 40;
    ty = mine[0].y + gauss() * 26;
  } else if (rivalShot && Math.random() < 0.4) {
    // Freeze: come to rest touching the rival's stone.
    kind = 'freeze'; tx = theirs[0].x - SHEET.stoneR * 2 - 2; ty = theirs[0].y;
  } else {
    // Draw: aim a touch past the button, offset away from traffic.
    kind = 'draw';
    tx = SHEET.houseX + gauss() * 30;
    ty = SHEET.houseY + gauss() * 44;
    if (mine[0] && inHouse(mine[0])) ty = SHEET.houseY + (mine[0].y > SHEET.houseY ? -52 : 52);
  }

  // Aim from the hack, allowing for the curl the chosen spin will add.
  const spin = (Math.random() < 0.5 ? -1 : 1) * (0.55 + Math.random() * 0.4);
  const travel = Math.hypot(tx - SHEET.hackX, ty - CENTRE_Y);
  const speed = speedForDistance(travel + extra) * (1 + gauss() * 0.035 * (1 + err * 2.2));
  // Curl bends the stone roughly 34px per unit spin over a full draw;
  // aim off by that much on the opposite side.
  const aimY = ty - spin * 34 * Math.min(1, travel / 880);
  const ang = Math.atan2(aimY - CENTRE_Y, tx - SHEET.hackX) + gauss() * 0.006 * (1 + err * 2.5);
  return { kind, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, spin, tx, ty };
}

export const SHOT_LABEL = {
  draw: 'Frost draws toward the button…',
  guard: 'Frost puts up a guard…',
  freeze: 'Frost freezes onto your stone…',
  takeout: 'Frost goes for the takeout!',
};
