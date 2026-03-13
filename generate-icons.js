/**
 * アイコン生成スクリプト
 * 実行: node generate-icons.js
 * 依存: npm install canvas
 */
const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

function generateIcon(size) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  // 背景（角丸）
  const radius = size * 0.2;
  ctx.beginPath();
  ctx.moveTo(radius, 0);
  ctx.lineTo(size - radius, 0);
  ctx.arcTo(size, 0, size, radius, radius);
  ctx.lineTo(size, size - radius);
  ctx.arcTo(size, size, size - radius, size, radius);
  ctx.lineTo(radius, size);
  ctx.arcTo(0, size, 0, size - radius, radius);
  ctx.lineTo(0, radius);
  ctx.arcTo(0, 0, radius, 0, radius);
  ctx.closePath();
  ctx.fillStyle = '#7c3aed';
  ctx.fill();

  // カメラアイコン
  const cx = size / 2;
  const cy = size / 2;
  const scale = size / 192;

  // カメラボディ
  ctx.fillStyle = 'white';
  const bw = 110 * scale, bh = 80 * scale;
  const bx = cx - bw / 2, by = cy - bh / 2 + 5 * scale;
  const br = 10 * scale;
  roundRect(ctx, bx, by, bw, bh, br);
  ctx.fill();

  // レンズ（紫の円）
  ctx.beginPath();
  ctx.arc(cx, cy + 5 * scale, 28 * scale, 0, Math.PI * 2);
  ctx.fillStyle = '#7c3aed';
  ctx.fill();

  // レンズ内（白い小円）
  ctx.beginPath();
  ctx.arc(cx, cy + 5 * scale, 18 * scale, 0, Math.PI * 2);
  ctx.fillStyle = 'white';
  ctx.fill();

  // ファインダー突起
  roundRect(ctx, cx - 35 * scale, by - 14 * scale, 40 * scale, 20 * scale, 5 * scale);
  ctx.fillStyle = 'white';
  ctx.fill();

  return canvas.toBuffer('image/png');
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

const iconsDir = path.join(__dirname, 'public', 'icons');
fs.mkdirSync(iconsDir, { recursive: true });

[192, 512].forEach((size) => {
  const buf = generateIcon(size);
  fs.writeFileSync(path.join(iconsDir, `icon-${size}.png`), buf);
  console.log(`✅ icon-${size}.png を生成しました`);
});
