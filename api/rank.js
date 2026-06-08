import { createCanvas, loadImage, GlobalFonts } from '@napi-rs/canvas';
import { request } from 'undici';

// Nightfall palette
const COLORS = {
  bg: '#0B1121',
  surface: '#1E293B',
  accent: '#3B82F6',
  text: '#F1F5F9',
  muted: '#94A3B8',
  progressBg: '#1E293B',
  progressFill: '#3B82F6',
};

const CARD_WIDTH = 900;
const CARD_HEIGHT = 280;

function xpForLevel(level) {
  return 5 * (level ** 2) + 50 * level + 100;
}

export default async function handler(req, res) {
  try {
    const { username, discriminator, avatar, level, xp, rank } = req.query;

    if (!username || !avatar || level == null || xp == null || rank == null) {
      res.status(400).json({ error: 'Missing parameters' });
      return;
    }

    const canvas = createCanvas(CARD_WIDTH, CARD_HEIGHT);
    const ctx = canvas.getContext('2d');

    // Helper: rounded rectangle
    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    // Background
    ctx.fillStyle = COLORS.bg;
    roundRect(0, 0, CARD_WIDTH, CARD_HEIGHT, 20);
    ctx.fill();

    // Avatar
    try {
      const { body } = await request(avatar);
      const avatarBuffer = Buffer.from(await body.arrayBuffer());
      const avatarImage = await loadImage(avatarBuffer);
      ctx.save();
      ctx.beginPath();
      ctx.arc(120, CARD_HEIGHT / 2, 70, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(avatarImage, 50, CARD_HEIGHT / 2 - 70, 140, 140);
      ctx.restore();
    } catch (_) { /* avatar fallback */ }

    // Username & discriminator
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 32px "Segoe UI", "Inter", sans-serif';
    ctx.fillText(username, 220, 100);

    ctx.fillStyle = COLORS.muted;
    ctx.font = '22px "Segoe UI", "Inter", sans-serif';
    ctx.fillText(`#${discriminator || ''}`, 220, 130);

    // Rank
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 28px "Segoe UI", "Inter", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`#${rank}`, CARD_WIDTH - 40, 100);
    ctx.fillStyle = COLORS.muted;
    ctx.font = '18px "Segoe UI", "Inter", sans-serif';
    ctx.fillText('RANK', CARD_WIDTH - 40, 130);
    ctx.textAlign = 'left';

    // Level
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 40px "Segoe UI", "Inter", sans-serif';
    ctx.fillText(`Level ${level}`, 220, 190);

    // Progress bar
    const currentXP = Number(xp);
    const levelNum = Number(level);
    const neededXP = xpForLevel(levelNum + 1);
    const progress = Math.min(currentXP / neededXP, 1);
    const barX = 220, barY = 220, barWidth = 600, barHeight = 24;

    ctx.fillStyle = COLORS.progressBg;
    roundRect(barX, barY, barWidth, barHeight, 12);
    ctx.fill();

    ctx.fillStyle = COLORS.progressFill;
    roundRect(barX, barY, barWidth * progress, barHeight, 12);
    ctx.fill();

    ctx.fillStyle = COLORS.text;
    ctx.font = '16px "Segoe UI", "Inter", sans-serif';
    ctx.fillText(`${currentXP} / ${neededXP} XP`, barX + barWidth + 20, barY + 18);

    const buffer = canvas.toBuffer('image/png');
    res.setHeader('Content-Type', 'image/png');
    res.status(200).send(buffer);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Internal error' });
  }
}
