// Aurora Curling — the Frost skip. It does not pick a shot by dice roll:
// it builds a menu of candidate deliveries (draws to several spots, centre
// and corner guards, freezes, hit-and-rolls, peels and takeouts at several
// weights), simulates every one on a clone of the sheet with the real
// physics, scores the position each would leave, and plays the best.
// Aiming is solved against the same physics, so the curl is allowed for
// properly; what keeps Frost human is execution error scaled by skill —
// a little heavy or light, a touch wide — never a systematic miss.
//
// At CHAMPION skill (>= 0.97) Frost is close to invincible: the menu
// roughly triples (both turns of curl, a draw grid, tap-backs, raises),
// the best few deliveries are locally refined over angle/weight/spin,
// and each finalist is judged after simulating the opponent's best
// reply — a one-ply lookahead. Execution error shrinks to a whisper.

import {
  SHEET, CENTRE_Y, FRICTION, makeStone, stepPhysics, allStopped,
  applyHogRule, scoreEnd, speedForDistance,
} from './physics.js';

const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
const distToButton = s => Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY);
const inHouse = s => distToButton(s) <= SHEET.houseR + SHEET.stoneR;
const inGuardZone = s =>
  s.x > SHEET.hogX - 6 && s.x < SHEET.houseX - SHEET.houseR + 26 &&
  Math.abs(s.y - SHEET.houseY) < 100 && !inHouse(s);

// Simulate one delivery on a cloned sheet. Returns the resulting stones.
function simulate(stones, team, vx, vy, spin) {
  const cl = stones.filter(s => !s.out).map(s => ({ ...s, trail: [], noTrail: true }));
  const st = makeStone(team, SHEET.hackX, CENTRE_Y);
  st.vx = vx; st.vy = vy; st.spin = spin; st.moving = true; st.noTrail = true;
  cl.push(st); cl.delivered = st;
  let touched = false;
  const events = [];
  for (let i = 0; i < 420 && !allStopped(cl); i++) {
    events.length = 0;
    stepPhysics(cl, 1 / 20, false, events);
    if (events.some(e => e.type === 'hit')) touched = true;
  }
  const hogged = applyHogRule(cl, st, touched);
  return { stones: cl, delivered: st, touched, hogged };
}

// Solve the delivery that brings a lone stone to (tx, ty) — or, with
// `extra` travel, through that point at takeout weight. Two correction
// passes against the real physics absorb the curl exactly.
function solveAim(tx, ty, extra, spin) {
  const travel = Math.hypot(tx - SHEET.hackX, ty - CENTRE_Y);
  let ang = Math.atan2(ty - CENTRE_Y, tx - SHEET.hackX);
  let speed = speedForDistance(travel + extra);
  for (let pass = 0; pass < 3; pass++) {
    const st = makeStone('frost', SHEET.hackX, CENTRE_Y);
    st.vx = Math.cos(ang) * speed; st.vy = Math.sin(ang) * speed;
    st.spin = spin; st.moving = true; st.noTrail = true;
    const solo = [st]; solo.delivered = st;
    let crossY = null;
    for (let i = 0; i < 420 && !allStopped(solo); i++) {
      const px = st.x, py = st.y;
      stepPhysics(solo, 1 / 20, false, []);
      if (crossY === null && px < tx && st.x >= tx && st.x > px) {
        crossY = py + (st.y - py) * (tx - px) / (st.x - px);
      }
    }
    const errY = (extra > 0 && crossY !== null ? crossY : st.y) - ty;
    ang -= errY / Math.max(320, travel);
    if (extra === 0) {
      const errX = st.x - tx;
      speed -= errX * FRICTION / Math.max(120, speed);
    }
    if (Math.abs(errY) < 1.5 && (extra > 0 || Math.abs(st.x - tx) < 2)) break;
  }
  return { vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, ang, speed };
}

// How good is this position for `team`? Counting stones dominate, then
// proximity, shot-stone control, and guards that actually protect something.
function evaluate(stones, team, stonesLeft, ctx) {
  const live = stones.filter(s => !s.out);
  const mine = live.filter(s => s.team === team).sort((a, b) => distToButton(a) - distToButton(b));
  const theirs = live.filter(s => s.team !== team).sort((a, b) => distToButton(a) - distToButton(b));
  const scored = scoreEnd(stones);
  const late = stonesLeft <= 2 ? 1.5 : stonesLeft <= 4 ? 0.7 : 0;
  const desperation = ctx && ctx.end >= ctx.totalEnds && ctx.scoreDiff < 0 ? 1.1 : 0;
  // Early in the end a counting stone is provisional — the other skip has
  // seven stones to remove it — so immediate points are discounted and
  // durable position (guards, buried stones) carries the decision.
  const phase = stonesLeft >= 7 ? 0.42 : stonesLeft >= 5 ? 0.62 : stonesLeft >= 3 ? 0.85 : 1;
  let v = 0;
  if (scored.team) {
    // With one stone left in the end the score is nearly final: price it so.
    const finality = stonesLeft <= 1 ? 3.4 : 0;
    v += (scored.team === team ? 1 : -1) * scored.points *
      (2.7 + late + desperation + finality) * phase;
  }
  const reach = SHEET.houseR + SHEET.stoneR + 46;
  for (const s of live) {
    const d = distToButton(s);
    if (d < reach) {
      const prox = Math.pow(Math.max(0, 1 - d / reach), 1.6) * 1.15;
      v += (s.team === team ? prox : -prox) * phase;
    }
  }
  // Shot stone and second shot are leverage for the rest of the end.
  if (mine[0] && inHouse(mine[0]) && (!theirs[0] || distToButton(mine[0]) < distToButton(theirs[0]))) v += 0.85 * phase;
  if (theirs[0] && inHouse(theirs[0]) && (!mine[0] || distToButton(theirs[0]) < distToButton(mine[0]))) v -= 0.85 * phase;
  // Guards: worth real points when they screen a counting stone, a little
  // as an early centre guard, nothing when they screen empty ice late.
  const guardValue = (g, shot) => {
    if (!inGuardZone(g)) return 0;
    if (shot && inHouse(shot) && Math.abs(g.y - shot.y) < 48 && g.x < shot.x) return 0.62;
    if (Math.abs(g.y - SHEET.houseY) < 34 && stonesLeft >= 4) return 0.3;
    if (Math.abs(g.y - SHEET.houseY) < 34) return 0.12;
    return 0.08;
  };
  for (const s of live) {
    if (s.team === team) v += guardValue(s, mine[0]);
    else v -= guardValue(s, theirs[0]);
  }
  return v;
}

export function planShot(stones, team, stonesLeft, skill = 0.85, ctx = null) {
  return planInternal(stones, team, stonesLeft, skill, ctx, 0);
}

function planInternal(stones, team, stonesLeft, skill, ctx, depth) {
  const champion = skill >= 0.97;
  const deep = champion && depth === 0;   // refinement + lookahead only at the root
  const live = stones.filter(s => !s.out);
  const mine = live.filter(s => s.team === team).sort((a, b) => distToButton(a) - distToButton(b));
  const theirs = live.filter(s => s.team !== team).sort((a, b) => distToButton(a) - distToButton(b));
  const myGuards = mine.filter(inGuardZone);
  const theirGuards = theirs.filter(inGuardZone);
  const { houseX: hx, houseY: hy } = SHEET;

  // Curl toward the target side, or around traffic: pick the turn whose
  // approach corridor is emptier when the target is near the centre line.
  const spinFor = ty => {
    if (Math.abs(ty - hy) > 26) return Math.sign(ty - hy) * 0.72;
    let above = 0, below = 0;
    for (const s of live) {
      if (s.x > SHEET.hogX - 40 && s.x < hx) (s.y < hy ? above++ : below++);
    }
    return (above <= below ? -1 : 1) * 0.72;
  };

  const now = scoreEnd(stones);
  const iCount = now.team === team ? now.points : 0;
  const theyCount = now.team && now.team !== team ? now.points : 0;
  const kindPrior = { draw: 0, guard: 0, freeze: 0, takeout: 0 };
  if (stonesLeft >= 7) { kindPrior.guard = 1.25; kindPrior.draw = -0.15; kindPrior.takeout = -1.3; }
  else if (stonesLeft >= 5) { kindPrior.guard = 0.8; kindPrior.takeout = -0.7; }
  else if (stonesLeft >= 3) { kindPrior.guard = 0.3; kindPrior.takeout = -0.28; }
  else { kindPrior.guard = -0.4; kindPrior.takeout = 0.05; }
  if (iCount >= 1) kindPrior.guard += 0.75;          // protect what we hold
  if (theyCount >= 2) { kindPrior.takeout += 0.6; kindPrior.freeze += 0.25; }
  if (theirs[0] && inHouse(theirs[0]) && distToButton(theirs[0]) < 32 && stonesLeft <= 4) {
    kindPrior.takeout += 0.35;                        // a buried shot stone late must go
  }
  const candidates = [];
  const add = (kind, tx, ty, extra = 0, prior = 0, spin = null) =>
    candidates.push({
      kind, tx, ty, extra, prior: prior + (kindPrior[kind] || 0),
      spin: spin === null ? spinFor(ty) : spin,
    });

  // Draws: button, front, back, both wings, and in behind our own guard.
  add('draw', hx, hy, 0, 0.05);
  add('draw', hx - 50, hy - 40); add('draw', hx - 50, hy + 40);
  add('draw', hx + 44, hy - 34); add('draw', hx + 44, hy + 34);
  add('draw', hx - 8, hy - 76); add('draw', hx - 8, hy + 76);
  for (const g of myGuards.slice(0, 2)) add('draw', Math.min(hx + 30, g.x + 96), g.y, 0, 0.18);
  // Guards: centre early, corners, and a screen for our shot stone.
  const early = stonesLeft >= 6;
  add('guard', SHEET.hogX + 34, hy, 0, early ? 0.34 : 0.05);
  add('guard', SHEET.hogX + 50, hy - 82, 0, early ? 0.16 : 0);
  add('guard', SHEET.hogX + 50, hy + 82, 0, early ? 0.16 : 0);
  if (mine[0] && inHouse(mine[0])) {
    add('guard', Math.max(SHEET.hogX + 28, mine[0].x - 158), mine[0].y, 0, 0.3);
  }
  // Freeze onto their shot stone.
  if (theirs[0] && inHouse(theirs[0])) {
    add('freeze', theirs[0].x - SHEET.stoneR * 2 - 3, theirs[0].y, 0, 0.45);
  }
  // Takeouts on their counting stones: firm, heavy, and hit-and-roll.
  const targets = theirs.filter(inHouse).slice(0, 2);
  targets.forEach((tgt, i) => {
    add('takeout', tgt.x, tgt.y, 130, i === 0 ? 0.12 : 0);
    add('takeout', tgt.x, tgt.y, 245, 0);
    add('takeout', tgt.x, tgt.y + (tgt.y > hy ? -17 : 17), 155, 0.06);
  });
  // Peel their guard when it screens their shot stone.
  if ((!ctx || ctx.deliveredCount >= 5) && theirGuards[0] && theirs[0] && inHouse(theirs[0]) &&
      Math.abs(theirGuards[0].y - theirs[0].y) < 52) {
    add('takeout', theirGuards[0].x, theirGuards[0].y, 210, 0.08);
  }

  if (champion) {
    // A denser draw grid, both turns of curl on the key spots — the
    // in-turn and out-turn routes around traffic are different shots.
    for (const dx of [-88, -62, -30, 0, 30, 62, 88]) {
      for (const dy of [-88, -58, -28, 0, 28, 58, 88]) {
        if (Math.hypot(dx, dy) > 104) continue;
        add('draw', hx + dx, hy + dy, 0, -0.04);
      }
    }
    for (const s of [-0.85, -0.45, 0.45, 0.85]) {
      add('draw', hx, hy, 0, 0.02, s);
      add('guard', SHEET.hogX + 42, hy, 0, 0.02, s);
      if (mine[0] && inHouse(mine[0])) {
        add('draw', Math.min(hx + 36, mine[0].x + 74), mine[0].y, 0, 0.06, s);
      }
    }
    // Guards at several depths and offsets, screens for second shot too.
    for (const gx of [SHEET.hogX + 24, SHEET.hogX + 66, SHEET.hogX + 108]) {
      for (const gy of [hy - 56, hy - 28, hy, hy + 28, hy + 56]) {
        add('guard', gx, gy, 0, -0.03);
      }
    }
    if (mine[1] && inHouse(mine[1])) {
      add('guard', Math.max(SHEET.hogX + 28, mine[1].x - 150), mine[1].y, 0, 0.12);
    }
    // Freeze on either side of their shot stone; tap it back gently;
    // takeouts at more weights and contact angles, on up to three stones.
    if (theirs[0] && inHouse(theirs[0])) {
      add('freeze', theirs[0].x - SHEET.stoneR * 2 - 3, theirs[0].y - 16, 0, 0.2);
      add('freeze', theirs[0].x - SHEET.stoneR * 2 - 3, theirs[0].y + 16, 0, 0.2);
      add('takeout', theirs[0].x, theirs[0].y, 48, 0.1);        // tap-back
      add('takeout', theirs[0].x, theirs[0].y, 78, 0.08);       // soft peel weight
    }
    theirs.filter(inHouse).slice(0, 3).forEach(tgt => {
      for (const extra of [95, 175, 300]) add('takeout', tgt.x, tgt.y, extra, 0.02);
      for (const off of [-26, -10, 10, 26]) {
        add('takeout', tgt.x, tgt.y + off, 150, 0.02);
      }
    });
    // Raise our own guard into the house; clear their guard outright
    // once the free-guard-zone protection has expired.
    for (const gStone of myGuards.slice(0, 2)) {
      add('takeout', gStone.x, gStone.y, 70, 0.05);
      add('takeout', gStone.x, gStone.y, 130, 0.03);
    }
    if ((!ctx || ctx.deliveredCount >= 5)) {
      for (const gStone of theirGuards.slice(0, 2)) {
        add('takeout', gStone.x, gStone.y, 160, 0.04);
        add('takeout', gStone.x, gStone.y, 260, 0.02);
      }
    }
    // Come around behind their guard and sit on the shot stone's line.
    for (const gStone of theirGuards.slice(0, 2)) {
      add('draw', Math.min(hx + 40, gStone.x + 120), gStone.y, 0, 0.08);
    }
  }

  // Protected free-guard-zone stones: removing one early forfeits the
  // delivery, so any line that does it is priced as the disaster it is.
  const protectedIds = new Set(
    (!ctx || ctx.deliveredCount < 5)
      ? live.filter(s => s.team !== team && inGuardZone(s)).map(s => s.id)
      : []);
  const scoreSim = (c, sim) => {
    let v = evaluate(sim.stones, team, stonesLeft, ctx) + c.prior;
    if (sim.hogged) v -= 1.4;
    if (sim.delivered.out && c.kind !== 'takeout') v -= 0.5;
    if (protectedIds.size &&
        sim.stones.some(s => protectedIds.has(s.id) && s.out)) v -= 4;
    return v;
  };

  const scored = [];
  for (const c of candidates) {
    const aim = solveAim(c.tx, c.ty, c.extra, c.spin);
    const sim = simulate(stones, team, aim.vx, aim.vy, c.spin);
    let v = scoreSim(c, sim);
    v += gauss() * 0.22 * Math.max(0, 1.6 - skill) * (deep ? 0.06 : 1);
    scored.push({ ...c, ...aim, value: v, simStones: sim.stones });
  }
  scored.sort((a, b) => b.value - a.value);
  let best = scored[0];

  if (deep) {
    // Local refinement: nudge angle, weight and spin around the best
    // few lines and keep whatever the real physics likes most. This is
    // where near-perfect last stones come from.
    const finalists = [];
    for (const base of scored.slice(0, 6)) {
      let champ = base;
      for (const dAng of [-0.005, -0.0025, 0.0025, 0.005]) {
        for (const fSpeed of [0.994, 1, 1.006]) {
          const ang = base.ang + dAng, speed = base.speed * fSpeed;
          const sim = simulate(stones, team,
            Math.cos(ang) * speed, Math.sin(ang) * speed, base.spin);
          const v = scoreSim(base, sim);
          if (v > champ.value) {
            champ = { ...base, ang, speed, value: v, simStones: sim.stones };
          }
        }
      }
      for (const dSpin of [-0.22, 0.22]) {
        const spin = Math.max(-1, Math.min(1, base.spin + dSpin));
        const aim = solveAim(base.tx, base.ty, base.extra, spin);
        const sim = simulate(stones, team, aim.vx, aim.vy, spin);
        const v = scoreSim(base, sim);
        if (v > champ.value) {
          champ = { ...base, ...aim, spin, value: v, simStones: sim.stones };
        }
      }
      finalists.push(champ);
    }
    // One-ply lookahead: judge each finalist by the position left after
    // the opponent's best reply, not by the position before it. A shot
    // that scores two but hands back three is a bad shot.
    const oppLeft = ctx && ctx.oppLeft !== undefined ? ctx.oppLeft : stonesLeft;
    if (oppLeft > 0) {
      const oppTeam = team === 'frost' ? 'ember' : 'frost';
      for (const f of finalists) {
        const reply = planInternal(f.simStones, oppTeam, oppLeft, 0.97,
          { ...(ctx || {}), deliveredCount: (ctx?.deliveredCount ?? 8) + 1 }, 1);
        const after = simulate(f.simStones, oppTeam, reply.vx, reply.vy, reply.spin);
        const replyValue = evaluate(after.stones, team, Math.max(0, stonesLeft - 1), ctx);
        f.value = f.value * 0.32 + replyValue * 0.95;
      }
      finalists.sort((a, b) => b.value - a.value);
    }
    best = finalists[0];
  }

  // Execution error: the plan is sound, the hand is human — except at
  // Champion, where the hand is a metronome.
  const err = 1 - skill;
  const speedErr = champion ? 0.0016 : 0.01 + err * 0.3;
  const angErr = champion ? 0.0007 : 0.003 + err * 0.11;
  const spinErr = champion ? 0.012 : 0.07;
  const speed = best.speed * (1 + gauss() * speedErr);
  const ang = best.ang + gauss() * angErr;
  const spin = Math.max(-1, Math.min(1, best.spin + gauss() * spinErr));
  return {
    kind: best.kind, tx: best.tx, ty: best.ty,
    vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, spin,
  };
}

export const SHOT_LABEL = {
  draw: 'Frost draws toward the button…',
  guard: 'Frost puts up a guard…',
  freeze: 'Frost freezes onto your stone…',
  takeout: 'Frost goes for the takeout!',
};
