import fs from 'node:fs';
const GATE = 'https://rm.freex2line.online/2020/02/blog-post.html/';
const CDN = 'https://cdn3.jetload.top/%5BCima-Now.CoM%5D%20Seven.Dogs.2026.HD-1080p.mp4';
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
async function probe(name, url, opts = {}) {
  const t0 = Date.now();
  try {
    const r = await fetch(url, { redirect: 'follow', ...opts });
    const h = {};
    for (const k of ['content-type','content-length','content-range','server','cf-mitigated','location']) {
      const v = r.headers.get(k); if (v) h[k] = v;
    }
    let bytes = 0;
    try { const b = await r.arrayBuffer(); bytes = b.byteLength; } catch { bytes = -1; }
    return { name, url, status: r.status, ms: Date.now() - t0, headers: h, bytes };
  } catch (e) { return { name, url, error: String(e), ms: Date.now() - t0 }; }
}
const results = [];
results.push(await probe('1 gate page', GATE));
results.push(await probe('2 jetload entry', 'https://jetload.top/Jetloadon4/?link=' + Buffer.from(CDN).toString('base64')));
results.push(await probe('3 jetload cdn range', CDN, { headers: { Range: 'bytes=0-1', 'User-Agent': UA, Referer: GATE } }));
results.push(await probe('4 vk page', 'https://vk.ru/doc792310950_706785145'));
results.push(await probe('5 gate with Chrome UA', GATE, { headers: { 'User-Agent': UA, Accept: 'text/html' } }));
const out = { host: process.env.HOST_LABEL || 'github-actions', runner: process.env.RUNNER_NAME || '', ran_at: new Date().toISOString(), results };
fs.mkdirSync('public', { recursive: true });
fs.writeFileSync('public/results.json', JSON.stringify(out, null, 2));
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
fs.writeFileSync('public/index.html', `<!doctype html><meta charset="utf-8"><title>probe ${esc(out.host)}</title>
<body style="font:14px/1.5 monospace;padding:18px;background:#111;color:#ddd">
<h2 style="color:#7ee787;font-family:sans-serif;margin:0 0 10px">${esc(out.host)}: gate / jetload / vk</h2>
<div style="font-family:sans-serif;margin-bottom:10px">runner ${esc(out.runner)} - ${esc(out.ran_at)}</div>
<pre style="white-space:pre-wrap">${esc(JSON.stringify(results, null, 2))}</pre></body>`);
console.log(JSON.stringify(results.map(r => ({ n: r.name, s: r.status, e: r.error }))));
