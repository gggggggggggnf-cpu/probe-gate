import { chromium } from 'playwright';
import fs from 'node:fs';
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const FILM = 'Mission Impossible The Final Reckoning';
const log = [];
fs.mkdirSync('public/walk/shots', { recursive: true });
fs.mkdirSync('public/walk/video', { recursive: true });
const ctx = await chromium.launchPersistentContext('/tmp/prof', {
  headless: false, userAgent: UA, viewport: { width: 412, height: 915 }, locale: 'ar-EG',
  recordVideo: { dir: 'public/walk/video', size: { width: 412, height: 915 } },
});
const page = await ctx.newPage();
let n = 0;
async function shot(name) { n++; try { await page.screenshot({ path: 'public/walk/shots/' + String(n).padStart(2,'0') + '-' + name + '.png' }); } catch (e) {} }
async function step(name, fn) {
  const t0 = Date.now();
  try { const r = await fn(); log.push({ step: name, ok: true, ms: Date.now() - t0, ...(r || {}) }); }
  catch (e) { log.push({ step: name, ok: false, ms: Date.now() - t0, error: String(e).slice(0, 240) }); }
}
const txt = async () => (await page.evaluate(() => document.body ? document.body.innerText.replace(/\s+/g, ' ').slice(0, 300) : '')).trim();
const anchors = async () => page.evaluate(() => [...document.querySelectorAll('a')].map(a => ({ t: (a.innerText || '').trim().slice(0, 60), h: a.href })).filter(x => x.h && x.h.indexOf('http') === 0));
await step('home', async () => {
  const r = await page.goto('https://cimanow.cc/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4000); await shot('home');
  return { status: r && r.status(), title: await page.title(), url: page.url(), text: await txt() };
});
await step('search', async () => {
  const r = await page.goto('https://cimanow.cc/?s=' + encodeURIComponent(FILM), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4000); await shot('search');
  const a = (await anchors()).filter(x => /cimanow\.cc\//.test(x.h) && x.h.indexOf('?s=') === -1).slice(0, 8);
  return { status: r && r.status(), title: await page.title(), url: page.url(), results: a };
});
await step('open result', async () => {
  const cands = (await anchors()).filter(x => /cimanow\.cc\//.test(x.h) && !/\?s=|#|\/category|\/tag/.test(x.h));
  const pick = cands.find(x => /final|reckoning|مهمة|مستحيلة/i.test(x.t)) || cands[0];
  if (!pick) return { skipped: true };
  const r = await page.goto(pick.h, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4000); await shot('film');
  return { status: r && r.status(), url: page.url(), title: await page.title(), text: await txt() };
});
await step('film buttons', async () => {
  const a = await anchors();
  return { candidates: a.filter(x => /loadon|watching|download|تحميل|مشاهدة/i.test(x.h + ' ' + x.t)).slice(0, 10) };
});
await step('click to gate', async () => {
  const before = page.url();
  const b = page.locator('a:has-text("مشاهدة"), button:has-text("مشاهدة"), a:has-text("تحميل")').first();
  if (await b.count()) { await b.click({ timeout: 15000 }).catch(() => {}); }
  await page.waitForTimeout(6000); await shot('gate');
  return { from: before, now: page.url(), title: await page.title(), text: await txt() };
});
await step('wait counter', async () => {
  await page.waitForTimeout(15000); await shot('after-counter');
  const btn = await page.evaluate(() => {
    const b = [...document.querySelectorAll('a,button')].find(e => /تحميل|مشاهدة|download|اضغط/i.test(e.innerText || ''));
    return b ? { text: (b.innerText || '').slice(0, 80), href: b.href || '', disabled: b.disabled || b.getAttribute('aria-disabled') } : null;
  });
  return { url: page.url(), button: btn, text: await txt() };
});
await step('click through', async () => {
  const b = page.locator('a:has-text("تحميل"), button:has-text("تحميل"), a:has-text("اضغط"), button:has-text("اضغط")').first();
  if (await b.count()) { await b.click({ timeout: 15000 }).catch(() => {}); }
  await page.waitForTimeout(9000); await shot('after-click');
  const a = await anchors();
  return { url: page.url(), title: await page.title(), links: a.filter(x => /jetload|vk\.|reva|cdn|mp4|loadon/i.test(x.h)).slice(0, 15), text: await txt() };
});
await step('server list', async () => {
  await page.waitForTimeout(4000); await shot('servers');
  const a = await anchors();
  return { url: page.url(), servers: a.filter(x => /jetload|vk\.|reva|mp4|download|server/i.test(x.h + ' ' + x.t)).slice(0, 20) };
});
let token = null;
await step('jetload token', async () => {
  const a = await anchors();
  const jl = a.find(x => /jetload/i.test(x.h));
  if (!jl) return { skipped: true, reason: 'no jetload anchor' };
  await page.goto(jl.h, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(12000); await shot('jetload');
  const links = await page.evaluate(() => [...document.querySelectorAll('a')].map(x => x.href).filter(h => h.indexOf('t=') > -1));
  token = links[0] || null;
  return { url: page.url(), text: await txt(), links };
});
await step('cdn verify', async () => {
  if (!token) return { skipped: true };
  const r = await ctx.request.get(token, { headers: { Range: 'bytes=0-1', 'User-Agent': UA }, maxRedirects: 5, timeout: 60000 });
  return { status: r.status(), 'content-length': r.headers()['content-length'] || null, url: r.url() };
});
await page.waitForTimeout(1000);
await ctx.close();
const vids = fs.existsSync('public/walk/video') ? fs.readdirSync('public/walk/video') : [];
fs.writeFileSync('public/walk/results.json', JSON.stringify({ film: FILM, token, videos: vids, log }, null, 2));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const shots = fs.readdirSync('public/walk/shots').filter(f => f.endsWith('.png')).sort();
fs.writeFileSync('public/walk/index.html', '<!doctype html><meta charset="utf-8"><title>cimanow walk</title><body style="font:14px/1.5 system-ui;padding:16px;background:#111;color:#ddd"><h2 style="color:#7ee787">cimanow walk: ' + esc(FILM) + '</h2><pre style="white-space:pre-wrap;background:#000;padding:10px">' + esc(JSON.stringify(log, null, 2)) + '</pre>' + vids.map(v => '<h3>video</h3><video controls src="video/' + esc(v) + '" style="max-width:100%"></video>').join('') + shots.map(s => '<h3>' + esc(s) + '</h3><img src="shots/' + esc(s) + '" style="max-width:100%;border:1px solid #333">').join(''));
console.log(JSON.stringify(log.map(l => ({ s: l.step, ok: l.ok, st: l.status, u: l.url }))));
