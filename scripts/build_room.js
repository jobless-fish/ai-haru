/*
 * 받은 원본(data/raw/room/) → 화면이 읽는 파일. 계산은 브라우저와 같은 js/api.js를 쓴다.
 *   api/v2/categories/{분야}/history.{언어}.json   GenRank API 응답과 같은 모양, 주마다 1위만 남김
 *   api/v2/questions/{질문}/results.{언어}.json    1위를 말한 답변 부분만 남김
 *   room.json                                      분야마다 어느 질문을 읽을지, 우리말 이름·번역(words/ko.json)
 *   index.html                                     "목록으로 보기"의 표와 찾은 사실
 *   expiry/{물건}/index.html                       물건마다 따로 열리는 유통기한 페이지
 * 사용법: node scripts/build_room.js
 */
import fs from 'node:fs';
import { ITEMS, LANGS } from '../js/items.js';
import { path, winners, quote, shelf, odds, ADVICE } from '../js/api.js';
const root = new URL('../', import.meta.url), RAW = new URL('data/raw/room/', root);
const raw = (p, l) => { const f = new URL(p.replace(/\W/g, '_') + `.${l}.json`, RAW); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : null; };
const save = (p, d) => { const f = new URL(p, root); fs.mkdirSync(new URL('.', f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(d)); };
const words = JSON.parse(fs.readFileSync(new URL('words/ko.json', root))), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
fs.rmSync(new URL('api/', root), { recursive: true, force: true });
const ask = {}, W = {}, noTr = [], noQ = [], names = new Set();
for (const { key, name } of ITEMS) {
  ask[key] = {}; W[key] = {};
  for (const l of LANGS) {
    const h = raw(path.history(key), l); if (!h) { console.log('응답 없음', name, l); continue; }
    const t = winners(h), ids = new Set(t.map(x => x.id)); W[key][l] = t; t.forEach(x => names.add(x.name));
    save(`api/v2${path.history(key)}.${l}.json`, { meta: { language: l, week_start: h.meta?.week_start }, category: { key, name_ko: h.category?.name_ko }, entities: h.entities.filter(e => ids.has(e.id)).map(({ id, slug, name }) => ({ id, slug, name })), points: h.points.filter(p => p.rank === 1) });
    const win = t.at(-1); let best = null; if (!win) continue;
    for (const q of raw(`/categories/${key}/questions`, l)?.questions || []) { const r = raw(path.results(q.slug), l); if (!r) continue; const b = quote(r, win, l); if (b && (!best || b.score < best.b.score)) best = { b, r, slug: q.slug }; }
    if (!best) { noQ.push(`${name}.${l}`); continue; }
    const cut = a => { const L = a.response_text.split('\n'), keep = new Set(), n = [win.name, a.entities.find(e => e.id === win.id).name].flatMap(x => [x, ...x.split(/[\s·/()\-]+/).filter(w => w.length > 3)]).map(x => x.toLowerCase()); L.forEach((x, i) => { if (n.some(w => x.toLowerCase().includes(w))) for (let j = i; j < i + 3; j++) keep.add(j); }); return L.filter((_, i) => keep.has(i)).join('\n').slice(0, 1500); };
    const small = { meta: { language: l }, question: { slug: best.slug, text: best.r.question.text }, week_start: best.r.week_start, responses: best.r.responses.filter(a => a.entities?.some(e => e.id === win.id)).map(a => ({ model_id: a.model_id, response_text: a.model_id === best.b.model ? cut(a) : '', entities: a.entities.filter(e => e.id === win.id).map(({ id, name, rank }) => ({ id, name, rank })), citations: (a.citations || []).slice(0, 1).map(({ domain, url }) => ({ domain, url })) })) };
    const chk = quote(small, win, l); if (!chk) { noQ.push(`${name}.${l}(잘림)`); continue; }
    save(`api/v2${path.results(best.slug)}.${l}.json`, small); ask[key][l] = best.slug;
    if (l !== 'ko' && !words.tr[`${key}.${l}`]?.[chk.say.slice(0, 20)]) noTr.push([`${key}.${l}`, chk.say]);
  }
}
save('room.json', { ask, kor: Object.fromEntries(Object.entries(words.kor).filter(([k]) => names.has(k))), tr: words.tr });

/* 목록과 찾은 사실 */
const md = s => { const [y, m, d] = s.split('-'); return `${y}년 ${+m}월 ${+d}일`; }, ed = { ko: 'ko-kr', en: 'en-us', ja: 'ja-jp' }, kor = n => words.kor[n] || n;
const ws = [...new Set(ITEMS.flatMap(i => (W[i.key].ko || []).map(x => x.week)))].sort(), moves = ITEMS.reduce((s, i) => s + (W[i.key].ko || []).filter((x, n, t) => n && t[n - 1].id !== x.id).length, 0);
const kinds = ITEMS.map(i => ({ n: i.name.replace(/\(.*/, ''), k: new Set((W[i.key].ko || []).map(x => x.id)).size, len: W[i.key].ko?.length, top: W[i.key].ko?.at(-1)?.name })).sort((a, b) => b.k - a.k), still = kinds.filter(x => x.k === 1 && x.len === ws.length);
const SITE = 'https://jobless-fish.github.io/ai-haru/', lab = i => i.name.replace(/\(.*/, ''), O = odds(ITEMS.map(i => W[i.key].ko || [])), S = Object.fromEntries(ITEMS.map(i => [i.id, shelf(W[i.key].ko || [])])), gr = (i, l) => `https://www.genrank.com/${ed[l]}/c/${i.key}`;
const cell = (i, l) => { const x = W[i.key][l]?.at(-1); return x ? `<a href="${gr(i, l)}" target="_blank" rel="noopener">${esc(x.name)}</a>${words.kor[x.name] ? `<small>${esc(words.kor[x.name])}</small>` : ''}` : '기록 없음'; };
const once = W[ITEMS[0].key].en?.at(-1)?.week, short = kinds[0], ends = ws.length;
const facts = `<ul>
<li><b>막 1위가 된 AI 추천은 ${O.freshPct}%가 다음 주에 바뀌었어요.</b> 3주 이상 버틴 추천은 ${O.oldPct}%만 바뀌었어요. (${O.fresh[0]}번, ${O.old[0]}번을 세어 본 결과)</li>
<li><b>새로 1위가 됐다가 밀려난 ${O.whole}번 가운데 ${O.one}번은 딱 1주 만에 끝났어요.</b></li>
<li><b>${esc(short.n)} 추천의 유통기한은 평균 ${S[ITEMS.find(i => lab(i) === short.n).id].avgText}.</b> ${ends}주 동안 1위가 ${short.k}가지나 나왔어요.</li>
${still.length ? `<li><b>${ends}주 내내 안 바뀐 추천은 ${still.length}개뿐이에요.</b> ${still.map(x => `${esc(x.n)}(${esc(kor(x.top))})`).join(', ')}</li>` : ''}
</ul>`;
const caveat = `출처: GenRank.com. 한국은 ${md(ws[0])}부터 ${md(ws.at(-1))} 주까지 ${ws.length}주 기록이에요. GenRank의 측정 방식도 그사이 몇 번 바뀌어서, 바뀐 횟수가 전부 AI의 변덕은 아니에요.`;
const html = `<!-- list -->
<div class="top"><h2 id="l-h">AI 추천 ${ITEMS.length}개의 유통기한</h2><button class="x" type="button" data-close>닫기</button></div>
${facts}
<table><thead><tr><th scope="col">물건과 유통기한</th><th scope="col">한국 1위</th><th scope="col">북미 1위</th><th scope="col">일본 1위</th></tr></thead><tbody>
${ITEMS.map(i => `<tr><th scope="row"><a href="expiry/${i.id}/">${esc(lab(i))}</a>${S[i.id] ? `<small>평균 ${S[i.id].avgText}</small>` : ''}</th>${LANGS.map(l => `<td>${cell(i, l)}</td>`).join('')}</tr>`).join('\n')}
</tbody></table>
<p class="note">${caveat} 북미와 일본은 ${once ? md(once) : ''} 주에 한 번만 측정돼 유통기한이 아직 없어요.</p>
<!-- /list -->`;
const f = new URL('index.html', root); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/<!-- list -->[\s\S]*<!-- \/list -->/, () => html));

/* 물건마다 따로 열리는 페이지 */
fs.rmSync(new URL('expiry/', root), { recursive: true, force: true });
for (const i of ITEMS) {
  const e = S[i.id]; if (!e) continue; const n = lab(i), top = kor(W[i.key].ko.at(-1).name), slug = ask[i.key]?.ko, q = slug && quote(JSON.parse(fs.readFileSync(new URL(`api/v2${path.results(slug)}.ko.json`, root))), W[i.key].ko.at(-1), 'ko');
  const title = `${n} AI 추천 유통기한 ${e.avgText} | 랭커의 방`, desc = `지금 AI가 꼽는 ${n} 1위는 ${top}, ${e.age}주째예요. 이 분야 AI 1위는 평균 ${e.avgText} 갔어요. ${ADVICE[e.level]}`, u = `${SITE}expiry/${i.id}/`, sm = s => { const [, m, d] = s.split('-'); return `${+m}월 ${+d}일`; };
  const why = e.level === 'new' ? `막 1위가 된 추천은 ${O.freshPct}%가 다음 주에 바뀌었어요.` : e.level === 'ok' ? `3주 이상 버틴 추천은 ${O.oldPct}%만 다음 주에 바뀌었어요.` : e.age < 3 ? '아직 2주째라 조금 더 지켜볼 때예요.' : '자주 바뀌는 분야라 5주는 버텨야 안심이에요.';
  const page = `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${u}"><meta name="theme-color" content="#f2c14e">
<meta property="og:type" content="article"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${SITE}og/main.png"><meta property="og:url" content="${u}"><meta property="og:locale" content="ko_KR"><meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"><link rel="stylesheet" href="../../style.css"></head>
<body class="page"><main>
<p class="home"><a href="../../">랭커의 방</a></p>
<h1>${esc(n)} AI 추천,<br>유통기한 ${e.avgText}</h1>
<p class="lead">지금 AI가 꼽는 1위는 <b>${esc(top)}</b>, ${e.age}주째예요.</p>
<div id="s-exp" data-v="${e.level}"><p><i>이 분야 AI 1위의 유통기한</i><b id="s-avg">${e.avgText}</b></p><p><b id="s-do">${ADVICE[e.level]}</b><span id="s-why">${why}</span></p></div>
<div class="acts"><a class="go" href="../../?o=${i.id}">방에서 보고 장바구니에 담기</a></div>
${q ? `<h2>AI가 실제로 한 말</h2><blockquote><p>“${esc(q.ask)}”라고 물었더니</p><p class="say">${esc(q.say)}</p><p>${esc(q.ai)}의 실제 답변</p></blockquote>` : ''}
<h2>1위가 바뀐 기록</h2><ol>${[...e.spans].reverse().map((s, k) => `<li><b>${esc(kor(s.name))}</b><span>${sm(s.from)} 주부터 ${s.n}주${k ? ' 버팀' : '째'}</span></li>`).join('')}</ol>
<p class="from"><a href="${gr(i, 'ko')}" target="_blank" rel="noopener">출처: GenRank.com ${esc(n)} 순위</a></p>
<p class="note">${caveat}</p>
<h2>다른 물건의 유통기한</h2><p class="more">${ITEMS.filter(x => x.id !== i.id && S[x.id]).map(x => `<a href="../${x.id}/">${esc(lab(x))} ${S[x.id].avgText}</a>`).join('')}</p>
</main></body></html>
`;
  const d = new URL(`expiry/${i.id}/`, root); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(new URL('index.html', d), page);
}
fs.writeFileSync(new URL('sitemap.xml', root), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['', ...ITEMS.filter(i => S[i.id]).map(i => `expiry/${i.id}/`)].map(p => `<url><loc>${SITE}${p}</loc><lastmod>${ws.at(-1)}</lastmod></url>`).join('\n')}\n</urlset>\n`);
console.log('유통기한', JSON.stringify({ 막1위: O.fresh, 삼주넘김: O.old, 밀려남: O.whole, 일주만에: O.one }), ITEMS.map(i => lab(i) + ':' + S[i.id]?.level + S[i.id]?.avgText).join(' '));
console.log(JSON.stringify({ 주: ws.length, 바뀐횟수: moves, 가장: kinds.slice(0, 4), 그대로: still.map(x => x.n) }));
if (process.argv.includes('--words')) console.log('우리말 이름 없음', [...names].filter(n => !/[가-힣]/.test(n) && !words.kor[n]), '\n번역 없음', JSON.stringify(noTr, null, 0));
console.log('답변 문장 없음', noQ.join(', ') || '없음');
