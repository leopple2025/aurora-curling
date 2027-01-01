// Aurora Curling — rendering. A floodlit sheet under a northern-lights sky,
// seen from above: pebbled ice with aurora reflections and floodlight pools,
// a painted house, bevelled granite stones with coloured handles, brush
// trails and ice spray where the sweepers work, and a glass scoreboard.
// Static scenery is pre-rendered once; everything that moves is drawn live.

import { SHEET, CENTRE_Y, FRICTION, CURL } from './physics.js';

export const TEAM = {
  ember: { name: 'EMBER', main: '#ff7a3c', dark: '#c24a12', light: '#ffc49b', glow: 'rgba(255,122,60,.55)' },
  frost: { name: 'FROST', main: '#35c4e8', dark: '#12708f', light: '#bdefff', glow: 'rgba(53,196,232,.55)' },
};

const FONT = '"Segoe UI",system-ui,-apple-system,Roboto,Helvetica,Arial,sans-serif';
const TAU = Math.PI * 2;

function rng(seed) {
  let s = seed >>> 0;
  return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
}
const stars = [];
{
  const rnd = rng(987654);
  for (let i = 0; i < 170; i++) {
    stars.push({ x: rnd() * 1280, y: rnd() * 720, r: rnd() * 1.5 + 0.3, p: rnd() * TAU });
  }
}

export function drawScene(ctx, g, t) {
  const showcase = g.state === 'title' || g.state === 'matchEnd' || g.state === 'challengeEnd';
  drawSky(ctx, t, showcase);
  ctx.save();
  if (g.shake > 0.1) {
    ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  }
  ctx.drawImage(sheetCanvas(), 0, 0);
  drawIceShimmer(ctx, t);
  drawSpotlights(ctx, t);
  if (g.mode === 'challenge' && g.challenge) drawChallengeTarget(ctx, g, t);
  for (const st of g.stones) if (!st.out) drawTrail(ctx, st);
  drawAiTelegraph(ctx, g, t);
  drawAim(ctx, g, t);
  const sorted = [...g.stones].filter(s => !s.out).sort((a, b) => a.y - b.y);
  for (const st of sorted) drawStone(ctx, st, g, t);
  drawSweepers(ctx, g, t);
  drawRings(ctx, g);
  drawParticles(ctx, g);
  ctx.restore();
  drawSnow(ctx, t, showcase ? 1 : 0.55);
  if (!showcase) {
    if (g.mode === 'challenge') drawChallengeHud(ctx, g, t);
    else drawHud(ctx, g, t);
    drawBottomBar(ctx, g, t);
    if (g.tutorial && g.mode === 'match') drawCoach(ctx, g, t);
  }
  if (g.banner && g.state !== 'title') drawBanner(ctx, g, t);
  if (g.state === 'title') drawTitle(ctx, g, t);
  if (g.state === 'matchEnd') drawMatchEnd(ctx, g, t);
  if (g.state === 'challengeEnd') drawChallengeEnd(ctx, g, t);
  if (g.showHelp) drawHelp(ctx);
}

// Falling snow over the whole arena, drifting on a slow wind.
function drawSnow(ctx, t, strength) {
  ctx.save();
  for (let i = 0; i < 110; i++) {
    const seed = i * 137.51;
    const x = ((seed * 7.3 + t * (14 + (i % 5) * 5)) % 1320) - 20
      + Math.sin(t * 0.9 + seed) * 16;
    const y = ((seed * 3.1 + t * (26 + (i % 7) * 7)) % 740) - 10;
    const r = 0.8 + (i % 4) * 0.55;
    ctx.globalAlpha = (0.16 + (i % 5) * 0.09) * strength;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// Two floodlight cones raking across the sheet from the top corners.
function drawSpotlights(ctx, t) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const sway = Math.sin(t * 0.35) * 26;
  for (const [sx, tx] of [[120, 470 + sway], [1160, 810 - sway]]) {
    const cone = ctx.createLinearGradient(sx, 0, tx, 620);
    cone.addColorStop(0, 'rgba(190,235,255,.16)');
    cone.addColorStop(0.6, 'rgba(150,220,255,.05)');
    cone.addColorStop(1, 'rgba(150,220,255,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(sx - 26, -6); ctx.lineTo(sx + 26, -6);
    ctx.lineTo(tx + 215, 628); ctx.lineTo(tx - 215, 628);
    ctx.closePath(); ctx.fill();
    const lamp = ctx.createRadialGradient(sx, 6, 2, sx, 6, 64);
    lamp.addColorStop(0, 'rgba(255,255,255,.95)');
    lamp.addColorStop(0.25, 'rgba(200,240,255,.5)');
    lamp.addColorStop(1, 'rgba(200,240,255,0)');
    ctx.fillStyle = lamp;
    ctx.beginPath(); ctx.arc(sx, 6, 64, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// ---------- sky & aurora ----------

function drawSky(ctx, t, showcase) {
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, '#01060f'); grad.addColorStop(0.18, '#06182b');
  grad.addColorStop(0.55, '#082136'); grad.addColorStop(1, '#020a14');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);
  for (const s of stars) {
    if (!showcase && s.y > 112 && s.y < 626) continue;   // hidden by the sheet
    ctx.globalAlpha = 0.3 + 0.45 * Math.abs(Math.sin(t * 0.7 + s.p));
    ctx.fillStyle = '#dff4ff';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawAurora(ctx, t, showcase ? 1.25 : 1);
  ctx.fillStyle = '#eef7fd'; ctx.beginPath(); ctx.arc(28, 50, 12, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(160,195,220,.5)';
  ctx.beginPath(); ctx.arc(24, 46, 2.8, 0, TAU); ctx.arc(33, 55, 2, 0, TAU); ctx.fill();
  // Arena crowd: thousands of tiny heads in the dark stands, top and bottom.
  {
    const rnd = rng(424242);
    for (let i = 0; i < 900; i++) {
      const top = i < 520;
      const cx = rnd() * 1280;
      const cy = top ? 4 + rnd() * 96 : 640 + rnd() * 76;
      if (!showcase && top && cy > 96) continue;
      ctx.globalAlpha = 0.1 + rnd() * 0.3;
      ctx.fillStyle = ['#9fd8f2', '#ffd9b8', '#ffffff', '#7ee7c8'][i % 4];
      ctx.beginPath(); ctx.arc(cx, cy, 1.1 + rnd() * 1.3, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Pine silhouettes along the top and bottom tree lines.
  ctx.fillStyle = '#041a29';
  for (let x = -12; x < 1292; x += 30) {
    const h = 22 + ((x * 7919) % 19 + 19) % 19;
    pine(ctx, x, 120, h);
    pine(ctx, x + 14, 724, h + 8);
  }
}

function pine(ctx, x, baseY, h) {
  ctx.beginPath();
  ctx.moveTo(x, baseY); ctx.lineTo(x + 8, baseY - h * 0.55); ctx.lineTo(x + 4, baseY - h * 0.55);
  ctx.lineTo(x + 12, baseY - h); ctx.lineTo(x + 20, baseY - h * 0.55); ctx.lineTo(x + 16, baseY - h * 0.55);
  ctx.lineTo(x + 24, baseY); ctx.closePath(); ctx.fill();
}

function drawAurora(ctx, t, strength) {
  const bands = [
    ['64,255,170', 30, 15], ['64,210,255', 52, 11], ['175,115,255', 74, 8],
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  bands.forEach(([rgb, baseY, width], band) => {
    for (const [alpha, w] of [[0.05, width * 2.6], [0.1, width * 1.5], [0.16, width]]) {
      ctx.beginPath();
      for (let x = -20; x <= 1300; x += 14) {
        const y = baseY + Math.sin(x * 0.004 + t * 0.32 + band * 1.7) * 14
                + Math.sin(x * 0.011 - t * 0.2 + band) * 6;
        x === -20 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(${rgb},${alpha * strength})`;
      ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke();
    }
    // Curtain rays hanging from the brightest band.
    if (band === 0) {
      for (let x = 30; x < 1280; x += 46) {
        const y = baseY + Math.sin(x * 0.004 + t * 0.32) * 14 + Math.sin(x * 0.011 - t * 0.2) * 6;
        const len = 26 + 18 * Math.sin(x * 0.05 + t * 0.9);
        const ray = ctx.createLinearGradient(0, y, 0, y + len);
        ray.addColorStop(0, `rgba(${rgb},${0.13 * strength})`);
        ray.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = ray; ctx.fillRect(x, y, 7, len);
      }
    }
  });
  ctx.restore();
}

// ---------- the sheet (pre-rendered) ----------

let _sheet = null;
function sheetCanvas() {
  if (_sheet) return _sheet;
  const c = document.createElement('canvas');
  c.width = 1280; c.height = 720;
  const ctx = c.getContext('2d');
  const { x, y, w, h } = SHEET;
  const rnd = rng(1234567);

  // Drop shadow and wooden boards with planks and grain.
  ctx.fillStyle = 'rgba(0,0,0,.5)';
  roundRect(ctx, x - 12, y - 4, w + 24, h + 34, 22); ctx.fill();
  const board = ctx.createLinearGradient(0, y - 18, 0, y + h + 18);
  board.addColorStop(0, '#12314d'); board.addColorStop(0.5, '#0a2238'); board.addColorStop(1, '#051627');
  ctx.fillStyle = board; roundRect(ctx, x - 17, y - 17, w + 34, h + 34, 19); ctx.fill();
  ctx.save(); roundRect(ctx, x - 17, y - 17, w + 34, h + 34, 19); ctx.clip();
  ctx.strokeStyle = 'rgba(120,200,240,.28)'; ctx.lineWidth = 1.4;
  for (let px = x - 17; px < x + w + 17; px += 86) line(ctx, px, y - 17, px, y + h + 17);
  ctx.strokeStyle = 'rgba(255,217,77,.13)';
  for (let i = 0; i < 130; i++) {
    const gy = y - 14 + rnd() * (h + 28), gx = x - 14 + rnd() * (w + 28);
    line(ctx, gx, gy, gx + 26 + rnd() * 60, gy + (rnd() - 0.5) * 3);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,201,71,.85)'; ctx.lineWidth = 2.4;
  roundRect(ctx, x - 17, y - 17, w + 34, h + 34, 19); ctx.stroke();
  // Board lettering.
  ctx.fillStyle = 'rgba(255,217,130,.95)'; ctx.font = `900 13px ${FONT}`;
  ctx.textAlign = 'left'; ctx.fillText('A U R O R A   C U R L I N G', x + 6, y + h + 13);
  ctx.textAlign = 'right'; ctx.fillText('E M B E R   v s   F R O S T', x + w - 6, y + h + 13);

  // Ice: deep blue at the edges, bright down the middle lane.
  const ice = ctx.createLinearGradient(x, y, x, y + h);
  ice.addColorStop(0, '#163d5c'); ice.addColorStop(0.2, '#3d719a');
  ice.addColorStop(0.5, '#639cbd'); ice.addColorStop(0.8, '#3d719a'); ice.addColorStop(1, '#123653');
  ctx.fillStyle = ice; roundRect(ctx, x, y, w, h, 9); ctx.fill();
  ctx.save(); roundRect(ctx, x, y, w, h, 9); ctx.clip();
  const lane = ctx.createLinearGradient(x, 0, x + w, 0);
  lane.addColorStop(0, 'rgba(8,34,58,.42)'); lane.addColorStop(0.32, 'rgba(255,255,255,0)');
  lane.addColorStop(0.72, 'rgba(255,255,255,.14)'); lane.addColorStop(1, 'rgba(10,44,72,.3)');
  ctx.fillStyle = lane; ctx.fillRect(x, y, w, h);
  // Pebbled texture: thousands of frozen droplets, light and shade.
  for (let i = 0; i < 5200; i++) {
    const px = x + rnd() * w, py = y + rnd() * h, r = 0.6 + rnd() * 1.7;
    ctx.globalAlpha = 0.06 + rnd() * 0.17;
    ctx.fillStyle = rnd() < 0.5 ? '#3d739c' : '#ffffff';
    ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Skate scratches and old stone tracks.
  ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 1.2;
  for (let i = 0; i < 90; i++) {
    const sx = x + rnd() * w, sy = y + rnd() * h, len = 40 + rnd() * 190;
    ctx.beginPath(); ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + len / 2, sy + (rnd() - 0.5) * 26, sx + len, sy + (rnd() - 0.5) * 14);
    ctx.stroke();
  }
  // Frost patches in the corners.
  for (const [fx, fy] of [[x + 90, y + 60], [x + w - 80, y + h - 56], [x + 420, y + h - 44], [x + 700, y + 48]]) {
    const frost = ctx.createRadialGradient(fx, fy, 6, fx, fy, 130);
    frost.addColorStop(0, 'rgba(255,255,255,.4)'); frost.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = frost; ctx.fillRect(fx - 130, fy - 130, 260, 260);
  }
  // Floodlight pools.
  for (const lx of [250, 640, 1030]) {
    const pool = ctx.createRadialGradient(lx, CENTRE_Y, 30, lx, CENTRE_Y, 350);
    pool.addColorStop(0, 'rgba(255,255,255,.2)'); pool.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = pool; ctx.fillRect(x, y, w, h);
  }
  for (const [vx, vy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
    const vig = ctx.createRadialGradient(vx, vy, 40, vx, vy, 430);
    vig.addColorStop(0, 'rgba(4,26,46,.42)'); vig.addColorStop(1, 'rgba(38,92,140,0)');
    ctx.fillStyle = vig; ctx.fillRect(x, y, w, h);
  }
  // Glossy diagonal light streaks frozen into the surface.
  ctx.save();
  ctx.translate(640, CENTRE_Y); ctx.rotate(-0.42);
  for (let i = -5; i < 6; i++) {
    const sg = ctx.createLinearGradient(i * 190 - 60, 0, i * 190 + 60, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.5, `rgba(255,255,255,${i % 2 ? 0.05 : 0.1})`);
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg; ctx.fillRect(i * 190 - 60, -560, 120, 1120);
  }
  ctx.restore();
  // The big in-ice emblem at centre sheet: aurora arcs over a gold ring,
  // painted under the ice like a sponsor logo, so mid-sheet is never empty.
  {
    const ex = 512, ey = CENTRE_Y;
    const halo = ctx.createRadialGradient(ex, ey, 20, ex, ey, 215);
    halo.addColorStop(0, 'rgba(64,255,190,.16)');
    halo.addColorStop(0.6, 'rgba(64,180,255,.08)');
    halo.addColorStop(1, 'rgba(64,180,255,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(ex, ey, 215, 0, TAU); ctx.fill();
    for (const [r, col, lw] of [[168, 'rgba(255,201,71,.4)', 3], [150, 'rgba(255,255,255,.28)', 1.6],
                                [104, 'rgba(120,230,255,.3)', 2]]) {
      ctx.beginPath(); ctx.arc(ex, ey, r, 0, TAU);
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke();
    }
    // Aurora swooshes across the emblem.
    ctx.lineCap = 'round';
    [['64,255,170', -46], ['64,210,255', -8], ['175,115,255', 30]].forEach(([rgb, off]) => {
      for (const [alpha, lw] of [[0.1, 30], [0.16, 15], [0.22, 6]]) {
        ctx.beginPath();
        for (let px = ex - 150; px <= ex + 150; px += 10) {
          const py = ey + off + Math.sin((px - ex) * 0.016 + off) * 17;
          px === ex - 150 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.strokeStyle = `rgba(${rgb},${alpha})`; ctx.lineWidth = lw; ctx.stroke();
      }
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,44,72,.5)'; ctx.font = `900 44px ${FONT}`;
    ctx.fillText('A U R O R A', ex, ey + 96);
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = `900 44px ${FONT}`;
    ctx.fillText('A U R O R A', ex, ey + 94);
    ctx.font = `800 14px ${FONT}`; ctx.fillStyle = 'rgba(255,224,150,.75)';
    ctx.fillText('· EST. UNDER THE NORTHERN LIGHTS ·', ex, ey + 122);
    ctx.font = `900 30px ${FONT}`; ctx.fillStyle = 'rgba(255,201,71,.8)';
    ctx.fillText('★', ex, ey - 116);
  }
  // Team crests painted in the far corners of the ice.
  for (const [cx2, cy2, col, txt] of [[196, y + 74, 'rgba(255,122,60,.5)', 'EMBER'],
                                      [196, y + h - 74, 'rgba(53,196,232,.5)', 'FROST']]) {
    ctx.beginPath(); ctx.arc(cx2, cy2, 44, 0, TAU);
    ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx2, cy2, 34, 0, TAU);
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = col; ctx.font = `900 15px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(txt, cx2, cy2 + 5);
  }
  // Distance ticks along both sidelines.
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  for (let tx = x + 80; tx < x + w - 40; tx += 80) {
    ctx.fillRect(tx, y + 8, 2.4, 12); ctx.fillRect(tx, y + h - 20, 2.4, 12);
  }
  // Centre line and sidelines.
  ctx.strokeStyle = 'rgba(255,201,71,.5)'; ctx.lineWidth = 2; ctx.setLineDash([16, 12]);
  line(ctx, x, CENTRE_Y, x + w, CENTRE_Y);
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255,255,255,.6)';
  line(ctx, x, y + 4, x + w, y + 4); line(ctx, x, y + h - 4, x + w, y + h - 4);
  drawHouse(ctx);
  // Hog lines (red), tee and back lines (blue), with labels.
  ctx.fillStyle = 'rgba(214,48,49,.8)';
  ctx.fillRect(SHEET.hogX - 3, y + 6, 6, h - 12);
  ctx.fillRect(300, y + 6, 6, h - 12);
  ctx.fillStyle = 'rgba(40,90,140,.7)';
  ctx.fillRect(SHEET.houseX - 2, y + 6, 4, h - 12);
  ctx.fillRect(SHEET.backX - 2, y + 6, 4, h - 12);
  ctx.fillStyle = 'rgba(240,250,255,.85)'; ctx.font = `800 12px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', SHEET.hogX, y + 22);
  ctx.fillText('FREE GUARD ZONE', (SHEET.hogX + SHEET.houseX) / 2, y + h - 14);
  ctx.fillText('BACK LINE', SHEET.backX, y + 22);
  // The hack: two rubber blocks the thrower pushes from.
  ctx.fillStyle = '#0b2438';
  roundRect(ctx, SHEET.hackX - 30, CENTRE_Y - 16, 36, 11, 4); ctx.fill();
  roundRect(ctx, SHEET.hackX - 30, CENTRE_Y + 5, 36, 11, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,217,130,.9)';
  ctx.fillText('HACK', SHEET.hackX - 12, CENTRE_Y + 38);
  ctx.restore();
  // Inner edge shading so the ice sits inside the boards.
  ctx.strokeStyle = 'rgba(30,70,105,.45)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 9); ctx.stroke();
  _sheet = c;
  return c;
}

function drawHouse(ctx) {
  const { houseX: cx, houseY: cy, houseR: R } = SHEET;
  // Soft shadow under the painted rings.
  ctx.beginPath(); ctx.arc(cx + 4, cy + 6, R + 3, 0, TAU);
  ctx.fillStyle = 'rgba(40,90,135,.25)'; ctx.fill();
  const houseGlow = ctx.createRadialGradient(cx, cy, R * 0.4, cx, cy, R * 1.75);
  houseGlow.addColorStop(0, 'rgba(255,201,71,.22)');
  houseGlow.addColorStop(1, 'rgba(255,201,71,0)');
  ctx.fillStyle = houseGlow;
  ctx.beginPath(); ctx.arc(cx, cy, R * 1.75, 0, TAU); ctx.fill();
  const rings = [
    [R, '#1e7fe0', '#0d4d96'], [R * 0.72, '#ffffff', '#cfe6f4'],
    [R * 0.46, '#f03a2e', '#b3121a'], [R * 0.2, '#ffffff', '#cfe6f4'],
  ];
  for (const [r, hi, lo] of rings) {
    const grad = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.15, cx, cy, r);
    grad.addColorStop(0, hi); grad.addColorStop(1, lo);
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fillStyle = grad; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(25,60,95,.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, r - 1.6, 0, TAU); ctx.stroke();
  }
  const button = ctx.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, 8);
  button.addColorStop(0, '#3d6f96'); button.addColorStop(1, '#122e44');
  ctx.beginPath(); ctx.arc(cx, cy, 6, 0, TAU); ctx.fillStyle = button; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = `700 11px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('12', cx, cy - R + 16);
  ctx.fillStyle = 'rgba(40,90,130,.65)';
  ctx.fillText('8', cx, cy - R * 0.72 + 15);
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  ctx.fillText('4', cx, cy - R * 0.46 + 15);
}

// Aurora colours breathing on the ice, plus a slow floodlight sheen.
function drawIceShimmer(ctx, t) {
  const { x, y, w, h } = SHEET;
  ctx.save();
  roundRect(ctx, x, y, w, h, 9); ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  const bands = [['64,255,170', 0.32], ['64,210,255', 0.55], ['175,115,255', 0.76]];
  bands.forEach(([rgb, frac], i) => {
    ctx.beginPath();
    for (let px = x; px <= x + w; px += 18) {
      const py = y + h * frac + Math.sin(px * 0.005 + t * 0.4 + i * 2.1) * 17;
      px === x ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.lineCap = 'round';
    for (const [alpha, width] of [[0.03, 84], [0.045, 46], [0.07, 18]]) {
      ctx.strokeStyle = `rgba(${rgb},${alpha})`;
      ctx.lineWidth = width; ctx.stroke();
    }
  });
  const sheenX = x + ((t * 26) % (w + 520)) - 260;
  const sheen = ctx.createLinearGradient(sheenX - 130, 0, sheenX + 130, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,.13)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.save(); ctx.translate(sheenX, CENTRE_Y); ctx.rotate(0.32);
  ctx.fillRect(-150, -h, 300, h * 2); ctx.restore();
  ctx.restore();
}

// ---------- stones, trails, sweepers ----------

function drawTrail(ctx, st) {
  if (!st.trail || st.trail.length < 2) return;
  const c = TEAM[st.team];
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';
  const swept = st.trail[st.trail.length - 1].swept;
  const passes = [
    [swept ? 30 : 21, c.glow.replace(/\.[0-9]+\)/, '.13)')],
    [swept ? 17 : 12, 'rgba(160,230,255,.20)'],
    [swept ? 6.5 : 4.5, 'rgba(255,255,255,.55)'],
  ];
  for (const [lw, col] of passes) {
    ctx.beginPath();
    st.trail.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke();
  }
  ctx.restore();
  // Sparkles where the brushes polished the ice.
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  st.trail.forEach((p, i) => {
    if (p.swept && i % 3 === 0) {
      ctx.beginPath(); ctx.arc(p.x + ((i * 37) % 13) - 6, p.y + ((i * 53) % 11) - 5, 1.7, 0, TAU); ctx.fill();
    }
  });
}

function drawStone(ctx, st, g, t = 0, scale = 1) {
  const c = TEAM[st.team], r = SHEET.stoneR * scale;
  const counting = g && g.countingIds && g.countingIds.has(st.id);
  const delivered = g && g.stones && g.stones.delivered === st && st.moving;
  ctx.save(); ctx.translate(st.x, st.y);
  // Reflection smeared on the glossy ice below the stone.
  const refl = ctx.createRadialGradient(0, r * 0.9, 2, 0, r * 0.9, r * 1.5);
  refl.addColorStop(0, c.glow.replace(/\.[0-9]+\)/, '.28)'));
  refl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = refl;
  ctx.beginPath(); ctx.ellipse(0, r * 0.95, r * 1.25, r * 0.62, 0, 0, TAU); ctx.fill();
  // Long soft cast shadow + dark contact shadow.
  ctx.fillStyle = 'rgba(4,24,42,.34)';
  ctx.beginPath(); ctx.ellipse(r * 0.42, r * 0.5, r * 1.22, r * 0.82, 0.35, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(3,18,32,.5)';
  ctx.beginPath(); ctx.ellipse(r * 0.1, r * 0.34, r * 0.98, r * 0.7, 0, 0, TAU); ctx.fill();
  if (delivered) {
    const glow = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 2.4);
    glow.addColorStop(0, c.glow); glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, r * 2.4, 0, TAU); ctx.fill();
  }
  if (counting) {
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3.2 * scale;
    ctx.setLineDash([7 * scale, 5 * scale]);
    ctx.lineDashOffset = -t * 14;
    ctx.beginPath(); ctx.arc(0, 0, r + 7 * scale, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd94d';
    star(ctx, 0, -r - 14 * scale, 6.5 * scale);
  }
  // Granite body: dark polished disc, lit from the top-left floodlights.
  const granite = ctx.createRadialGradient(-r * 0.42, -r * 0.48, r * 0.12, 0, 0, r * 1.08);
  granite.addColorStop(0, '#c3cedb'); granite.addColorStop(0.38, '#7d8b9b');
  granite.addColorStop(0.72, '#47535f'); granite.addColorStop(0.92, '#2b343e');
  granite.addColorStop(1, '#171f27');
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = granite; ctx.fill();
  // Lower rim in shade, upper rim catching the light.
  ctx.beginPath(); ctx.arc(0, 0, r - 0.8 * scale, 0.25, Math.PI - 0.25);
  ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 2.6 * scale; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r - 0.8 * scale, Math.PI + 0.35, TAU - 0.35);
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.2 * scale; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU);
  ctx.strokeStyle = 'rgba(6,16,26,.8)'; ctx.lineWidth = 1.3 * scale; ctx.stroke();
  // Granite speckle, fixed per stone.
  const rnd = rng((st.id || 7) * 2654435761);
  for (let i = 0; i < 30; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * 0.9;
    ctx.globalAlpha = 0.13 + rnd() * 0.22;
    ctx.fillStyle = rnd() < 0.5 ? '#eef6fc' : '#10171f';
    ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, (0.7 + rnd() * 1.4) * scale, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Running band groove and bevelled shoulder.
  ctx.beginPath(); ctx.arc(0, 0, r * 0.84, 0, TAU);
  ctx.strokeStyle = 'rgba(10,22,34,.55)'; ctx.lineWidth = 2.4 * scale; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.8, Math.PI * 1.05, Math.PI * 1.95);
  ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 1.8 * scale; ctx.stroke();
  // Domed polished top cap in team colour trim.
  const dome = ctx.createRadialGradient(-r * 0.3, -r * 0.36, 1, 0, 0, r * 0.74);
  dome.addColorStop(0, 'rgba(255,255,255,.62)'); dome.addColorStop(0.5, 'rgba(255,255,255,.1)');
  dome.addColorStop(1, 'rgba(0,0,0,.22)');
  ctx.beginPath(); ctx.arc(0, 0, r * 0.74, 0, TAU); ctx.fillStyle = dome; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.66, 0, TAU);
  ctx.strokeStyle = c.main; ctx.lineWidth = 4 * scale; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.66, Math.PI * 1.1, Math.PI * 1.9);
  ctx.strokeStyle = c.light; ctx.lineWidth = 1.6 * scale; ctx.stroke();
  // Handle: gooseneck posts and a curved grip, turned by the rotation.
  ctx.rotate(st.angle || 0);
  ctx.fillStyle = 'rgba(4,14,24,.45)';
  ctx.beginPath(); ctx.ellipse(r * 0.05, r * 0.16, r * 0.62, r * 0.34, 0, 0, TAU); ctx.fill();
  // Bolt plate.
  const plate = ctx.createRadialGradient(-r * 0.16, -r * 0.14, 1, 0, 0, r * 0.42);
  plate.addColorStop(0, '#e8f2f9'); plate.addColorStop(0.6, '#8fa2b2'); plate.addColorStop(1, '#4a5866');
  ctx.beginPath(); ctx.ellipse(0, 0, r * 0.4, r * 0.3, 0, 0, TAU);
  ctx.fillStyle = plate; ctx.fill();
  ctx.strokeStyle = 'rgba(8,20,32,.6)'; ctx.lineWidth = 1.2 * scale; ctx.stroke();
  // Two posts rising to the grip.
  const hg = ctx.createLinearGradient(0, -r * 0.52, 0, r * 0.34);
  hg.addColorStop(0, c.light); hg.addColorStop(0.42, c.main); hg.addColorStop(1, c.dark);
  ctx.fillStyle = hg;
  for (const px of [-r * 0.34, r * 0.34]) {
    ctx.beginPath(); ctx.ellipse(px, r * 0.02, r * 0.17, r * 0.21, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(8,20,32,.45)'; ctx.lineWidth = 1.1 * scale; ctx.stroke();
  }
  // Curved grip bar with a bright top highlight.
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.52, -r * 0.06);
  ctx.quadraticCurveTo(0, -r * 0.34, r * 0.52, -r * 0.06);
  ctx.strokeStyle = 'rgba(4,14,24,.4)'; ctx.lineWidth = r * 0.34; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-r * 0.52, -r * 0.12);
  ctx.quadraticCurveTo(0, -r * 0.4, r * 0.52, -r * 0.12);
  ctx.strokeStyle = hg; ctx.lineWidth = r * 0.3; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-r * 0.44, -r * 0.2);
  ctx.quadraticCurveTo(0, -r * 0.44, r * 0.44, -r * 0.2);
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = r * 0.09; ctx.stroke();
  // Centre bolt.
  ctx.beginPath(); ctx.arc(0, -r * 0.02, r * 0.11, 0, TAU);
  ctx.fillStyle = '#dfeaf2'; ctx.fill();
  ctx.strokeStyle = 'rgba(8,20,32,.55)'; ctx.lineWidth = 1 * scale; ctx.stroke();
  ctx.restore();
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
}

// Two sweepers flank the delivered stone, brushes scrubbing ahead of it.
function drawSweepers(ctx, g, t) {
  const st = g.stones.delivered;
  if (!st || st.out || !st.moving || g.state !== 'sliding') return;
  const sp = Math.hypot(st.vx, st.vy); if (sp < 26) return;
  const ux = st.vx / sp, uy = st.vy / sp;
  const c = TEAM[st.team];
  for (const side of [-1, 1]) {
    const bx = st.x + ux * 40 - uy * side * 30;
    const by = st.y + uy * 40 + ux * side * 30;
    const scrub = g.sweeping ? Math.sin(t * 27 + side * 2.1) * 8 : Math.sin(t * 7 + side) * 2.5;
    const px = bx - ux * 36, py = by - uy * 36 + Math.sin(t * 11 + side * 3) * 1.8;
    // Legs in stride.
    ctx.strokeStyle = '#22384c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    const stride = Math.sin(t * 13 + side * 2) * 7;
    line(ctx, px, py, px - ux * 12 - uy * stride, py - uy * 12 + ux * stride);
    line(ctx, px, py, px - ux * 12 + uy * stride, py - uy * 12 - ux * stride);
    // Parka body, head with team hat.
    ctx.fillStyle = 'rgba(20,50,75,.3)';
    ctx.beginPath(); ctx.ellipse(px + 3, py + 7, 13, 8.5, 0, 0, TAU); ctx.fill();
    const parka = ctx.createRadialGradient(px - 4, py - 5, 2, px, py, 14);
    parka.addColorStop(0, c.light); parka.addColorStop(0.55, c.main); parka.addColorStop(1, c.dark);
    ctx.beginPath(); ctx.arc(px, py, 15, 0, TAU); ctx.fillStyle = parka; ctx.fill();
    ctx.strokeStyle = 'rgba(10,25,38,.5)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath(); ctx.arc(px + ux * 4, py + uy * 4, 5.6, 0, TAU);
    ctx.fillStyle = '#f2c9a4'; ctx.fill();
    ctx.beginPath(); ctx.arc(px + ux * 4, py + uy * 4, 5.6, Math.atan2(uy, ux) + 2.2, Math.atan2(uy, ux) + 4.1);
    ctx.strokeStyle = c.dark; ctx.lineWidth = 3.4; ctx.stroke();
    // Arms and brush handle.
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3.6;
    line(ctx, px + ux * 9, py + uy * 9, bx + ux * scrub * 0.4, by + uy * scrub * 0.4);
    // Brush head with bristles, scrubbing the ice.
    ctx.save();
    ctx.translate(bx + ux * scrub * 0.4, by + uy * scrub * 0.4);
    ctx.rotate(Math.atan2(uy, ux));
    if (g.sweeping) {
      ctx.fillStyle = 'rgba(190,240,255,.5)';
      ctx.beginPath(); ctx.ellipse(0, 0, 13, 26, 0, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = g.sweeping ? '#ffffff' : 'rgba(255,255,255,.82)';
    roundRect(ctx, -7, -24, 14, 48, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(23,58,82,.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(90,140,175,.75)'; ctx.lineWidth = 1.4;
    for (let i = -18; i <= 18; i += 4.5) line(ctx, -5, i, 5, i);
    ctx.fillStyle = c.main; roundRect(ctx, -5, -19, 10, 9, 3); ctx.fill();
    ctx.restore();
  }
  if (g.sweeping) {
    const label = 'SWEEPING!';
    ctx.font = `900 17px ${FONT}`;
    const wdt = ctx.measureText(label).width + 44;
    const bx = Math.max(76, Math.min(1204 - wdt, st.x - wdt / 2));
    pill(ctx, bx, st.y - 82, wdt, 30, 'rgba(194,74,18,.92)', 'rgba(255,210,170,.8)');
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.fillText(label, bx + wdt / 2 - 8, st.y - 61);
    ctx.fillStyle = '#ffd94d';
    const chev = Math.floor(t * 6) % 3;
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = i === chev ? 1 : 0.35;
      ctx.fillText('›', bx + wdt - 30 + i * 9, st.y - 61);
    }
    ctx.globalAlpha = 1;
  }
}

// ---------- aiming ----------

function predictedPath(g) {
  const { aim } = g;
  let px = SHEET.hackX, py = CENTRE_Y;
  let vx = Math.cos(aim.ang) * aim.powerSpeed;
  let vy = Math.sin(aim.ang) * aim.powerSpeed;
  const pts = [{ x: px, y: py }];
  let impact = null;
  const live = g.stones.filter(s => !s.out);
  for (let i = 0; i < 240; i++) {
    const sp = Math.hypot(vx, vy); if (sp < 7) break;
    const ux = vx / sp, uy = vy / sp;
    const curl = aim.spin * CURL * Math.min(1, 90 / (sp + 40));
    vx += (-uy * curl - ux * FRICTION) * 0.04;
    vy += (ux * curl - uy * FRICTION) * 0.04;
    px += vx * 0.04; py += vy * 0.04;
    pts.push({ x: px, y: py });
    if (!impact) {
      for (const s of live) {
        if (Math.hypot(s.x - px, s.y - py) < SHEET.stoneR * 2 - 2) { impact = s; break; }
      }
      if (impact) break;
    }
    if (px > SHEET.backX + 30 || py < SHEET.y || py > SHEET.y + SHEET.h) break;
  }
  return { pts, rest: { x: px, y: py }, impact };
}

function drawAim(ctx, g, t) {
  if (g.state !== 'aim' && g.state !== 'power') return;
  const { aim } = g;
  const { pts, rest, impact } = predictedPath(g);
  // Glowing predicted line with growing dots.
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.strokeStyle = 'rgba(255,150,70,.3)'; ctx.lineWidth = 7; ctx.stroke();
  pts.forEach((p, i) => {
    if (i % 3 !== 0 || i === 0) return;
    const f = i / pts.length;
    ctx.fillStyle = `rgba(${255},${Math.round(150 + f * 70)},${Math.round(60 - f * 20)},${0.55 + f * 0.45})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, 2.6 + f * 2.4, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.beginPath(); ctx.arc(p.x - 1, p.y - 1, 1.1 + f, 0, TAU); ctx.fill();
  });
  // Ghost stone where it would rest (or the contact point).
  const pulse = 1 + Math.sin(t * 5) * 0.06;
  ctx.save(); ctx.translate(rest.x, rest.y); ctx.scale(pulse, pulse);
  ctx.beginPath(); ctx.arc(0, 0, SHEET.stoneR, 0, TAU);
  ctx.fillStyle = impact ? 'rgba(255,90,60,.28)' : 'rgba(255,150,70,.22)'; ctx.fill();
  ctx.strokeStyle = impact ? '#e84a2a' : '#c24a12'; ctx.lineWidth = 2.4;
  ctx.setLineDash([6, 4]); ctx.lineDashOffset = -t * 16; ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
  if (impact) {
    ctx.strokeStyle = '#e84a2a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    const ix = impact.x, iy = impact.y;
    line(ctx, ix - 9, iy - 9, ix + 9, iy + 9);
    line(ctx, ix + 9, iy - 9, ix - 9, iy + 9);
  }
  // Weight-class label at the ghost.
  const d = Math.hypot(rest.x - SHEET.houseX, rest.y - SHEET.houseY);
  const label = impact ? 'CONTACT!'
    : rest.x + SHEET.stoneR < SHEET.hogX ? 'SHORT — HOGGED'
    : d <= 52 ? 'BUTTON WEIGHT'
    : d <= SHEET.houseR + SHEET.stoneR ? 'HOUSE WEIGHT'
    : rest.x < SHEET.houseX - SHEET.houseR ? 'GUARD WEIGHT'
    : 'TAKEOUT WEIGHT';
  ctx.font = `800 13px ${FONT}`;
  const lw = ctx.measureText(label).width + 22;
  const lx = Math.max(70, Math.min(1210 - lw, rest.x > 880 ? rest.x - lw - 30 : rest.x - lw / 2));
  const ly = Math.max(SHEET.y + 8, rest.y - 66);
  pill(ctx, lx, ly, lw, 24, 'rgba(6,26,42,.85)', 'rgba(255,180,120,.75)');
  ctx.fillStyle = '#ffd9b8'; ctx.textAlign = 'center';
  ctx.fillText(label, lx + lw / 2, ly + 16);
  // Delivery stone in the hack, with a curl arc and spin meter.
  drawStone(ctx, { id: 999, team: 'ember', x: SHEET.hackX, y: CENTRE_Y, angle: aim.spin * 0.7, trail: [] }, g, t);
  ctx.strokeStyle = 'rgba(194,74,18,.85)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  const dir = aim.spin >= 0 ? 1 : -1;
  ctx.beginPath();
  ctx.arc(SHEET.hackX, CENTRE_Y, 27, dir > 0 ? -0.4 : Math.PI + 0.4,
          dir > 0 ? 1.15 : Math.PI - 1.15, dir < 0);
  ctx.stroke();
  const tipA = dir > 0 ? 1.15 : Math.PI - 1.15;
  const tipX = SHEET.hackX + Math.cos(tipA) * 27, tipY = CENTRE_Y + Math.sin(tipA) * 27;
  ctx.fillStyle = '#c24a12';
  ctx.beginPath();
  ctx.moveTo(tipX + dir * 3, tipY + 7); ctx.lineTo(tipX - 7, tipY - 2); ctx.lineTo(tipX + 6, tipY - 5);
  ctx.closePath(); ctx.fill();
  const spinTxt = aim.spin < -0.15 ? '⟲ curl left' : aim.spin > 0.15 ? 'curl right ⟳' : 'straight';
  ctx.fillStyle = '#173a52'; ctx.font = `800 15px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText(spinTxt, SHEET.hackX, CENTRE_Y - 42);
  // Spin meter.
  const mx = SHEET.hackX - 46, my = CENTRE_Y + 52, mw = 92;
  ctx.fillStyle = 'rgba(6,26,42,.55)'; roundRect(ctx, mx, my, mw, 9, 4.5); ctx.fill();
  ctx.fillStyle = '#ff7a3c';
  const marker = mx + mw * (aim.spin + 1) / 2;
  ctx.beginPath(); ctx.arc(marker, my + 4.5, 6, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = 'rgba(23,58,82,.75)'; ctx.font = `700 11px ${FONT}`;
  ctx.fillText('A', mx + 4, my + 24); ctx.fillText('D', mx + mw - 4, my + 24);
}

// Frost telegraphs its shot while it reads the house.
function drawAiTelegraph(ctx, g, t) {
  if (g.state !== 'aiWait' || !g.aiPlan) return;
  const plan = g.aiPlan;
  let px = SHEET.hackX, py = CENTRE_Y;
  let vx = plan.vx, vy = plan.vy;
  ctx.fillStyle = 'rgba(53,196,232,.75)';
  for (let i = 0; i < 200; i++) {
    const sp = Math.hypot(vx, vy); if (sp < 30) break;
    const ux = vx / sp, uy = vy / sp;
    const curl = plan.spin * CURL * Math.min(1, 90 / (sp + 40));
    vx += (-uy * curl - ux * FRICTION) * 0.045;
    vy += (ux * curl - uy * FRICTION) * 0.045;
    px += vx * 0.045; py += vy * 0.045;
    if (i % 3 === 0) { ctx.beginPath(); ctx.arc(px, py, 3, 0, TAU); ctx.fill(); }
    if (px > plan.tx + 6) break;
  }
  ctx.strokeStyle = 'rgba(53,196,232,.9)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(plan.tx, plan.ty, 13 + Math.sin(t * 6) * 2.5, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.arc(plan.tx, plan.ty, 3.4, 0, TAU);
  ctx.fillStyle = '#35c4e8'; ctx.fill();
  drawStone(ctx, { id: 998, team: 'frost', x: SHEET.hackX, y: CENTRE_Y, angle: plan.spin * 0.7, trail: [] }, g, t);
}

// ---------- particles & rings ----------

function drawParticles(ctx, g) {
  for (const p of g.particles) {
    const a = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    if (p.shape === 'confetti') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0);
      ctx.fillRect(-p.r, -p.r * 0.55, p.r * 2, p.r * 1.1);
      ctx.restore();
    } else if (p.shape === 'streak') {
      ctx.strokeStyle = p.color; ctx.lineWidth = p.r * 0.8; ctx.lineCap = 'round';
      line(ctx, p.x, p.y, p.x - p.vx * 0.045, p.y - p.vy * 0.045);
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawRings(ctx, g) {
  if (!g.rings) return;
  for (const ring of g.rings) {
    ctx.globalAlpha = Math.max(0, ring.life / ring.maxLife) * 0.8;
    ctx.strokeStyle = ring.color; ctx.lineWidth = ring.width || 3;
    ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.r, 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// First-stone coach: three big steps, shown only until your first delivery
// settles, so a new player is playing — not reading — within seconds.
function drawCoach(ctx, g, t) {
  const step = g.state === 'power' ? 2 : g.state === 'sliding' ? 3 : 1;
  const text = step === 1 ? 'STEP 1 · AIM with the mouse — the dots show the curl'
    : step === 2 ? 'STEP 2 · RELEASE in the green HOUSE zone!'
    : 'STEP 3 · HOLD mouse / S to SWEEP it home! 🧹';
  ctx.font = `900 21px ${FONT}`;
  const w = ctx.measureText(text).width + 92;
  const bob = Math.sin(t * 5) * 2;
  pill(ctx, 640 - w / 2, 114 + bob, w, 42, 'rgba(120,44,4,.94)', '#ffc947');
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  ctx.fillText(text, 640 + 30, 142 + bob);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.arc(640 - w / 2 + 22 + i * 17, 135 + bob, 6, 0, TAU);
    ctx.fillStyle = i < step ? '#ffc947' : 'rgba(255,255,255,.35)'; ctx.fill();
  }
}

// ---------- HUD ----------

function pill(ctx, x, y, w, h, fill, stroke) {
  ctx.fillStyle = fill; roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.4; ctx.stroke(); }
}

function miniStone(ctx, x, y, team, filled) {
  const c = TEAM[team];
  ctx.beginPath(); ctx.arc(x, y, 7.5, 0, TAU);
  ctx.fillStyle = filled ? '#5b6773' : 'rgba(120,150,175,.22)'; ctx.fill();
  ctx.strokeStyle = filled ? 'rgba(255,255,255,.5)' : 'rgba(140,180,210,.3)';
  ctx.lineWidth = 1.2; ctx.stroke();
  if (filled) {
    ctx.fillStyle = c.main; roundRect(ctx, x - 5.5, y - 2.2, 11, 4.4, 2.2); ctx.fill();
  }
}

function drawHud(ctx, g, t) {
  const panel = ctx.createLinearGradient(0, 10, 0, 102);
  panel.addColorStop(0, 'rgba(16,52,80,.9)'); panel.addColorStop(0.5, 'rgba(7,28,47,.92)'); panel.addColorStop(1, 'rgba(3,15,27,.94)');
  ctx.fillStyle = panel; roundRect(ctx, 56, 12, 1168, 90, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,71,.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.22)';
  line(ctx, 72, 14.5, 1208, 14.5);
  const e = TEAM.ember, f = TEAM.frost;

  // Ember, left.
  miniStone(ctx, 92, 42, 'ember', true);
  ctx.textAlign = 'left'; ctx.fillStyle = e.main; ctx.font = `900 29px ${FONT}`;
  ctx.fillText('EMBER', 110, 52);
  ctx.fillStyle = 'rgba(255,196,155,.85)'; ctx.font = `700 15px ${FONT}`;
  ctx.fillText('(you)', 228, 52);
  ctx.fillStyle = '#fff'; ctx.font = `900 46px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText(String(g.score.ember), 352, 58);
  for (let i = 0; i < 8; i++) miniStone(ctx, 92 + i * 21, 80, 'ember', i < g.left.ember);
  ctx.fillStyle = 'rgba(190,225,245,.7)'; ctx.font = `700 12px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillText('stones', 268, 84);

  // Frost, right, mirrored.
  miniStone(ctx, 1188, 42, 'frost', true);
  ctx.textAlign = 'right'; ctx.fillStyle = f.main; ctx.font = `900 29px ${FONT}`;
  ctx.fillText('FROST', 1170, 52);
  ctx.fillStyle = 'rgba(189,239,255,.85)'; ctx.font = `700 15px ${FONT}`;
  ctx.fillText('(CPU)', 1052, 52);
  ctx.fillStyle = '#fff'; ctx.font = `900 46px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText(String(g.score.frost), 928, 58);
  for (let i = 0; i < 8; i++) miniStone(ctx, 1188 - i * 21, 80, 'frost', i < g.left.frost);
  ctx.fillStyle = 'rgba(190,225,245,.7)'; ctx.font = `700 12px ${FONT}`; ctx.textAlign = 'right';
  ctx.fillText('stones', 1012, 84);

  // Centre: end, hammer badge, per-end chips.
  ctx.textAlign = 'center'; ctx.fillStyle = '#eaf7ff'; ctx.font = `900 24px ${FONT}`;
  ctx.fillText(`🏆 ${g.cup && g.cup.stage === 1 ? 'FINAL' : 'SEMIFINAL'} · END ${g.end}/${g.totalEnds}`, 640, 40);
  for (let i = 0; i < g.totalEnds; i++) {
    ctx.beginPath(); ctx.arc(640 + (i - (g.totalEnds - 1) / 2) * 18, 52, 4.6, 0, TAU);
    ctx.fillStyle = i < g.end - 1 ? '#7ee787' : i === g.end - 1 ? '#ffd94d' : 'rgba(150,190,220,.35)';
    ctx.fill();
  }
  const hammerTeam = TEAM[g.hammer];
  const hLabel = `HAMMER · ${hammerTeam.name}`;
  ctx.font = `800 14px ${FONT}`;
  const hw = ctx.measureText(hLabel).width + 34;
  pill(ctx, 640 - hw / 2, 62, hw, 24, 'rgba(255,217,77,.16)', 'rgba(255,217,77,.55)');
  ctx.fillStyle = '#ffd94d'; ctx.fillText('🔨', 640 - hw / 2 + 15, 79);
  ctx.fillStyle = '#ffe9a8'; ctx.fillText(hLabel, 640 + 9, 79);
  // Per-end score chips, bottom centre of the panel.
  if (g.endScores.length) {
    ctx.font = `800 13px ${FONT}`;
    const label = g.endScores.map((s, i) =>
      `E${i + 1} ${s.team ? TEAM[s.team].name[0] + '+' + s.points : '0'}`).join('   ');
    ctx.fillStyle = 'rgba(170,215,240,.8)';
    ctx.fillText(label, 640, 99);
  }
  // Turn indicator glow on the active team's side.
  const active = g.state === 'aim' || g.state === 'power' ? 'ember'
    : g.state === 'aiWait' ? 'frost' : null;
  if (active) {
    const ax = active === 'ember' ? 66 : 906;
    ctx.strokeStyle = TEAM[active].glow; ctx.lineWidth = 2.4;
    roundRect(ctx, ax, 20, 308, 74, 12); ctx.stroke();
  }
}

function drawBottomBar(ctx, g, t) {
  if (g.state === 'power') { drawPowerMeter(ctx, g); return; }
  // Message pill, centred under the sheet.
  if (g.message) {
    ctx.font = `800 19px ${FONT}`;
    const w = Math.min(880, ctx.measureText(g.message).width + 48);
    pill(ctx, 640 - w / 2, 634, w, 36, 'rgba(5,22,37,.88)', 'rgba(140,210,245,.35)');
    ctx.fillStyle = '#eaf7ff'; ctx.textAlign = 'center';
    ctx.fillText(g.message, 640, 658);
  }
  if (g.hint) {
    ctx.font = `600 14.5px ${FONT}`; ctx.fillStyle = 'rgba(190,225,245,.8)';
    ctx.textAlign = 'center';
    ctx.fillText(g.hint, 640, 694);
  }
  // Shot-stone pill, bottom right, clear of the boards.
  if (g.shotInfo) {
    ctx.font = `800 15px ${FONT}`;
    const w = ctx.measureText(g.shotInfo.text).width + 36;
    const c = TEAM[g.shotInfo.team];
    pill(ctx, 1224 - w, 634, w, 32, 'rgba(5,22,37,.88)', c.glow);
    ctx.fillStyle = c.main; ctx.textAlign = 'center';
    ctx.fillText(g.shotInfo.text, 1224 - w / 2, 655);
  }
  ctx.font = `600 13px ${FONT}`; ctx.fillStyle = 'rgba(160,205,232,.6)';
  ctx.textAlign = 'left';
  ctx.fillText('H help · M mute · P pause', 60, 655);
}

function drawPowerMeter(ctx, g) {
  const x = 350, y = 668, w = 580, h = 20;
  ctx.fillStyle = 'rgba(5,22,37,.92)'; roundRect(ctx, x - 34, y - 46, w + 68, 92, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,120,.5)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#ffd9b8'; ctx.font = `900 16px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillText('WEIGHT', x - 16, y - 18);
  ctx.fillStyle = 'rgba(220,240,252,.85)'; ctx.font = `700 14px ${FONT}`; ctx.textAlign = 'right';
  ctx.fillText('release SPACE / mouse to deliver', x + w + 16, y - 18);
  // Zone track: hogged / guard / house / takeout, from the real speeds.
  const marks = g.aim.marks || { hog: 0.3, guard: 0.42, button: 0.5, takeout: 0.72 };
  const zones = [
    [0, marks.hog, 'rgba(214,48,49,.55)', 'HOGGED'],
    [marks.hog, marks.guard, 'rgba(53,196,232,.5)', 'GUARD'],
    [marks.guard, marks.takeout, 'rgba(126,231,135,.5)', 'HOUSE'],
    [marks.takeout, 1, 'rgba(255,90,60,.6)', 'TAKEOUT'],
  ];
  ctx.save(); roundRect(ctx, x, y, w, h, 10); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(x, y, w, h);
  for (const [a, b, col] of zones) {
    ctx.fillStyle = col; ctx.fillRect(x + w * a, y, w * (b - a), h);
  }
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#35c4e8'); grad.addColorStop(0.5, '#7ee787');
  grad.addColorStop(0.78, '#ffd94d'); grad.addColorStop(1, '#ff5a3c');
  ctx.globalAlpha = 0.88; ctx.fillStyle = grad;
  ctx.fillRect(x, y, Math.max(8, w * g.aim.power), h);
  ctx.globalAlpha = 1;
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.4;
  roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  // Button tick and zone labels.
  ctx.fillStyle = '#fff'; ctx.fillRect(x + w * marks.button - 2, y - 6, 4, h + 12);
  ctx.font = `800 12px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(205,235,250,.8)';
  for (const [a, b, , label] of zones) {
    const lx = label === 'GUARD' ? x + w * a + 24
      : label === 'HOUSE' ? x + w * (a + b) / 2 + 22
      : x + w * (a + b) / 2;
    ctx.fillText(label, lx, y + h + 18);
  }
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
  ctx.fillText('BUTTON', x + w * marks.button + 16, y - 12);
  // Needle.
  const nx = x + w * g.aim.power;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(nx, y - 9); ctx.lineTo(nx - 7, y - 19); ctx.lineTo(nx + 7, y - 19);
  ctx.closePath(); ctx.fill();
  ctx.font = `900 16px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillText(`${Math.round(g.aim.power * 100)}%`, x + w + 14, y + 16);
}

// ---------- trick-shot challenge ----------

function glassPanel(ctx, x, y, w, h, r = 16) {
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, 'rgba(20,60,92,.88)');
  grad.addColorStop(0.5, 'rgba(8,32,54,.9)');
  grad.addColorStop(1, 'rgba(3,16,29,.93)');
  ctx.fillStyle = grad; roundRect(ctx, x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,71,.6)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 1;
  line(ctx, x + 14, y + 2.5, x + w - 14, y + 2.5);
}

function drawChallengeTarget(ctx, g, t) {
  const def = g.challenge.def;
  if (!def) return;
  if (!def.target) { drawMarkedStones(ctx, g, t); return; }
  const { x, y, r, label } = def.target;
  const pulse = 1 + Math.sin(t * 4.5) * 0.05;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(x, y, 4, x, y, r * 1.9);
  glow.addColorStop(0, 'rgba(255,201,71,.4)');
  glow.addColorStop(1, 'rgba(255,201,71,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, r * 1.9, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r * pulse, 0, TAU);
  ctx.fillStyle = 'rgba(255,201,71,.16)'; ctx.fill();
  ctx.strokeStyle = '#ffc947'; ctx.lineWidth = 3.4;
  ctx.setLineDash([11, 7]); ctx.lineDashOffset = -t * 26; ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, TAU);
  ctx.strokeStyle = 'rgba(255,233,168,.85)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffc947'; star(ctx, x, y, 9);
  if (label) {
    ctx.font = `900 14px ${FONT}`;
    const w = ctx.measureText(label).width + 26;
    pill(ctx, x - w / 2, y - r - 40, w, 26, 'rgba(58,38,2,.92)', 'rgba(255,201,71,.9)');
    ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'center';
    ctx.fillText(label, x, y - r - 22);
  }
  drawMarkedStones(ctx, g, t);
}

function drawMarkedStones(ctx, g, t) {
  // Mark the stones that must be removed.
  for (const id of g.challenge.targetIds || []) {
    const st = g.stones.find(s => s.id === id && !s.out);
    if (!st) continue;
    ctx.strokeStyle = '#ff5a3c'; ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]); ctx.lineDashOffset = t * 18;
    ctx.beginPath(); ctx.arc(st.x, st.y, SHEET.stoneR + 8, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = `900 12px ${FONT}`;
    const mw = ctx.measureText('✕ OUT').width + 18;
    pill(ctx, st.x - mw / 2, st.y - SHEET.stoneR - 34, mw, 20,
      'rgba(120,18,6,.94)', 'rgba(255,140,110,.95)');
    ctx.fillStyle = '#ffe2d8'; ctx.textAlign = 'center';
    ctx.fillText('✕ OUT', st.x, st.y - SHEET.stoneR - 20);
  }
}

function drawChallengeHud(ctx, g, t) {
  const ch = g.challenge;
  glassPanel(ctx, 56, 12, 1168, 90);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffc947'; ctx.font = `900 15px ${FONT}`;
  ctx.fillText('★ TRICK SHOT CHALLENGE', 84, 42);
  ctx.fillStyle = '#ffffff'; ctx.font = `900 30px ${FONT}`;
  ctx.fillText(ch.def ? ch.def.name : '', 84, 78);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#cdeffb'; ctx.font = `700 19px ${FONT}`;
  ctx.fillText(ch.def ? ch.def.objective : '', 640, 52);
  for (let i = 0; i < ch.totalLevels; i++) {
    const cx = 640 + (i - (ch.totalLevels - 1) / 2) * 64;
    const done = ch.results[i] != null;
    pill(ctx, cx - 27, 64, 54, 26,
      done ? 'rgba(255,201,71,.9)' : i === ch.level ? 'rgba(255,122,60,.92)' : 'rgba(20,55,84,.85)',
      'rgba(255,255,255,.35)');
    ctx.fillStyle = done || i === ch.level ? '#fff' : '#9fd8f2';
    ctx.font = `900 14px ${FONT}`;
    ctx.fillText(done ? String(ch.results[i]) : `${i + 1}`, cx, 82);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(205,239,251,.85)'; ctx.font = `800 14px ${FONT}`;
  ctx.fillText('TOTAL', 1196, 42);
  ctx.fillStyle = '#ffc947'; ctx.font = `900 40px ${FONT}`;
  ctx.fillText(String(ch.score), 1196, 82);
  ctx.fillStyle = 'rgba(205,239,251,.7)'; ctx.font = `700 13px ${FONT}`;
  ctx.fillText('/ 5000', 1196, 99);
}

function drawChallengeEnd(ctx, g, t) {
  ctx.fillStyle = 'rgba(2,10,20,.68)'; ctx.fillRect(0, 0, 1280, 720);
  drawAurora(ctx, t + 3, 1.1);
  const ch = g.challenge;
  const stars = ch.score >= 3800 ? 3 : ch.score >= 2600 ? 2 : ch.score >= 1400 ? 1 : 0;
  ctx.textAlign = 'center';
  ctx.font = `900 64px ${FONT}`;
  const grad = ctx.createLinearGradient(340, 0, 940, 0);
  grad.addColorStop(0, '#ff7a3c'); grad.addColorStop(0.5, '#ffe9a8'); grad.addColorStop(1, '#35c4e8');
  ctx.fillStyle = grad;
  ctx.shadowColor = 'rgba(255,201,71,.55)'; ctx.shadowBlur = 30;
  ctx.fillText('TRICK SHOT MASTER', 640, 170);
  ctx.shadowBlur = 0;
  ctx.font = `900 54px ${FONT}`;
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < stars ? '#ffc947' : 'rgba(140,180,210,.3)';
    ctx.fillText('★', 640 + (i - 1) * 72, 248);
  }
  ctx.fillStyle = '#fff'; ctx.font = `900 72px ${FONT}`;
  ctx.fillText(`${ch.score}`, 640, 340);
  ctx.fillStyle = '#cdeffb'; ctx.font = `800 20px ${FONT}`;
  ctx.fillText('points out of 5000', 640, 374);
  glassPanel(ctx, 440, 402, 400, 168, 18);
  ch.results.forEach((pts, i) => {
    ctx.textAlign = 'left'; ctx.fillStyle = '#cdeffb'; ctx.font = `700 19px ${FONT}`;
    ctx.fillText(`${i + 1}. ${ch.names[i]}`, 478, 440 + i * 28);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffc947'; ctx.font = `900 19px ${FONT}`;
    ctx.fillText(String(pts), 802, 440 + i * 28);
  });
  ctx.textAlign = 'center';
  const pulse = 0.78 + 0.22 * Math.sin(t * 4);
  ctx.globalAlpha = pulse;
  ctx.font = `900 25px ${FONT}`; ctx.fillStyle = '#ffd94d';
  ctx.fillText('ENTER — run it again      T — title      M — match', 640, 636);
  ctx.globalAlpha = 1;
}

// ---------- banner, title, match end, help ----------

function drawBanner(ctx, g, t) {
  const b = g.banner;
  const inF = Math.min(1, b.t / 0.32);
  const ease = 1 - Math.pow(1 - inF, 3);
  const outF = Math.min(1, Math.max(0, (b.dur - b.t) / 0.4));
  ctx.save();
  ctx.globalAlpha = Math.min(ease, outF);
  const w = 620, h = 108;
  const x = 500 - w / 2 - (1 - ease) * 90, y = 292;
  ctx.fillStyle = 'rgba(4,18,31,.9)'; roundRect(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = b.color || 'rgba(140,210,245,.6)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = b.color || '#9fd8f2';
  roundRect(ctx, x, y, 10, h, 5); ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff'; ctx.font = `900 44px ${FONT}`;
  ctx.shadowColor = b.color || 'transparent'; ctx.shadowBlur = 18;
  ctx.fillText(b.title, x + w / 2 + 5, y + 52);
  ctx.shadowBlur = 0;
  if (b.sub) {
    let size = 20;
    ctx.font = `700 ${size}px ${FONT}`;
    while (ctx.measureText(b.sub).width > w - 56 && size > 13) {
      size -= 1; ctx.font = `700 ${size}px ${FONT}`;
    }
    ctx.fillStyle = '#bfe6f7';
    ctx.fillText(b.sub, x + w / 2 + 5, y + 84);
  }
  ctx.restore();
}

function drawTitle(ctx, g, t) {
  // Cinematic veil: near-black on the left where the type lives, the lit
  // house glowing through on the right.
  const veil = ctx.createLinearGradient(0, 0, 1280, 0);
  veil.addColorStop(0, 'rgba(2,9,18,.94)');
  veil.addColorStop(0.46, 'rgba(2,11,22,.82)');
  veil.addColorStop(0.72, 'rgba(2,12,24,.42)');
  veil.addColorStop(1, 'rgba(2,12,24,.3)');
  ctx.fillStyle = veil; ctx.fillRect(0, 0, 1280, 720);
  const floor = ctx.createLinearGradient(0, 520, 0, 720);
  floor.addColorStop(0, 'rgba(2,9,18,0)'); floor.addColorStop(1, 'rgba(2,9,18,.88)');
  ctx.fillStyle = floor; ctx.fillRect(0, 520, 1280, 200);
  drawAurora(ctx, t + 2, 1.35);
  drawSnow(ctx, t, 0.9);

  // Hero composition right: glowing house rings behind a giant stone.
  const bob = Math.sin(t * 1.5) * 5;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const heroGlow = ctx.createRadialGradient(950, 368, 30, 950, 368, 330);
  heroGlow.addColorStop(0, 'rgba(64,200,255,.34)');
  heroGlow.addColorStop(0.55, 'rgba(64,255,190,.13)');
  heroGlow.addColorStop(1, 'rgba(64,200,255,0)');
  ctx.fillStyle = heroGlow;
  ctx.beginPath(); ctx.arc(950, 368, 330, 0, TAU); ctx.fill();
  ctx.restore();
  for (const [r, col, lw] of [[238, 'rgba(30,127,224,.5)', 34], [168, 'rgba(240,58,46,.42)', 30],
                              [104, 'rgba(255,255,255,.3)', 22]]) {
    ctx.beginPath(); ctx.arc(950, 368, r, 0, TAU);
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(950, 368, 262, 0, TAU);
  ctx.strokeStyle = 'rgba(255,201,71,.75)'; ctx.lineWidth = 3;
  ctx.setLineDash([4, 14]); ctx.lineDashOffset = -t * 12; ctx.stroke(); ctx.setLineDash([]);
  drawStone(ctx, { id: 902, team: 'frost', x: 1146, y: 548 - bob, angle: -0.5, trail: [] }, g, t, 3.1);
  drawStone(ctx, { id: 903, team: 'ember', x: 742, y: 566 + bob, angle: 1.2, trail: [] }, g, t, 2.2);
  drawStone(ctx, { id: 901, team: 'ember', x: 950, y: 368 + bob, angle: -0.42, trail: [] }, g, t, 4.3);

  // Type block, left aligned, stacked huge.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffc947'; ctx.font = `900 17px ${FONT}`;
  ctx.fillText('★  EMBER  vs  FROST  ·  UNDER THE NORTHERN LIGHTS', 88, 118);
  ctx.font = `900 118px ${FONT}`;
  const grad = ctx.createLinearGradient(80, 0, 700, 0);
  grad.addColorStop(0, '#ff8a3c'); grad.addColorStop(0.52, '#ffe9c9'); grad.addColorStop(1, '#35c4e8');
  ctx.fillStyle = grad;
  ctx.shadowColor = 'rgba(80,220,255,.55)'; ctx.shadowBlur = 34;
  ctx.fillText('AURORA', 82, 232);
  ctx.fillText('CURLING', 82, 348);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffc947'; ctx.fillRect(88, 372, 210, 5);
  ctx.fillStyle = '#e6f5ff'; ctx.font = `700 22px ${FONT}`;
  ctx.fillText('Win the Aurora Cup: beat Frost in the semifinal,', 88, 410);
  ctx.fillText('then face the Champion skip in the final. 🏆', 88, 440);
  // How to play in three chips — no manual needed.
  [['① AIM', 'mouse'], ['② HOLD + RELEASE', 'weight'], ['③ SWEEP', 'mouse / S']].forEach(([a, b], i) => {
    const x = 88 + i * 134;
    pill(ctx, x, 452, 126, 40, 'rgba(8,32,52,.88)', 'rgba(255,201,71,.65)');
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffc947'; ctx.font = `900 14.5px ${FONT}`;
    ctx.fillText(a, x + 63, 470);
    ctx.fillStyle = '#cdeffb'; ctx.font = `700 12.5px ${FONT}`;
    ctx.fillText(b, x + 63, 486);
  });

  // Two big mode buttons.
  const pulse = 1 + Math.sin(t * 4) * 0.012;
  ctx.save(); ctx.translate(88 + 196, 528); ctx.scale(pulse, pulse);
  const btn = ctx.createLinearGradient(-196, 0, 196, 0);
  btn.addColorStop(0, '#ff8a3c'); btn.addColorStop(1, '#e83a1e');
  ctx.shadowColor = 'rgba(255,122,60,.65)'; ctx.shadowBlur = 26;
  ctx.fillStyle = btn; roundRect(ctx, -196, -34, 392, 68, 34); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,233,200,.9)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = `900 27px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('▶  PLAY THE CUP', 0, 2);
  ctx.font = `700 15px ${FONT}`; ctx.fillStyle = 'rgba(255,240,220,.92)';
  ctx.fillText('Semifinal · 2 ends · you throw first', 0, 24);
  ctx.restore();
  glassPanel(ctx, 88, 556, 392, 62, 31);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffc947'; ctx.font = `900 24px ${FONT}`;
  ctx.fillText('★ TRICK SHOT CHALLENGE', 284, 584);
  ctx.fillStyle = '#cdeffb'; ctx.font = `700 15px ${FONT}`;
  ctx.fillText('5 set shots · 5000 points', 284, 606);

  // Difficulty, compact, bottom right of the type block.
  const levels = [['casual', '🌱 CASUAL'], ['club', '🎯 CLUB'], ['champion', '👑 CHAMPION']];
  ctx.textAlign = 'left';
  ctx.font = `800 13px ${FONT}`; ctx.fillStyle = 'rgba(205,239,251,.8)';
  ctx.fillText('FROST DIFFICULTY (1/2/3)', 88, 656);
  levels.forEach(([name, label], i) => {
    const x = 88 + i * 136, sel = g.difficulty === name;
    pill(ctx, x, 664, 128, 34,
      sel ? 'rgba(255,150,60,.95)' : 'rgba(8,32,52,.82)',
      sel ? '#ffe9c9' : 'rgba(140,220,250,.5)');
    ctx.fillStyle = sel ? '#fff' : '#cdeffb';
    ctx.font = `900 15px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(label, x + 64, 686);
  });
  ctx.textAlign = 'right';
  ctx.font = `600 15px ${FONT}`; ctx.fillStyle = 'rgba(205,239,251,.85)';
  ctx.fillText('🏆 SEMIFINAL → FINAL → CHAMPION', 1216, 678);
  ctx.fillStyle = 'rgba(160,205,232,.65)'; ctx.font = `600 13.5px ${FONT}`;
  ctx.fillText('ENTER match · C challenge · H help · M mute', 1216, 700);
}

function drawMatchEnd(ctx, g, t) {
  ctx.fillStyle = 'rgba(3,13,24,.62)'; ctx.fillRect(0, 0, 1280, 720);
  drawAurora(ctx, t + 4, 0.8);
  const won = g.score.ember > g.score.frost, tied = g.score.ember === g.score.frost;
  ctx.textAlign = 'center';
  ctx.font = `900 80px ${FONT}`;
  ctx.fillStyle = won ? '#ff9a5c' : tied ? '#ffe9c9' : '#5fd2f2';
  ctx.shadowColor = 'rgba(80,220,255,.6)'; ctx.shadowBlur = 32;
  const stage = g.cup ? g.cup.stage : 0;
  ctx.fillText(won ? (stage === 1 ? '🏆 CUP CHAMPION!' : '🏆 SEMIFINAL WON!')
    : tied ? '🤝 DEAD HEAT' : 'FROST TAKES IT', 620, 232);
  ctx.shadowBlur = 0;
  ctx.font = `900 62px ${FONT}`; ctx.fillStyle = '#fff';
  ctx.fillText(`${g.score.ember} — ${g.score.frost}`, 620, 316);
  ctx.font = `700 20px ${FONT}`; ctx.fillStyle = '#bfe6f7';
  const ends = g.endScores.map((s, i) =>
    `E${i + 1}: ${s.team ? TEAM[s.team].name + ' +' + s.points : 'blank'}`).join('    ·    ');
  ctx.fillText(ends, 620, 362);
  for (let i = 0; i < 3; i++) {
    drawStone(ctx, {
      id: 910 + i, team: won ? 'ember' : 'frost',
      x: 500 + i * 120, y: 452 + Math.sin(t * 3 + i) * 7, angle: i * 0.9, trail: [],
    }, g, t, 1.9);
  }
  const pulse = 0.78 + 0.22 * Math.sin(t * 4);
  ctx.globalAlpha = pulse;
  ctx.font = `900 27px ${FONT}`; ctx.fillStyle = '#ffd94d';
  ctx.fillText(won && stage === 0 ? 'Press ENTER — the FINAL vs CHAMPION Frost 👑'
    : won ? 'Press ENTER — defend the Cup'
    : `Press ENTER — retry the ${stage === 1 ? 'FINAL' : 'SEMIFINAL'}`, 620, 566);
  ctx.globalAlpha = 1;
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(3,14,25,.88)'; roundRect(ctx, 280, 40, 720, 640, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(140,210,245,.55)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = `900 34px ${FONT}`;
  ctx.fillText('How to play', 336, 100);
  ctx.font = `600 19px ${FONT}`; ctx.fillStyle = '#dff4ff';
  const rows = [
    '🎯  Mouse — aim the delivery line (the dots predict the curl)',
    '⟲ ⟳  A / D or ← / → — set the curl (spin)',
    '💪  Hold SPACE or mouse — charge weight, release to deliver',
    '🧹  Hold mouse or S while sliding — sweep: the stone runs',
    '      farther and straighter. Frost sweeps its own stones too!',
    '🛡️  Free guard zone: for the first five stones of an end, a',
    '      guard in front of the house cannot be removed.',
    '🔨  The hammer team throws the last stone of the end.',
    '🏠  Only the closest stone scores: 1 point per stone nearer',
    '      the button than every rival stone (gold-ringed).',
    '⚠️  Stop short of the hog line untouched and the stone is',
    '      removed. Past the back line is out of play too.',
    '',
    '🏆  Aurora Cup: 2-end semifinal, then a 3-end final',
    '      against Champion Frost. Win to advance!',
    '👑  Difficulty: 1 Casual · 2 Club (default) · 3 Champion.',
    '      Champion Frost plans by simulation with lookahead —',
    '      beat it and you have really earned it.',
    '',
    '★  Trick Shot Challenge (C on the title screen): five set',
    '      shots — button draw, around the guard, takeout, freeze',
    '      and the double — scored out of 5000.',
    '',
    'P pause · M mute · R restart · H close help',
  ];
  rows.forEach((r, i) => ctx.fillText(r, 336, 142 + i * 26));
}

function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
