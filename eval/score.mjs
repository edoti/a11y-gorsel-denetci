/* eval/results/raw.json → eval/results/summary.json + eval/results/tables.md
 * Puanlama kuralları RESULTS.md'de anlatılıyor. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
/* --in: başka bir ham sonuç dosyası · --prefix: çıktı adlarının önüne eklenir (ör. before-) */
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const PREFIX = arg('prefix', '');
const raw = JSON.parse(await fs.readFile(path.join(HERE, 'results', arg('in', 'raw.json')), 'utf8'));
const TOOLS = ['denetci', 'denetci-oz', 'axe', 'htmlcs'];
const NAME = { denetci: 'Denetçi (tümü)', 'denetci-oz': 'Denetçi, axe’siz', axe: 'axe-core', htmlcs: 'HTML_CodeSniffer' };

const arr = w => Array.isArray(w) ? w : (w ? [w] : []);
function findings(r, tool) {
  if (tool === 'denetci') return r.denetci.issues.map(i => ({ sev: i.sev, wcag: arr(i.wcag), sig: [i.kind, i.axeId, i.selector, i.sev].join('|') }));
  if (tool === 'denetci-oz') return r.denetci.issues.filter(i => i.source !== 'axe-core').map(i => ({ sev: i.sev, wcag: arr(i.wcag), sig: [i.kind, i.selector, i.sev].join('|') }));
  return r[tool].filter(f => f.sev !== 'error').flatMap(f => f.nodes.map(n => ({ sev: f.sev, wcag: f.wcag, sig: [f.rule, n, f.sev].join('|') })));
}
const flags = (r, tool, sev = ['fail']) => findings(r, tool).some(f => sev.includes(f.sev) && f.wcag.some(w => r.sc.includes(w)));
const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '—';

/* ---------- etiketli setler (el, act): sayfa düzeyinde ikili sınıflandırma ---------- */
function confusion(results, tool, sev) {
  const c = { tp: 0, fn: 0, fp: 0, tn: 0 };
  for (const r of results) {
    const f = flags(r, tool, sev), pos = r.expected === 'failed';
    c[pos ? (f ? 'tp' : 'fn') : (f ? 'fp' : 'tn')]++;
  }
  return { ...c, recall: c.tp / ((c.tp + c.fn) || 1), fpr: c.fp / ((c.fp + c.tn) || 1), precision: c.tp / ((c.tp + c.fp) || 1) };
}
function labeledTables(set, groupKey) {
  const res = raw.sets[set]?.results || [];
  if (!res.length) return { md: '', json: null };
  const json = { overall: {}, groups: {} };
  let md = `| Araç | Yakalanan engel (duyarlılık) | Temiz sayfada yanlış alarm | Kesinlik | Uyarılar dahil duyarlılık |\n|---|---|---|---|---|\n`;
  for (const t of TOOLS) {
    const c = confusion(res, t, ['fail']), cw = confusion(res, t, ['fail', 'warn', 'review']);
    json.overall[t] = { fail: c, withWarnings: cw };
    md += `| ${NAME[t]} | ${c.tp}/${c.tp + c.fn} (${pct(c.tp, c.tp + c.fn)}) | ${c.fp}/${c.fp + c.tn} (${pct(c.fp, c.fp + c.tn)}) | ${pct(c.tp, c.tp + c.fp)} | ${pct(cw.tp, cw.tp + cw.fn)} |\n`;
  }
  const groups = new Map();
  for (const r of res) { const k = groupKey(r); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  md += `\n| ${set === 'act' ? 'ACT kuralı' : 'Ölçüt'} | Engel / temiz | ${TOOLS.map(t => NAME[t]).join(' | ')} |\n|---|---|${TOOLS.map(() => '---').join('|')}|\n`;
  for (const [k, rs] of [...groups].sort()) {
    const pos = rs.filter(r => r.expected === 'failed').length;
    const cells = TOOLS.map(t => { const c = confusion(rs, t, ['fail']); json.groups[k] ??= {}; json.groups[k][t] = c; return `${c.tp}/${pos}${c.fp ? ` · ${c.fp} YA` : ''}`; });
    md += `| ${k} | ${pos} / ${rs.length - pos} | ${cells.join(' | ')} |\n`;
  }
  md += `\n“3/5 · 1 YA”: 5 engelli sayfanın 3’ü yakalandı, temiz sayfalarda 1 yanlış alarm.\n`;
  return { md, json };
}

/* ---------- GOV.UK: kontrol sayfasında da çıkan bulgular düşülür ---------- */
function govuk() {
  const g = raw.sets.govuk; if (!g) return { md: '', json: null };
  const ctl = {}; for (const t of TOOLS) ctl[t] = new Set(findings(g.control, t).map(f => f.sig));
  const PUB = { wave: 'WAVE', google: 'Lighthouse (Google)', axe: 'axe (2017–18)', codesniffer: 'HTML_CodeSniffer (2017–18)', siteimprove: 'Siteimprove', tenon: 'Tenon' };
  const rows = g.results.map(r => {
    const o = { id: r.id, title: r.title, cat: r.cat, published: r.published || {} };
    for (const t of TOOLS) {
      const nf = findings(r, t).filter(f => !ctl[t].has(f.sig));
      o[t] = nf.some(f => f.sev === 'fail') ? 'error' : nf.length ? 'warning' : 'notfound';
    }
    return o;
  });
  const n = rows.length;
  const cnt = (k, v) => rows.filter(r => v.includes(k(r))).length;
  let md = `| Araç | Hata olarak buldu | Hata ya da uyarı olarak buldu | Kaynak |\n|---|---|---|---|\n`;
  const json = { n, measured: {}, published: {} };
  for (const t of TOOLS) {
    const e = cnt(r => r[t], ['error']), ew = cnt(r => r[t], ['error', 'warning']);
    json.measured[t] = { error: e, errorOrWarning: ew };
    md += `| ${NAME[t]} | ${e}/${n} (${pct(e, n)}) | ${ew}/${n} (${pct(ew, n)}) | bu çalıştırma |\n`;
  }
  for (const [k, label] of Object.entries(PUB)) {
    const e = cnt(r => r.published[k], ['error', 'error_paid']), ew = cnt(r => r.published[k], ['error', 'error_paid', 'warning', 'identified']);
    json.published[k] = { error: e, errorOrWarning: ew };
    md += `| ${label} | ${e}/${n} (${pct(e, n)}) | ${ew}/${n} (${pct(ew, n)}) | GOV.UK yayımlanmış sonuç |\n`;
  }
  /* Kategori kırılımı */
  const cats = [...new Set(rows.map(r => r.cat))];
  md += `\n| Kategori | Engel | Denetçi | axe-core | HTML_CodeSniffer | WAVE (yayımlanmış) |\n|---|---|---|---|---|---|\n`;
  for (const c of cats) {
    const rs = rows.filter(r => r.cat === c);
    const f = k => rs.filter(r => ['error', 'warning'].includes(k(r))).length;
    md += `| ${c} | ${rs.length} | ${f(r => r.denetci)} | ${f(r => r.axe)} | ${f(r => r.htmlcs)} | ${f(r => ['error', 'error_paid', 'warning', 'identified'].includes(r.published.wave) ? 'warning' : '')} |\n`;
  }
  json.rows = rows;
  /* Yalnız Denetçi'nin bulduğu engeller (elle gözden geçirme için) */
  json.onlyDenetci = rows.filter(r => r.denetci !== 'notfound' && r.axe === 'notfound' && r.htmlcs === 'notfound').map(r => r.title);
  return { md, json };
}

/* ---------- düzeltme oranı ---------- */
function fixRate() {
  const out = { pages: 0, verifiable: 0, fixed: 0, partial: 0, regressions: 0, list: [] };
  for (const [set, s] of Object.entries(raw.sets)) for (const r of s.results || []) {
    if (!r.fix) continue;
    out.pages++;
    const fixSC = new Set(r.denetci.fixes.map(f => f.split('|')[1]).filter(Boolean));
    let target = r.fix.before.sc.filter(w => fixSC.has(w));
    if (r.sc?.length) target = target.filter(w => r.sc.includes(w));
    const left = target.filter(w => r.fix.after.sc.includes(w));
    const reg = r.fix.after.sc.filter(w => !r.fix.before.sc.includes(w));
    if (reg.length) out.regressions++;
    if (!target.length) { out.list.push({ set, id: r.id, status: 'doğrulanamadı', reg }); continue; }
    out.verifiable++;
    if (!left.length) out.fixed++; else if (left.length < target.length) out.partial++;
    out.list.push({ set, id: r.id, target, left, reg, status: left.length ? 'kaldı' : 'giderildi' });
  }
  const bySC = {};
  for (const l of out.list) for (const w of l.target || []) { bySC[w] ??= { n: 0, fixed: 0 }; bySC[w].n++; if (!l.left.includes(w)) bySC[w].fixed++; }
  out.bySC = bySC;
  /* Ters yön: temiz sayfaya (passed/inapplicable) önerilen düzeltmeler */
  const clean = Object.entries(raw.sets).flatMap(([set, s]) => ['el', 'act', 'held'].includes(set) ? s.results.filter(r => r.expected !== 'failed') : []);
  const touched = clean.filter(r => r.denetci.plan > 0);
  const cleanSC = {}; for (const r of touched) for (const w of new Set(r.denetci.fixes.map(f => f.split('|')[1]))) cleanSC[w] = (cleanSC[w] || 0) + 1;
  out.cleanPages = clean.length; out.cleanTouched = touched.length; out.cleanSC = cleanSC;
  out.cleanList = touched.map(r => ({ id: r.id, fixes: r.denetci.fixes }));
  let md = `| | Sayı |\n|---|---|\n| Denetçi’nin otomatik düzeltme uyguladığı engelli sayfa | ${out.pages} |\n| Bağımsız yargıçların da engeli gördüğü (doğrulanabilir) | ${out.verifiable} |\n| Düzeltmeden sonra yargıçlara göre engel tamamen giden | ${out.fixed} (${pct(out.fixed, out.verifiable)}) |\n| Kısmen giden | ${out.partial} |\n| Düzeltmenin yeni bir ölçüt ihlali doğurduğu sayfa | ${out.regressions} |\n| Temiz sayfadan düzeltme önerilen (gereksiz değişiklik) | ${out.cleanTouched}/${out.cleanPages} · ${Object.entries(out.cleanSC).map(([k, v]) => `${k}: ${v}`).join(', ')} |\n`;
  md += `\n| Ölçüt | Doğrulanabilir | Giderilen |\n|---|---|---|\n` + Object.entries(bySC).sort().map(([k, v]) => `| ${k} | ${v.n} | ${v.fixed} (${pct(v.fixed, v.n)}) |`).join('\n') + '\n';
  return { md, json: out };
}

/* ---------- yargıçların kendi doğruluğu (elle etiketli set) ---------- */
function judgeAccuracy() {
  const res = (raw.sets.el?.results || []).filter(r => r.judge);
  let md = `| Sayfa | Beklenen | Yargıçlar |\n|---|---|---|\n`; let ok = 0;
  for (const r of res) {
    const hit = r.judge.sc.some(w => r.sc.includes(w));
    const right = hit === (r.expected === 'failed'); if (right) ok++;
    md += `| ${r.id} | ${r.expected === 'failed' ? 'engel ' + r.sc[0] : 'temiz ' + r.sc[0]} | ${hit ? 'işaretledi' : 'işaretlemedi'}${right ? '' : ' ✗'} |\n`;
  }
  return { md: `Yargıçlar ${ok}/${res.length} sayfada etiketle uyuştu.\n\n` + md, json: { ok, n: res.length } };
}

const el = labeledTables('el', r => r.sc[0]);
const held = labeledTables('held', r => r.sc[0]);
const act = labeledTables('act', r => `${r.rule} ${r.title.slice(0, 48)} (${r.sc.join(', ')})`);
const gv = govuk(), fx = fixRate(), ja = judgeAccuracy();
const timing = {}; for (const [k, s] of Object.entries(raw.sets)) { const ms = s.results.map(r => r.ms); timing[k] = { n: ms.length, avgMs: Math.round(ms.reduce((a, b) => a + b, 0) / (ms.length || 1)) }; }
const errors = Object.values(raw.sets).flatMap(s => s.results.filter(r => r.denetci.error).map(r => r.id + ': ' + r.denetci.error));
const summary = { meta: raw.meta, el: el.json, held: held.json, act: act.json, actSkipped: raw.sets.act?.skipped?.length || 0, govuk: gv.json, fix: fx.json, judges: ja.json, timing, errors };
await fs.writeFile(path.join(HERE, `results/${PREFIX}summary.json`), JSON.stringify(summary, null, 1));
const md = `<!-- node score.mjs ile üretildi: ${raw.meta.date} -->\n## Elle etiketlenmiş set\n\n${el.md}\n${held.md ? `## Ayrılmış set (kural motoru düzeltmelerinden sonra yazıldı)\n\n${held.md}\n` : ''}## W3C ACT test örnekleri\n\n${act.md}\n## GOV.UK araç denetimi\n\n${gv.md}\n## Düzeltme oranı\n\n${fx.md}\n## Bağımsız yargıçların doğruluğu\n\n${ja.md}\n`;
await fs.writeFile(path.join(HERE, `results/${PREFIX}tables.md`), md);
console.log(md);
if (errors.length) console.log('Denetçi hataları:', errors);
console.log('Yalnız Denetçi’nin bulduğu GOV.UK engelleri:', gv.json?.onlyDenetci);
