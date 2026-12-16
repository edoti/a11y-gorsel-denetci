/* A11y Görsel Denetçi · değerlendirme
 *
 * Üç etiketli set üzerinde dört aracı karşılaştırır:
 *   el    : eval/cases, elle yazılmış ve araçlar çalıştırılmadan önce etiketlenmiş sayfalar
 *   act   : W3C ACT Rules test örnekleri (passed / failed / inapplicable)
 *   govuk : GOV.UK accessibility-tool-audit, 142 engel; WAVE, Lighthouse vb. yayımlanmış sonuçlarıyla
 *
 * Araçlar:
 *   denetci      : public/index.html içindeki kural motoru + axe-core + tarayıcı testleri (yapay zekâ kapalı)
 *   denetci-oz   : yukarıdakinin axe-core'suz hâli (yalnızca kendi katmanları)
 *   axe          : axe-core 4.14.1, varsayılan ayarlar
 *   htmlcs       : HTML_CodeSniffer 2.5.1, WCAG2AA (yalnızca hata ve uyarılar; "notice" sayılmaz)
 *
 * Düzeltme oranı: Denetçi'nin otomatik düzeltmeleri uygulanır, sonuç Denetçi'nin kendisiyle değil
 * axe + HTML_CodeSniffer + bu dosyadaki bağımsız tarayıcı ölçümleriyle (gerçek Tab ile odak,
 * 320 px yeniden akış, metin aralığı, bileşen kenarlığı) yeniden yargılanır.
 *
 * Kullanım:  cd eval && npm install && node run.mjs [--sets el,act,govuk,held] [--workers 4] [--public dizin] [--out dosya.json] [--merge]
 * Yerelde sistem Chrome'u için: PLAYWRIGHT_CHANNEL=chrome node run.mjs
 */
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs/promises';
import fss from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(HERE, '.cache');
const OUT = path.join(HERE, 'results');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const SETS = arg('sets', 'el,act,govuk,held').split(',');
/* --public: başka bir derlemeyi ölçmek için (ör. düzeltme öncesi sürüm) · --out: ham sonuç dosyası · --merge: dosyadaki diğer setleri koru */
const PUBLIC = path.resolve(arg('public', path.join(HERE, '..', 'public')));
const OUT_FILE = arg('out', 'raw.json');
const MERGE = process.argv.includes('--merge');
const WORKERS = +arg('workers', 4);
const LIMIT = +arg('limit', 0);

const AXE_SRC = fss.readFileSync(path.join(HERE, 'node_modules/axe-core/axe.min.js'), 'utf8');
const HTMLCS_SRC = fss.readFileSync(path.join(HERE, 'node_modules/html_codesniffer/build/HTMLCS.js'), 'utf8');
const AXE_VERSION = JSON.parse(fss.readFileSync(path.join(HERE, 'node_modules/axe-core/package.json'), 'utf8')).version;
const HTMLCS_VERSION = JSON.parse(fss.readFileSync(path.join(HERE, 'node_modules/html_codesniffer/package.json'), 'utf8')).version;

/* W3C ACT kuralları: otomatik araçların iddia ettiği ölçütler. Açıklayıcılık (qt1vmo, aizyf1…) gibi
   insan yargısı isteyenler dışarıda. */
const ACT_RULES = ['afw4f7', 'oj04fd', '24afc2', '9e45ec', '78fd32', '0ssw9k', 'akn7bn', '23a2a8', 'e88epe', '7d6734',
  '59796f', '97a4e1', 'e086e5', 'c487ae', '6cfa84', 'cae760', 'm6b1q3', 'bf051a', 'b5c3f8', 'de46e4', '2779a5', 'b4f0c3', '59br37'];
const ACT_BASE = 'https://www.w3.org/WAI/content-assets/wcag-act-rules/';
const GOVUK_TGZ = 'https://codeload.github.com/alphagov/accessibility-tool-audit/tar.gz/refs/heads/gh-pages';
const GOVUK_BASE = 'https://alphagov.github.io/accessibility-tool-audit/tests/';

/* ---------- yardımcılar ---------- */
const stripScripts = h => h.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/<script\b[^>]*\/>/gi, '');
function withBase(html, base) {
  const tag = `<base href="${base}">`;
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, m => m + tag);
  return tag + html;
}
async function fetchText(url) {
  /* w3.org hızlı isteklerde 429 döner: tek tek, artan beklemeyle */
  for (let i = 0; i < 8; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) { await new Promise(r => setTimeout(r, 400)); return await r.text(); }
      if (r.status === 404) return null;
    } catch {}
    await new Promise(r => setTimeout(r, 2000 * (i + 1) ** 2));
  }
  throw new Error('indirilemedi: ' + url);
}
async function cached(name, fn) {
  const f = path.join(CACHE, name);
  try { return await fs.readFile(f, 'utf8'); } catch {}
  const v = await fn();
  await fs.mkdir(path.dirname(f), { recursive: true });
  await fs.writeFile(f, v ?? '');
  return v ?? '';
}
async function pool(items, n, fn) {
  let i = 0; const out = new Array(items.length);
  await Promise.all(Array.from({ length: n }, async (_, w) => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], w, k); } }));
  return out;
}
const scOf = s => (String(s || '').match(/\d\.\d{1,2}\.\d{1,2}/) || [''])[0];

/* ---------- setler ---------- */
/* el: Katman 2 için elle yazılmış sayfalar · held: kural motoru düzeltmelerinden sonra yazılan, ayarlamada kullanılmamış sayfalar */
async function loadEl(set = 'el', dir = 'cases') {
  const m = JSON.parse(await fs.readFile(path.join(HERE, dir, 'manifest.json'), 'utf8'));
  return Promise.all(m.map(async c => ({ set, id: c.id, title: c.title, sc: c.sc, expected: c.expected, html: await fs.readFile(path.join(HERE, dir, c.file), 'utf8') })));
}
async function inlineCss(html, pageUrl) {
  const links = [...html.matchAll(/<link\b[^>]*rel=["']?stylesheet["']?[^>]*>/gi)];
  for (const m of links) {
    const href = (m[0].match(/href=["']([^"']+)["']/i) || [])[1];
    if (!href) continue;
    const url = new URL(href, pageUrl).href;
    const css = await cached('css/' + encodeURIComponent(url).slice(-180), () => fetchText(url));
    html = html.replace(m[0], `<style>\n${String(css).replace(/<\/style/gi, '<\\/style')}\n</style>`);
  }
  return html;
}
async function loadAct() {
  const tc = JSON.parse(await cached('act/testcases.json', () => fetchText(ACT_BASE + 'testcases.json'))).testcases;
  const pick = tc.filter(t => ACT_RULES.includes(t.ruleId) && t.url.endsWith('.html'));
  const cases = [], skipped = [];
  await pool(pick, 1, async t => {
    let raw;
    try { raw = await cached('act/' + t.ruleId + '/' + t.testcaseId + '.html', () => fetchText(t.url)); }
    catch { skipped.push({ id: t.ruleId + '/' + t.testcaseTitle, why: 'indirilemedi' }); return; }
    const sc = Object.entries(t.ruleAccessibilityRequirements || {}).filter(([k, v]) => /^wcag2\d:/.test(k) && v?.forConformance).map(([k]) => k.split(':')[1]);
    /* betikle üretilen engeller, iframe/nesne içerikleri araçlara eşit sunulamaz */
    if (/<script\b/i.test(raw)) { skipped.push({ id: t.ruleId + '/' + t.testcaseTitle, why: 'betik' }); return; }
    if (/<(iframe|object|embed)\b[^>]*\bsrc=/i.test(raw) && !['cae760', 'akn7bn'].includes(t.ruleId)) { skipped.push({ id: t.ruleId + '/' + t.testcaseTitle, why: 'gömülü içerik' }); return; }
    let html;
    try { html = withBase(await inlineCss(raw, t.url), t.url); } catch { skipped.push({ id: t.ruleId + '/' + t.testcaseTitle, why: 'stil indirilemedi' }); return; }
    cases.push({ set: 'act', id: t.ruleId + ' · ' + t.testcaseTitle, rule: t.ruleId, title: t.ruleName, sc, expected: t.expected, html, url: t.url });
  });
  cases.sort((a, b) => a.id.localeCompare(b.id));
  return { cases, skipped };
}
async function loadGovuk() {
  const dir = path.join(CACHE, 'govuk');
  if (!fss.existsSync(path.join(dir, 'tests.json'))) {
    await fs.mkdir(dir, { recursive: true });
    const r = await fetch(GOVUK_TGZ); if (!r.ok) throw new Error('GOV.UK seti indirilemedi');
    const tgz = path.join(CACHE, 'govuk.tar.gz');
    await fs.writeFile(tgz, Buffer.from(await r.arrayBuffer()));
    execFileSync('tar', ['-xzf', 'govuk.tar.gz', '-C', 'govuk', '--strip-components=1'], { cwd: CACHE });
  }
  const meta = JSON.parse(await fs.readFile(path.join(dir, 'tests.json'), 'utf8'));
  const byName = new Map();
  for (const [cat, tests] of Object.entries(meta)) for (const [name, t] of Object.entries(tests)) byName.set(name.trim().toLowerCase(), { cat, name, results: t.results });
  const css = await fs.readFile(path.join(dir, 'assets/stylesheets/tests.css'), 'utf8');
  const files = (await fs.readdir(path.join(dir, 'tests'))).filter(f => f.endsWith('.html')).sort();
  const prep = raw => withBase(stripScripts(raw).replace(/<link\b[^>]*tests\.css[^>]*>/i, `<style>\n${css}\n</style>`), GOVUK_BASE);
  const cases = []; let control = null;
  for (const f of files) {
    const raw = await fs.readFile(path.join(dir, 'tests', f), 'utf8');
    const h1 = (raw.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1]?.replace(/<[^>]+>/g, '').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim() || f;
    const m = byName.get(h1.toLowerCase());
    if (!control && /<main>[\s\S]*<\/main>/i.test(raw)) control = prep(raw.replace(/<h1[^>]*>[\s\S]*?<\/h1>/i, '<h1>Kontrol</h1>').replace(/<main>[\s\S]*<\/main>/i, '<main><p>Kontrol sayfası.</p></main>'));
    cases.push({ set: 'govuk', id: f.replace(/\.html$/, ''), title: h1, cat: m?.cat || '?', published: m?.results || null, html: prep(raw) });
  }
  return { cases, control };
}

/* ---------- statik sunucu: uygulama + test sayfaları ---------- */
const pages = new Map();
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/case/')) {
    const h = pages.get(decodeURIComponent(u.pathname.slice(6)));
    res.writeHead(h ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' }); return res.end(h || '');
  }
  if (u.pathname === '/api/health') { res.writeHead(404); return res.end(); }
  const f = path.join(PUBLIC, u.pathname === '/' ? 'index.html' : path.normalize(u.pathname));
  if (!f.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  try { const b = await fs.readFile(f); res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;

/* ---------- araçlar ---------- */
async function runDenetci(app, html) {
  return app.evaluate(async html => {
    const pick = i => ({ sev: i.sev, wcag: i.wcag || '', kind: i.kind, axeId: i.axeId || '', selector: i.selector || '', source: i.source || '', title: i.title || '' });
    let doc = await renderIn($('#work'), html);
    const r = await fullScan(doc, html);
    const plan = deterministicFixes(r.issues);
    let fx = applyFixes(html, plan);
    /* Uygulamadaki doğrulama gibi: ilk turdan sonra kalanlara bir kez daha kural düzeltmesi */
    doc = await renderIn($('#work'), fx.html);
    const after = await fullScan(doc, fx.html);
    const plan2 = deterministicFixes(after.issues);
    if (plan2.length) fx = applyFixes(fx.html, plan2);
    return { issues: r.issues.map(pick), axe: r.axe, l2: r.l2, plan: plan.length + plan2.length,
      fixes: [...plan, ...plan2].map(f => `${f.source}|${f.wcag}|${f.selector}|${f.name || f.property}=${f.value}`), fixed: fx.html };
  }, html);
}
async function openCase(page, html) {
  const key = Math.random().toString(36).slice(2);
  pages.set(key, html);
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto(`${ORIGIN}/case/${key}`, { waitUntil: 'load', timeout: 30000 }).catch(() => {});
  pages.delete(key);
}
async function runAxe(page) {
  await page.addScriptTag({ content: AXE_SRC });
  return page.evaluate(async () => {
    const r = await axe.run(document, { resultTypes: ['violations', 'incomplete'] });
    const sc = t => t.map(x => (x.match(/^wcag(\d)(\d)(\d+)$/) || []).slice(1).join('.')).filter(Boolean);
    return [...r.violations.map(v => ({ sev: v.tags.some(t => /^wcag\d+$/.test(t)) ? 'fail' : 'warn', rule: v.id, wcag: sc(v.tags), nodes: v.nodes.map(n => n.target.join(' ')) })),
      ...r.incomplete.map(v => ({ sev: 'review', rule: v.id, wcag: sc(v.tags), nodes: v.nodes.map(n => n.target.join(' ')) }))];
  });
}
async function runHtmlcs(page) {
  await page.addScriptTag({ content: HTMLCS_SRC });
  return page.evaluate(() => new Promise(res => {
    const path = el => { if (!el || el.nodeType !== 1) return 'document'; const p = []; while (el && el.nodeType === 1 && p.length < 6) { p.unshift(el.tagName.toLowerCase() + (el.id ? '#' + el.id : '')); el = el.parentElement; } return p.join('>'); };
    HTMLCS.process('WCAG2AA', document, () => {
      res(HTMLCS.getMessages().filter(m => m.type === 1 || m.type === 2).map(m => {
        const g = m.code.match(/Guideline\d_\d+\.(\d)_(\d+)_(\d+)/);
        return { sev: m.type === 1 ? 'fail' : 'warn', rule: m.code.split('.').slice(3).join('.'), wcag: g ? [`${g[1]}.${g[2]}.${g[3]}`] : [], nodes: [path(m.element)] };
      }));
    }, () => res([]), 'en');
  }));
}
/* Bağımsız ölçümler: Denetçi kodunu kullanmaz, gerçek tarayıcı davranışına bakar */
async function judges(page) {
  const out = [];
  /* 2.4.7 ve 2.4.11: gerçek Tab ile gez, odaklıyken ve değilken ekran görüntüsünü karşılaştır */
  await page.keyboard.press('Tab'); await page.evaluate(() => document.activeElement?.blur());
  const n = await page.evaluate(() => document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"]),summary').length);
  for (let i = 0; i < Math.min(n, 25); i++) {
    const box = await page.evaluate(i => {
      const el = document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"]),summary')[i];
      document.activeElement?.blur(); el.scrollIntoView({ block: 'nearest' });
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) return null;
      return { x: Math.max(0, r.x - 8), y: Math.max(0, r.y - 8), width: r.width + 16, height: r.height + 16 };
    }, i);
    if (!box || box.y + box.height > 768 || box.x + box.width > 1024) continue;
    const a = await page.screenshot({ clip: box });
    const hidden = await page.evaluate(i => {
      const el = document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"]),summary')[i];
      el.focus();
      const r = el.getBoundingClientRect();
      const pts = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 2, r.top + 2], [r.right - 2, r.bottom - 2]];
      return pts.every(([x, y]) => { const t = document.elementFromPoint(x, y); return t && t !== el && !el.contains(t); });
    }, i);
    const b = await page.screenshot({ clip: box });
    if (a.equals(b)) out.push({ wcag: '2.4.7', why: 'odak görünmüyor' });
    if (hidden) out.push({ wcag: '2.4.11', why: 'odaklı öğe tamamen örtülü' });
  }
  /* 2.4.11 için ayrıca: Tab ile ilerlerken odak sayfanın altına kayan öğeyi örtüyor mu */
  await page.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); });
  for (let i = 0; i < Math.min(n, 25); i++) {
    await page.keyboard.press('Tab');
    const covered = await page.evaluate(() => {
      const el = document.activeElement; if (!el || el === document.body) return false;
      const r = el.getBoundingClientRect(); if (!r.width) return false;
      const pts = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 2, r.top + 2], [r.right - 2, r.bottom - 2]];
      return pts.every(([x, y]) => { const t = document.elementFromPoint(x, y); return t && t !== el && !el.contains(t); });
    });
    if (covered) { out.push({ wcag: '2.4.11', why: 'Tab ile odaklanan öğe örtülü' }); break; }
  }
  /* 1.4.12: WCAG metin aralığıyla yeni kırpılan kutu */
  const clipped = () => page.evaluate(() => [...document.body.querySelectorAll('*')].filter(e => {
    const s = getComputedStyle(e); if (!/(hidden|clip)/.test(s.overflow + s.overflowX + s.overflowY)) return false;
    if (!e.textContent.trim()) return false;
    return e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1;
  }).length);
  const c0 = await clipped();
  await page.addStyleTag({ content: '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}' });
  if (await clipped() > c0) out.push({ wcag: '1.4.12', why: 'metin aralığında kırpılma' });
  await page.evaluate(() => document.querySelectorAll('style').forEach(s => { if (s.textContent.includes('letter-spacing:.12em!important')) s.remove(); }));
  /* 1.4.11: form alanı kenarlığı / arka plan */
  const weak = await page.evaluate(() => {
    const L = c => { const m = c.match(/[\d.]+/g); if (!m) return 1; const [r, g, b] = m.slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
    const bgOf = e => { while (e) { const c = getComputedStyle(e).backgroundColor; if (c && !/rgba\(.*,\s*0\)|transparent/.test(c)) return c; e = e.parentElement; } return 'rgb(255,255,255)'; };
    return [...document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]),select,textarea')].some(e => {
      const s = getComputedStyle(e); if (parseFloat(s.borderBottomWidth) < .5) return false;
      const a = L(s.borderBottomColor), b = L(bgOf(e.parentElement)), cf = L(bgOf(e));
      const k = (x, y) => (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
      return k(a, b) < 3 && k(cf, b) < 3;
    });
  });
  if (weak) out.push({ wcag: '1.4.11', why: 'form alanı sınırı 3:1 altında' });
  /* 1.4.10: 320 CSS px genişlikte yatay kaydırma */
  await page.setViewportSize({ width: 320, height: 640 });
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  if (sw > 321) out.push({ wcag: '1.4.10', why: `320 px'de sayfa ${sw} px` });
  await page.setViewportSize({ width: 1024, height: 768 });
  return out;
}
/* Bir HTML için bağımsız yargıçların işaretlediği WCAG ölçütleri (yalnızca "fail") */
async function judgeSet(page, html) {
  await openCase(page, html);
  const ax = await runAxe(page).catch(() => []);
  const hc = await runHtmlcs(page).catch(() => []);
  await openCase(page, html);
  const jd = await judges(page).catch(e => [{ wcag: '', why: 'yargıç hatası: ' + e.message }]);
  const s = new Set();
  for (const f of [...ax, ...hc]) if (f.sev === 'fail') f.wcag.forEach(w => s.add(w));
  jd.forEach(j => j.wcag && s.add(j.wcag));
  return { sc: [...s], judges: jd, axe: ax.filter(f => f.sev === 'fail').map(f => f.rule), htmlcs: hc.filter(f => f.sev === 'fail').map(f => f.rule) };
}

/* ---------- çalıştır ---------- */
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
const ctxs = await Promise.all(Array.from({ length: WORKERS }, async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const app = await ctx.newPage();
  await app.goto(ORIGIN + '/', { waitUntil: 'load' });
  await app.waitForFunction(() => typeof fullScan === 'function' && typeof renderIn === 'function');
  return { app, tool: await ctx.newPage(), judge: await ctx.newPage() };
}));
const chromeVersion = browser.version();
console.log(`Chromium ${chromeVersion} · axe-core ${AXE_VERSION} · HTML_CodeSniffer ${HTMLCS_VERSION} · ${WORKERS} işçi`);

async function evalCase(c, w) {
  const { app, tool, judge } = ctxs[w];
  const t0 = Date.now();
  const d = await runDenetci(app, c.html).catch(e => ({ error: String(e.message || e), issues: [], plan: 0, fixes: [], fixed: c.html }));
  await openCase(tool, c.html);
  const ax = await runAxe(tool).catch(e => [{ sev: 'error', rule: 'axe-hata', wcag: [], nodes: [String(e.message)] }]);
  await openCase(tool, c.html);
  const hc = await runHtmlcs(tool).catch(e => [{ sev: 'error', rule: 'htmlcs-hata', wcag: [], nodes: [String(e.message)] }]);
  const r = { set: c.set, id: c.id, title: c.title, sc: c.sc, expected: c.expected, rule: c.rule, cat: c.cat, published: c.published,
    denetci: { error: d.error, axe: d.axe, l2: d.l2, plan: d.plan, fixes: d.fixes, issues: d.issues }, axe: ax, htmlcs: hc, ms: 0 };
  /* Düzeltme oranı: beklenen engeli olan ve Denetçi'nin düzeltme önerdiği sayfalar */
  const isFailCase = c.expected === 'failed' || c.set === 'govuk';
  if (isFailCase && d.plan > 0 && d.fixed && d.fixed !== c.html) {
    r.fix = { before: await judgeSet(judge, c.html), after: await judgeSet(judge, d.fixed) };
  }
  /* Yargıçların kendi doğruluğu: elle etiketli sette her sayfada */
  if (c.set === 'el' || c.set === 'held') r.judge = r.fix?.before || await judgeSet(judge, c.html);
  r.ms = Date.now() - t0;
  return r;
}

await fs.mkdir(OUT, { recursive: true });
const prev = MERGE ? JSON.parse(await fs.readFile(path.join(OUT, OUT_FILE), 'utf8').catch(() => '{}')) : {};
const all = { meta: { date: new Date().toISOString(), chromium: chromeVersion, axe: AXE_VERSION, htmlcs: HTMLCS_VERSION, denetciBuild: (await fs.readFile(path.join(PUBLIC, 'vendor/axe.version'), 'utf8').catch(() => '')).trim() }, sets: { ...(prev.sets || {}) } };
for (const set of SETS) {
  let cases, extra = {};
  if (set === 'el') cases = await loadEl();
  else if (set === 'held') cases = await loadEl('held', 'cases-heldout');
  else if (set === 'act') { const a = await loadAct(); cases = a.cases; extra.skipped = a.skipped; }
  else if (set === 'govuk') {
    const g = await loadGovuk(); cases = g.cases;
    const [ctl] = await pool([{ set: 'govuk-control', id: 'control', html: g.control }], 1, evalCase);
    extra.control = ctl;
  } else continue;
  if (LIMIT) cases = cases.slice(0, LIMIT);
  console.log(`\n${set}: ${cases.length} sayfa${extra.skipped ? ` (${extra.skipped.length} atlandı)` : ''}`);
  let done = 0;
  const res = await pool(cases, WORKERS, async (c, w) => { const r = await evalCase(c, w); if (++done % 20 === 0 || done === cases.length) process.stdout.write(`  ${done}/${cases.length}\n`); return r; });
  all.sets[set] = { ...extra, results: res };
  await fs.writeFile(path.join(OUT, OUT_FILE), JSON.stringify(all, null, 1));
}
await browser.close(); server.close();
console.log(`\nHam sonuçlar: eval/results/${OUT_FILE} · özet için: node score.mjs`);
