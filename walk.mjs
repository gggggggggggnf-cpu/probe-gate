import { chromium } from 'playwright';
import fs from 'node:fs';

const GATE = 'https://rm.freex2line.online/2020/02/blog-post.html/';
const CDN = 'https://cdn3.jetload.top/%5BCima-Now.CoM%5D%20Seven.Dogs.2026.HD-1080p.mp4';
const ENTRY = 'https://jetload.top/Jetloadon4/?link=' + Buffer.from(CDN).toString('base64');
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

fs.mkdirSync('public/shots', { recursive: true });
const log = [];
const ctx = await chromium.launchPersistentContext('/tmp/prof', { headless: true, userAgent: UA, viewport: { width: 412, height: 915 }, locale: 'ar-EG' });
const page = await ctx.newPage();
async function shot(n) { try { await page.screenshot({ path: 'public/shots/' + n + '.png' }); } catch (e) {} }
async function step(name, fn) {
  const t0 = Date.now();
  try { const r = await fn(); log.push({ step: name, ok: true, ms: Date.now() - t0, ...r }); }
  catch (e) { log.push({ step: name, ok: false, ms: Date.now() - t0, error: String(e).slice(0, 300) }); }
}
const text = async () => (await page.evaluate(() => document.body ? document.body.innerText.slice(0, 400).replace(/\s+/g, ' ') : '')).trim();

await step('1 gate page', async () => {
  const r = await page.goto(GATE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4000); await shot('1-gate');
  return { status: r && r.status(), title: await page.title(), url: page.url(), text: await text() };
});

let tokenLink = null;
await step('2 jetload entry', async () => {
  const r = await page.goto(ENTRY, { waitUntil: 'domcontentloaded', timeout: 60000, referer: GATE });
  await page.waitForTimeout(10000); await shot('2-jetload');
  const links = await page.evaluate(() => [...document.querySelectorAll('a')].map(a => a.href).filter(h => h.indexOf('t=') > -1));
  if (links.length) tokenLink = links[0];
  return { status: r && r.status(), title: await page.title(), url: page.url(), text: await text(), links };
});

await step('3 cdn with token', async () => {
  if (!tokenLink) return { skipped: true, reason: 'no t= link on the jetload page' };
  const r = await ctx.request.get(tokenLink, { headers: { Range: 'bytes=0-1', 'User-Agent': UA }, maxRedirects: 5, timeout: 60000 });
  return { status: r.status(), url: r.url(), 'content-range': r.headers()['content-range'] || null, 'content-length': r.headers()['content-length'] || null };
});

await step('4 cimanow search', async () => {
  const r = await page.goto('https://cimanow.cc/?s=' + encodeURIComponent('Seven Dogs'), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4000); await shot('4-search');
  const hits = await page.evaluate(() => [...document.querySelectorAll('a')].map(a => a.href).filter(h => h.indexOf('/watching/') > -1).slice(0, 3));
  return { status: r && r.status(), title: await page.title(), watching: hits };
});

const out = { host: 'github-actions runner', chrome: await ctx.browser() ? 'chromium launched' : 'n/a', ran_at: new Date().toISOString(), tokenLink, log };
fs.writeFileSync('public/results.json', JSON.stringify(out, null, 2));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const shots = fs.readdirSync('public/shots').filter(f => f.endsWith('.png')).sort();
fs.writeFileSync('public/index.html', '<!doctype html><meta charset="utf-8"><title>chrome on github-actions</title>' +
  '<body style="font:14px/1.5 system-ui;padding:16px;background:#111;color:#ddd">' +
  '<h2 style="color:#7ee787">headless Chrome on a GitHub Actions runner</h2>' +
  '<div>ran ' + esc(out.ran_at) + '</div>' +
  '<pre style="white-space:pre-wrap;background:#000;padding:10px;border-radius:6px">' + esc(JSON.stringify(log, null, 2)) + '</pre>' +
  shots.map(s => '<h3>' + esc(s) + '</h3><img src="shots/' + esc(s) + '" style="max-width:100%;border:1px solid #333">').join(''));
console.log(JSON.stringify(log.map(l => ({ s: l.step, ok: l.ok, st: l.status, u: l.url }))));
await ctx.close();
