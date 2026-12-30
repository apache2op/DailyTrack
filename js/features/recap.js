// Generate a shareable weekly recap image locally with Canvas. No server needed.
import { store } from '../data/store.js';
import { todayISO, formatWeekRange, startOfWeek, addDays, formatDateMedium } from '../core/dates.js';
import {
  getWeeklyReview, getBestFlameHabit, getDayAggregate,
} from '../core/stats.js';
import { downloadBlob } from '../core/util.js';
import { accessiblePalette, resolveTheme } from '../ui/theme.js';

const TIER_SCALES = { spark: 0.58, small: 0.7, medium: 0.82, big: 0.94, mega: 1.06 };

function mixHex(hexA, hexB, amount) {
  const a = hexA.replace('#', '');
  const b = hexB.replace('#', '');
  const pa = [0, 2, 4].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [0, 2, 4].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `#${pa.map((v, i) => Math.round(v * (1 - amount) + pb[i] * amount).toString(16).padStart(2, '0')).join('')}`;
}

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function fitText(ctx, text, x, y, maxWidth, {
  font = '600 40px "Roboto Mono", sans-serif', color = '#231E1A', align = 'left', minSize = 24,
} = {}) {
  let size = Number((/(\d+)px/.exec(font) || [])[1] || 40);
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  let current = font;
  while (size > minSize) {
    current = font.replace(/\d+px/, `${size}px`);
    ctx.font = current;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 2;
  }
  ctx.font = current.replace(/\d+px/, `${size}px`);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y, maxWidth);
}

function drawFlame(ctx, cx, topY, scale, style, lit) {
  ctx.save();
  // soft glow
  const glow = ctx.createRadialGradient(cx, topY + 150 * scale, 10, cx, topY + 150 * scale, 190 * scale);
  glow.addColorStop(0, style.glow);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, topY + 150 * scale, 190 * scale, 0, Math.PI * 2);
  ctx.fill();

  if (!lit) {
    ctx.strokeStyle = style.outer;
    ctx.lineCap = 'round';
    ctx.lineWidth = 6 * scale;
    // wick
    ctx.beginPath();
    ctx.moveTo(cx, topY + 215 * scale);
    ctx.lineTo(cx, topY + 165 * scale);
    ctx.stroke();
    // smoke curls
    ctx.strokeStyle = style.mid;
    ctx.lineWidth = 5 * scale;
    const smoke = (sx, sy, dir) => {
      ctx.beginPath();
      ctx.moveTo(cx + sx * scale, topY + sy * scale);
      ctx.bezierCurveTo(cx + (sx - 14 * dir) * scale, topY + (sy - 18) * scale, cx + (sx + 12 * dir) * scale, topY + (sy - 32) * scale, cx + (sx + 2 * dir) * scale, topY + (sy - 50) * scale);
      ctx.stroke();
    };
    smoke(-16, 148, 1);
    smoke(16, 146, -1);
    smoke(0, 128, 1);
    ctx.restore();
    return;
  }

  const s = scale * 4.2;
  ctx.translate(cx - 32 * s, topY);
  ctx.scale(s, s);
  const outer = new Path2D('M32 11c8 9 20 21 20 36 0 14-9 25-20 25s-20-11-20-25c0-15 12-27 20-36z');
  const mid = new Path2D('M32 35c5 5 11 11 11 19 0 8-5 14-11 14s-11-6-11-14c0-8 6-14 11-19z');
  const core = new Path2D('M32 50c2.4 3 5.5 5.5 5.5 9.5 0 4.2-2.5 7-5.5 7s-5.5-2.8-5.5-7c0-4 3.1-6.5 5.5-9.5z');
  ctx.fillStyle = style.outer;
  ctx.fill(outer);
  ctx.fillStyle = style.mid;
  ctx.fill(mid);
  ctx.fillStyle = style.core;
  ctx.fill(core);
  ctx.restore();
}

function drawBrandmark(ctx, x, y, size) {
  ctx.save();
  ctx.fillStyle = '#323437';
  roundRect(ctx, x, y, size, size, size * 0.24);
  ctx.fill();
  ctx.translate(x, y);
  const s = size / 64;
  ctx.scale(s, s);
  ctx.strokeStyle = '#e2b714';
  ctx.lineWidth = 5.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  roundRect(ctx, 5, 5, 54, 54, 14);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(28.4, 19.6);
  ctx.lineTo(28.4, 45.4);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(20.4, 37.5, 8.1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(40.4, 19.6);
  ctx.lineTo(40.4, 38.4);
  ctx.quadraticCurveTo(40.4, 44.7, 46.7, 44.7);
  ctx.lineTo(49.4, 44.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(35.4, 29);
  ctx.lineTo(49.6, 29);
  ctx.stroke();
  ctx.restore();
}

export async function generateRecapBlob() {
  try {
    await Promise.all([
      document.fonts.load('500 40px "Roboto Mono"'),
      document.fonts.load('600 40px "Lexend Deca"'),
    ]);
    await document.fonts.ready;
  } catch {
    // Canvas falls back to system fonts when the font API is unavailable.
  }
  const today = todayISO();
  const weekStartDay = store.state.settings.weekStart ?? 1;
  const settings = store.state.settings;
  const active = store.activeHabits();
  const entries = store.state.entries;
  const review = getWeeklyReview(store.state.habits, entries, today, weekStartDay);
  const best = getBestFlameHabit(store.state.habits, entries, today, weekStartDay);
  const weekStart = startOfWeek(today, weekStartDay);
  let activeDays = 0;
  for (let i = 0; i < 7; i += 1) {
    const d = addDays(weekStart, i);
    if (d > today) break;
    const agg = getDayAggregate(d, store.state.habits, entries, today, weekStartDay);
    if (agg.success > 0) activeDays += 1;
  }

  const W = 1080;
  const H = 1350;
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const M = 72;

  ctx.fillStyle = '#F7EEE2';
  ctx.fillRect(0, 0, W, H);
  let grad = ctx.createRadialGradient(W * 0.95, 30, 20, W * 0.95, 30, 720);
  grad.addColorStop(0, 'rgba(255,160,86,.55)');
  grad.addColorStop(1, 'rgba(255,160,86,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  grad = ctx.createRadialGradient(0, H, 20, 0, H, 620);
  grad.addColorStop(0, 'rgba(255,122,26,.16)');
  grad.addColorStop(1, 'rgba(255,122,26,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Header
  drawBrandmark(ctx, M, 62, 58);
  ctx.fillStyle = '#231E1A';
  ctx.font = '600 42px "Lexend Deca", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('dailytrack', M + 76, 92);
  ctx.font = '700 20px "Roboto Mono", sans-serif';
  ctx.fillStyle = '#8A7562';
  ctx.textAlign = 'right';
  const weekLabel = `Weekly recap · ${formatWeekRange(today, weekStartDay)}`;
  ctx.fillText(weekLabel, W - M, 92);

  // Headline
  ctx.textAlign = 'left';
  ctx.fillStyle = '#231E1A';
  ctx.font = '700 68px "Roboto Mono", sans-serif';
  ctx.fillText('This week, in habits.', M, 202);
  const namePart = settings.name ? `${settings.name}'s week in review` : 'Week in review';
  ctx.font = '500 26px "Roboto Mono", sans-serif';
  ctx.fillStyle = '#7A6756';
  ctx.fillText(`${namePart} · ${formatDateMedium(weekStart)} – ${formatDateMedium(today)}`, M + 2, 256);

  // Streak hero card
  const flame = best?.flame || null;
  const tier = flame?.tier || 'off';
  const palette = accessiblePalette(resolveTheme(settings).colors);
  const litFlame = tier !== 'off';
  const style = litFlame
    ? { bg1: palette.subAlt, bg2: palette.bg, fg: palette.text, sub: palette.sub, outer: palette.main, mid: mixHex(palette.main, '#ffffff', 0.28), core: mixHex(palette.main, '#ffffff', 0.58), glow: 'rgba(255,255,255,.07)' }
    : { bg1: palette.subAlt, bg2: palette.bg, fg: palette.text, sub: palette.sub, outer: palette.sub, mid: palette.sub, core: palette.sub, glow: 'rgba(0,0,0,0)' };
  const heroX = M;
  const heroY = 308;
  const heroW = W - M * 2;
  const heroH = 420;
  ctx.save();
  roundRect(ctx, heroX, heroY, heroW, heroH, 44);
  ctx.clip();
  let heroGrad = ctx.createLinearGradient(heroX, heroY, heroX + heroW, heroY + heroH);
  heroGrad.addColorStop(0, style.bg1);
  heroGrad.addColorStop(1, style.bg2);
  ctx.fillStyle = heroGrad;
  ctx.fillRect(heroX, heroY, heroW, heroH);
  const heroGlow = ctx.createRadialGradient(heroX + heroW * 0.82, heroY + 130, 10, heroX + heroW * 0.82, heroY + 130, 360);
  heroGlow.addColorStop(0, style.glow);
  heroGlow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = heroGlow;
  ctx.fillRect(heroX, heroY, heroW, heroH);
  ctx.strokeStyle = tier === 'off' ? 'rgba(255,255,255,.09)' : 'rgba(255,255,255,.2)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(heroX + heroW - 40, heroY + 20, 230, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // tier chip
  const rawFlameName = flame?.name || '';
  const chipText = tier === 'off' ? 'Flame is out' : (rawFlameName.toLowerCase().includes('flame') ? rawFlameName : `${rawFlameName} flame`);
  ctx.font = '700 20px "Roboto Mono", sans-serif';
  const chipW = ctx.measureText(chipText).width + 42;
  ctx.fillStyle = tier === 'off' ? 'rgba(255,255,255,.1)' : 'rgba(35,30,26,.1)';
  roundRect(ctx, heroX + 36, heroY + 34, chipW, 40, 20);
  ctx.fill();
  ctx.fillStyle = style.fg;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(chipText, heroX + 57, heroY + 55);

  // streak number
  const current = best?.streaks?.current ?? 0;
  const unit = best?.streaks?.unit || 'day';
  ctx.font = '700 170px "Roboto Mono", sans-serif';
  ctx.fillStyle = style.fg;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(String(current), heroX + 34, heroY + 240);
  const numW = ctx.measureText(String(current)).width;
  ctx.font = '600 38px "Roboto Mono", sans-serif';
  ctx.fillText(`${unit}${current === 1 ? '' : 's'}`, heroX + 52 + numW, heroY + 214);
  ctx.font = '600 23px "Roboto Mono", sans-serif';
  ctx.fillStyle = style.sub;
  ctx.fillText(`Best streak · ${best?.streaks?.best ?? 0} ${unit}${(best?.streaks?.best ?? 0) === 1 ? '' : 's'}`, heroX + 54 + numW, heroY + 246);

  // habit name / encouragement
  const heroHabit = best ? best.habit.name : 'Add a habit to light your flame';
  fitText(ctx, heroHabit, heroX + 40, heroY + 330, heroW - 360, {
    font: '600 38px "Roboto Mono", sans-serif', color: style.fg, minSize: 26,
  });
  ctx.font = '500 22px "Roboto Mono", sans-serif';
  ctx.fillStyle = style.sub;
  const heroLine = tier === 'off'
    ? 'A missed day puts it out, one check-in relights it.'
    : (flame?.description || 'Small steps, steady glow.');
  fitText(ctx, heroLine, heroX + 40, heroY + 372, heroW - 360, { font: '500 22px "Roboto Mono", sans-serif', color: style.sub, minSize: 17 });

  // flame art on right
  drawFlame(ctx, heroX + heroW - 168, heroY + 70, 1.02 * (TIER_SCALES[tier] || 1), style, tier !== 'off');

  // Stats tiles
  const tiles = [
    { label: 'CONSISTENCY', value: review.rate == null ? '-' : `${Math.round(review.rate * 100)}%`, sub: review.due ? `${review.success} of ${review.due} check-ins` : 'No check-ins due yet', tint: '#2F6B53' },
    { label: 'ACTIVE DAYS', value: String(activeDays), sub: activeDays === 1 ? 'day with a check-in' : 'days with a check-in', tint: '#C24F0B' },
    { label: 'JOURNAL LINES', value: String([...store.state.journal.values()].filter((n) => String(n.date) >= weekStart && String(n.date) <= today && (n.text?.trim() || n.mood || n.energy)).length), sub: 'reflections this week', tint: '#7A61C9' },
  ];
  const tileGap = 24;
  const tileW = (heroW - tileGap * 2) / 3;
  const tileY = 766;
  const tileH = 178;
  tiles.forEach((tile, i) => {
    const x = M + i * (tileW + tileGap);
    ctx.save();
    ctx.shadowColor = 'rgba(70,40,14,.12)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = '#FFFDF8';
    roundRect(ctx, x, tileY, tileW, tileH, 30);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#EFE3D4';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, tileY, tileW, tileH, 30);
    ctx.stroke();
    ctx.fillStyle = '#93806D';
    ctx.font = '700 18px "Roboto Mono", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(tile.label, x + 26, tileY + 48);
    ctx.fillStyle = '#231E1A';
    ctx.font = '700 70px "Roboto Mono", sans-serif';
    ctx.fillText(tile.value, x + 24, tileY + 126);
    ctx.fillStyle = '#8A7765';
    ctx.font = '500 19px "Roboto Mono", sans-serif';
    ctx.fillText(tile.sub, x + 26, tileY + 158);
  });

  // Top habit strip
  const stripY = 986;
  const stripH = 174;
  ctx.save();
  ctx.fillStyle = '#FFFDF8';
  ctx.shadowColor = 'rgba(70,40,14,.1)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 12;
  roundRect(ctx, M, stripY, heroW, stripH, 30);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#EFE3D4';
  ctx.lineWidth = 1.5;
  roundRect(ctx, M, stripY, heroW, stripH, 30);
  ctx.stroke();

  if (best?.habit) {
    ctx.fillStyle = palette.main;
    roundRect(ctx, M + 28, stripY + 38, 98, 98, 28);
    ctx.fill();
    ctx.fillStyle = palette.mainContrast;
    ctx.font = '700 50px "Roboto Mono", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(best.habit.name || 'H').trim().charAt(0).toUpperCase(), M + 77, stripY + 90);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#93806D';
    ctx.font = '700 18px "Roboto Mono", sans-serif';
    ctx.fillText('TOP HABIT THIS WEEK', M + 152, stripY + 58);
    fitText(ctx, best.habit.name, M + 150, stripY + 106, heroW - 380, { font: '700 42px "Roboto Mono", sans-serif', color: '#231E1A', minSize: 28 });
    ctx.fillStyle = '#7A6756';
    ctx.font = '500 22px "Roboto Mono", sans-serif';
    const streakBit = best.streaks.current > 0 ? ` · ${best.streaks.current} ${unit} streak` : ' · flame is resting';
    fitText(ctx, `${review.topHabit ? `${review.topHabit.count} check-in${review.topHabit.count === 1 ? '' : 's'} this week` : 'A new beginning this week'}${streakBit}`, M + 152, stripY + 140, heroW - 180, { font: '500 22px "Roboto Mono", sans-serif', color: '#7A6756', minSize: 17 });
  } else {
    ctx.fillStyle = '#7A6756';
    ctx.font = '600 34px "Roboto Mono", sans-serif';
    ctx.fillText('Add a habit to light your first flame.', M + 40, stripY + 102);
  }

  // Footer
  ctx.fillStyle = '#231E1A';
  ctx.font = '600 32px "Roboto Mono", sans-serif';
  ctx.fillText('Rest days never break your flame.', M, 1246);
  ctx.fillStyle = '#7A6756';
  ctx.font = '500 24px "Roboto Mono", sans-serif';
  ctx.fillText('Keep showing up.', M, 1286);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9A8775';
  ctx.font = '600 20px "Roboto Mono", sans-serif';
  ctx.fillText('Small habits, daily glow. · Saved locally on my device', W - M, 1286);
  ctx.textAlign = 'left';

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not create the recap image.'))), 'image/png');
  });
}

export async function downloadRecapCard() {
  const blob = await generateRecapBlob();
  const today = todayISO();
  const dateFilename = `dailytrack-recap-${today}.png`;
  downloadBlob(dateFilename, blob, 'image/png');
  return dateFilename;
}
