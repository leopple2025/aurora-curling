// Aurora Curling — game flow. You skip EMBER against the CPU's FROST over
// 4 ends, 8 stones each per end, alternating deliveries, hammer last.
// Aim with the mouse, set curl with A/D, charge weight with SPACE (or hold
// the mouse), then sweep (hold mouse or S) to carry the stone farther and
// straighter. Frost plans each shot by simulation, telegraphs it while it
// reads the house, and sweeps its own stones when they look light.
// The free-guard-zone rule applies: for the first five stones of an end, a
// guard in front of the house cannot be removed.

import {
  SHEET, CENTRE_Y, makeStone, stepPhysics, allStopped,
  applyHogRule, scoreEnd, speedForDistance, restDistance,
} from './physics.js';
import { planShot, SHOT_LABEL } from './ai.js';
import { drawScene, TEAM } from './render.js';
import {
  initAudio, setBeds, click, chime, thud, whoosh, buzz, setCharge,
  setMuted, isMuted,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

const STONES_PER_END = 8, TOTAL_ENDS = 4;
// Weight is charged on a curve so the interesting weights (guard, button,
// takeout) spread across the meter instead of bunching at the bottom.
const MIN_SPEED = 168, MAX_SPEED = 478, POWER_CURVE = 1.35;
const speedForPower = p => MIN_SPEED + (MAX_SPEED - MIN_SPEED) * Math.pow(p, POWER_CURVE);
const powerForSpeed = s =>
  Math.pow(Math.max(0, Math.min(1, (s - MIN_SPEED) / (MAX_SPEED - MIN_SPEED))), 1 / POWER_CURVE);

const g = {
  state: 'title', stones: [], particles: [], rings: [],
  end: 1, totalEnds: TOTAL_ENDS, hammer: 'frost',
  score: { ember: 0, frost: 0 }, endScores: [],
  left: { ember: STONES_PER_END, frost: STONES_PER_END },
  turn: 'ember', sweeping: false, touched: false, deliveredCount: 0,
  aim: { ang: 0, spin: 0.5, power: 0, powerSpeed: 300, charging: 1, marks: null },
  message: '', hint: '', banner: null, shotInfo: null, countingIds: new Set(),
  paused: false, showHelp: false, aiTimer: 0, aiPlan: null, settleTimer: 0,
  difficulty: 'club', mode: 'match', challenge: null,
  cup: { stage: 0 }, tutorial: true,
  time: 0, shake: 0, snapshot: null, chargeSource: null,
};
g.aim.marks = {
  hog: powerForSpeed(speedForDistance(SHEET.hogX - SHEET.stoneR - SHEET.hackX)),
  guard: powerForSpeed(speedForDistance(SHEET.houseX - SHEET.houseR - SHEET.hackX)),
  button: powerForSpeed(speedForDistance(SHEET.houseX - SHEET.hackX)),
  takeout: powerForSpeed(speedForDistance(SHEET.houseX + SHEET.houseR - SHEET.hackX)),
};
g.aim.powerSpeed = speedForDistance(SHEET.houseX - SHEET.hackX);

const inFreeGuardZone = s =>
  !s.out && s.x > SHEET.hogX && s.x < SHEET.houseX &&
  Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY) > SHEET.houseR + SHEET.stoneR;

// Aurora Cup: a quick 2-end semifinal (you throw first, fair Club Frost by
// default), then a 3-end final against Champion Frost. Win to advance.
function resetMatch(stage = 0) {
  g.mode = 'match'; g.challenge = null;
  g.cup = { stage };
  g.totalEnds = stage === 0 ? 2 : 3;
  if (stage === 1) g.difficulty = 'champion';
  g.tutorial = stage === 0;
  g.score = { ember: 0, frost: 0 }; g.endScores = []; g.end = 1;
  g.hammer = 'frost'; // Ember delivers first — playing within a second.
  startEnd();
}
function nextCupMatch() {
  const won = g.score.ember > g.score.frost;
  if (won && g.cup.stage === 0) resetMatch(1);
  else if (won && g.cup.stage === 1) { g.difficulty = 'club'; resetMatch(0); }
  else resetMatch(g.cup.stage);
}

// ---------- trick-shot challenge: five set shots, 1000 points each ----------
const CHALLENGES = [
  {
    name: '1 · BUTTON DRAW',
    objective: 'Stop your stone inside the gold ring, dead on the button',
    target: { x: SHEET.houseX, y: SHEET.houseY, r: 46, label: '★ TARGET' },
    setup: () => [],
  },
  {
    name: '2 · AROUND THE GUARD',
    objective: 'Curl around the Frost guard — touch nothing — and finish in the house',
    target: { x: SHEET.houseX, y: SHEET.houseY, r: 62, label: '★ FINISH HERE' },
    setup: put => [put('frost', SHEET.hogX + 34, CENTRE_Y - 4, 0.7)],
  },
  {
    name: '3 · THE TAKEOUT',
    objective: 'Blast the marked Frost stone out of the house and stay in yourself',
    target: null,
    setup: put => [put('frost', SHEET.houseX, SHEET.houseY, 0.3)],
    marked: 1,
  },
  {
    name: '4 · THE FREEZE',
    objective: 'Freeze tight against the Frost stone — finish in the gold ring',
    target: { x: SHEET.houseX - 96, y: SHEET.houseY + 44, r: 42, label: '★ FREEZE HERE' },
    setup: put => [put('frost', SHEET.houseX - 58, SHEET.houseY + 44, 1.9)],
  },
  {
    name: '5 · DOUBLE TROUBLE',
    objective: 'Remove BOTH marked Frost stones from the house with one shot',
    target: null,
    setup: put => [
      put('frost', SHEET.houseX - 12, SHEET.houseY - 30, 0.5),
      put('frost', SHEET.houseX + 26, SHEET.houseY + 34, 2.2),
    ],
    marked: 2,
  },
];

function startChallenge() {
  g.mode = 'challenge'; g.tutorial = false;
  g.challenge = {
    level: 0, score: 0, results: [], targetIds: [],
    totalLevels: CHALLENGES.length,
    names: CHALLENGES.map(c => c.name.replace(/^\d+ · /, '')),
    def: CHALLENGES[0],
  };
  startChallengeLevel();
}

function startChallengeLevel() {
  const ch = g.challenge;
  ch.def = CHALLENGES[ch.level];
  g.stones = []; g.particles = []; g.rings = []; g.countingIds = new Set();
  const put = (team, x, y, angle) => {
    const st = makeStone(team, x, y); st.angle = angle; g.stones.push(st); return st;
  };
  const preset = ch.def.setup(put);
  ch.targetIds = preset.slice(0, ch.def.marked || 0).map(st => st.id);
  g.left = { ember: 1, frost: 0 };
  g.turn = 'ember'; g.deliveredCount = 0; g.aiPlan = null;
  g.state = 'aim';
  mouse = { ...mouse, x: SHEET.houseX, y: SHEET.houseY };
  g.aim.ang = 0; g.aim.power = 0;
  g.aim.powerSpeed = speedForDistance(SHEET.houseX - SHEET.hackX);
  g.message = '';
  g.hint = 'One stone · A/D curl · hold SPACE or mouse for weight · sweep to carry · T title';
  banner(ch.def.name, ch.def.objective, '#ffc947', 2.0);
  updateShotInfo();
}

// Score the shot that just settled, 0-1000, then move on.
function evaluateChallenge(delivered) {
  const ch = g.challenge, def = ch.def;
  const dHouse = st => Math.hypot(st.x - SHEET.houseX, st.y - SHEET.houseY);
  const inHouse = st => !st.out && dHouse(st) <= SHEET.houseR + SHEET.stoneR;
  let pts = 0, verdict = '';
  if (ch.level === 0 || ch.level === 3) {
    const d = delivered.out ? 999
      : Math.hypot(delivered.x - def.target.x, delivered.y - def.target.y);
    pts = Math.max(0, Math.round(1000 - d * 8));
    verdict = d <= 20 ? 'Dead on it! 🎯' : d <= def.target.r ? 'Inside the ring!'
      : d <= 110 ? 'Close — a touch heavy or light' : 'Nowhere near — read the weight';
  } else if (ch.level === 1) {
    const d = delivered.out ? 999 : dHouse(delivered);
    pts = Math.max(0, Math.round(700 - d * 4)) + (!g.touched && inHouse(delivered) ? 300 : 0);
    verdict = !g.touched && d <= 46 ? 'Threaded it clean! 🧵'
      : inHouse(delivered) ? 'In the house' : 'The guard wins this time';
  } else if (ch.level === 2 || ch.level === 4) {
    const marked = ch.targetIds.map(id => g.stones.find(st => st.id === id));
    const removed = marked.filter(st => !inHouse(st)).length;
    const each = ch.level === 2 ? 600 : 400;
    pts = removed * each + (inHouse(delivered) ? (ch.level === 2 ? 400 : 200) : 0);
    verdict = removed === marked.length && inHouse(delivered) ? 'Textbook! 💥'
      : removed === marked.length ? 'Cleared — but you rolled out'
      : removed > 0 ? 'One down…' : 'Still standing — hit it harder';
  }
  pts = Math.min(1000, pts);
  ch.results[ch.level] = pts;
  ch.score += pts;
  if (pts >= 700) { chime(); confetti(SHEET.houseX, SHEET.houseY, 60); }
  banner(`${pts} PTS`, verdict, pts >= 700 ? '#ffc947' : '#9fd8f2', 2.6);
  g.message = `${def.name} — ${pts} points`;
  g.hint = '';
  g.state = 'challengePause'; g.settleTimer = 2.7;
  updateShotInfo();
}

function afterChallengePause() {
  const ch = g.challenge;
  if (ch.level + 1 >= ch.totalLevels) {
    g.state = 'challengeEnd';
    g.message = ''; g.hint = '';
    chime([523, 659, 784, 1046, 1318]);
    confetti(640, 320, 140);
  } else {
    ch.level++;
    startChallengeLevel();
  }
}

function startEnd() {
  g.stones = []; g.particles = []; g.rings = []; g.countingIds = new Set();
  g.left = { ember: STONES_PER_END, frost: STONES_PER_END };
  g.deliveredCount = 0;
  g.turn = g.hammer === 'ember' ? 'frost' : 'ember';
  banner(`END ${g.end}`, `${TEAM[g.hammer].name} has the hammer 🔨`, TEAM[g.hammer].main, 1.0);
  nextTurn();
}

function banner(title, sub, color, dur = 1.7) {
  g.banner = { title, sub, color, t: 0, dur };
}

function nextTurn() {
  updateShotInfo();
  g.aiPlan = null;
  if (g.left.ember === 0 && g.left.frost === 0) { endOfEnd(); return; }
  const lastStone = g.left.ember + g.left.frost === 1;
  if (g.turn === 'ember') {
    g.state = 'aim';
    mouse = { ...mouse, x: SHEET.houseX, y: SHEET.houseY };
    g.aim.ang = Math.atan2(SHEET.houseY - CENTRE_Y, SHEET.houseX - SHEET.hackX);
    g.aim.power = 0;
    g.aim.powerSpeed = speedForDistance(SHEET.houseX - SHEET.hackX);
    g.message = lastStone ? 'Last stone of the end — make it count, Ember!'
      : 'Your delivery, Ember — aim with the mouse';
    g.hint = 'A/D curl · hold SPACE or mouse for weight · sweep with mouse/S while it slides';
  } else {
    g.state = 'aiWait'; g.aiTimer = 0.85;
    const skill = { casual: 0.72, club: 0.85, champion: 0.995 }[g.difficulty];
    g.aiPlan = planShot(g.stones, 'frost', g.left.frost, skill, {
      end: g.end, totalEnds: g.totalEnds,
      scoreDiff: g.score.frost - g.score.ember,
      deliveredCount: g.deliveredCount, oppLeft: g.left.ember,
    });
    g.message = lastStone ? 'Frost with the last stone…' : 'Frost is reading the house…';
    g.hint = '';
  }
}

function deliver(team, vx, vy, spin) {
  // Snapshot for the free-guard-zone rule before anything moves.
  g.snapshot = g.stones.filter(s => !s.out)
    .map(s => ({ stone: s, x: s.x, y: s.y, protected: s.team !== team && inFreeGuardZone(s) }));
  const st = makeStone(team, SHEET.hackX, CENTRE_Y);
  st.vx = vx; st.vy = vy; st.spin = spin; st.moving = true;
  g.stones.push(st);
  g.stones.delivered = st;
  g.left[team]--;
  g.deliveredCount++;
  g.touched = false;
  g.state = 'sliding';
  g.message = g.mode === 'challenge' ? 'Away she goes — sweep to carry it!'
    : team === 'ember' ? 'Away she goes — sweep to carry it!' : g.message;
  g.hint = team === 'ember' ? 'Hold mouse or S to sweep 🧹' : '';
  thud(); whoosh(); setCharge(null);
  burst(SHEET.hackX + 16, CENTRE_Y, 10, ['#ffffff', '#bdefff']);
  updateShotInfo();
}

// If a protected guard was removed in the first five stones, the delivered
// stone comes off and every displaced stone goes back where it was.
function applyFreeGuardRule(delivered) {
  if (g.deliveredCount > 5 || !g.snapshot) return false;
  const violated = g.snapshot.some(s => s.protected && s.stone.out);
  if (!violated) return false;
  for (const s of g.snapshot) {
    s.stone.x = s.x; s.stone.y = s.y;
    s.stone.vx = s.stone.vy = 0; s.stone.out = false; s.stone.moving = false;
  }
  delivered.out = true;
  return true;
}

function updateShotInfo() {
  if (g.mode === 'challenge') { g.shotInfo = null; g.countingIds = new Set(); return; }
  const live = g.stones.filter(s => !s.out);
  const d = s => Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY);
  const inHouse = live.filter(s => d(s) <= SHEET.houseR + SHEET.stoneR);
  if (inHouse.length === 0) {
    g.shotInfo = { team: 'ember', text: '🏠 house is empty' };
    g.countingIds = new Set();
    return;
  }
  const shot = scoreEnd(g.stones);
  g.shotInfo = {
    team: shot.team,
    text: `★ ${TEAM[shot.team].name} counting ${shot.points}`,
  };
  g.countingIds = new Set(
    live.filter(s => s.team === shot.team && d(s) <= SHEET.houseR + SHEET.stoneR)
      .sort((a, b) => d(a) - d(b)).slice(0, shot.points).map(s => s.id));
}

function endOfEnd() {
  const shot = scoreEnd(g.stones);
  g.endScores.push({ team: shot.team, points: shot.points });
  if (shot.team) {
    g.score[shot.team] += shot.points;
    g.hammer = shot.team === 'ember' ? 'frost' : 'ember';
    banner(`${TEAM[shot.team].name} +${shot.points}`,
      shot.points >= 3 ? 'A big end! 🎉' : `End ${g.end} to ${TEAM[shot.team].name}`,
      TEAM[shot.team].main, 2.4);
    if (shot.team === 'ember') { chime(); confetti(SHEET.houseX, SHEET.houseY, 70); }
    else chime([440, 554, 659]);
  } else {
    banner('BLANK END', 'Nobody scores — hammer stays put', '#9fd8f2', 2.2);
  }
  g.state = 'endPause'; g.settleTimer = 2.2;
  g.message = `Score — EMBER ${g.score.ember} : ${g.score.frost} FROST`;
  g.hint = '';
  updateShotInfo();
}

function afterEndPause() {
  if (g.end >= g.totalEnds) {
    g.state = 'matchEnd';
    g.message = ''; g.hint = '';
    if (g.score.ember > g.score.frost) chime([523, 659, 784, 1046, 1318]);
    confetti(620, 330, 130);
  } else {
    g.end++;
    startEnd();
  }
}

function burst(x, y, n, colors = ['#ffffff', '#ffd94d', '#bdefff']) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 190;
    g.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
      r: 1.6 + Math.random() * 2.8, life: 0.5 + Math.random() * 0.7, maxLife: 1.1,
      color: colors[i % colors.length], shape: 'streak',
    });
  }
}

function confetti(x, y, n) {
  const colors = ['#ff7a3c', '#35c4e8', '#ffd94d', '#7ee787', '#ffffff', '#c792ff'];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 70 + Math.random() * 300;
    g.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 130,
      r: 3 + Math.random() * 3.6, life: 1.5 + Math.random() * 1.1, maxLife: 2.4,
      color: colors[i % colors.length], shape: 'confetti',
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 11,
    });
  }
}

function iceSpray(st) {
  const sp = Math.hypot(st.vx, st.vy); if (sp < 40) return;
  const ux = st.vx / sp, uy = st.vy / sp;
  for (const side of [-1, 1]) {
    g.particles.push({
      x: st.x + ux * 42 - uy * side * 30, y: st.y + uy * 42 + ux * side * 30,
      vx: ux * 60 - uy * side * (50 + Math.random() * 80),
      vy: uy * 60 + ux * side * (50 + Math.random() * 80) - 26,
      r: 1.3 + Math.random() * 2, life: 0.34 + Math.random() * 0.3, maxLife: 0.6,
      color: '#ffffff', shape: 'circle',
    });
  }
}

// ---------- input ----------
const keys = new Set();
let mouse = { x: 900, y: CENTRE_Y, down: false };

function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * 1280 / r.width, y: (e.clientY - r.top) * 720 / r.height };
}

function startCharge(source) {
  if (g.state !== 'aim') return;
  g.state = 'power'; g.aim.power = 0; g.aim.charging = 1;
  g.chargeSource = source;
}
function releaseCharge(source) {
  if (g.state !== 'power' || g.chargeSource !== source) return;
  g.chargeSource = null;
  const speed = speedForPower(g.aim.power);
  deliver('ember', Math.cos(g.aim.ang) * speed, Math.sin(g.aim.ang) * speed, g.aim.spin);
}

canvas.addEventListener('pointermove', e => { mouse = { ...mouse, ...toGame(e) }; });
canvas.addEventListener('pointerdown', e => {
  initAudio(); mouse.down = true; mouse = { ...mouse, ...toGame(e) };
  try { canvas.setPointerCapture?.(e.pointerId); } catch { /* synthetic pointer */ }
  if (g.state === 'title') {
    const p = toGame(e);
    const zones = [['casual', 88], ['club', 224], ['champion', 360]];
    if (p.y > 660 && p.y < 702) {
      for (const [name, x] of zones) {
        if (p.x > x && p.x < x + 128) { g.difficulty = name; click(90, p.x); return; }
      }
    }
    if (p.x > 88 && p.x < 480 && p.y > 556 && p.y < 618) { startChallenge(); return; }
    resetMatch(0); return;
  }
  if (g.state === 'matchEnd') { nextCupMatch(); return; }
  if (g.state === 'challengeEnd') { startChallenge(); return; }
  if (g.state === 'challengePause') { afterChallengePause(); return; }
  startCharge('mouse');
});
window.addEventListener('pointerup', () => {
  mouse.down = false;
  releaseCharge('mouse');
});
window.addEventListener('keydown', e => {
  initAudio();
  if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Enter' && g.state === 'title') resetMatch(0);
  if (e.code === 'Enter' && g.state === 'matchEnd') nextCupMatch();
  if (e.code === 'Space' && g.state === 'title') { resetMatch(0); return; }
  if (e.code === 'Enter' && g.state === 'challengeEnd') startChallenge();
  if (e.code === 'Enter' && g.state === 'challengePause') afterChallengePause();
  if (e.code === 'KeyC' && (g.state === 'title' || g.state === 'matchEnd' || g.state === 'challengeEnd')) startChallenge();
  if (e.code === 'KeyM' && g.state === 'challengeEnd') resetMatch(0);
  if (e.code === 'KeyT' && g.state !== 'title') {
    g.state = 'title'; g.mode = 'match'; g.challenge = null;
    g.stones = []; g.banner = null; g.message = ''; g.hint = '';
  }
  if (e.code === 'KeyM' && g.state !== 'challengeEnd') { setMuted(!isMuted()); g.hint = isMuted() ? 'muted 🔇' : 'sound on 🔊'; }
  if (e.code === 'KeyP' && g.state !== 'title') g.paused = !g.paused;
  if (e.code === 'KeyH') g.showHelp = !g.showHelp;
  if (e.code === 'KeyR' && g.state !== 'title') {
    if (g.mode === 'challenge') startChallenge(); else resetMatch(g.cup.stage);
  }
  if (e.code === 'Digit1') g.difficulty = 'casual';
  if (e.code === 'Digit2') g.difficulty = 'club';
  if (e.code === 'Digit3') g.difficulty = 'champion';
  if (e.code === 'Space') startCharge('space');
});
window.addEventListener('keyup', e => {
  keys.delete(e.code);
  if (e.code === 'Space') releaseCharge('space');
});

function fitCanvas() {
  const s = Math.min(innerWidth / 1280, innerHeight / 720);
  canvas.style.width = `${Math.floor(1280 * s)}px`;
  canvas.style.height = `${Math.floor(720 * s)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// ---------- deterministic screenshot scenes (?shot=title|aim|sweep|end) ----------
function seedScene(name) {
  const put = (team, x, y, angle) => {
    const st = makeStone(team, x, y); st.angle = angle; g.stones.push(st); return st;
  };
  g.score = { ember: 2, frost: 1 }; g.end = 2; g.totalEnds = 2; g.hammer = 'ember';
  g.cup = { stage: 0 }; g.difficulty = 'club'; g.tutorial = false;
  g.endScores = [{ team: 'ember', points: 2 }];
  g.time = 2.35;
  if (name === 'title') {
    g.state = 'title'; g.score = { ember: 0, frost: 0 }; g.end = 1; g.endScores = [];
    g.left = { ember: 8, frost: 8 }; g.tutorial = true;
  } else if (name === 'aim') {
    put('frost', SHEET.houseX - 26, SHEET.houseY - 40, 0.4);
    put('ember', SHEET.houseX + 34, SHEET.houseY + 16, 1.4);
    put('ember', SHEET.houseX - 72, SHEET.houseY + 68, 2.4);
    put('frost', SHEET.houseX + 78, SHEET.houseY - 64, 0.1);
    put('frost', SHEET.hogX + 34, CENTRE_Y - 30, 1.9);   // guard to curl around
    put('ember', SHEET.hogX - 52, CENTRE_Y + 84, 0.6);   // corner guard
    put('frost', SHEET.houseX - 118, SHEET.houseY + 96, 2.9);
    g.left = { ember: 6, frost: 6 };
    g.deliveredCount = 4; g.tutorial = true;
    g.state = 'power'; g.aim.ang = -0.032; g.aim.spin = 0.72;
    g.aim.power = g.aim.marks.button + 0.015;
    g.aim.powerSpeed = speedForPower(g.aim.power);
    g.message = 'Your delivery, Ember — aim with the mouse';
    g.hint = 'A/D curl · hold SPACE for weight · sweep with mouse/S while it slides';
  } else if (name === 'play' || name === 'sweep') {
    put('frost', SHEET.houseX - 26, SHEET.houseY - 40, 0.4);
    put('ember', SHEET.houseX + 34, SHEET.houseY + 16, 1.4);
    put('ember', SHEET.houseX - 72, SHEET.houseY + 68, 2.4);
    put('frost', SHEET.houseX + 78, SHEET.houseY - 64, 0.1);
    put('frost', SHEET.hogX + 34, CENTRE_Y - 30, 1.9);   // guard
    const live = put('ember', 742, CENTRE_Y + 26, 0.8);
    live.vx = 205; live.vy = -16; live.spin = 0.7; live.moving = true;
    for (let i = 0; i < 19; i++) {
      live.trail.push({
        x: 742 - i * 20, y: CENTRE_Y + 26 + Math.sin(i * 0.2) * 8 - i * 0.55,
        swept: i < 24,
      });
    }
    live.trail.reverse();
    g.stones.delivered = live;
    g.left = { ember: 4, frost: 5 };
    g.deliveredCount = 7;
    g.state = 'sliding'; g.sweeping = name === 'sweep';
    g.message = 'Away she goes — sweep to carry it!';
    g.hint = 'Hold mouse or S to sweep 🧹';
    // Frozen ice spray around the brushes.
    for (let i = 0; i < 26; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      g.particles.push({
        x: 782 + (i * 37) % 46 - 12, y: CENTRE_Y + 26 + side * (34 + (i * 23) % 26),
        vx: 30, vy: side * 60, r: 1.4 + (i % 3) * 0.8,
        life: 0.5, maxLife: 0.6, color: '#9fd8f2', shape: 'circle',
      });
    }
  } else if (name === 'challenge') {
    // Level 5 mid-flight: the takeout stone sweeping toward the double.
    g.mode = 'challenge';
    const a = put('frost', SHEET.houseX - 12, SHEET.houseY - 30, 0.5);
    const b = put('frost', SHEET.houseX + 26, SHEET.houseY + 34, 2.2);
    put('ember', SHEET.houseX - 84, SHEET.houseY + 78, 1.4);
    const live = put('ember', 812, CENTRE_Y - 12, 0.8);
    live.vx = 252; live.vy = -6; live.spin = 0.55; live.moving = true;
    for (let i = 0; i < 19; i++) {
      live.trail.push({
        x: 812 - i * 20, y: CENTRE_Y - 12 + Math.sin(i * 0.18) * 7 - i * 0.4,
        swept: i < 24,
      });
    }
    live.trail.reverse();
    g.stones.delivered = live;
    g.challenge = {
      level: 4, score: 3210, results: [920, 840, 760, 690],
      targetIds: [a.id, b.id], totalLevels: CHALLENGES.length,
      names: CHALLENGES.map(c => c.name.replace(/^\d+ · /, '')),
      def: CHALLENGES[4],
    };
    g.left = { ember: 0, frost: 0 };
    g.state = 'sliding'; g.sweeping = true;
    g.message = 'Away she goes — sweep to carry it!';
    g.hint = 'Hold mouse or S to sweep 🧹';
    for (let i = 0; i < 30; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      g.particles.push({
        x: 852 + (i * 37) % 50 - 12, y: CENTRE_Y - 12 + side * (34 + (i * 23) % 26),
        vx: 30, vy: side * 60, r: 1.4 + (i % 3) * 0.8,
        life: 0.5, maxLife: 0.6, color: '#cfeffb', shape: 'circle',
      });
    }
  } else if (name === 'end') {
    put('ember', SHEET.houseX + 10, SHEET.houseY - 14, 0.6);
    put('ember', SHEET.houseX - 46, SHEET.houseY + 36, 1.8);
    put('ember', SHEET.houseX + 66, SHEET.houseY + 52, 2.6);
    put('frost', SHEET.houseX + 60, SHEET.houseY - 50, 0.2);
    put('frost', SHEET.houseX - 98, SHEET.houseY - 22, 2.8);
    put('frost', SHEET.houseX - 20, SHEET.houseY + 92, 1.5);
    put('ember', SHEET.hogX + 36, CENTRE_Y + 34, 1.1);
    g.left = { ember: 0, frost: 0 };
    g.deliveredCount = 16;
    g.state = 'endPause';
    g.score = { ember: 5, frost: 2 };
    g.hammer = 'frost';
    g.endScores = [
      { team: 'ember', points: 3 }, { team: 'ember', points: 2 },
    ];
    g.message = 'SEMIFINAL WON — next: the FINAL vs CHAMPION Frost 👑';
    banner('SEMIFINAL WON! 🏆', 'EMBER 5 : 2 FROST · ENTER for the FINAL', TEAM.ember.main, 99);
    g.banner.t = 0.6;
    // Frozen confetti over the house.
    const colors = ['#ff7a3c', '#35c4e8', '#ffd94d', '#7ee787', '#ffffff'];
    for (let i = 0; i < 64; i++) {
      g.particles.push({
        x: SHEET.houseX - 150 + (i * 53) % 310, y: SHEET.houseY - 150 + (i * 71) % 260,
        vx: 0, vy: 40, r: 3 + (i % 4), life: 1.6, maxLife: 2,
        color: colors[i % colors.length], shape: 'confetti', rot: i * 0.7, vr: 0,
      });
    }
  }
  updateShotInfo();
}

// Frost sweeps its own stone when it is clearly going to finish light.
function frostShouldSweep(st) {
  if (!g.aiPlan || g.aiPlan.kind === 'takeout') return false;
  const sp = Math.hypot(st.vx, st.vy);
  if (sp < 55 || sp > 230 || st.x > g.aiPlan.tx - 18) return false;
  const restX = st.x + restDistance(sp) * (st.vx / sp);
  const margin = g.difficulty === 'champion' ? 7 : 22;
  return restX < g.aiPlan.tx - margin;
}

// ---------- main loop ----------
let last = performance.now();
let accumulator = 0;
const STEP = 1 / 120;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (g.paused) { drawScene(ctx, g, g.time); drawPaused(); return; }
  if (SHOT) { drawScene(ctx, g, g.time); return; }
  g.time += dt;
  const t = g.time;
  if (g.banner) { g.banner.t += dt; if (g.banner.t > g.banner.dur) g.banner = null; }
  g.shake = Math.max(0, g.shake - dt * 26);

  for (const p of g.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += (p.shape === 'confetti' ? 150 : 190) * dt;
    if (p.shape === 'confetti') { p.vx *= (1 - dt * 0.7); p.rot += (p.vr || 0) * dt; }
    p.life -= dt;
  }
  g.particles = g.particles.filter(p => p.life > 0);
  for (const ring of g.rings) { ring.r += ring.vr * dt; ring.life -= dt; }
  g.rings = g.rings.filter(r => r.life > 0);
  // Brush trails melt away once a stone has come to rest.
  g.trailTimer = (g.trailTimer || 0) + dt;
  if (g.trailTimer > 0.045) {
    g.trailTimer = 0;
    for (const st of g.stones) {
      if (!st.moving && st.trail.length) st.trail.shift();
    }
  }

  if (g.state === 'aim' || g.state === 'power') {
    const dx = mouse.x - SHEET.hackX, dy = mouse.y - CENTRE_Y;
    if (dx > 30) g.aim.ang = Math.max(-0.32, Math.min(0.32, Math.atan2(dy, dx)));
    if (keys.has('KeyA') || keys.has('ArrowLeft')) g.aim.spin = Math.max(-1, g.aim.spin - dt * 1.7);
    if (keys.has('KeyD') || keys.has('ArrowRight')) g.aim.spin = Math.min(1, g.aim.spin + dt * 1.7);
    if (g.state === 'power') {
      g.aim.power += g.aim.charging * dt * 0.78;
      if (g.aim.power >= 1) { g.aim.power = 1; g.aim.charging = -1; }
      if (g.aim.power <= 0) { g.aim.power = 0; g.aim.charging = 1; }
      g.aim.powerSpeed = speedForPower(g.aim.power);
      setCharge(g.aim.power);
    } else {
      g.aim.powerSpeed = speedForDistance(SHEET.houseX - SHEET.hackX);
    }
  } else if (g.state === 'aiWait') {
    g.aiTimer -= dt;
    if (g.aiTimer <= 0 && g.aiPlan) {
      const plan = g.aiPlan;
      g.message = SHOT_LABEL[plan.kind];
      deliver('frost', plan.vx, plan.vy, plan.spin);
    }
  } else if (g.state === 'sliding') {
    const delivered = g.stones.delivered;
    g.sweeping = !!delivered && !delivered.out && (
      (delivered.team === 'ember' && (mouse.down || keys.has('KeyS'))) ||
      (delivered.team === 'frost' && frostShouldSweep(delivered)));
    accumulator += dt;
    let guard = 0;
    while (accumulator >= STEP && guard++ < 8) {
      accumulator -= STEP;
      const events = [];
      stepPhysics(g.stones, STEP, g.sweeping, events);
      for (const ev of events) {
        if (ev.type === 'hit') {
          g.touched = true;
          click(ev.power, ev.x);
          burst(ev.x, ev.y, Math.min(16, 4 + ev.power / 18));
          g.rings.push({
            x: ev.x, y: ev.y, r: 8, vr: 150 + ev.power * 0.7,
            life: 0.42, maxLife: 0.42,
            color: ev.power > 150 ? '#ffd94d' : '#ffffff', width: ev.power > 150 ? 4 : 2.5,
          });
          if (ev.power > 130) g.shake = Math.min(7, ev.power / 42);
        }
        if (ev.type === 'out') g.message = 'Out of play!';
      }
      if (allStopped(g.stones)) { accumulator = 0; break; }
    }
    if (g.sweeping && delivered) iceSpray(delivered);
    const sp = delivered ? Math.hypot(delivered.vx, delivered.vy) : 0;
    setBeds(Math.min(1, sp / 360), g.sweeping ? 1 : 0);
    if (allStopped(g.stones)) {
      setBeds(0, 0); g.sweeping = false;
      if (delivered && delivered.team === 'ember') g.tutorial = false;
      if (g.mode === 'challenge') {
        evaluateChallenge(delivered);
      } else if (applyFreeGuardRule(delivered)) {
        buzz();
        g.message = 'Free guard zone — guard restored, stone removed 🛡️';
        banner('FREE GUARD ZONE', 'Guards are protected for five stones', '#ffd94d', 1.8);
      } else if (applyHogRule(g.stones, delivered, g.touched)) {
        buzz();
        g.message = 'Short of the hog line — stone removed ⚠️';
        banner('HOGGED!', 'It never crossed the hog line', '#ffd94d', 1.4);
      }
      if (g.mode !== 'challenge') {
        g.state = 'settle'; g.settleTimer = 0.55;
        updateShotInfo();
      }
    }
  } else if (g.state === 'settle') {
    g.settleTimer -= dt;
    if (g.settleTimer <= 0) {
      g.turn = g.turn === 'ember' ? 'frost' : 'ember';
      if (g.left[g.turn] === 0 && g.left[g.turn === 'ember' ? 'frost' : 'ember'] > 0) {
        g.turn = g.turn === 'ember' ? 'frost' : 'ember';
      }
      nextTurn();
    }
  } else if (g.state === 'challengePause') {
    g.settleTimer -= dt;
    if (g.settleTimer <= 0) afterChallengePause();
  } else if (g.state === 'endPause') {
    g.settleTimer -= dt;
    if (g.settleTimer <= 0) afterEndPause();
  }

  drawScene(ctx, g, t);
}

function drawPaused() {
  ctx.fillStyle = 'rgba(4,16,27,.55)'; ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#fff'; ctx.font = '900 54px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('⏸ PAUSED', 640, 372);
}

if (SHOT) seedScene(SHOT);
else { g.message = ''; g.hint = ''; g.left = { ember: 8, frost: 8 }; }
requestAnimationFrame(frame);
