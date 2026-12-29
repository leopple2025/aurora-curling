// Aurora Curling — game flow. You skip EMBER against the CPU's FROST over
// 4 ends, 8 stones each per end, alternating deliveries, hammer last.
// Aim with the mouse, set curl with A/D, charge weight with SPACE, then
// sweep (hold mouse or S) to carry the stone farther and straighter.

import { SHEET, CENTRE_Y, makeStone, stepPhysics, allStopped, applyHogRule, scoreEnd, speedForDistance } from './physics.js';
import { planShot, SHOT_LABEL } from './ai.js';
import { drawScene, TEAM } from './render.js';
import { initAudio, setBeds, click, chime, thud, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

const STONES_PER_END = 8, TOTAL_ENDS = 4;
const MIN_SPEED = 150, MAX_SPEED = 560;

const g = {
  state: 'title', stones: [], particles: [],
  end: 1, totalEnds: TOTAL_ENDS, hammer: 'frost',
  score: { ember: 0, frost: 0 }, endScores: [],
  left: { ember: STONES_PER_END, frost: STONES_PER_END },
  turn: 'ember', sweeping: false, touched: false,
  aim: { ang: 0, spin: 0.5, power: 0, powerSpeed: 330, drawPower: 0.6, charging: 1 },
  message: '', hint: '', banner: null, shotInfo: null, countingIds: new Set(),
  paused: false, showHelp: false, aiTimer: 0, settleTimer: 0, time: 0,
};
g.aim.drawPower = (speedForDistance(SHEET.houseX - SHEET.hackX) - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);

function resetMatch() {
  g.score = { ember: 0, frost: 0 }; g.endScores = []; g.end = 1;
  g.hammer = Math.random() < 0.5 ? 'ember' : 'frost';
  startEnd();
}

function startEnd() {
  g.stones = []; g.particles = []; g.countingIds = new Set();
  g.left = { ember: STONES_PER_END, frost: STONES_PER_END };
  // The hammer team throws last, so the other team leads off.
  g.turn = g.hammer === 'ember' ? 'frost' : 'ember';
  banner(`END ${g.end}`, `${TEAM[g.hammer].name} has the hammer 🔨`, TEAM[g.hammer].main);
  nextTurn();
}

function banner(title, sub, color, dur = 1.7) {
  g.banner = { title, sub, color, t: 0, dur };
}

function nextTurn() {
  updateShotInfo();
  if (g.left.ember === 0 && g.left.frost === 0) { endOfEnd(); return; }
  if (g.turn === 'ember') {
    g.state = 'aim';
    g.aim.ang = Math.atan2(SHEET.houseY - CENTRE_Y, SHEET.houseX - SHEET.hackX);
    g.aim.power = 0;
    g.message = 'Your delivery, Ember — aim with the mouse';
    g.hint = 'A/D curl · hold SPACE for weight · sweep with mouse/S while it slides';
  } else {
    g.state = 'aiWait'; g.aiTimer = 1.05;
    g.message = 'Frost is reading the house…';
    g.hint = '';
  }
}

function deliver(team, vx, vy, spin) {
  const st = makeStone(team, SHEET.hackX, CENTRE_Y);
  st.vx = vx; st.vy = vy; st.spin = spin; st.moving = true;
  g.stones.push(st);
  g.stones.delivered = st;
  g.left[team]--;
  g.touched = false;
  g.state = 'sliding';
  g.message = team === 'ember' ? 'Away she goes — sweep to carry it!' : g.message;
  g.hint = team === 'ember' ? 'Hold mouse or S to sweep 🧹' : '';
  thud();
  updateShotInfo();
}

function updateShotInfo() {
  const live = g.stones.filter(s => !s.out);
  const d = s => Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY);
  const inHouse = live.filter(s => d(s) <= SHEET.houseR + SHEET.stoneR).sort((a, b) => d(a) - d(b));
  if (inHouse.length === 0) { g.shotInfo = { team: 'ember', text: 'house is empty' }; g.countingIds = new Set(); return; }
  const shot = scoreEnd(g.stones);
  g.shotInfo = {
    team: shot.team,
    text: `shot stone: ${TEAM[shot.team].name} · counting ${shot.points}`,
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
    // The team that did not score takes the hammer next end.
    g.hammer = shot.team === 'ember' ? 'frost' : 'ember';
    banner(`${TEAM[shot.team].name} +${shot.points}`,
      shot.points >= 3 ? 'A big end! 🎉' : `End ${g.end} to ${TEAM[shot.team].name}`,
      TEAM[shot.team].main, 2.4);
    if (shot.team === 'ember') chime();
  } else {
    banner('BLANK END', 'Nobody scores — hammer stays put', '#9fd8f2', 2.2);
  }
  g.state = 'endPause'; g.settleTimer = 2.6;
  g.message = `Score — EMBER ${g.score.ember} : ${g.score.frost} FROST`;
  g.hint = '';
  updateShotInfo();
}

function afterEndPause() {
  if (g.end >= g.totalEnds) {
    g.state = 'matchEnd';
    g.message = ''; g.hint = '';
    if (g.score.ember > g.score.frost) chime([523, 659, 784, 1046]);
    burst(SHEET.houseX, SHEET.houseY, 90);
  } else {
    g.end++;
    startEnd();
  }
}

function burst(x, y, n) {
  const colors = ['#ff7a3c', '#35c4e8', '#ffd94d', '#7ee787', '#ffffff'];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, sp = 60 + Math.random() * 260;
    g.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70,
      r: 2 + Math.random() * 3.4, life: 1.4 + Math.random(), maxLife: 2.2,
      color: colors[i % colors.length],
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
canvas.addEventListener('mousemove', e => { mouse = { ...mouse, ...toGame(e) }; });
canvas.addEventListener('mousedown', e => {
  initAudio(); mouse.down = true; mouse = { ...mouse, ...toGame(e) };
  if (g.state === 'title' || g.state === 'matchEnd') { resetMatch(); return; }
});
window.addEventListener('mouseup', () => mouse.down = false);
window.addEventListener('keydown', e => {
  initAudio();
  if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Enter' && (g.state === 'title' || g.state === 'matchEnd')) resetMatch();
  if (e.code === 'KeyM') { setMuted(!isMuted()); g.hint = isMuted() ? 'muted 🔇' : 'sound on 🔊'; }
  if (e.code === 'KeyP' && g.state !== 'title') g.paused = !g.paused;
  if (e.code === 'KeyH') g.showHelp = !g.showHelp;
  if (e.code === 'KeyR' && g.state !== 'title') resetMatch();
  if (e.code === 'Space' && g.state === 'aim') {
    g.state = 'power'; g.aim.power = 0; g.aim.charging = 1;
  }
});
window.addEventListener('keyup', e => {
  keys.delete(e.code);
  if (e.code === 'Space' && g.state === 'power') {
    const speed = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * g.aim.power;
    deliver('ember', Math.cos(g.aim.ang) * speed, Math.sin(g.aim.ang) * speed, g.aim.spin);
  }
});

function fitCanvas() {
  const s = Math.min(innerWidth / 1280, innerHeight / 720);
  canvas.style.width = `${Math.floor(1280 * s)}px`;
  canvas.style.height = `${Math.floor(720 * s)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// ---------- deterministic screenshot scenes (?shot=title|play|sweep|end) ----------
function seedScene(name) {
  const put = (team, x, y, angle) => {
    const st = makeStone(team, x, y); st.angle = angle; g.stones.push(st); return st;
  };
  g.score = { ember: 3, frost: 2 }; g.end = 3; g.hammer = 'ember';
  g.endScores = [{ team: 'ember', points: 2 }, { team: 'frost', points: 2 }];
  if (name === 'title') {
    g.state = 'title'; g.score = { ember: 0, frost: 0 }; g.end = 1; g.endScores = [];
    put('frost', SHEET.houseX - 34, SHEET.houseY - 30, 0.4);
    put('ember', SHEET.houseX + 16, SHEET.houseY + 22, 1.2);
    put('ember', SHEET.houseX - 88, SHEET.houseY + 58, 2.1);
    put('frost', SHEET.hogX + 60, CENTRE_Y - 40, 0.9);
    g.left = { ember: 8, frost: 8 };
  } else if (name === 'aim') {
    put('frost', SHEET.houseX - 26, SHEET.houseY - 38, 0.4);
    put('ember', SHEET.houseX + 30, SHEET.houseY + 14, 1.4);
    put('frost', SHEET.hogX + 52, CENTRE_Y - 26, 1.9);
    g.left = { ember: 6, frost: 6 };
    g.state = 'power'; g.aim.ang = -0.035; g.aim.spin = 0.7; g.aim.power = 0.37;
    g.aim.powerSpeed = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * 0.37;
    g.message = 'Your delivery, Ember — aim with the mouse';
    g.hint = 'A/D curl · hold SPACE for weight · sweep with mouse/S while it slides';
  } else if (name === 'play' || name === 'sweep') {
    put('frost', SHEET.houseX - 26, SHEET.houseY - 38, 0.4);
    put('ember', SHEET.houseX + 30, SHEET.houseY + 14, 1.4);
    put('ember', SHEET.houseX - 70, SHEET.houseY + 66, 2.4);
    put('frost', SHEET.houseX + 74, SHEET.houseY - 62, 0.1);
    put('frost', SHEET.hogX + 52, CENTRE_Y - 26, 1.9);   // guard
    const live = put('ember', 700, CENTRE_Y + 18, 0.8);
    live.vx = 190; live.vy = -14; live.spin = 0.7; live.moving = true;
    for (let i = 0; i < 26; i++) {
      live.trail.push({ x: 700 - i * 21, y: CENTRE_Y + 18 + Math.sin(i * 0.22) * 9 - i * 0.4, swept: i < 17 });
    }
    live.trail.reverse();
    g.stones.delivered = live;
    g.left = { ember: 4, frost: 5 };
    g.state = 'sliding'; g.sweeping = name === 'sweep';
    g.message = 'Away she goes — sweep to carry it!';
    g.hint = 'Hold mouse or S to sweep 🧹';
  } else if (name === 'end') {
    put('ember', SHEET.houseX + 8, SHEET.houseY - 12, 0.6);
    put('ember', SHEET.houseX - 44, SHEET.houseY + 34, 1.8);
    put('frost', SHEET.houseX + 58, SHEET.houseY - 48, 0.2);
    put('frost', SHEET.houseX - 96, SHEET.houseY - 20, 2.8);
    put('ember', SHEET.hogX + 44, CENTRE_Y + 30, 1.1);
    g.left = { ember: 0, frost: 0 };
    g.state = 'endPause';
    g.message = 'Score — EMBER 5 : 2 FROST';
    banner('EMBER +2', 'End 3 to EMBER', TEAM.ember.main, 99);
  }
  updateShotInfo();
}

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.033, (now - last) / 1000); last = now;
  if (g.paused) { drawScene(ctx, g, g.time); return; }
  g.time += dt;
  const t = g.time;
  if (g.banner) { g.banner.t += dt; if (g.banner.t > g.banner.dur && !SHOT) g.banner = null; }

  // Particles always drift.
  for (const p of g.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; p.life -= dt;
  }
  g.particles = g.particles.filter(p => p.life > 0);

  if (!SHOT) {
    if (g.state === 'aim' || g.state === 'power') {
      const dx = mouse.x - SHEET.hackX, dy = mouse.y - CENTRE_Y;
      if (dx > 30) g.aim.ang = Math.max(-0.32, Math.min(0.32, Math.atan2(dy, dx)));
      if (keys.has('KeyA') || keys.has('ArrowLeft')) g.aim.spin = Math.max(-1, g.aim.spin - dt * 1.8);
      if (keys.has('KeyD') || keys.has('ArrowRight')) g.aim.spin = Math.min(1, g.aim.spin + dt * 1.8);
      if (g.state === 'power') {
        g.aim.power += g.aim.charging * dt * 0.85;
        if (g.aim.power >= 1) { g.aim.power = 1; g.aim.charging = -1; }
        if (g.aim.power <= 0) { g.aim.power = 0; g.aim.charging = 1; }
        g.aim.powerSpeed = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * g.aim.power;
      } else {
        g.aim.powerSpeed = speedForDistance(SHEET.houseX - SHEET.hackX);
      }
    } else if (g.state === 'aiWait') {
      g.aiTimer -= dt;
      if (g.aiTimer <= 0) {
        const plan = planShot(g.stones, 'frost', g.left.frost);
        g.message = SHOT_LABEL[plan.kind];
        deliver('frost', plan.vx, plan.vy, plan.spin);
      }
    } else if (g.state === 'sliding') {
      const delivered = g.stones.delivered;
      g.sweeping = delivered && delivered.team === 'ember' && (mouse.down || keys.has('KeyS'));
      const events = [];
      stepPhysics(g.stones, dt, g.sweeping, events);
      for (const ev of events) {
        if (ev.type === 'hit') {
          g.touched = true; click(ev.power);
          burst(ev.x, ev.y, Math.min(14, 3 + ev.power / 22));
        }
        if (ev.type === 'out') g.message = 'Out of play!';
      }
      const sp = delivered ? Math.hypot(delivered.vx, delivered.vy) : 0;
      setBeds(Math.min(1, sp / 380), g.sweeping ? 1 : 0);
      if (allStopped(g.stones)) {
        setBeds(0, 0); g.sweeping = false;
        if (applyHogRule(g.stones, delivered, g.touched)) {
          g.message = 'Short of the hog line — stone removed ⚠️';
          banner('HOGGED!', 'It never crossed the hog line', '#ffd94d', 1.4);
        }
        g.state = 'settle'; g.settleTimer = 0.85;
        updateShotInfo();
      }
    } else if (g.state === 'settle') {
      g.settleTimer -= dt;
      if (g.settleTimer <= 0) {
        g.turn = g.turn === 'ember' ? 'frost' : 'ember';
        // A team out of stones yields the rest of the end.
        if (g.left[g.turn] === 0 && g.left[g.turn === 'ember' ? 'frost' : 'ember'] > 0) {
          g.turn = g.turn === 'ember' ? 'frost' : 'ember';
        }
        nextTurn();
      }
    } else if (g.state === 'endPause') {
      g.settleTimer -= dt;
      if (g.settleTimer <= 0) afterEndPause();
    }
  } else if (g.state === 'sliding') {
    // Screenshot scene: keep the stone gliding and the brushes scrubbing.
    const st = g.stones.delivered;
    if (st) { st.x += Math.sin(t * 0.9) * 0.4; st.angle += dt * 0.8; }
  }

  drawScene(ctx, g, t);
  if (g.paused) {
    ctx.fillStyle = 'rgba(4,16,27,.55)'; ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = '#fff'; ctx.font = '900 54px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('⏸ PAUSED', 640, 372);
  }
}

if (SHOT) seedScene(SHOT);
else { g.message = ''; g.hint = ''; g.left = { ember: 8, frost: 8 }; }
requestAnimationFrame(frame);
