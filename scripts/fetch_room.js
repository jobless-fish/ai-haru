/*
 * GenRank.com API v2에서 방에 쓰는 응답 받기 (키는 환경 변수 GENRANK_API_KEY, 저장소에 없음)
 *   GET https://www.genrank.com/api/v2/categories/{분야}/history?language=…     물건 24개 × 한국·북미·일본
 *   GET https://www.genrank.com/api/v2/categories/{분야}/questions?language=…   그 분야의 질문 목록
 *   GET https://www.genrank.com/api/v2/questions/{질문}/results?language=…       1위를 말한 답변이 나올 때까지 분야마다 최대 4개
 * 원본은 data/raw/room/ 에만 두고 저장소에는 올리지 않는다. 1분 30회 한도에 맞춰 2.1초 간격으로 부른다.
 * 사용법: GENRANK_API_KEY=grk_... node scripts/fetch_room.js
 */
import fs from 'node:fs';
import { ITEMS, LANGS } from '../js/items.js';
import { path, winners, quote } from '../js/api.js';
const API = 'https://www.genrank.com/api/v2', KEY = process.env.GENRANK_API_KEY || '', DIR = new URL('../data/raw/room/', import.meta.url);
fs.mkdirSync(DIR, { recursive: true });
const wait = ms => new Promise(r => setTimeout(r, ms)); let n = 0;
export const file = (p, lang) => new URL(p.replace(/\W/g, '_') + `.${lang}.json`, DIR);
async function get(p, lang) {
  const f = file(p, lang); if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f));
  for (let i = 0; i < 5; i++) {
    let r; try { r = await fetch(`${API}${p}?language=${lang}`, { headers: { Authorization: `Bearer ${KEY}` } }); } catch (e) { console.log('재시도', p, e.message); await wait(5000); continue; }
    n++; if (r.ok) { const d = await r.json(); fs.writeFileSync(f, JSON.stringify(d)); await wait(2100); return d; }
    const err = await r.json().catch(() => ({})); if (err.code === 'QUOTA_EXCEEDED') throw new Error('오늘 한도를 다 썼어요');
    if (r.status === 404) return {}; if (r.status < 500 && r.status !== 429) throw new Error(`HTTP ${r.status} ${p}`);
    await wait(1000 * (Math.min(65, +r.headers.get('retry-after') || 20) + 1));
  }
  throw new Error('응답을 받지 못했어요: ' + p);
}
for (const { key, name } of ITEMS) for (const lang of LANGS) {
  const win = winners(await get(path.history(key), lang)).at(-1), qs = (await get(`/categories/${key}/questions`, lang)).questions || [];
  let ok = false; for (const q of qs.filter(q => q.status === 'active').sort((a, b) => (b.rank?.score || 0) - (a.rank?.score || 0)).slice(0, 4)) {
    const b = quote(await get(path.results(q.slug), lang), win, lang); if (b && b.rank === 1 && b.score < 40) { ok = true; break; }
  }
  if (!win || !ok) console.log(name, lang, win ? '1순위 문장 없음' : '1위 없음');
}
console.log('받기 끝, 호출', n);
