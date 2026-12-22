/*
 * GenRank.com API v2 응답 → 화면 카드
 *
 * 하루의 시간대 카드(AI 6곳의 1순위, 답변 속 한 문장, 동네, 인용 출처)는
 * 브라우저가 GenRank API v2의 질문 결과 응답을 받아 이 파일에서 바로 만든다.
 *
 *   GET {API}/questions/{업종}--{구}/results?language=ko
 *   응답: { meta:{week_start}, question:{slug,text}, responses:[{model_id,status,response_text,entities[{name,rank}],citations[{domain,url,title}]}] }
 *
 * 응답을 받는 곳 (앞에서부터 시도)
 *   1) LIVE: GenRank API를 키를 숨긴 채 그대로 중계하는 주소(proxy/worker.js). index.html의 <meta name="genrank-api">에 넣으면 실시간으로 부른다.
 *      GenRank API는 브라우저에서 다른 사이트가 직접 부르는 것(CORS)을 막고, 키를 페이지에 넣을 수도 없어서 중계가 필요하다.
 *   2) 응답 사본: 매주 GitHub Actions(scripts/refresh.py)가 같은 API를 불러 받은 응답을 API와 같은 경로·같은 모양으로
 *      api/v2/questions/{질문}/results.json 에 둔다. GenRank 약관(지수 전체 재배포는 서면 허가 필요)에 맞춰
 *      앱이 쓰는 필드(순위 4곳, 출처 2개, 1순위 가게가 나오는 답변 줄)만 남긴다.
 */
const GenRankAPI = (() => {
  /* 카드 데이터의 원천: GenRank.com API v2. 이 주소를 부르는 코드는
     proxy/worker.js(실시간 중계), scripts/fetch_seoul.py·scripts/refresh.py(매주 GitHub Actions)에 있다 */
  const GENRANK_API = 'https://www.genrank.com/api/v2';
  const endpoint = qslug => `${GENRANK_API}/questions/${qslug}/results?language=ko`;   // 카드마다 화면에 적는 원천 주소
  const LIVE = (document.querySelector('meta[name="genrank-api"]')?.content || '').replace(/\/$/, '');
  const COPY = 'api/v2';
  const TIMEOUT = 15000;
  let last = '';   // 마지막으로 응답을 받은 곳: 'live' | 'copy'

  async function get(url) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), TIMEOUT);
    try {
      const r = await fetch(url, { signal: ac.signal });
      if (!r.ok) throw Object.assign(new Error('http ' + r.status), { kind: 'http', status: r.status });
      return await r.json();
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

  /* ---------- 응답 → 카드에 쓸 값 (scripts/build_data.py와 같은 규칙) ---------- */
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
  /* 질문 결과 응답 하나 → { q: 질문 문장, w: 측정 주, a: { AI: { s 상태, e 순위 4곳, q 문장, c 출처, h 동네 } } } */
  function toQuestion(resp, reg) {
    const a = {};
    for (const r of resp.responses || []) {
      const e = (r.entities || []).slice().sort((x, y) => x.rank - y.rank).map(x => x.name);
      const text = r.response_text || '';
      a[r.model_id] = {
        s: r.status, e: e.slice(0, 4),
        q: e.length ? quote(text, e[0]) : null,
        c: (r.citations || []).slice(0, 2).map(c => ({ d: c.domain, u: c.url, t: [...(c.title || '')].slice(0, 80).join('') })),
        h: e.length ? hood(e[0], text, reg) : null
      };
    }
    return { q: resp.question?.text, w: resp.week_start || resp.meta?.week_start, a };
  }

  /* 한 구의 필요한 업종들을 받아 카드 데이터로: 실패한 질문은 빼고 돌려준다 */
  async function loadDay(reg, leaves) {
    const out = {}, fail = [];
    await Promise.all([...new Set(leaves.filter(Boolean))].map(async leaf => {
      try { out[leaf] = toQuestion(await results(`${leaf}--${reg.s}`), reg); }
      catch (e) { fail.push(leaf); }
    }));
    return { data: out, fail, from: last };
  }

  return { GENRANK_API, endpoint, LIVE, results, toQuestion, loadDay, hood, quote, get source() { return last; } };
})();
