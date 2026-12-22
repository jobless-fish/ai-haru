/*
 * 매주: GenRank에 새 주 측정이 나왔는지 확인하고, 나왔으면 방을 다시 꾸민다.
 *   GET https://www.genrank.com/api/v2/categories/animals-cats/history?language=ko 의 meta.week_start 를 지금 사본과 비교(1회 호출)
 * 새 측정이면 원본을 비우고 fetch_room.js → build_room.js 를 돌린다. GitHub Actions가 changed 값으로 다음 단계를 정한다.
 */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const KEY = process.env.GENRANK_API_KEY || '', out = v => process.env.GITHUB_OUTPUT && fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${v}\n`);
if (!KEY) { console.log('GENRANK_API_KEY가 없어 건너뜁니다'); out(false); process.exit(0); }
const now = JSON.parse(fs.readFileSync('api/v2/categories/animals-cats/history.ko.json')).meta.week_start;
const r = await fetch('https://www.genrank.com/api/v2/categories/animals-cats/history?language=ko', { headers: { Authorization: `Bearer ${KEY}` } });
if (!r.ok) throw new Error('GenRank API HTTP ' + r.status);
const latest = (await r.json()).meta.week_start; console.log('지금', now, '/ GenRank', latest);
if (!latest || latest === now) { out(false); process.exit(0); }
fs.rmSync('data/raw/room', { recursive: true, force: true });
for (const s of ['fetch_room.js', 'build_room.js']) execFileSync('node', ['scripts/' + s], { stdio: 'inherit' });
out(true);
