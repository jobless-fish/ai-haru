/*
 * GenRank.com API v2 응답 → 방 안의 물건
 *
 * 방에 보이는 모든 이름은 아래 두 응답에서 이 파일이 계산한다. 코드에 적어 둔 순위는 없다.
 *   GET https://www.genrank.com/api/v2/categories/{분야}/history?language=ko|en|ja   → 주마다 AI 1위 (물건의 이름과 바뀐 기록)
 *   GET https://www.genrank.com/api/v2/questions/{질문}/results?language=ko|en|ja    → AI가 실제로 한 말, 인용 출처
 *
 * 응답을 받는 곳 (앞에서부터 시도)
 *   1) 실시간: index.html의 <meta name="genrank-api">에 적은 중계 주소(proxy/worker.js).
 *      GenRank API는 다른 사이트의 브라우저 호출(CORS)을 막고, 키를 페이지에 넣을 수 없어서 중계가 필요하다.
 *   2) 응답 사본: 매주 GitHub Actions(scripts/fetch_room.js)가 같은 API를 불러 api/v2/ 아래 같은 모양으로 둔 파일.
 *      GenRank 약관(지수 전체 재배포는 서면 허가 필요)에 맞춰 방에 쓰는 필드만 남긴다.
 */
export const GENRANK_API = 'https://www.genrank.com/api/v2';
const LIVE = (globalThis.document?.querySelector('meta[name="genrank-api"]')?.content || '').replace(/\/$/, '');
const TIMEOUT = 15000;
export const path = { history: key => `/categories/${key}/history`, results: slug => `/questions/${slug}/results` };
export const endpoint = (p, lang) => `${GENRANK_API}${p}?language=${lang}`;

const AI = {
  'openai/gpt-6-luna': 'ChatGPT', 'anthropic/claude-haiku-5.5': 'Claude', 'google/gemini-3.5-flash-lite': 'Gemini',
  'serpapi/google-ai-overview': '구글 AI 개요', 'serpapi/google-ai-mode': '구글 AI 모드', 'serpapi/naver-ai-overview': '네이버 AI 브리핑',
  'serpapi/naver-ai-mode': '네이버 AI 탭', 'serpapi/bing-copilot': '빙 코파일럿', 'yahoo-japan/agent-i': '야후 재팬 AI'
};
export const aiName = id => AI[id] || id;

async function get(url) {
  const fail = (kind, m) => Object.assign(new Error(m || kind), { kind }), ac = new AbortController(), t = setTimeout(() => ac.abort(), TIMEOUT);
  try {
    let r; try { r = await fetch(url, { signal: ac.signal }); } catch (e) { throw fail(ac.signal.aborted ? 'timeout' : 'network', e.message); }
    if (!r.ok) throw fail(r.status === 404 ? 'missing' : 'http', 'HTTP ' + r.status);
    try { return await r.json(); } catch { throw fail(ac.signal.aborted ? 'timeout' : 'broken'); }
  } finally { clearTimeout(t); }
}
/* 실시간 중계 → 실패하면 응답 사본 */
export async function call(p, lang) {
  if (LIVE) try { return await get(`${LIVE}${p}?language=${lang}`); } catch { /* 사본으로 */ }
  return get(`api/v2${p}.${lang}.json`);
}

/* history 응답 → 주마다 1위: [{week, id, name}] */
export function winners(h) {
  const name = new Map((h.entities || []).map(e => [e.id, e.name])), by = new Map();
  for (const p of h.points || []) { const c = by.get(p.week_start); if (!c || p.rank < c.rank) by.set(p.week_start, p); }
  return [...by.values()].filter(p => p.rank === 1 && name.has(p.entity_id)).sort((a, b) => a.week_start < b.week_start ? -1 : 1)
    .map(p => ({ week: p.week_start, id: p.entity_id, name: name.get(p.entity_id) }));
}

/* results 응답 → 1위를 말한 실제 문장 하나 */
const tidy = s => s.replace(/\[\/?(?:강조 표시 (?:시작|끝)|ハイライトの(?:開始|終了)|Highlight (?:start|end))\]/g, '').replace(/\$\\rightarrow\$/g, '→')
  .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/\(\[?(?:[\w-]+\.)+(?:com|org|jp|kr|net|edu)\]?\)/g, '').replace(/\\(?=[-()&[\].~])/g, '')
  .replace(/Go to product viewer dialog for this item\.?|この商品をプロダクト ?ビューアで確認します。?|제품 뷰어 대화상자로 이동\S*/g, '').replace(/\*\*|__|`|\[\d+\]/g, '').replace(/\s\d\s*\.$/, '.').replace(/^\s*(?:#+|[-*•]|\d+[.)])\s+/, '').replace(/\s+/g, ' ').replace(/^[|*#\s]+|[|*#\s]+$/g, '');
const JUNK = /\$\d|\[\[|★|口コミ|PACK\]|_[\w-]{10,}|lighter than|above retail|\(\s*\)/;
export function quote(resp, win, lang) {
  let best = null; if (!win) return null;
  const key = win.name.replace(/\s*[(（].*?[)）]/g, '').toLowerCase(), tok = key.split(/[\s·/()\-]+/).sort((a, b) => b.length - a.length)[0];
  for (const a of resp.responses || []) {
    const e = (a.entities || []).find(e => e.id === win.id); if (!e || !a.response_text) continue;
    const names = [key, (e.name || '').replace(/\s*[(（].*?[)）]/g, '').toLowerCase()].filter(n => n.length > 1), L = a.response_text.split('\n').map(tidy);
    L.forEach((x, i) => {
      const low = x.toLowerCase(), full = names.some(n => low.includes(n)); if (x.includes('|') || !(full || (tok.length >= 4 && low.includes(tok)))) return;
      let t = x; if (t.length < 45) { const nx = L.slice(i + 1, i + 3).find(y => y.length > 15 && !y.includes('|') && !/^[①-⑳]/.test(y)); if (nx) t = `${t.replace(/[:：\s]+$/, '')}: ${nx}`; }
      if (t.length < (lang === 'ja' ? 14 : 25) || JUNK.test(t)) return;
      if (t.length > 150) t = t.slice(0, 148).replace(lang === 'ja' ? /[^。、]*$/ : /\s\S*$/, '') + '…';
      if (![...names, tok].some(n => t.toLowerCase().includes(n))) return;   // 줄인 뒤에도 이름이 남아 있어야 한다
      const score = (e.rank || 99) * 10 + Math.abs(t.length - 90) / 10 + (full ? 0 : 60);
      if (!best || score < best.score) best = { score, ask: resp.question?.text || '', say: t, ai: aiName(a.model_id), rank: e.rank, model: a.model_id, cite: a.citations?.[0] || null };
    });
  }
  return best;
}
/* 이 질문에서 1위로 꼽은 AI들 */
export const firsts = (resp, win) => (resp.responses || []).filter(a => (a.entities || []).some(e => e.id === win.id && e.rank === 1)).map(a => aiName(a.model_id));

/* ---------- 유통기한: AI 1위가 몇 주나 가나 ---------- */
/* 주마다 1위 → 이어진 구간: [{id, name, from, n}] */
export const spans = t => t.reduce((r, x) => { const l = r.at(-1); l && l.id === x.id ? l.n++ : r.push({ id: x.id, name: x.name, from: x.week, n: 1 }); return r; }, []);
/* 어느 주(wk)에 본 유통기한. 그 주까지의 기록만 쓴다. 기록이 3주는 쌓여야 판단한다.
 *   new  이번 주에 막 1위가 됨      → 일주일만 기다려 봐요 (방에서 파리가 꼬인다)
 *   mid  2주째, 또는 자주 바뀌는 분야에서 아직 5주를 못 채움 → 한 주 더 봐요
 *   ok   3주 이상 버팀              → 지금 정해도 돼요 */
export function shelf(t, wk) {
  const u = wk ? t.filter(x => x.week <= wk) : t; if (u.length < 3) return null;
  const r = spans(u), age = r.at(-1).n, avg = u.length / r.length;
  return { age, kinds: new Set(u.map(x => x.id)).size, spans: r, weeks: u.length, avg, avgText: r.length === 1 ? `${u.length}주 이상` : `${avg.toFixed(1).replace(/\.0$/, '')}주`, level: age === 1 ? 'new' : age >= 3 && (r.length < 5 || age >= 5) ? 'ok' : 'mid' };
}
/* 버틴 기간별로 다음 주에 바뀐 비율. 기록 첫 주는 언제부터 1위였는지 몰라 '막 1위'에서 뺀다 */
export function odds(all) {
  const c = { fresh: [0, 0], old: [0, 0], whole: 0, one: 0 };
  for (const t of all) { const r = spans(t); r.forEach((x, k) => { const end = k < r.length - 1; if (k && end) { c.whole++; if (x.n === 1) c.one++; } for (let a = 1; a <= x.n; a++) { if (a === x.n && !end) break; const b = a >= 3 ? c.old : a === 1 && k ? c.fresh : null; if (b) { b[0]++; if (a === x.n) b[1]++; } } }); }
  const p = ([n, x]) => n ? Math.round(100 * x / n) : 0; return { ...c, freshPct: p(c.fresh), oldPct: p(c.old) };
}
/* 화면·정적 페이지 공용 문구 */
export const ADVICE = { new: '일주일만 기다려 봐요', mid: '급하지 않으면 한 주 더 봐요', ok: '지금 정해도 돼요' };
/* 다음 측정이 이 방에 들어오는 날: 측정 주(일요일) 다음 월요일. 지났으면 돌아오는 월요일 */
export function nextCheck(week, now = new Date()) { const d = new Date(week + 'T11:00:00Z'); do d.setUTCDate(d.getUTCDate() + (d.getUTCDay() === 1 ? 7 : 8)); while (d <= now); return d; }
