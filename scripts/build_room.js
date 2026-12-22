/*
 * 받은 원본(data/raw/room/) → 화면이 읽는 파일. 계산은 브라우저와 같은 js/api.js를 쓴다.
 *   api/v2/categories/{분야}/history.{언어}.json   GenRank API 응답과 같은 모양, 주마다 1위만 남김
 *   api/v2/questions/{질문}/results.{언어}.json    1위를 말한 답변 부분만 남김
 *   room.json                                      분야마다 어느 질문을 읽을지, 우리말 이름·번역(words/ko.json)
 *   index.html                                     "목록으로 보기"의 표와 찾은 사실
 * 사용법: node scripts/build_room.js
 */
import fs from 'node:fs';
import { ITEMS, LANGS } from '../js/items.js';
import { path, winners, quote } from '../js/api.js';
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
const cell = (i, l) => { const x = W[i.key][l]?.at(-1); return x ? `<a href="https://www.genrank.com/${ed[l]}/c/${i.key}" target="_blank" rel="noopener">${esc(x.name)}</a>${words.kor[x.name] ? `<small>${esc(words.kor[x.name])}</small>` : ''}` : '기록 없음'; };
const once = W[ITEMS[0].key].en?.at(-1)?.week;
const html = `<!-- list -->
<div class="top"><h2 id="l-h">AI가 1위라고 해서 산 물건 ${ITEMS.length}개</h2><button class="x" type="button" data-close>닫기</button></div>
<ul>
<li><b>${ws.length}주 동안 ${moves}번 갈아치웠어요.</b> 한국 AI의 말을 들으면 물건 ${ITEMS.length}개를 이만큼 바꿔야 해요. (GenRank의 측정 방식도 그사이 몇 번 바뀌었어요)</li>
<li><b>${esc(kinds[0].n)}만 ${kinds[0].k}가지를 썼어요.</b> 가장 자주 바뀐 물건이에요.</li>
${still.length ? `<li><b>끝까지 안 바뀐 건 ${still.length}개뿐이에요.</b> ${still.map(x => `${esc(x.n)}(${esc(kor(x.top))})`).join(', ')}</li>` : ''}
</ul>
<table><thead><tr><th scope="col">물건</th><th scope="col">한국</th><th scope="col">북미</th><th scope="col">일본</th></tr></thead><tbody>
${ITEMS.map(i => `<tr><th scope="row">${esc(i.name)}</th>${LANGS.map(l => `<td>${cell(i, l)}</td>`).join('')}</tr>`).join('\n')}
</tbody></table>
<p class="note">출처: GenRank.com. 한국은 ${md(ws[0])}부터 ${md(ws.at(-1))} 주까지 ${ws.length}주, 북미와 일본은 ${once ? md(once) : ''} 주 측정이에요. 이름을 누르면 GenRank.com의 그 분야 순위로 가요.</p>
<!-- /list -->`;
const f = new URL('index.html', root); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/<!-- list -->[\s\S]*<!-- \/list -->/, () => html));
fs.writeFileSync(new URL('sitemap.xml', root), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://jobless-fish.github.io/ai-haru/</loc><lastmod>${ws.at(-1)}</lastmod></url></urlset>\n`);
console.log(JSON.stringify({ 주: ws.length, 바뀐횟수: moves, 가장: kinds.slice(0, 4), 그대로: still.map(x => x.n) }));
if (process.argv.includes('--words')) console.log('우리말 이름 없음', [...names].filter(n => !/[가-힣]/.test(n) && !words.kor[n]), '\n번역 없음', JSON.stringify(noTr, null, 0));
console.log('답변 문장 없음', noQ.join(', ') || '없음');
