/* 공유 그림 og/main.png (1200×630): 이번 주 숫자를 index.json에서 읽어 그린다
 * 사용법: node scripts/build_og.js  (Playwright 필요)
 */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const IX = JSON.parse(fs.readFileSync(path.join(ROOT, 'index.json')));
const S = IX.stats;
const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<style>*{box-sizing:border-box}body{word-break:keep-all;margin:0;width:1200px;height:630px;overflow:hidden;background:#f6f3ec;color:#16181d;font-family:"Pretendard Variable",sans-serif;padding:64px 72px;position:relative}
.logo{font-weight:800;font-size:30px;display:flex;align-items:center;gap:12px}.mark{display:grid;place-items:center;width:44px;height:44px;border-radius:12px;background:#16181d;color:#ffc93c;font-size:26px}
h1{font-size:76px;line-height:1.14;letter-spacing:-.04em;margin:34px 0 0;font-weight:900}
em{font-style:normal;background:linear-gradient(transparent 62%,#ffc93c 62%)}em.h{background:linear-gradient(transparent 62%,#ffb39c 62%)}
.stat{position:absolute;right:72px;top:64px;width:330px;background:#16181d;color:#fff;border-radius:28px;padding:28px}
.stat b{display:block;font-size:92px;line-height:1;color:#ffc93c;font-weight:900;letter-spacing:-.04em}.stat p{margin:10px 0 0;font-size:23px;line-height:1.4}
.chips{position:absolute;left:72px;bottom:110px;display:flex;gap:12px}.chips span{color:#fff;font-weight:800;font-size:26px;border-radius:999px;padding:8px 20px}
.ft{position:absolute;left:72px;bottom:52px;font-size:22px;color:#5d6068;font-weight:600}</style></head><body>
<div class="logo"><span class="mark">✓</span>AI 단골 판별기</div>
<h1>AI가 추천한 그 가게,<br><em>단골</em>이야 <em class="h">깜짝</em>이야?</h1>
<div class="stat"><b>${S.surprisePct}%</b><p>이번 주 AI 1순위 중 지난 3주엔 어느 AI도 안 꼽던 곳</p></div>
<div class="chips"><span style="background:#0f7b4f">AI 공인 단골</span><span style="background:#e8552d">이번 주 깜짝</span><span style="background:#7b4fd6">한 AI의 최애</span><span style="background:#8b8f98">잊혀 가는 중</span></div>
<div class="ft">출처: GenRank.com · AI 6곳의 4주 기록 · 서울 25개 구 · ${IX.week} 주 측정</div>
</body></html>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.setContent(html); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  fs.mkdirSync(path.join(ROOT, 'og'), { recursive: true });
  await p.screenshot({ path: path.join(ROOT, 'og', 'main.png') });
  await b.close(); console.log('og/main.png');
})();
