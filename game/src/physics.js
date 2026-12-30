// Aurora Curling — stone physics: sliding friction, curl, sweeping and collisions.
// Coordinates are canvas pixels. The sheet runs left (hack) to right (house).

export const SHEET = {
  x: 56, y: 118, w: 1168, h: 500,          // ice rectangle
  hackX: 150,                               // delivery point
  houseX: 1032, houseY: 368,                // button (centre of the house)
  houseR: 118,                              // outer ring radius (12-foot)
  hogX: 862,                                // far hog line
  backX: 1188,                              // back line
  stoneR: 17,
};
export const CENTRE_Y = SHEET.y + SHEET.h / 2;

let nextId = 1;
export function makeStone(team, x, y) {
  return {
    id: nextId++, team, x, y, vx: 0, vy: 0, spin: 0, angle: Math.random() * 6.28,
    moving: false, out: false, trail: [], swept: 0,
  };
}

export const FRICTION = 46;          // px/s^2 baseline deceleration on pebbled ice
export const SWEEP_FRICTION = 33;    // sweeping melts a film of water: stone runs farther
export const CURL = 26;              // lateral acceleration from rotation at full spin
const RESTITUTION = 0.9;             // granite-on-granite is lively, not bouncy

// Advance every stone by dt seconds. `sweeping` applies to the delivered stone.
export function stepPhysics(stones, dt, sweeping, events) {
  const sub = 4, h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const st of stones) {
      if (st.out) continue;
      const sp = Math.hypot(st.vx, st.vy);
      if (sp <= 0.001) { st.vx = st.vy = 0; st.moving = false; continue; }
      st.moving = true;
      const ux = st.vx / sp, uy = st.vy / sp;
      const isDelivered = st === stones.delivered;
      const dec = (sweeping && isDelivered) ? SWEEP_FRICTION : FRICTION;
      // Curl: a rotating stone curves toward its spin side, more as it slows.
      const curlAmt = st.spin * CURL * Math.min(1, 90 / (sp + 40));
      const straighten = (sweeping && isDelivered) ? 0.3 : 1;
      st.vx += (-uy * curlAmt * straighten - ux * dec) * h;
      st.vy += (ux * curlAmt * straighten - uy * dec) * h;
      const nsp = Math.hypot(st.vx, st.vy);
      if (nsp < 6) { st.vx = st.vy = 0; st.moving = false; }
      st.spin *= Math.exp(-0.025 * h);   // rotation bleeds off very slowly
      st.x += st.vx * h; st.y += st.vy * h;
      st.angle += st.spin * h * 1.6;
      if (sweeping && isDelivered) st.swept += h;
    }
    collide(stones, events);
  }
  for (const st of stones) {
    if (st.out) continue;
    if (!st.noTrail && st.moving && (st.trail.length === 0 ||
        Math.hypot(st.x - st.trail[st.trail.length - 1].x, st.y - st.trail[st.trail.length - 1].y) > 14)) {
      st.trail.push({ x: st.x, y: st.y, swept: sweeping && st === stones.delivered });
      if (st.trail.length > 90) st.trail.shift();
    }
    // Out of play: past the back line, off the sides, or short of the hog line
    // once everything has stopped (checked by the caller for the hog rule).
    if (st.x - SHEET.stoneR > SHEET.backX || st.y < SHEET.y - 6 || st.y > SHEET.y + SHEET.h + 6 ||
        st.x < SHEET.x - 30) {
      if (!st.out && Math.hypot(st.vx, st.vy) > 0) events.push({ type: 'out', stone: st });
      st.out = true; st.vx = st.vy = 0; st.moving = false;
    }
  }
}

function collide(stones, events) {
  const R = SHEET.stoneR * 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i]; if (a.out) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j]; if (b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= R * R || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      const overlap = (R - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const vn = rvx * nx + rvy * ny;
      if (vn >= 0) continue;
      const imp = -(1 + RESTITUTION) * vn / 2;
      a.vx -= imp * nx; a.vy -= imp * ny;
      b.vx += imp * nx; b.vy += imp * ny;
      // A struck stone picks up a whisper of the striker's rotation.
      b.spin += a.spin * 0.25; a.spin *= 0.7;
      events.push({ type: 'hit', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: Math.abs(vn) });
    }
  }
}

export function allStopped(stones) {
  return stones.every(st => st.out || Math.hypot(st.vx, st.vy) === 0);
}

// Hog-line rule: a delivered stone that stops short of the far hog line
// without touching another stone is removed.
export function applyHogRule(stones, delivered, touched) {
  if (delivered && !delivered.out && !touched && delivered.x + SHEET.stoneR < SHEET.hogX) {
    delivered.out = true;
    return true;
  }
  return false;
}

// Score an end: only the team with the stone closest to the button scores,
// one point per stone closer than the opponent's best.
export function scoreEnd(stones) {
  const live = stones.filter(st => !st.out)
    .map(st => ({ team: st.team, d: Math.hypot(st.x - SHEET.houseX, st.y - SHEET.houseY) }))
    .filter(s => s.d <= SHEET.houseR + SHEET.stoneR)
    .sort((a, b) => a.d - b.d);
  if (live.length === 0) return { team: null, points: 0, counting: [] };
  const winner = live[0].team;
  let points = 0;
  for (const s of live) { if (s.team === winner) points++; else break; }
  return { team: winner, points, counting: live.slice(0, points) };
}

// Speed needed for a stone to travel `dist` pixels and stop there (no sweep).
export function speedForDistance(dist) {
  return Math.sqrt(2 * FRICTION * Math.max(0, dist));
}

// Where a stone sliding at `speed` would come to rest, in travel distance.
export function restDistance(speed, sweeping = false) {
  const dec = sweeping ? SWEEP_FRICTION : FRICTION;
  return speed * speed / (2 * dec);
}
