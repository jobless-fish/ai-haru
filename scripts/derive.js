/*
 * GenRank API 응답(data/raw, scripts/fetch_seoul.py가 받음) → 앱 파일
 *   1) api/v2/questions/{질문}/results.json : 브라우저가 받는 응답 사본(API와 같은 경로·모양, 판정에 쓰는 필드만)
 *   2) index.json : 첫 화면 숫자, 검색용 가게 목록, 동네·업종 성적판 요약
 *   3) data/boards.json : 구·질문 페이지용 (저장소에 안 올림)
 * 판정은 모두 js/api.js의 analyze()로 계산한다(브라우저와 같은 코드).
 * 사용법: node scripts/derive.js
 */
const fs = require('fs'), path = require('path');
const A = require('../js/api.js');
const ROOT = path.join(__dirname, '..'), RAW = path.join(ROOT, 'data', 'raw');

const regions = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'regions.json'))).regions
  .filter(r => r.level === 'sigungu' && r.slug.startsWith('seoul-'));
const files = fs.readdirSync(RAW).filter(f => f.includes('--')).sort();

/* 답변 원문은 가게 이름이 나오는 줄과 그 뒤 3줄만 (문장·동네 찾기에 쓰는 만큼) */
function trimText(text, names) {
  if (!text) return '';
  const lines = text.split('\n'), keys = new Set();
  for (const n of names) { const p = n.split(/\s+/); [A.norm(n), A.norm(p[0])].forEach(k => k.length >= 2 && keys.add(k)); }
  const hit = lines.map(ln => { const t = A.norm(ln); for (const k of keys) if (t.includes(k)) return true; return false; });
  const out = []; let prev = -2;
  lines.forEach((ln, i) => {
    if (![0, 1, 2, 3].some(d => hit[i - d])) return;
    if (i !== prev + 1 && out.length) out.push('…');
    out.push(ln); prev = i;
  });
  return out.join('\n');
}

const API_DIR = path.join(ROOT, 'api', 'v2', 'questions');
fs.rmSync(API_DIR, { recursive: true, force: true });
const qs = {}, boards = {}, search = {}, legends = [];
const B = Object.keys(A.BADGE);   // 판정 이름 → 번호(검색 목록을 짧게)
let week = '', from = '', to = '', top1 = 0, top1Surprise = 0;
const fick = {}; for (const m of Object.keys(A.AI)) fick[m] = { n: 0, flip: 0 };

for (const f of files) {
  const d = JSON.parse(fs.readFileSync(path.join(RAW, f)));
  const q = d.question.slug;
  // 1) 사본
  const cells = d.cells_4w.cells.filter(c => c.mentions > 0);
  const used = new Set(cells.map(c => c.entity_id));
  for (const r of d.responses) for (const e of r.entities || []) used.add(e.id);
  const copy = {
    meta: d.meta, question: { slug: q, text: d.question.text }, week_start: d.week_start,
    responses: d.responses.map(r => ({
      model_id: r.model_id, status: r.status,
      entities: (r.entities || []).map(e => ({ id: e.id, name: e.name, rank: e.rank })),
      citations: (r.citations || []).slice(0, 2).map(c => ({ domain: c.domain, url: c.url, title: c.title })),
      response_text: trimText(r.response_text, (r.entities || []).map(e => e.name))
    })),
    cells_4w: { from_week: d.cells_4w.from_week, to_week: d.cells_4w.to_week,
      cells: cells.map(c => ({ entity_id: c.entity_id, model_id: c.model_id, trials: c.trials, mentions: c.mentions, mean_rank: c.mean_rank })) },
    entities: d.entities.filter(e => used.has(e.id)).map(e => ({ id: e.id, slug: e.slug, name: e.name }))
  };
  fs.mkdirSync(path.join(API_DIR, q), { recursive: true });
  fs.writeFileSync(path.join(API_DIR, q, 'results.json'), JSON.stringify(copy));

  // 2) 판정 (사본으로 계산: 브라우저가 보는 것과 똑같이)
  const an = A.analyze(copy);
  week = an.week; from = an.from; to = an.to;
  for (const p of an.places) for (const m of p.top1) { top1++; if (p.badge === 'surprise') top1Surprise++; }
  for (const [m, v] of Object.entries(A.fickle(an))) { fick[m].n++; if (v.flip) fick[m].flip++; }
  const now1 = an.places.filter(p => p.top1.length).map(p => [p.name, p.badge, p.top1.length]);
  qs[q] = { t: an.text, n: an.places.length, legend: an.places.filter(p => p.badge === 'legend').length,
            top: an.places.slice(0, 3).map(p => [p.name, p.badge, p.rate]), now1 };
  boards[q] = an;
  an.places.forEach((p, i) => {
    if (p.nowAI > 0 || p.sumN >= 2) (search[q] ||= []).push([p.name, B.indexOf(p.badge), p.rate]);
    if (p.badge === 'legend') legends.push([p.name, q, p.rate, p.steady]);
  });
}
legends.sort((a, b) => b[2] - a[2] || b[3] - a[3]);
const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
const index = {
  week, from, to,
  regions: regions.map(r => ({ s: r.slug, n: r.name_ko, al: r.aliases || [], pub: (r.leaves || []).filter(l => l.published && qs[`${l.key}--${r.slug}`]).map(l => l.key) }))
    .filter(r => Object.keys(qs).some(q => q.endsWith('--' + r.s))).sort((a, b) => a.n.localeCompare(b.n, 'ko')),
  stats: {
    questions: files.length, top1, top1Surprise, surprisePct: pct(top1Surprise, top1),
    legendCount: legends.length,
    fickle: Object.fromEntries(Object.entries(fick).map(([m, v]) => [m, pct(v.flip, v.n)]))
  },
  legends: legends.slice(0, 12),
  qs
};
fs.writeFileSync(path.join(ROOT, 'index.json'), JSON.stringify(index));
/* 검색용 가게 목록은 첫 화면이 뜬 뒤 따로 받는다: { badges: [...], q: { 질문: [[이름, 판정 번호, 단골 지수]] } } */
fs.writeFileSync(path.join(ROOT, 'search.json'), JSON.stringify({ week, badges: B, q: search }));
fs.writeFileSync(path.join(ROOT, 'data', 'boards.json'), JSON.stringify({ week, from, to, boards }));
const size = p => (fs.statSync(p).size / 1024).toFixed(0) + 'KB';
let copyBytes = 0; for (const q of fs.readdirSync(API_DIR)) copyBytes += fs.statSync(path.join(API_DIR, q, 'results.json')).size;
console.log('질문', files.length, '주', week, '사본', (copyBytes / 1048576).toFixed(1) + 'MB', 'index.json', size(path.join(ROOT, 'index.json')), 'search.json', size(path.join(ROOT, 'search.json')), '검색 가게', Object.values(search).flat().length);
console.log('stats', JSON.stringify(index.stats));
