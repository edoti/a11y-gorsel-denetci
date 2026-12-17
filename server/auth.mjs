// Kullanıcı girişi: AUTH_USERS ortam değişkenindeki hesaplar, scrypt karması, imzalı oturum çerezi.
// Veritabanı yok; hesap eklemek ya da şifre değiştirmek için Coolify'da AUTH_USERS güncellenip yeniden dağıtılır.
import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEYLEN = 32;
export const COOKIE = 'a11y_oturum';

/* "ad:scrypt.tuz.karma" biçimindeki kaydı üretir (server/hash-password.mjs kullanır) */
export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(String(password).normalize('NFC'), salt, KEYLEN, SCRYPT);
  return `scrypt.${salt.toString('base64url')}.${Buffer.from(key).toString('base64url')}`;
}

/* AUTH_USERS="eda:scrypt.tuz.karma,hakem:scrypt.tuz.karma" */
export function parseUsers(text) {
  const users = new Map();
  for (const part of String(text || '').split(/[,\n]/).map(s => s.trim()).filter(Boolean)) {
    const i = part.indexOf(':');
    const name = part.slice(0, i).trim().toLowerCase();
    const [kind, salt, hash] = part.slice(i + 1).trim().split('.');
    if (i < 1 || kind !== 'scrypt' || !salt || !hash) throw new Error(`AUTH_USERS içinde geçersiz kayıt: "${part.slice(0, 40)}". Biçim: ad:scrypt.tuz.karma`);
    users.set(name, { salt: Buffer.from(salt, 'base64url'), hash: Buffer.from(hash, 'base64url') });
  }
  return users;
}

export function createAuth({ usersText, secret, sessionHours = 12, trustProxy = true }) {
  const users = parseUsers(usersText);
  const enabled = users.size > 0;
  const key = secret ? Buffer.from(String(secret)) : crypto.randomBytes(32);
  const ttl = sessionHours * 3600e3;
  /* Bilinmeyen kullanıcıda da aynı süre harcansın diye sahte bir kayıt (kullanıcı adı tahmini zamanlamadan anlaşılmasın) */
  const dummy = { salt: crypto.randomBytes(16), hash: crypto.randomBytes(KEYLEN) };

  const sign = v => crypto.createHmac('sha256', key).update(v).digest('base64url');
  const safeEq = (a, b) => a.length === b.length && crypto.timingSafeEqual(a, b);

  async function verify(name, password) {
    const n = String(name || '').trim().toLowerCase();
    const u = users.get(n) || dummy;
    const got = Buffer.from(await scrypt(String(password || '').normalize('NFC'), u.salt, KEYLEN, SCRYPT));
    return users.has(n) && safeEq(got, u.hash) ? n : null;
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
      return typeof e === 'number' && e > Date.now() && users.has(u) ? u : null;
    } catch { return null; }
  }

  const isHttps = req => req.socket.encrypted || (trustProxy && String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https');
  function setCookie(req, value, maxAgeSec) {
    return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${isHttps(req) ? '; Secure' : ''}`;
  }

  /* Başarısız deneme sınırı: IP başına 15 dakikada 10, kullanıcı adı başına 15 dakikada 20 */
  const fails = new Map();
  const WINDOW = 15 * 60e3;
  const recent = k => (fails.get(k) || []).filter(t => Date.now() - t < WINDOW);
  function blocked(ip, name) {
    return recent('ip|' + ip).length >= 10 || recent('u|' + String(name || '').toLowerCase()).length >= 20;
  }
  function noteFail(ip, name) {
    for (const k of ['ip|' + ip, 'u|' + String(name || '').toLowerCase()]) { const a = recent(k); a.push(Date.now()); fails.set(k, a); }
  }
  setInterval(() => { for (const [k] of fails) if (!recent(k).length) fails.delete(k); }, 600e3).unref();

  return { enabled, users, verify, issue, user, setCookie, blocked, noteFail, sessionSec: Math.round(ttl / 1000), ephemeralKey: !secret };
}

/* Yalnızca site içi yollara yönlendir (açık yönlendirme açığı olmasın) */
export const safeNext = n => (typeof n === 'string' && /^\/(?![\/\\])[^\s]*$/.test(n) && !n.startsWith('/login') ? n : '/');

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function loginPage({ error = '', next = '/', name = '' } = {}) {
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Giriş · A11y Görsel Denetçi</title>
<style>
  :root { color-scheme: light dark; --bg: #f6f5f1; --surface: #fff; --ink: #1d1d1b; --muted: #5b5b57; --line: #d9d7cf; --accent: #1f4fbf; --fail: #b3261e; }
  @media (prefers-color-scheme: dark) { :root { --bg: #161614; --surface: #20201d; --ink: #ecebe6; --muted: #b4b2aa; --line: #3a3934; --accent: #8fb0ff; --fail: #ff8a80; } }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: var(--bg); color: var(--ink); font: 16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; padding: 20px; }
  main { width: 100%; max-width: 380px; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 28px; }
  .eyebrow { margin: 0; font-size: 0.8rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }
  h1 { margin: 4px 0 18px; font-size: 1.5rem; }
  label { display: grid; gap: 6px; font-weight: 600; margin-bottom: 14px; }
  input { font: inherit; padding: 10px 12px; border: 1px solid var(--muted); border-radius: 8px; background: var(--surface); color: var(--ink); }
  input:focus-visible, button:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
  button { width: 100%; font: inherit; font-weight: 700; padding: 11px; border: 0; border-radius: 8px; background: var(--accent); color: var(--surface); cursor: pointer; }
  .err { margin: 0 0 14px; padding: 10px 12px; border-radius: 8px; border: 1px solid var(--fail); color: var(--fail); }
  .hint { margin: 16px 0 0; font-size: 0.86rem; color: var(--muted); }
</style>
</head>
<body>
<main>
  <p class="eyebrow">WCAG 2.1 AA denetimi</p>
  <h1>A11y Görsel Denetçi</h1>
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
  <p class="hint">Hesabınız yoksa sunucu yöneticisinden isteyin.</p>
</main>
</body>
</html>`;
}
