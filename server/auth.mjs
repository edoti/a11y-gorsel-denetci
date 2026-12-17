// Kullanıcı girişi ve kayıt: davet koduyla hesap açma, scrypt karması, imzalı oturum çerezi.
// Hesaplar DATA_DIR/users.json dosyasında tutulur (Docker'da kalıcı birim). AUTH_USERS ile ortamdan da hesap verilebilir.
// Davet kodu AUTH_INVITE_CODE'dan okunur; yoksa bir kez üretilip DATA_DIR/invite.txt dosyasına yazılır ve günlüğe basılır.
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';

const scrypt = promisify(crypto.scrypt);
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEYLEN = 32;
export const COOKIE = 'a11y_oturum';
export const NAME_RE = /^[a-z0-9._-]{3,32}$/;
export const MIN_PASSWORD = 10;
const MAX_USERS = 1000;

/* "scrypt.tuz.karma" biçiminde karma üretir */
export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(String(password).normalize('NFC'), salt, KEYLEN, SCRYPT);
  return `scrypt.${salt.toString('base64url')}.${Buffer.from(key).toString('base64url')}`;
}
function parseHash(text) {
  const [kind, salt, hash] = String(text || '').trim().split('.');
  if (kind !== 'scrypt' || !salt || !hash) return null;
  return { salt: Buffer.from(salt, 'base64url'), hash: Buffer.from(hash, 'base64url') };
}

/* AUTH_USERS="eda:scrypt.tuz.karma,hakem:scrypt.tuz.karma" */
export function parseUsers(text) {
  const users = new Map();
  for (const part of String(text || '').split(/[,\n]/).map(s => s.trim()).filter(Boolean)) {
    const i = part.indexOf(':');
    const name = part.slice(0, i).trim().toLowerCase();
    const rec = parseHash(part.slice(i + 1));
    if (i < 1 || !rec) throw new Error(`AUTH_USERS içinde geçersiz kayıt: "${part.slice(0, 40)}". Biçim: ad:scrypt.tuz.karma`);
    users.set(name, rec);
  }
  return users;
}

function readText(file) { try { return readFileSync(file, 'utf8').trim(); } catch { return ''; } }
function writeAtomic(file, text) { const tmp = file + '.tmp'; writeFileSync(tmp, text, { mode: 0o600 }); renameSync(tmp, file); }
/* Okunması kolay davet kodu: karışan harfler (0/O, 1/l/I) yok */
function makeCode() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  const b = crypto.randomBytes(12);
  return [0, 4, 8].map(o => Array.from(b.subarray(o, o + 4), x => abc[x % abc.length]).join('')).join('-');
}

export function createAuth({ usersText, secret, inviteCode, dataDir, disabled = false, sessionHours = 12, trustProxy = true }) {
  const envUsers = parseUsers(usersText);
  const stored = new Map();
  let storeOk = false, inviteSource = 'env', secretSource = 'env';
  const usersFile = dataDir && join(dataDir, 'users.json');

  if (dataDir) {
    try {
      mkdirSync(dataDir, { recursive: true });
      const raw = readText(usersFile);
      if (raw) for (const [n, v] of Object.entries(JSON.parse(raw).users || {})) { const r = parseHash(v.hash); if (r) stored.set(n, { ...r, raw: v.hash, created: v.created }); }
      if (!secret) {
        secret = readText(join(dataDir, 'secret.key'));
        if (!secret) { secret = crypto.randomBytes(32).toString('base64url'); writeAtomic(join(dataDir, 'secret.key'), secret); }
        secretSource = 'file';
      }
      if (!inviteCode) {
        inviteCode = readText(join(dataDir, 'invite.txt'));
        if (!inviteCode) { inviteCode = makeCode(); writeAtomic(join(dataDir, 'invite.txt'), inviteCode); }
        inviteSource = 'file';
      }
      storeOk = true;
    } catch (e) { console.error(`Kullanıcı deposu açılamadı (${dataDir}): ${e.message}`); }
  }

  const enabled = !disabled;
  const canRegister = enabled && storeOk && !!inviteCode;
  const key = secret ? Buffer.from(String(secret)) : crypto.randomBytes(32);
  const ttl = sessionHours * 3600e3;
  /* Bilinmeyen kullanıcıda da aynı süre harcansın diye sahte bir kayıt (kullanıcı adı tahmini zamanlamadan anlaşılmasın) */
  const dummy = { salt: crypto.randomBytes(16), hash: crypto.randomBytes(KEYLEN) };

  const sign = v => crypto.createHmac('sha256', key).update(v).digest('base64url');
  const safeEq = (a, b) => a.length === b.length && crypto.timingSafeEqual(a, b);
  const norm = n => String(n || '').trim().toLowerCase();
  const find = n => envUsers.get(n) || stored.get(n);
  const has = n => envUsers.has(n) || stored.has(n);
  const count = () => new Set([...envUsers.keys(), ...stored.keys()]).size;

  async function verify(name, password) {
    const n = norm(name);
    const u = find(n) || dummy;
    const got = Buffer.from(await scrypt(String(password || '').normalize('NFC'), u.salt, KEYLEN, SCRYPT));
    return has(n) && safeEq(got, u.hash) ? n : null;
  }

  const inviteOk = code => {
    if (!inviteCode) return false;
    const a = crypto.createHash('sha256').update(String(code || '').trim().toLowerCase()).digest();
    const b = crypto.createHash('sha256').update(String(inviteCode).trim().toLowerCase()).digest();
    return crypto.timingSafeEqual(a, b);
  };

  /* Kayıtlar sırayla yazılsın (aynı anda iki kayıt dosyayı bozmasın) */
  let chain = Promise.resolve();
  function register(name, password) {
    const run = chain.then(async () => {
      const n = norm(name);
      if (has(n)) return { error: 'Bu kullanıcı adı alınmış. Başka bir ad seçin.' };
      if (count() >= MAX_USERS) return { error: 'Hesap sınırına ulaşıldı. Sunucu yöneticisine başvurun.' };
      const raw = await hashPassword(password);
      const rec = { ...parseHash(raw), raw, created: new Date().toISOString() };
      const out = {}; for (const [k, v] of stored) out[k] = { hash: v.raw, created: v.created };
      out[n] = { hash: raw, created: rec.created };
      writeAtomic(usersFile, JSON.stringify({ users: out }, null, 2));
      stored.set(n, rec);
      return { user: n };
    });
    chain = run.catch(() => {});
    return run;
  }

  function issue(name) {
    const exp = Date.now() + ttl;
    const body = Buffer.from(JSON.stringify({ u: name, e: exp })).toString('base64url');
    return `${body}.${sign(body)}`;
  }

  function cookies(req) {
    const out = {};
    for (const p of String(req.headers.cookie || '').split(';')) {
      const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = p.slice(i + 1).trim();
    }
    return out;
  }

  /* Geçerli oturum varsa kullanıcı adını döndürür */
  function user(req) {
    if (!enabled) return null;
    const v = cookies(req)[COOKIE];
    if (!v) return null;
    const [body, sig] = v.split('.');
    if (!body || !sig || !safeEq(Buffer.from(sig), Buffer.from(sign(body)))) return null;
    try {
      const { u, e } = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
      return typeof e === 'number' && e > Date.now() && has(u) ? u : null;
    } catch { return null; }
  }

  const isHttps = req => req.socket.encrypted || (trustProxy && String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https');
  function setCookie(req, value, maxAgeSec) {
    return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${isHttps(req) ? '; Secure' : ''}`;
  }

  /* Sınırlar (15 dakikalık pencere): hatalı giriş ya da yanlış davet kodu IP başına 10, kullanıcı adı başına 20;
     başarılı kayıt IP başına saatte 5 */
  const hits = new Map();
  const recent = (k, win = 15 * 60e3) => (hits.get(k) || []).filter(t => Date.now() - t < win);
  const note = k => { const a = recent(k, 3600e3); a.push(Date.now()); hits.set(k, a); };
  const blocked = (ip, name) => recent('ip|' + ip).length >= 10 || (name != null && recent('u|' + norm(name)).length >= 20);
  function noteFail(ip, name) { note('ip|' + ip); if (name != null) note('u|' + norm(name)); }
  const registerBlocked = ip => recent('reg|' + ip, 3600e3).length >= 5;
  const noteRegister = ip => note('reg|' + ip);
  setInterval(() => { for (const [k] of hits) if (!recent(k, 3600e3).length) hits.delete(k); }, 600e3).unref();

  return {
    enabled, canRegister, storeOk, verify, register, inviteOk, issue, user, setCookie,
    blocked, noteFail, registerBlocked, noteRegister, count,
    sessionSec: Math.round(ttl / 1000), inviteCode, inviteSource, secretSource, ephemeralKey: !secret
  };
}

/* Yalnızca site içi yollara yönlendir (açık yönlendirme açığı olmasın) */
export const safeNext = n => (typeof n === 'string' && /^\/(?![\/\\])[^\s]*$/.test(n) && !/^\/(login|kayit)\b/.test(n) ? n : '/');

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function shell(title, body) {
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${title} · A11y Görsel Denetçi</title>
<style>
  :root { color-scheme: light dark; --bg: #f6f5f1; --surface: #fff; --ink: #1d1d1b; --muted: #5b5b57; --line: #d9d7cf; --accent: #1f4fbf; --fail: #b3261e; }
  @media (prefers-color-scheme: dark) { :root { --bg: #161614; --surface: #20201d; --ink: #ecebe6; --muted: #b4b2aa; --line: #3a3934; --accent: #8fb0ff; --fail: #ff8a80; } }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: var(--bg); color: var(--ink); font: 16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; padding: 20px; }
  main { width: 100%; max-width: 400px; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 28px; }
  .eyebrow { margin: 0; font-size: 0.8rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }
  h1 { margin: 4px 0 18px; font-size: 1.5rem; }
  label { display: grid; gap: 6px; font-weight: 600; margin-bottom: 14px; }
  .note { font-weight: 400; font-size: 0.86rem; color: var(--muted); }
  input { font: inherit; padding: 10px 12px; border: 1px solid var(--muted); border-radius: 8px; background: var(--surface); color: var(--ink); }
  input:focus-visible, button:focus-visible, a:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
  button { width: 100%; font: inherit; font-weight: 700; padding: 11px; border: 0; border-radius: 8px; background: var(--accent); color: var(--surface); cursor: pointer; }
  .err { margin: 0 0 14px; padding: 10px 12px; border-radius: 8px; border: 1px solid var(--fail); color: var(--fail); }
  .hint { margin: 16px 0 0; font-size: 0.92rem; color: var(--muted); }
  a { color: var(--accent); font-weight: 600; }
</style>
</head>
<body>
<main>
  <p class="eyebrow">A11y Görsel Denetçi</p>
${body}
</main>
</body>
</html>`;
}

export function loginPage({ error = '', next = '/', name = '', canRegister = false } = {}) {
  const nextQ = next && next !== '/' ? '?next=' + encodeURIComponent(next) : '';
  return shell('Giriş', `  <h1>Giriş yap</h1>
  ${error ? `<p class="err" role="alert" id="err">${esc(error)}</p>` : ''}
  <form method="post" action="/login">
    <input type="hidden" name="next" value="${esc(next)}">
    <label for="ad">Kullanıcı adı
      <input id="ad" name="ad" autocomplete="username" autocapitalize="none" spellcheck="false" required value="${esc(name)}"${error ? ' aria-describedby="err"' : ' autofocus'}>
    </label>
    <label for="sifre">Şifre
      <input id="sifre" name="sifre" type="password" autocomplete="current-password" required${error ? ' autofocus aria-describedby="err"' : ''}>
    </label>
    <button type="submit">Giriş yap</button>
  </form>
  <p class="hint">${canRegister ? `Hesabınız yok mu? <a href="/kayit${esc(nextQ)}">Kayıt olun</a>` : 'Hesabınız yoksa sunucu yöneticisinden isteyin.'}</p>`);
}

export function registerPage({ error = '', next = '/', name = '', code = '' } = {}) {
  const nextQ = next && next !== '/' ? '?next=' + encodeURIComponent(next) : '';
  return shell('Kayıt', `  <h1>Hesap oluştur</h1>
  ${error ? `<p class="err" role="alert" id="err">${esc(error)}</p>` : ''}
  <form method="post" action="/kayit">
    <input type="hidden" name="next" value="${esc(next)}">
    <label for="ad">Kullanıcı adı <span class="note" id="ad-not">3-32 karakter: küçük harf, rakam, nokta, tire, alt çizgi</span>
      <input id="ad" name="ad" autocomplete="username" autocapitalize="none" spellcheck="false" required minlength="3" maxlength="32" pattern="[a-z0-9._\\-]{3,32}" aria-describedby="ad-not${error ? ' err' : ''}" value="${esc(name)}" autofocus>
    </label>
    <label for="sifre">Şifre <span class="note" id="sifre-not">En az ${MIN_PASSWORD} karakter</span>
      <input id="sifre" name="sifre" type="password" autocomplete="new-password" required minlength="${MIN_PASSWORD}" aria-describedby="sifre-not">
    </label>
    <label for="sifre2">Şifre (tekrar)
      <input id="sifre2" name="sifre2" type="password" autocomplete="new-password" required minlength="${MIN_PASSWORD}">
    </label>
    <label for="davet">Davet kodu <span class="note" id="davet-not">Kodu size sitenin yöneticisi verir</span>
      <input id="davet" name="davet" autocomplete="off" autocapitalize="none" spellcheck="false" required aria-describedby="davet-not" value="${esc(code)}">
    </label>
    <button type="submit">Hesap oluştur</button>
  </form>
  <p class="hint">Hesabınız var mı? <a href="/login${esc(nextQ)}">Giriş yapın</a></p>`);
}
