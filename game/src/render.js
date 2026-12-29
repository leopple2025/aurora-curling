// Aurora Curling — rendering. A floodlit sheet under a northern-lights sky,
// seen from above: pebbled ice, painted house, granite stones with coloured
// handles, brush trails where the sweepers have worked, and a full scoreboard.

import { SHEET, CENTRE_Y } from './physics.js';

export const TEAM = {
  ember: { name: 'EMBER', main: '#ff7a3c', dark: '#c24a12', light: '#ffc49b', glow: 'rgba(255,122,60,.55)' },
  frost: { name: 'FROST', main: '#35c4e8', dark: '#12708f', light: '#bdefff', glow: 'rgba(53,196,232,.55)' },
};

// Deterministic speckle so the ice looks the same every frame.
const speckles = [];
{
  let seed = 1234567;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 2600; i++) speckles.push({ x: rnd(), y: rnd(), r: 0.6 + rnd() * 1.5, a: 0.05 + rnd() * 0.13 });
}
const stars = [];
{
  let seed = 987654;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 130; i++) stars.push({ x: rnd() * 1280, y: rnd() * 110, r: rnd() * 1.4 + 0.3, p: rnd() * 6.28 });
}

export function drawScene(ctx, g, t) {
  drawSky(ctx, t);
  drawSheet(ctx, g, t);
  for (const st of g.stones) if (!st.out) drawTrail(ctx, st);
  drawAim(ctx, g, t);
  const sorted = [...g.stones].filter(s => !s.out).sort((a, b) => a.y - b.y);
  for (const st of sorted) drawStone(ctx, st, g);
  drawSweepers(ctx, g, t);
  drawParticles(ctx, g);
  drawHud(ctx, g, t);
  if (g.banner) drawBanner(ctx, g, t);
  if (g.state === 'title') drawTitle(ctx, g, t);
  if (g.state === 'matchEnd') drawMatchEnd(ctx, g, t);
  if (g.showHelp) drawHelp(ctx);
}

function drawSky(ctx, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, '#04101f'); grad.addColorStop(0.16, '#0a2438');
  grad.addColorStop(0.2, '#0d2c42'); grad.addColorStop(1, '#071a29');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);
  for (const s of stars) {
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(t * 0.7 + s.p));
    ctx.fillStyle = '#dff4ff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Aurora ribbons drifting over the rink roof line.
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= 1280; x += 16) {
      const y = 26 + band * 17 + Math.sin(x * 0.004 + t * 0.35 + band * 1.7) * 13
              + Math.sin(x * 0.011 - t * 0.22) * 5;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ['rgba(64,255,170,.20)', 'rgba(64,200,255,.16)', 'rgba(170,110,255,.13)'][band];
    ctx.lineWidth = 13 - band * 3; ctx.lineCap = 'round'; ctx.stroke();
  }
  // Distant pine silhouettes.
  ctx.fillStyle = '#06202f';
  for (let x = -10; x < 1290; x += 34) {
    const h = 26 + ((x * 7919) % 23);
    ctx.beginPath();
    ctx.moveTo(x, 122); ctx.lineTo(x + 11, 122 - h); ctx.lineTo(x + 22, 122); ctx.closePath(); ctx.fill();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function drawSheet(ctx, g, t) {
  const { x, y, w, h } = SHEET;
  // Boards and shadow.
  ctx.fillStyle = 'rgba(0,0,0,.45)'; roundRect(ctx, x - 14, y - 8, w + 28, h + 30, 20); ctx.fill();
  const board = ctx.createLinearGradient(0, y - 16, 0, y + h + 16);
  board.addColorStop(0, '#7a4a26'); board.addColorStop(0.5, '#96602f'); board.addColorStop(1, '#6b3f1f');
  ctx.fillStyle = board; roundRect(ctx, x - 16, y - 16, w + 32, h + 32, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,170,.35)'; ctx.lineWidth = 2; ctx.stroke();
  // Ice with a soft centre sheen.
  const ice = ctx.createLinearGradient(x, y, x + w, y + h);
  ice.addColorStop(0, '#dceef7'); ice.addColorStop(0.45, '#f2f9fd');
  ice.addColorStop(0.75, '#e3f1f9'); ice.addColorStop(1, '#cfe6f3');
  ctx.fillStyle = ice; roundRect(ctx, x, y, w, h, 8); ctx.fill();
  ctx.save(); roundRect(ctx, x, y, w, h, 8); ctx.clip();
  for (const s of speckles) {
    ctx.globalAlpha = s.a; ctx.fillStyle = '#8fb8cf';
    ctx.beginPath(); ctx.arc(x + s.x * w, y + s.y * h, s.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Floodlight pools.
  for (const lx of [240, 640, 1040]) {
    const pool = ctx.createRadialGradient(lx, CENTRE_Y, 30, lx, CENTRE_Y, 330);
    pool.addColorStop(0, 'rgba(255,255,255,.20)'); pool.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = pool; ctx.fillRect(x, y, w, h);
  }
  // Centre line and sidelines.
  ctx.strokeStyle = 'rgba(70,130,170,.35)'; ctx.lineWidth = 2;
  line(ctx, x, CENTRE_Y, x + w, CENTRE_Y);
  ctx.strokeStyle = 'rgba(70,130,170,.5)';
  line(ctx, x, y + 4, x + w, y + 4); line(ctx, x, y + h - 4, x + w, y + h - 4);
  drawHouse(ctx);
  // Hog lines and tee/back lines.
  ctx.fillStyle = 'rgba(214,48,49,.75)';
  ctx.fillRect(SHEET.hogX - 3, y + 6, 6, h - 12);
  ctx.fillRect(300, y + 6, 6, h - 12);
  ctx.fillStyle = 'rgba(40,90,140,.65)';
  ctx.fillRect(SHEET.houseX - 2, y + 6, 4, h - 12);
  ctx.fillRect(SHEET.backX - 2, y + 6, 4, h - 12);
  // Hack.
  ctx.fillStyle = '#33566e';
  roundRect(ctx, SHEET.hackX - 26, CENTRE_Y - 5, 34, 10, 4); ctx.fill();
  ctx.fillStyle = '#9fc6dc'; ctx.font = '600 13px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('HACK', SHEET.hackX - 8, CENTRE_Y + 34);
  ctx.fillText('HOG LINE', SHEET.hogX, y + 24);
  ctx.restore();
}

function line(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }

function drawHouse(ctx) {
  const { houseX: cx, houseY: cy, houseR: R } = SHEET;
  const rings = [
    [R, '#2f6fb4'], [R * 0.72, '#f4fafe'], [R * 0.46, '#d63031'], [R * 0.2, '#f4fafe'],
  ];
  for (const [r, col] of rings) {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.fillStyle = col; ctx.fill();
    ctx.strokeStyle = 'rgba(30,70,110,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 6.29); ctx.fillStyle = '#173a52'; ctx.fill();
}

function drawTrail(ctx, st) {
  if (st.trail.length < 2) return;
  for (let i = 1; i < st.trail.length; i++) {
    const a = st.trail[i - 1], b = st.trail[i];
    const fade = i / st.trail.length;
    // Swept ice shines: a bright brush trail; unswept travel is a faint track.
    ctx.strokeStyle = b.swept ? `rgba(255,255,255,${0.55 * fade})` : `rgba(120,165,195,${0.28 * fade})`;
    ctx.lineWidth = b.swept ? 26 : 15; ctx.lineCap = 'round';
    line(ctx, a.x, a.y, b.x, b.y);
  }
}

function drawStone(ctx, st, g) {
  const c = TEAM[st.team], r = SHEET.stoneR;
  const counting = g.countingIds && g.countingIds.has(st.id);
  ctx.save(); ctx.translate(st.x, st.y);
  ctx.fillStyle = 'rgba(20,50,75,.35)';
  ctx.beginPath(); ctx.ellipse(3, 6, r * 1.02, r * 0.82, 0, 0, 6.29); ctx.fill();
  if (counting) {
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.arc(0, 0, r + 6, 0, 6.29); ctx.stroke(); ctx.setLineDash([]);
  }
  const granite = ctx.createRadialGradient(-6, -7, 3, 0, 0, r + 2);
  granite.addColorStop(0, '#8d99a6'); granite.addColorStop(0.55, '#5b6773'); granite.addColorStop(1, '#39434d');
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.29); ctx.fillStyle = granite; ctx.fill();
  ctx.strokeStyle = 'rgba(15,25,35,.6)'; ctx.lineWidth = 1.5; ctx.stroke();
  // Running band highlight.
  ctx.beginPath(); ctx.arc(0, 0, r - 3.5, 0, 6.29);
  ctx.strokeStyle = 'rgba(230,242,250,.5)'; ctx.lineWidth = 2; ctx.stroke();
  // Coloured handle, rotated by the stone's spin.
  ctx.rotate(st.angle);
  ctx.fillStyle = c.dark; roundRect(ctx, -11, -4.5, 22, 9, 4.5); ctx.fill();
  const hg = ctx.createLinearGradient(0, -5, 0, 5);
  hg.addColorStop(0, c.light); hg.addColorStop(0.5, c.main); hg.addColorStop(1, c.dark);
  ctx.fillStyle = hg; roundRect(ctx, -11, -5.5, 22, 8, 4); ctx.fill();
  ctx.fillStyle = c.dark;
  ctx.beginPath(); ctx.arc(-8, 0, 3.4, 0, 6.29); ctx.arc(8, 0, 3.4, 0, 6.29); ctx.fill();
  ctx.restore();
}

// Two little sweepers with brushes flank the delivered stone while it slides.
function drawSweepers(ctx, g, t) {
  const st = g.stones.delivered;
  if (!st || st.out || !st.moving || g.state !== 'sliding') return;
  const sp = Math.hypot(st.vx, st.vy); if (sp < 30) return;
  const ux = st.vx / sp, uy = st.vy / sp;
  const c = TEAM[st.team];
  for (const side of [-1, 1]) {
    const bx = st.x + ux * 34 - uy * side * 26;
    const by = st.y + uy * 34 + ux * side * 26;
    const scrub = g.sweeping ? Math.sin(t * 26 + side * 2) * 7 : Math.sin(t * 6 + side) * 2;
    // Brush head scrubbing the ice ahead of the stone.
    ctx.save(); ctx.translate(bx + ux * scrub * 0.4, by + uy * scrub * 0.4);
    ctx.rotate(Math.atan2(uy, ux));
    ctx.fillStyle = g.sweeping ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.35)';
    roundRect(ctx, -5, -17, 10, 34, 3); ctx.fill(); ctx.strokeStyle='rgba(23,58,82,.55)'; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle = c.main; roundRect(ctx, -4, -15, 8, 7, 3); ctx.fill();
    ctx.restore();
    // Sweeper figure: parka dot with a bobbing head.
    const px = bx - ux * 30, py = by - uy * 30 + Math.sin(t * 10 + side * 3) * 1.6;
    ctx.fillStyle = 'rgba(20,50,75,.3)';
    ctx.beginPath(); ctx.ellipse(px + 2, py + 5, 10, 7, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(px, py, 10, 0, 6.29); ctx.fillStyle = c.dark; ctx.fill();
    ctx.beginPath(); ctx.arc(px, py, 7.5, 0, 6.29); ctx.fillStyle = c.main; ctx.fill();
    ctx.beginPath(); ctx.arc(px + ux * 3, py + uy * 3, 4.2, 0, 6.29); ctx.fillStyle = '#f2c9a4'; ctx.fill();
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    line(ctx, px + ux * 8, py + uy * 8, bx, by);
  }
  if (g.sweeping) {
    ctx.fillStyle = '#c24a12'; ctx.font = '900 19px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('SWEEPING!', st.x, st.y - 44);
  }
}

function drawAim(ctx, g, t) {
  if (g.state !== 'aim' && g.state !== 'power') return;
  const { aim } = g;
  const sx = SHEET.hackX, sy = CENTRE_Y;
  // Predicted path with curl, dotted.
  let px = sx, py = sy;
  let vx = Math.cos(aim.ang), vy = Math.sin(aim.ang);
  const speed = aim.powerSpeed || 330;
  vx *= speed; vy *= speed;
  ctx.fillStyle = 'rgba(23,58,82,.55)';
  for (let i = 0; i < 130; i++) {
    const sp = Math.hypot(vx, vy); if (sp < 8) break;
    const ux = vx / sp, uy = vy / sp;
    const curl = aim.spin * 26 * Math.min(1, 90 / (sp + 40));
    vx += (-uy * curl - ux * 46) * 0.045;
    vy += (ux * curl - uy * 46) * 0.045;
    px += vx * 0.045; py += vy * 0.045;
    if (i % 3 === 0) { ctx.beginPath(); ctx.arc(px, py, 3.2, 0, 6.29); ctx.fill(); }
    if (px > SHEET.backX) break;
  }
  // Ghost stone at the resting point.
  ctx.beginPath(); ctx.arc(px, py, SHEET.stoneR, 0, 6.29);
  ctx.strokeStyle = 'rgba(23,58,82,.7)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]);
  // Delivery stone in the hack.
  drawStone(ctx, { team: 'ember', x: sx, y: sy, angle: aim.spin * 0.6, trail: [] }, g);
  // Spin indicator.
  ctx.fillStyle = '#173a52'; ctx.font = '700 15px system-ui'; ctx.textAlign = 'center';
  const spinTxt = aim.spin < -0.15 ? '⟲ curl left' : aim.spin > 0.15 ? 'curl right ⟳' : 'straight';
  ctx.fillText(spinTxt, sx, sy - 40);
  if (g.state === 'power') drawPowerMeter(ctx, g);
}

function drawPowerMeter(ctx, g) {
  const x = 470, y = 642, w = 340, h = 18;
  ctx.fillStyle = 'rgba(6,24,38,.82)'; roundRect(ctx, x - 14, y - 34, w + 28, 74, 12); ctx.fill();
  ctx.fillStyle = '#dff4ff'; ctx.font = '800 15px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('WEIGHT — release SPACE to deliver', x + w / 2, y - 12);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#35c4e8'); grad.addColorStop(0.55, '#7ee787');
  grad.addColorStop(0.8, '#ffd94d'); grad.addColorStop(1, '#ff5a3c');
  ctx.fillStyle = 'rgba(255,255,255,.16)'; roundRect(ctx, x, y, w, h, 9); ctx.fill();
  ctx.fillStyle = grad; roundRect(ctx, x, y, Math.max(10, w * g.aim.power), h, 9); ctx.fill();
  // Draw-weight marker: the power that stops on the button.
  const drawMark = g.aim.drawPower;
  ctx.fillStyle = '#fff'; ctx.fillRect(x + w * drawMark - 2, y - 5, 4, h + 10);
  ctx.font = '700 12px system-ui'; ctx.fillText('button', x + w * drawMark, y + h + 16);
}

function drawParticles(ctx, g) {
  for (const p of g.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, g, t) {
  // Top scoreboard bar.
  ctx.fillStyle = 'rgba(5,20,33,.88)'; roundRect(ctx, 56, 14, 1168, 82, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(140,210,245,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  const e = TEAM.ember, f = TEAM.frost;
  ctx.textAlign = 'left';
  ctx.fillStyle = e.main; ctx.font = '900 30px system-ui';
  ctx.fillText('● EMBER (you)', 84, 52);
  ctx.fillStyle = '#fff'; ctx.font = '900 40px system-ui';
  ctx.fillText(String(g.score.ember), 330, 56);
  ctx.textAlign = 'right';
  ctx.fillStyle = f.main; ctx.font = '900 30px system-ui';
  ctx.fillText('FROST (CPU) ●', 1196, 52);
  ctx.fillStyle = '#fff'; ctx.font = '900 40px system-ui';
  ctx.fillText(String(g.score.frost), 950, 56);
  // End, hammer, stones remaining.
  ctx.textAlign = 'center'; ctx.fillStyle = '#dff4ff';
  ctx.font = '800 21px system-ui';
  ctx.fillText(`END ${g.end} / ${g.totalEnds}`, 640, 42);
  ctx.font = '700 16px system-ui'; ctx.fillStyle = '#9fd8f2';
  const hammerName = g.hammer === 'ember' ? 'EMBER' : 'FROST';
  ctx.fillText(`🔨 hammer: ${hammerName}  ·  stones left  EMBER ${g.left.ember} — FROST ${g.left.frost}`, 640, 68);
  // Per-end score strip.
  ctx.font = '700 14px system-ui'; ctx.textAlign = 'left';
  let sx = 84;
  ctx.fillStyle = '#7fb6cf'; ctx.fillText('ends:', sx, 86); sx += 46;
  g.endScores.forEach((s, i) => {
    ctx.fillStyle = s.team === 'ember' ? e.main : s.team === 'frost' ? f.main : '#5b7d90';
    ctx.fillText(s.team ? `${s.points}` : '0', sx + i * 22, 86);
  });
  // Message line under the sheet.
  ctx.textAlign = 'center'; ctx.fillStyle = '#eaf7ff'; ctx.font = '700 19px system-ui';
  if (g.message && g.state !== 'power') ctx.fillText(g.message, 640, 672);
  ctx.font = '600 14px system-ui'; ctx.fillStyle = 'rgba(190,225,245,.75)';
  if (g.state !== 'power') ctx.fillText(g.hint || '', 640, 698);
  // Shot stone indicator.
  if (g.shotInfo && g.state !== 'title') {
    ctx.textAlign = 'right'; ctx.font = '800 16px system-ui';
    ctx.fillStyle = g.shotInfo.team === 'ember' ? e.main : f.main;
    ctx.fillText(g.shotInfo.text, 1224, 646);
  }
}

function drawBanner(ctx, g, t) {
  const a = Math.min(1, g.banner.t / 0.25) * Math.min(1, Math.max(0, (g.banner.dur - g.banner.t) / 0.4));
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(5,20,33,.78)'; roundRect(ctx, 340, 300, 600, 118, 18); ctx.fill();
  ctx.strokeStyle = g.banner.color || 'rgba(140,210,245,.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '900 42px system-ui';
  ctx.fillText(g.banner.title, 640, 356);
  if (g.banner.sub) { ctx.font = '700 20px system-ui'; ctx.fillStyle = '#bfe6f7'; ctx.fillText(g.banner.sub, 640, 390); }
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, g, t) {
  ctx.fillStyle = 'rgba(4,16,27,.55)'; ctx.fillRect(0, 0, 1280, 720);
  const bob = Math.sin(t * 1.6) * 4;
  ctx.textAlign = 'center';
  ctx.font = '900 92px system-ui';
  const grad = ctx.createLinearGradient(340, 0, 940, 0);
  grad.addColorStop(0, '#ff7a3c'); grad.addColorStop(0.5, '#ffe9c9'); grad.addColorStop(1, '#35c4e8');
  ctx.fillStyle = grad;
  ctx.shadowColor = 'rgba(80,200,255,.6)'; ctx.shadowBlur = 34;
  ctx.fillText('AURORA CURLING', 640, 252 + bob);
  ctx.shadowBlur = 0;
  ctx.font = '700 24px system-ui'; ctx.fillStyle = '#dff4ff';
  ctx.fillText('Ember vs Frost · 4 ends · 8 stones each · hammer throws last', 640, 300);
  // Demo stones on the title.
  drawStone(ctx, { team: 'ember', x: 520, y: 392 + bob, angle: 0.5, trail: [] }, g);
  drawStone(ctx, { team: 'frost', x: 640, y: 368 - bob, angle: -0.4, trail: [] }, g);
  drawStone(ctx, { team: 'ember', x: 756, y: 396 + bob, angle: 1.1, trail: [] }, g);
  const pulse = 0.75 + 0.25 * Math.sin(t * 4);
  ctx.globalAlpha = pulse;
  ctx.font = '900 30px system-ui'; ctx.fillStyle = '#ffd94d';
  ctx.fillText('▶  CLICK or press ENTER to play', 640, 486);
  ctx.globalAlpha = 1;
  ctx.font = '600 18px system-ui'; ctx.fillStyle = '#bfe6f7';
  ctx.fillText('Mouse aims · A/D sets curl · hold & release SPACE for weight · hold mouse / S to sweep', 640, 532);
  ctx.fillText('H help · M mute · P pause · R restart', 640, 562);
}

function drawMatchEnd(ctx, g, t) {
  ctx.fillStyle = 'rgba(4,16,27,.62)'; ctx.fillRect(0, 0, 1280, 720);
  const won = g.score.ember > g.score.frost, tied = g.score.ember === g.score.frost;
  ctx.textAlign = 'center';
  ctx.font = '900 76px system-ui';
  ctx.fillStyle = won ? '#ff9a5c' : tied ? '#ffe9c9' : '#5fd2f2';
  ctx.shadowColor = 'rgba(80,200,255,.55)'; ctx.shadowBlur = 30;
  ctx.fillText(won ? '🏆 EMBER WINS!' : tied ? '🤝 DEAD HEAT' : 'FROST TAKES IT', 640, 268);
  ctx.shadowBlur = 0;
  ctx.font = '900 54px system-ui'; ctx.fillStyle = '#fff';
  ctx.fillText(`${g.score.ember} — ${g.score.frost}`, 640, 344);
  ctx.font = '700 20px system-ui'; ctx.fillStyle = '#bfe6f7';
  const ends = g.endScores.map((s, i) => `E${i + 1}: ${s.team ? TEAM[s.team].name + ' +' + s.points : 'blank'}`).join('   ·   ');
  ctx.fillText(ends, 640, 392);
  ctx.font = '900 27px system-ui'; ctx.fillStyle = '#ffd94d';
  ctx.fillText('Press ENTER or click for a rematch', 640, 472);
  for (let i = 0; i < 3; i++) {
    drawStone(ctx, { team: won ? 'ember' : 'frost', x: 540 + i * 100, y: 548 + Math.sin(t * 3 + i) * 6, angle: i, trail: [] }, g);
  }
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(4,16,27,.82)'; roundRect(ctx, 290, 120, 700, 470, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(140,210,245,.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = '900 32px system-ui';
  ctx.fillText('How to play', 340, 176);
  ctx.font = '600 19px system-ui'; ctx.fillStyle = '#dff4ff';
  const rows = [
    '🎯  Mouse — aim the delivery line',
    '⟲ ⟳  A / D or ← / → — set the curl (spin)',
    '💪  Hold SPACE — charge weight, release to deliver',
    '🧹  Hold mouse or S while sliding — sweep: the stone',
    '      runs farther and straighter (watch the brush trail!)',
    '🔨  The hammer team throws the last stone of the end',
    '🏠  Only the closest stone scores: 1 point per stone',
    '      nearer the button than every rival stone',
    '⚠️  Stop short of the hog line untouched and the',
    '      stone is removed. Past the back line is out too.',
    '',
    'P pause · M mute · R restart · H close help',
  ];
  rows.forEach((r, i) => ctx.fillText(r, 340, 222 + i * 29));
}
