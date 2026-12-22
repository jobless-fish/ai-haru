/*
 * GenRank API v2 읽기 전용 중계 (Cloudflare Workers)
 * GenRank API는 다른 사이트의 브라우저 호출(CORS)을 막고, 키를 웹 페이지에 넣을 수도 없어서
 * 이 중계가 키를 숨긴 채 GET 요청만 그대로 전달하고 CORS 머리글을 붙인다.
 *
 * 올리는 법: Cloudflare 대시보드 > Workers > 새 Worker에 이 파일을 붙여 넣고
 *   설정 > 변수 > 비밀(Secret)로 GENRANK_API_KEY 추가 → 배포된 주소 + /api/v2 를 index.html의 <meta name="genrank-api">에 넣는다.
 * 안전장치: 방에 쓰는 두 경로(분야의 주별 기록, 질문 결과)와 언어 세 개만 허용, 이 앱 주소에서 온 요청만 허용, 1시간 캐시(하루 1,000회 한도 보호).
 */
const ORIGINS = ['https://jobless-fish.github.io', 'http://localhost:8765', 'http://localhost:8000'];
const OK_PATH = /^\/api\/v2\/(?:categories\/[a-z0-9-]+\/history|questions\/[a-z0-9-]+\/results)$/;
const LANGS = ['ko', 'en', 'ja'];

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), origin = req.headers.get('Origin') || '';
    const cors = { 'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0], 'Vary': 'Origin' };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'GET' } });
    const lang = url.searchParams.get('language') || 'ko';
    if (req.method !== 'GET' || !OK_PATH.test(url.pathname) || !LANGS.includes(lang)) return new Response('not allowed', { status: 403, headers: cors });
    if (origin && !ORIGINS.includes(origin)) return new Response('origin not allowed', { status: 403, headers: cors });

    const target = `https://www.genrank.com${url.pathname}?language=${lang}`;
    const cache = caches.default, key = new Request(target);
    let res = await cache.match(key);
    if (!res) {
      const up = await fetch(target, { headers: { Authorization: `Bearer ${env.GENRANK_API_KEY}` } });
      res = new Response(up.body, { status: up.status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
      if (up.ok) ctx.waitUntil(cache.put(key, res.clone()));
    }
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(cors)) out.headers.set(k, v);
    return out;
  }
};
