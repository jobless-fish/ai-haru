/*
 * GenRank.com API v2 응답 → AI 단골 성적표
 *
 * 화면의 모든 판정은 GenRank.com API v2의 질문 결과 응답 하나로 이 파일에서 계산한다.
 *   GET https://www.genrank.com/api/v2/questions/{업종}--{구}/results?language=ko
 *   - responses[]     : 이번 주 AI 6곳의 답변(순위 entities, 원문 response_text, 출처 citations)
 *   - cells_4w.cells[]: 최근 4주 동안 AI마다 그 가게를 몇 주 꼽았는지(mentions / trials)와 평균 순위(mean_rank)
 *   - entities[]      : 가게 id·slug·이름
 * 같은 코드를 브라우저(js/app.js)와 빌드(scripts/derive.js → 구·질문 페이지, 첫 화면 숫자)가 함께 쓴다.
 *
 * 응답을 받는 곳 (앞에서부터 시도)
 *   1) 실시간: GenRank API를 키를 숨긴 채 중계하는 주소(proxy/worker.js). index.html의 <meta name="genrank-api">.
 *      GenRank API는 다른 사이트의 브라우저 호출(CORS)을 막고, 키를 페이지에 넣을 수 없어서 중계가 필요하다.
 *   2) 응답 사본: 매주 GitHub Actions(scripts/refresh.py → scripts/fetch_seoul.py)가 같은 API를 불러
 *      API와 같은 경로·같은 모양으로 api/v2/questions/{질문}/results.json 에 둔다.
 *      GenRank 약관(지수 전체 재배포는 서면 허가 필요)에 맞춰 판정에 쓰는 필드만 남긴다.
 */
const GenRankAPI = (() => {
  const GENRANK_API = 'https://www.genrank.com/api/v2';
  const endpoint = q => `${GENRANK_API}/questions/${q}/results?language=ko`;
  const doc = typeof document !== 'undefined' ? document : null;
  const LIVE = (doc?.querySelector('meta[name="genrank-api"]')?.content || '').replace(/\/$/, '');
  const COPY = 'api/v2';
  const TIMEOUT = 15000;
  let last = '';   // 마지막으로 응답을 받은 곳: 'live' | 'copy'

  const AI = {
    'openai/gpt-6-luna': 'ChatGPT', 'anthropic/claude-haiku-5.5': 'Claude', 'google/gemini-3.5-flash-lite': 'Gemini',
    'serpapi/google-ai-overview': '구글 AI 개요', 'serpapi/naver-ai-overview': '네이버 AI 브리핑', 'serpapi/naver-ai-mode': '네이버 AI 탭'
  };
  const LEAF = {
    'places-cafes': '카페', 'places-dining': '맛집', 'services-beauty-hair': '미용실', 'services-beauty-nails': '네일숍',
    'services-events-florists': '꽃집', 'services-events-photography': '사진관', 'services-fitness-yoga': '요가·필라테스',
    'services-fitness-gyms': '헬스장', 'services-beauty-spa': '마사지', 'places-study-cafes': '스터디카페'
  };

  /* ---------- 판정 규칙: 이 표 하나로 화면·페이지·공유 카드가 모두 같은 말을 한다 ---------- */
  const BADGE = {
    legend:   { t: 'AI 공인 단골',    d: 'AI 4곳 이상이 4주 중 3주 이상 꼽았어요. 믿고 가도 되는 쪽.' },
    steady:   { t: '꾸준한 단골',      d: 'AI 2~3곳이 4주 중 3주 이상 꼽았어요.' },
    surprise: { t: '이번 주 깜짝',     d: '지난 3주엔 아무 AI도 안 꼽다가 이번 주에 처음 나왔어요. 한 번 더 확인해 보세요.' },
    fan:      { t: '한 AI의 최애',     d: '한 AI만 꾸준히 꼽고, 다른 AI들은 거의 안 꼽아요.' },
    faded:    { t: '잊혀 가는 중',     d: '전에는 꼽혔지만 이번 주엔 아무 AI도 안 꼽았어요.' },
    sometimes:{ t: '가끔 등장',        d: '몇몇 AI가 가끔 꼽아요. 꾸준하지는 않아요.' }
  };
  function badgeOf(p) {
    if (p.steady >= 4) return 'legend';
    if (p.steady >= 2) return 'steady';
    if (p.nowAI > 0 && p.sumN === p.nowAI) return 'surprise';
    if (p.steady === 1 && p.sumN - p.maxN <= 2) return 'fan';
    if (p.nowAI === 0) return 'faded';
    return 'sometimes';
  }

  async function get(url) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), TIMEOUT);
    try {
      const r = await fetch(url, { signal: ac.signal });
      if (!r.ok) throw Object.assign(new Error('http ' + r.status), { kind: r.status === 404 ? 'missing' : 'http', status: r.status });
      try { return await r.json(); } catch { throw Object.assign(new Error('json'), { kind: 'broken' }); }
    } catch (e) {
      if (e.kind) throw e;
      throw Object.assign(new Error(e.message), { kind: e.name === 'AbortError' ? 'timeout' : 'network' });
    } finally { clearTimeout(t); }
  }
  /* 질문 결과 하나 받기: 실시간 → 사본 순서 */
  async function results(qslug) {
    if (LIVE) {
      try { const j = await get(`${LIVE}/questions/${encodeURIComponent(qslug)}/results?language=ko`); last = 'live'; return j; }
      catch (e) { console.warn('GenRank 실시간 호출 실패, 사본 사용', qslug, e.message); }
    }
    const j = await get(`${COPY}/questions/${encodeURIComponent(qslug)}/results.json`); last = 'copy'; return j;
  }

  /* ---------- 응답 → 카드에 쓸 값 (답변 문장·동네) ---------- */
  function clean(t) {
    return String(t || '')
      .replace(/\[([^\]]+)\]\((?:https?:\/\/)[^)]*\)/g, '$1')
      .replace(/\(\[[^\]]*\]\([^)]*\)\)/g, '')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/\[\d+(?:,\s*\d+)*\]/g, '')
      .replace(/\[강조 표시 (?:시작|끝)\]/g, '')
      .replace(/\*\*|__/g, '');
  }
  const norm = s => String(s).replace(/[\s·\-()]/g, '').toLowerCase();
  const NOTHOOD = new Set(['본점', '직영점', '본사', '신관', '구관', '1호점', '2호점', '분점', '지점', '매장']);
  const STOP = new Set('운동 이동 활동 감동 자동 행동 노동 연동 진동 공동 작동 변동 충동 출동 가동 구동 기동'.split(' '));

  /* 1순위 가게가 있는 동네: 가게 이름의 (동네)·○○점 → 답변에서 이름 바로 뒤 90자 안의 동 이름·역 이름 */
  function hood(name, text, reg) {
    const gu = reg.n.slice(0, -1);
    const al = reg.al.filter(a => !a.endsWith('구') && a !== gu).sort((a, b) => b.length - a.length);
    const short = a => (a.endsWith('동') && a.length > 2 ? a.slice(0, -1) : a);
    const spec = h => { for (const a of al) if (h.includes(a)) return short(a); return h; };
    let m = /\(([가-힣]{2,6})\)/.exec(name);
    if (m && m[1] !== gu && !NOTHOOD.has(m[1])) return spec(m[1]);
    const parts = name.split(/\s+/); let br = null;
    for (const p of parts.slice(1).reverse()) { m = /^([가-힣]{2,8}?)(?:본점|직영점|점)$/.exec(p); if (m) { br = spec(m[1]); break; } }
    if (br && br !== gu) return br;
    const t = clean(text); let i = t.indexOf(name);
    if (i < 0) i = t.indexOf(parts[0]);
    if (i >= 0) {
      const win = t.slice(i, i + name.length + 90);
      for (const a of al) if (win.includes(a)) return short(a);
      m = /([가-힣]{2,4})역/.exec(win);
      if (m && m[1] !== gu) return m[1] + '역';
      m = /([가-힣]{2,3})동(?=[\s,·)/])/.exec(win);
      if (m && !STOP.has(m[1] + '동')) return m[1];
    }
    return null;
  }
  /* 답변 원문에서 그 가게 이름이 나오는 문장 하나 */
  function quote(text, name) {
    const lines = [];
    for (let ln of clean(text).split('\n')) {
      ln = ln.trim().replace(/^[#*\->|]+/, '').trim();
      if (ln.includes('|') || ln.length < 6) continue;
      lines.push(...ln.split(/(?<=[.!?요다])\s+/).map(x => x.trim()).filter(Boolean));
    }
    const parts = name.split(/\s+/), keys = [norm(name)];
    if (parts.length > 1 && parts[parts.length - 1].endsWith('점')) keys.push(norm(parts.slice(0, -1).join(' ')));
    const ks = keys.filter(k => k.length >= 2);
    for (let ln of lines) {
      if (ks.some(k => norm(ln).includes(k)) && ln.length > name.length + 8) {
        ln = ln.replace(/\s+/g, ' ').trim().replace(/^[ :—-]+|[ :—-]+$/g, '');
        return ln.length <= 110 ? ln : ln.slice(0, 107).trimEnd() + '…';
      }
    }
    return null;
  }
  /* ---------- 응답 하나 → 성적판 ---------- */
  function analyze(resp) {
    const [leaf, gu] = String(resp.question?.slug || '').split('--');
    const models = (resp.responses || []).map(r => r.model_id).filter(m => AI[m]);
    const ok = new Set((resp.responses || []).filter(r => r.status === 'ok').map(r => r.model_id));
    const ent = new Map((resp.entities || []).map(e => [e.id, e]));
    const P = new Map();
    const at = id => { if (!P.has(id)) { const e = ent.get(id) || {}; P.set(id, { id, slug: e.slug || '', name: e.name || '', now: {}, c4: {} }); } return P.get(id); };
    for (const r of resp.responses || []) for (const e of r.entities || []) {
      if (!ent.has(e.id)) ent.set(e.id, e);
      const p = at(e.id); if (!p.name) { p.name = e.name; p.slug = e.slug || ''; }
      if (p.now[r.model_id] == null || e.rank < p.now[r.model_id]) p.now[r.model_id] = e.rank;
    }
    for (const c of resp.cells_4w?.cells || []) {
      if (!c.mentions) continue;
      at(c.entity_id).c4[c.model_id] = { n: c.mentions, t: c.trials, r: c.mean_rank };
    }
    const T = Math.max(1, ...(resp.cells_4w?.cells || []).map(c => c.trials || 0));
    const places = [...P.values()].filter(p => p.name).map(p => {
      p.sumN = models.reduce((s, m) => s + (p.c4[m]?.n || 0), 0);
      p.sumT = models.length * T;
      p.rate = Math.round(100 * p.sumN / p.sumT);                       // AI 단골 지수 0~100
      p.maxN = Math.max(0, ...models.map(m => p.c4[m]?.n || 0));
      p.steady = models.filter(m => (p.c4[m]?.n || 0) >= Math.ceil(T * 0.75)).length;
      p.nowAI = models.filter(m => p.now[m] != null).length;
      p.top1 = models.filter(m => p.now[m] === 1);
      p.badge = badgeOf(p);
      return p;
    }).sort((a, b) => b.rate - a.rate || b.nowAI - a.nowAI || a.name.localeCompare(b.name, 'ko'));
    return {
      slug: resp.question?.slug, text: resp.question?.text, leaf, gu,
      week: resp.week_start || resp.meta?.week_start, from: resp.cells_4w?.from_week, to: resp.cells_4w?.to_week, weeks: T,
      models, ok: [...ok], places
    };
  }
  /* AI마다 변덕: 이번 주 그 AI의 1순위가 그 AI 자신도 지난 4주 중 이번 주에만 꼽은 곳인지 */
  function fickle(an) {
    const o = {};
    for (const m of an.models) {
      const t = an.places.find(p => p.now[m] === 1); if (!t) continue;
      o[m] = { name: t.name, flip: (t.c4[m]?.n || 0) <= 1 };
    }
    return o;
  }
  /* 가게 하나의 이번 주 답변 문장·출처: 그 가게를 꼽은 AI 답변에서 */
  function voices(resp, id, name, reg) {
    const out = [];
    for (const r of resp.responses || []) {
      const e = (r.entities || []).find(x => x.id === id); if (!e) continue;
      out.push({ m: r.model_id, rank: e.rank, q: quote(r.response_text || '', name), h: reg ? hood(name, r.response_text || '', reg) : null,
                 c: (r.citations || []).slice(0, 2).map(c => ({ d: c.domain, u: c.url, t: [...(c.title || '')].slice(0, 80).join('') })) });
    }
    return out.sort((a, b) => a.rank - b.rank);
  }

  const api = { GENRANK_API, endpoint, LIVE, AI, LEAF, BADGE, results, analyze, voices, fickle, hood, quote, norm, get source() { return last; } };
  if (typeof module !== 'undefined') module.exports = api;
  return api;
})();
