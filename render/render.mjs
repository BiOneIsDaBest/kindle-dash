// Vẽ dashboard thành PNG xám 8-bit cho Kindle.
// Dữ liệu: config.json (giao diện) + Google Sheet (todo/deadline/goal) + Open-Meteo (thời tiết)
// + data/usage.json, data/status.json (tuỳ chọn, ghi đè số mẫu).
import { chromium } from 'playwright';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'config.json'), 'utf8'));
const outName = process.env.IMAGE_NAME || 'kindle.png';
const tz = cfg.weather?.tz || 'Australia/Melbourne';

async function getJson(url, ms = 15000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
const readOpt = f => { try { return JSON.parse(fs.readFileSync(path.join(root, 'data', f), 'utf8')); } catch { return null; } };

// 1. Google Sheet qua Apps Script (không lỗi thì ghi đè, lỗi thì giữ giá trị trong config.json)
if (process.env.SHEET_URL) {
  try {
    const u = new URL(process.env.SHEET_URL);
    if (process.env.SHEET_KEY) u.searchParams.set('key', process.env.SHEET_KEY);
    const d = await getJson(u.toString());
    if (Array.isArray(d.todo)) cfg.blocks.todo.items = d.todo;
    if (Array.isArray(d.deadline)) cfg.blocks.deadline.items = d.deadline;
    if (Array.isArray(d.goal)) cfg.blocks.goal.items = d.goal;
    if (Array.isArray(d.cal) && cfg.blocks.cal) cfg.blocks.cal.items = d.cal;
    if (d.usage && cfg.blocks.usage) Object.assign(cfg.blocks.usage, d.usage, { label: 'CLAUDE USAGE', showReset: !!d.usage.reset });
    console.log('Sheet: OK');
  } catch (e) { console.warn('Sheet: bỏ qua,', e.message); }
}

// 2. Thời tiết (Open-Meteo, không cần key)
try {
  const w = cfg.weather || {};
  const u = 'https://api.open-meteo.com/v1/forecast?latitude=' + w.lat + '&longitude=' + w.lon +
    '&current=temperature_2m&daily=precipitation_probability_max,temperature_2m_max,temperature_2m_min,weather_code&forecast_days=4&timezone=' + encodeURIComponent(tz);
  const d = await getJson(u);
  cfg.blocks.head.temp = Math.round(d.current.temperature_2m);
  cfg.blocks.head.rain = Math.round(d.daily.precipitation_probability_max[0] ?? 0);
  const D = d.daily, txt = c => c >= 95 ? 'Dông' : c >= 85 && c <= 86 ? 'Tuyết' : c >= 80 ? 'Mưa rào' : c >= 71 ? 'Tuyết' : c >= 51 ? 'Mưa' : c >= 45 ? 'Sương mù' : c >= 2 ? 'Mây' : 'Nắng';
  if (cfg.blocks.fc) cfg.blocks.fc.items = [1, 2, 3].map(i => ({
    max: D.temperature_2m_max[i], min: D.temperature_2m_min[i],
    rain: D.precipitation_probability_max[i] ?? 0, text: txt(D.weather_code[i]),
  }));
  console.log('Weather: OK');
} catch (e) { console.warn('Weather: bỏ qua,', e.message); }

// 3. Usage và status tuỳ chọn
const usage = readOpt('usage.json'); if (usage) Object.assign(cfg.blocks.usage, usage);
const status = readOpt('status.json'); if (status) Object.assign(cfg.blocks.status, status);

// 4. Render
const land = cfg.orient === 'land';
const W = land ? 800 : 600, H = land ? 600 : 800;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, timezoneId: tz, locale: 'vi-VN' });
const page = await ctx.newPage();
await page.addInitScript(c => { window.__CFG__ = c; }, cfg);
await page.goto('file://' + path.join(root, 'render', 'template.html'));
await page.waitForSelector('body[data-ready="1"]');
const overflow = await page.evaluate(() => { const s = document.getElementById('screen'); return s.scrollHeight > s.clientHeight + 2; });
if (overflow) console.warn('CẢNH BÁO: nội dung tràn màn hình, hãy bớt khối hoặc giảm cỡ chữ trong config.json');
const shot = await page.locator('#screen').screenshot({ type: 'png' });
await browser.close();

// 5. PNG xám 8-bit đúng kích thước
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
await sharp(shot).resize(W, H).grayscale().toColourspace('b-w').png().toFile(path.join(root, 'dist', outName));
fs.writeFileSync(path.join(root, 'dist', 'index.html'), '<!doctype html><meta name="robots" content="noindex"><title>.</title>');
console.log('Đã tạo dist/' + outName, W + 'x' + H);
