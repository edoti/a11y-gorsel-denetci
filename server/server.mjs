// A11y Görsel Denetçi · kendi sunucunuzda çalışan arka uç
// - public/ klasörünü (derlenmiş site) sunar
// - POST /api/capture : Playwright ile canlı sayfayı açar, ekran görüntüsü ve JS sonrası HTML'i döndürür
// - POST /api/chat    : İsteği yerel Ollama'ya iletir (ücretli API yok, veri sunucudan çıkmaz)
// - GET  /api/health  : Ön yüz hangi özelliklerin açık olduğunu buradan öğrenir
// - GET/POST /login, /kayit, POST /logout : giriş zorunludur; hesap davet koduyla açılır (server/auth.mjs)
import http from 'node:http';
import https from 'node:https';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import dns from 'node:dns/promises';
import net from 'node:net';
import { createAuth, safeNext, loginPage, registerPage, NAME_RE, MIN_PASSWORD } from './auth.mjs';

const env = process.env;
const ROOT = normalize(env.PUBLIC_DIR || fileURLToPath(new URL('../public/', import.meta.url)));
const PORT = Number(env.PORT) || 3000;
const OLLAMA_URL = (env.OLLAMA_URL || '').replace(/\/+$/, '');
const MODEL = env.OLLAMA_MODEL || 'gemma3:4b';
const MODEL_TOOLS = env.OLLAMA_TOOLS === '1';
const NUM_CTX = Number(env.OLLAMA_NUM_CTX) || 16384;
const NUM_THREAD = Number(env.OLLAMA_NUM_THREAD) || undefined;
const MAX_IMAGES = Math.min(Number(env.MAX_IMAGES) || 3, 6);
const BROWSER_ENABLED = env.BROWSER !== '0';
const CHANNEL = env.PLAYWRIGHT_CHANNEL || undefined;
const ALLOW_PRIVATE = env.ALLOW_PRIVATE_TARGETS === '1';
const TRUST_PROXY = env.TRUST_PROXY !== '0';
const RATE = { chat: Number(env.RATE_CHAT_PER_HOUR) || 300, capture: Number(env.RATE_CAPTURE_PER_HOUR) || 30, image: Number(env.RATE_IMAGE_PER_HOUR) || 600 };
const QUEUE_MAX = Number(env.AI_QUEUE_MAX) || 4;
const AI_TIMEOUT_MS = (Number(env.AI_TIMEOUT_SEC) || 900) * 1000;
const auth = createAuth({ usersText: env.AUTH_USERS, secret: env.AUTH_SECRET, inviteCode: env.AUTH_INVITE_CODE,
  dataDir: env.DATA_DIR || fileURLToPath(new URL('../data', import.meta.url)), disabled: env.AUTH_DISABLED === '1', sessionHours: Number(env.AUTH_SESSION_HOURS) || 12, trustProxy: TRUST_PROXY });

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'X-Frame-Options': 'DENY'
};
const MIME = { '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };

/* ---------- yardımcılar ---------- */
class HttpError extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
function send(res, status, body, headers = {}) {
  const isBuf = Buffer.isBuffer(body);
  const data = isBuf || typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, { ...SECURITY_HEADERS, 'Content-Type': isBuf || typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8', ...headers });
  res.end(data);
}
const fail = (res, e) => {
  if (!(e instanceof HttpError)) console.error(e);
  const status = e instanceof HttpError ? e.status : 500;
  send(res, status, { error: { code: e.code || 'server_error', message: e instanceof HttpError ? e.message : 'Sunucu hatası.' } });
};
async function readJson(req, limitBytes) {
  const chunks = []; let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > limitBytes) throw new HttpError(413, 'too_large', 'İstek çok büyük.');
    chunks.push(c);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); }
  catch { throw new HttpError(400, 'bad_json', 'İstek gövdesi geçerli JSON değil.'); }
}
/* Ters vekil (Traefik) gerçek istemci adresini listenin SONUNA ekler; baştaki girdileri istemci kendisi yazabilir */
const clientIp = req => (TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',').map(x => x.trim()).filter(Boolean).pop()) || req.socket.remoteAddress || '?';

/* Saatlik basit hız sınırı (bellekte) */
const hits = new Map();
function rateLimit(ip, kind) {
  const now = Date.now(), key = kind + '|' + ip;
  const arr = (hits.get(key) || []).filter(t => now - t < 3600e3);
  if (arr.length >= RATE[kind]) throw new HttpError(429, 'rate_limited', 'Saatlik kullanım sınırına ulaşıldı. Biraz sonra yeniden deneyin.');
  arr.push(now); hits.set(key, arr);
}
setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (!v.some(t => now - t < 3600e3)) hits.delete(k); }, 600e3).unref();

/* ---------- SSRF koruması: yalnızca internetteki adresler taranır ---------- */
function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith('::ffff:')) return isPrivateIp(v.slice(7));
  return v === '::' || v === '::1' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe8') || v.startsWith('fe9') || v.startsWith('fea') || v.startsWith('feb') || v.startsWith('ff');
}
async function isPrivateHost(host, cache) {
  if (ALLOW_PRIVATE) return false;
  host = host.replace(/^\[|\]$/g, '');
  if (cache?.has(host)) return cache.get(host);
  let priv;
  if (net.isIP(host)) priv = isPrivateIp(host);
  else if (/^(localhost|.*\.localhost|.*\.local|.*\.internal)$/i.test(host)) priv = true;
  else {
    try { priv = (await dns.lookup(host, { all: true })).some(a => isPrivateIp(a.address)); }
    catch { priv = true; }
  }
  cache?.set(host, priv);
  return priv;
}

/* ---------- Playwright: canlı sayfa yakalama ---------- */
let browserPromise = null;
async function getBrowser() {
  if (!browserPromise) {
    browserPromise = import('playwright').then(async ({ chromium }) => {
      const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;
      try { return await chromium.launch({ channel: CHANNEL, headless: true, args: isRoot ? ['--no-sandbox'] : [] }); }
      catch (e) {
        /* Bazı konteynerlerde Chromium sandbox'ı açılamaz; o zaman sandbox'sız denenir */
        if (isRoot) throw e;
        console.warn('Chromium sandbox ile açılamadı, --no-sandbox ile deneniyor:', String(e.message || e).split('\n')[0]);
        return chromium.launch({ channel: CHANNEL, headless: true, args: ['--no-sandbox'] });
      }
    }).catch(e => { browserPromise = null; throw e; });
  }
  const b = await browserPromise;
  if (!b.isConnected()) { browserPromise = null; return getBrowser(); }
  return b;
}
let capturing = 0;
const escAttr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
async function capture({ url, slices }) {
  let u;
  try { u = new URL(String(url || '').trim()); } catch { throw new HttpError(400, 'bad_url', 'Geçerli bir adres girin.'); }
  if (!/^https?:$/.test(u.protocol)) throw new HttpError(400, 'bad_url', 'Yalnızca http:// ve https:// adresleri taranabilir.');
  const cache = new Map();
  if (await isPrivateHost(u.hostname, cache)) throw new HttpError(400, 'private_target', 'Bu adres yerel ağa ya da sunucunun kendisine çıkıyor; güvenlik nedeniyle taranmaz.');
  const n = Math.min(Math.max(Number(slices) || 2, 1), 4);
  if (capturing >= 2) throw new HttpError(503, 'busy', 'Sunucu başka bir sayfayı tarıyor. Birkaç saniye sonra yeniden deneyin.');
  capturing++;
  const browser = await getBrowser();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', locale: 'tr-TR' });
  try {
    await ctx.route('**/*', async route => {
      try {
        const r = new URL(route.request().url());
        if (/^https?:$/.test(r.protocol) && await isPrivateHost(r.hostname, cache)) return route.abort('blockedbyclient');
      } catch { /* data: vb. */ }
      return route.continue();
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(30000);
    const resp = await page.goto(u.href, { waitUntil: 'load', timeout: 30000 }).catch(e => { throw new HttpError(502, 'nav_failed', 'Sayfa açılamadı: ' + String(e.message || e).split('\n')[0].slice(0, 160)); });
    await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => null);
    const finalUrl = page.url();
    /* Bot koruması (Cloudflare "Just a moment", erişim engeli vb.) sayfanın kendisi yerine denetlenmesin.
       Koruma aşılmaya çalışılmaz; kullanıcı kaynak kod moduna yönlendirilir. */
    const pageTitle = (await page.title().catch(() => '')) || '';
    const status = resp?.status() ?? 0;
    if ([401, 403, 429, 503].includes(status) || /just a moment|bir dakika lütfen|attention required|access denied|erişim engellendi|captcha|checking your browser|ddos-guard/i.test(pageTitle)) {
      throw new HttpError(422, 'blocked_by_site', `Site otomatik taramayı engelledi (HTTP ${status || '?'}${pageTitle ? ', “' + pageTitle.slice(0, 60) + '”' : ''}). Bu sayfa için sayfanın HTML kaynağını “Kaynak kod” modunda yapıştırın.`);
    }
    if (await isPrivateHost(new URL(finalUrl).hostname, cache)) throw new HttpError(400, 'private_target', 'Sayfa yerel ağdaki bir adrese yönlendirdi; taranmadı.');
    const shots = [];
    for (let k = 0; k < n; k++) {
      await page.evaluate(y => window.scrollTo(0, y), k * 800);
      await page.waitForTimeout(450);
      shots.push((await page.screenshot({ type: 'jpeg', quality: 72 })).toString('base64'));
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    let html = await page.content();
    if (html.length > 3_000_000) throw new HttpError(413, 'page_too_large', 'Sayfanın HTML’i 3 MB’tan büyük; bir bölümünü kaynak kod modunda deneyin.');
    /* Göreli CSS ve görsellerin önizlemede yüklenmesi için <base>; indirirken ön yüz kaldırır */
    const base = `<base href="${escAttr(finalUrl)}" data-a11y-base>`;
    html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + base) : base + html;
    return { url: finalUrl, status: resp?.status() ?? null, title: (await page.title()).slice(0, 200), html, shots, type: 'image/jpeg' };
  } finally {
    capturing--;
    await ctx.close().catch(() => null);
  }
}

/* ---------- Ollama: yerel yapay zekâ ---------- */
let modelInfo = { at: 0, ready: false, error: null };
async function aiStatus() {
  if (!OLLAMA_URL) return { enabled: false };
  if (Date.now() - modelInfo.at > 30e3) {
    try {
      const r = await fetch(OLLAMA_URL + '/api/tags', { signal: AbortSignal.timeout(4000) });
      const j = await r.json();
      const names = (j.models || []).map(m => m.name);
      const want = MODEL.includes(':') ? MODEL : MODEL + ':latest';
      modelInfo = { at: Date.now(), ready: names.includes(want), error: names.includes(want) ? null : 'model_missing' };
    } catch { modelInfo = { at: Date.now(), ready: false, error: 'ollama_unreachable' }; }
  }
  return { enabled: true, model: MODEL, tools: MODEL_TOOLS, maxImages: MAX_IMAGES, ready: modelInfo.ready, error: modelInfo.error };
}
/* Ollama'ya düz http isteği. Node'un fetch'i (undici) yanıt başlığı için 300 sn sonra vazgeçer;
   işlemcide çalışan model bundan uzun sürebildiği için zaman aşımını burada kendimiz yönetiriz. */
function ollamaPost(path, body, signal) {
  return new Promise((resolve, reject) => {
    const u = new URL(OLLAMA_URL + path);
    const data = Buffer.from(JSON.stringify(body));
    const lib = u.protocol === 'https:' ? https : http;
    const req = lib.request(u, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': data.length } }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        clearTimeout(timer);
        let json = {};
        try { json = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { /* boş */ }
        resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, json });
      });
      res.on('error', reject);
    });
    const timer = setTimeout(() => { req.destroy(Object.assign(new Error('timeout'), { code: 'ai_timeout' })); }, AI_TIMEOUT_MS);
    const onAbort = () => { clearTimeout(timer); req.destroy(Object.assign(new Error('aborted'), { code: 'cancelled' })); };
    signal.addEventListener('abort', onAbort, { once: true });
    req.on('error', e => { clearTimeout(timer); signal.removeEventListener('abort', onAbort); reject(e); });
    req.on('close', () => signal.removeEventListener('abort', onAbort));
    req.end(data);
  });
}
let queue = Promise.resolve(), waiting = 0;
function enqueue(fn) {
  if (waiting >= QUEUE_MAX) throw new HttpError(503, 'busy', 'Yapay zekâ şu an başka denetimlerle meşgul. Biraz sonra yeniden deneyin.');
  waiting++;
  const run = queue.then(fn, fn);
  queue = run.catch(() => null).finally(() => { waiting--; });
  return run;
}
function sanitizeChat(body) {
  const msgs = Array.isArray(body.messages) ? body.messages : null;
  if (!msgs || !msgs.length || msgs.length > 40) throw new HttpError(400, 'bad_request', 'Mesaj listesi geçersiz.');
  let imgCount = 0;
  const messages = msgs.map(m => {
    const role = ['user', 'assistant', 'tool', 'system'].includes(m?.role) ? m.role : null;
    if (!role) throw new HttpError(400, 'bad_request', 'Geçersiz mesaj rolü.');
    const content = String(m.content ?? '');
    if (content.length > 250_000) throw new HttpError(413, 'prompt_too_large', 'İstem çok uzun.');
    const out = { role, content };
    if (role === 'user' && Array.isArray(m.images) && m.images.length) {
      out.images = m.images.slice(0, Math.max(0, MAX_IMAGES - imgCount)).map(String).filter(s => /^[A-Za-z0-9+/=]+$/.test(s) && s.length < 12_000_000);
      imgCount += out.images.length;
    }
    if (role === 'assistant' && Array.isArray(m.tool_calls)) out.tool_calls = m.tool_calls.slice(0, 10);
    if (role === 'tool' && m.tool_name) out.tool_name = String(m.tool_name).slice(0, 64);
    return out;
  });
  const tools = MODEL_TOOLS && Array.isArray(body.tools) ? body.tools.slice(0, 6).map(t => ({
    type: 'function',
    function: { name: String(t.name).slice(0, 64), description: String(t.description || '').slice(0, 1000), parameters: t.inputSchema || { type: 'object', properties: {} } }
  })) : undefined;
  /* Yapılandırılmış çıktı: küçük modellerin JSON'u bozmasını önlemek için Ollama'ya JSON şeması verilir */
  let format;
  if (body.format && typeof body.format === 'object') {
    const txt = JSON.stringify(body.format);
    if (txt.length > 4000) throw new HttpError(400, 'bad_request', 'JSON şeması çok büyük.');
    format = JSON.parse(txt);
  } else if (body.format === 'json') format = 'json';
  return { messages, tools, format };
}
async function chat(body, signal) {
  if (!OLLAMA_URL) throw new HttpError(503, 'ai_disabled', 'Bu sunucuda yapay zekâ kapalı.');
  const { messages, tools, format } = sanitizeChat(body);
  return enqueue(async () => {
    if (signal.aborted) throw new HttpError(499, 'cancelled', 'Durduruldu.');
    const r = await ollamaPost('/api/chat', { model: MODEL, messages, tools, stream: false, format: tools ? undefined : format, keep_alive: '30m', options: { temperature: 0.2, num_ctx: NUM_CTX, num_thread: NUM_THREAD } }, signal)
      .catch(e => {
        if (signal.aborted) throw new HttpError(499, 'cancelled', 'Durduruldu.');
        if (e.code === 'ai_timeout') throw new HttpError(504, 'ai_timeout', `Yapay zekâ ${Math.round(AI_TIMEOUT_MS / 60000)} dakikada yanıt vermedi.`);
        throw new HttpError(502, 'ollama_unreachable', 'Yapay zekâ sunucusuna (Ollama) ulaşılamadı.');
      });
    const j = r.json;
    if (!r.ok) {
      const msg = String(j.error || '');
      if (/not found|pull/i.test(msg)) throw new HttpError(503, 'model_missing', `Model (${MODEL}) sunucuda yüklü değil. Sunucuda "ollama pull ${MODEL}" çalıştırın.`);
      if (/does not support tools/i.test(msg)) throw new HttpError(400, 'tools_unsupported', 'Seçili model araç çağrısını desteklemiyor; OLLAMA_TOOLS=0 yapın.');
      throw new HttpError(502, 'upstream_error', 'Yapay zekâ hata döndürdü: ' + msg.slice(0, 200));
    }
    const sec = ns => ns ? Math.round(ns / 1e8) / 10 : null;
    return {
      message: { role: 'assistant', content: j.message?.content || '', tool_calls: j.message?.tool_calls || undefined }, done_reason: j.done_reason,
      stats: { prompt_tokens: j.prompt_eval_count, prompt_sec: sec(j.prompt_eval_duration), output_tokens: j.eval_count, output_sec: sec(j.eval_duration), total_sec: sec(j.total_duration) }
    };
  });
}

/* ---------- Görsel getirme: alt metin için görselin kendisi modele gider ---------- */
const IMAGE_TYPES = /^image\/(png|jpeg|jpg|gif|webp|svg\+xml|avif|bmp)$/i;
async function fetchImage({ url }) {
  let u;
  try { u = new URL(String(url || '')); } catch { throw new HttpError(400, 'bad_url', 'Geçersiz görsel adresi.'); }
  for (let hop = 0; hop < 4; hop++) {
    if (!/^https?:$/.test(u.protocol)) throw new HttpError(400, 'bad_url', 'Yalnızca http(s) görselleri alınır.');
    if (await isPrivateHost(u.hostname)) throw new HttpError(400, 'private_target', 'Görsel yerel ağdaki bir adreste; alınmadı.');
    const r = await fetch(u.href, { redirect: 'manual', signal: AbortSignal.timeout(12000), headers: { Accept: 'image/*' } })
      .catch(() => { throw new HttpError(502, 'image_failed', 'Görsel indirilemedi.'); });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = new URL(r.headers.get('location'), u); continue; }
    if (!r.ok) throw new HttpError(502, 'image_failed', `Görsel indirilemedi (HTTP ${r.status}).`);
    const type = (r.headers.get('content-type') || '').split(';')[0].trim();
    if (!IMAGE_TYPES.test(type)) throw new HttpError(415, 'not_image', 'Adres bir görsel döndürmedi.');
    const len = Number(r.headers.get('content-length') || 0);
    if (len > 5_000_000) throw new HttpError(413, 'too_large', 'Görsel 5 MB’tan büyük.');
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 5_000_000) throw new HttpError(413, 'too_large', 'Görsel 5 MB’tan büyük.');
    return { type, b64: buf.toString('base64') };
  }
  throw new HttpError(502, 'image_failed', 'Çok fazla yönlendirme.');
}

/* ---------- statik dosyalar ---------- */
async function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = normalize(join(ROOT, rel));
  if (!file.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep) || /(^|[\\/])(_headers|\.)/.test(rel.slice(1))) return send(res, 404, 'Bulunamadı');
  try {
    const st = await stat(file);
    if (!st.isFile()) return send(res, 404, 'Bulunamadı');
    const data = await readFile(file);
    res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': MIME[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': extname(file) === '.html' ? 'no-cache' : 'public, max-age=3600' });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch { send(res, 404, 'Bulunamadı'); }
}

/* ---------- giriş ---------- */
const LOGIN_HEADERS = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" };
async function readForm(req) {
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > 8 * 1024) throw new HttpError(413, 'too_large', 'İstek çok büyük.'); chunks.push(c); }
  return new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
}
/* Başka siteden gönderilen formları reddeder (CSRF): tarayıcı Origin başlığını kendisi koyar */
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = (TRUST_PROXY && req.headers['x-forwarded-host']) || req.headers.host;
  try { return new URL(origin).host === String(host).split(',')[0].trim(); } catch { return false; }
}
async function handleLogin(req, res, url) {
  if (req.method === 'GET') {
    if (auth.user(req)) { res.writeHead(302, { ...SECURITY_HEADERS, Location: safeNext(url.searchParams.get('next')) }); return res.end(); }
    res.writeHead(200, { ...SECURITY_HEADERS, ...LOGIN_HEADERS }); return res.end(loginPage({ next: safeNext(url.searchParams.get('next')), canRegister: auth.canRegister }));
  }
  if (req.method !== 'POST') throw new HttpError(405, 'method', 'Yöntem desteklenmiyor.');
  if (!sameOrigin(req)) throw new HttpError(403, 'bad_origin', 'İstek başka bir siteden geldi.');
  const f = await readForm(req);
  const name = String(f.get('ad') || '').slice(0, 64), next = safeNext(f.get('next'));
  const ip = clientIp(req);
  const again = error => { res.writeHead(error.startsWith('Çok') ? 429 : 401, { ...SECURITY_HEADERS, ...LOGIN_HEADERS }); res.end(loginPage({ error, next, name, canRegister: auth.canRegister })); };
  if (auth.blocked(ip, name)) return again('Çok fazla hatalı deneme. 15 dakika sonra yeniden deneyin.');
  const ok = await auth.verify(name, String(f.get('sifre') || '').slice(0, 256));
  if (!ok) { auth.noteFail(ip, name); console.warn(`Hatalı giriş: "${name.slice(0, 32)}" · ${ip}`); return again('Kullanıcı adı ya da şifre yanlış.'); }
  console.log(`Giriş: ${ok} · ${ip}`);
  res.writeHead(303, { ...SECURITY_HEADERS, 'Set-Cookie': auth.setCookie(req, auth.issue(ok), auth.sessionSec), Location: next, 'Cache-Control': 'no-store' });
  res.end();
}

async function handleRegister(req, res, url) {
  if (!auth.canRegister) throw new HttpError(404, 'not_found', 'Kayıt kapalı.');
  if (req.method === 'GET') {
    if (auth.user(req)) { res.writeHead(302, { ...SECURITY_HEADERS, Location: '/' }); return res.end(); }
    res.writeHead(200, { ...SECURITY_HEADERS, ...LOGIN_HEADERS }); return res.end(registerPage({ next: safeNext(url.searchParams.get('next')) }));
  }
  if (req.method !== 'POST') throw new HttpError(405, 'method', 'Yöntem desteklenmiyor.');
  if (!sameOrigin(req)) throw new HttpError(403, 'bad_origin', 'İstek başka bir siteden geldi.');
  const f = await readForm(req);
  const name = String(f.get('ad') || '').trim().toLowerCase().slice(0, 64), next = safeNext(f.get('next'));
  const pass = String(f.get('sifre') || '').slice(0, 256), pass2 = String(f.get('sifre2') || '').slice(0, 256);
  const code = String(f.get('davet') || '').slice(0, 64);
  const ip = clientIp(req);
  const again = (error, status = 400) => { res.writeHead(status, { ...SECURITY_HEADERS, ...LOGIN_HEADERS }); res.end(registerPage({ error, next, name, code: status === 403 ? '' : code })); };
  if (auth.blocked(ip, null)) return again('Çok fazla hatalı deneme. 15 dakika sonra yeniden deneyin.', 429);
  if (auth.registerBlocked(ip)) return again('Bu bağlantıdan çok fazla hesap açıldı. Bir saat sonra yeniden deneyin.', 429);
  if (!auth.inviteOk(code)) { auth.noteFail(ip, null); console.warn(`Yanlış davet kodu · ${ip}`); return again('Davet kodu yanlış.', 403); }
  if (!NAME_RE.test(name)) return again('Kullanıcı adı 3-32 karakter olmalı ve yalnızca küçük harf, rakam, nokta, tire, alt çizgi içermeli.');
  if ([...pass].length < MIN_PASSWORD) return again(`Şifre en az ${MIN_PASSWORD} karakter olmalı.`);
  if (pass !== pass2) return again('İki şifre birbirini tutmuyor.');
  if (pass.toLowerCase().includes(name)) return again('Şifre kullanıcı adını içermemeli.');
  const r = await auth.register(name, pass);
  if (r.error) return again(r.error, 409);
  auth.noteRegister(ip);
  console.log(`Yeni hesap: ${r.user} · ${ip}`);
  res.writeHead(303, { ...SECURITY_HEADERS, 'Set-Cookie': auth.setCookie(req, auth.issue(r.user), auth.sessionSec), Location: next, 'Cache-Control': 'no-store' });
  res.end();
}

/* ---------- yönlendirme ---------- */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const { pathname } = url;
  try {
    if (auth.enabled) {
      if (pathname === '/login') return await handleLogin(req, res, url);
      if (pathname === '/kayit') return await handleRegister(req, res, url);
      if (pathname === '/logout' && req.method === 'POST') {
        if (!sameOrigin(req)) throw new HttpError(403, 'bad_origin', 'İstek başka bir siteden geldi.');
        res.writeHead(303, { ...SECURITY_HEADERS, 'Set-Cookie': auth.setCookie(req, '', 0), Location: '/login', 'Cache-Control': 'no-store' });
        return res.end();
      }
    }
    const user = auth.user(req);
    if (pathname === '/api/health' && req.method === 'GET') {
      /* Coolify sağlık kontrolü giriş yapmadan çağırır: yalnızca "ayakta" bilgisi döner */
      if (auth.enabled && !user) return send(res, 200, { ok: true, auth: true, user: null }, { 'Cache-Control': 'no-store' });
      return send(res, 200, { ok: true, mode: 'server', auth: auth.enabled, user, browser: BROWSER_ENABLED, ai: await aiStatus() }, { 'Cache-Control': 'no-store' });
    }
    if (auth.enabled && !user) {
      if (pathname.startsWith('/api/')) throw new HttpError(401, 'unauthorized', 'Oturum yok ya da süresi doldu. Yeniden giriş yapın.');
      if (req.method === 'GET' || req.method === 'HEAD') {
        res.writeHead(302, { ...SECURITY_HEADERS, Location: '/login' + (pathname === '/' ? '' : '?next=' + encodeURIComponent(pathname)), 'Cache-Control': 'no-store' });
        return res.end();
      }
      throw new HttpError(401, 'unauthorized', 'Giriş gerekli.');
    }
    if (req.method === 'POST' && !sameOrigin(req)) throw new HttpError(403, 'bad_origin', 'İstek başka bir siteden geldi.');
    if (pathname === '/api/capture' && req.method === 'POST') {
      if (!BROWSER_ENABLED) throw new HttpError(503, 'browser_disabled', 'Bu sunucuda canlı adres taraması kapalı.');
      rateLimit(clientIp(req), 'capture');
      const body = await readJson(req, 64 * 1024);
      return send(res, 200, await capture(body), { 'Cache-Control': 'no-store' });
    }
    if (pathname === '/api/image' && req.method === 'POST') {
      if (!BROWSER_ENABLED) throw new HttpError(503, 'browser_disabled', 'Bu sunucuda dış kaynak alma kapalı.');
      rateLimit(clientIp(req), 'image');
      return send(res, 200, await fetchImage(await readJson(req, 8 * 1024)), { 'Cache-Control': 'no-store' });
    }
    if (pathname === '/api/chat' && req.method === 'POST') {
      rateLimit(clientIp(req), 'chat');
      const body = await readJson(req, 40 * 1024 * 1024);
      const ac = new AbortController();
      res.on('close', () => { if (!res.writableEnded) ac.abort(); });
      return send(res, 200, await chat(body, ac.signal), { 'Cache-Control': 'no-store' });
    }
    if (pathname.startsWith('/api/')) throw new HttpError(404, 'not_found', 'Bilinmeyen uç nokta.');
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'method', 'Yöntem desteklenmiyor.');
    return serveStatic(req, res, pathname);
  } catch (e) { if (!res.headersSent) fail(res, e); }
});
server.requestTimeout = AI_TIMEOUT_MS + 60e3;
server.headersTimeout = 60e3;
server.listen(PORT, () => {
  console.log(`A11y Görsel Denetçi: http://localhost:${PORT}  ·  tarayıcı: ${BROWSER_ENABLED ? 'açık' : 'kapalı'}  ·  yapay zekâ: ${OLLAMA_URL ? MODEL + ' @ ' + OLLAMA_URL : 'kapalı'}  ·  giriş: ${auth.enabled ? auth.count() + ' hesap' : 'KAPALI (AUTH_DISABLED=1, herkes kullanabilir)'}`);
  if (auth.enabled && auth.canRegister) console.log(`DAVET KODU: ${auth.inviteCode}  (${auth.inviteSource === 'env' ? 'AUTH_INVITE_CODE' : 'otomatik üretildi; değiştirmek için AUTH_INVITE_CODE verin'})  ·  kayıt: /kayit`);
  if (auth.enabled && !auth.storeOk) console.warn('UYARI: kullanıcı deposu yazılamıyor; kayıt kapalı, yalnızca AUTH_USERS hesapları girebilir.');
  if (auth.enabled && auth.ephemeralKey) console.warn('UYARI: oturum anahtarı kaydedilemedi; her yeniden başlatmada oturumlar kapanır.');
});
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, async () => {
  server.close();
  if (browserPromise) await (await browserPromise.catch(() => null))?.close().catch(() => null);
  process.exit(0);
});
