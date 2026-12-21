/* 공유 그림(og:image) 만들기: og/main.png 와 og/<구 slug>.png (1200×630)
 * 사용법: (저장소 폴더에서) python3 -m http.server 8765 를 켠 뒤
 *         node scripts/build_og.js [http://localhost:8765/]
 * 구별 숫자는 scripts/build_pages.py 가 만든 og/regions.json 에서 읽습니다.
 */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), BASE = process.argv[2] || 'http://localhost:8765/';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const frame = (mic, body) => `<!DOCTYPE html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Do+Hyeon&family=Noto+Sans+KR:wght@700&display=swap">
<style>*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;overflow:hidden;background:#ffd23f;font-family:"Noto Sans KR";color:#16171c;position:relative}
.t{font:400 96px/1 "Do Hyeon";margin:0}.s{font:400 40px/1.25 "Do Hyeon";margin:18px 0 0}.wrap{position:absolute;left:70px;top:64px;right:330px}
.tag{display:inline-block;background:#16171c;color:#ffd23f;font:400 30px/1 "Do Hyeon";padding:12px 18px;border-radius:14px;margin-bottom:26px}
.mic{position:absolute;right:60px;bottom:40px;width:250px}.mic svg{width:250px;height:auto}
.ft{position:absolute;left:70px;bottom:44px;font-size:24px}.big{color:#ff4d2e}
ol{list-style:none;margin:22px 0 0;padding:0;display:grid;gap:8px}li{font:400 30px/1.15 "Do Hyeon";background:rgba(255,255,255,.85);border-radius:12px;padding:8px 14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}li b{color:#c2562f;margin-right:12px}
</style></head><body>${body}<div class="mic">${mic}</div><div class="ft">데이터 GenRank.com · jobless-fish.github.io/ai-haru</div></body></html>`;

(async () => {
  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'og', 'regions.json'), 'utf8'));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.goto(BASE); await p.waitForSelector('#h-start svg');
  const mic = await p.$eval('#h-start svg', s => s.outerHTML.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
  const shot = async (name, body) => {
    await p.setContent(frame(mic, body)); await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(ROOT, 'og', name + '.png') });
  };
  await shot('main', `<div class="wrap"><span class="tag">AI 블라인드 결정 게임</span><p class="t">AI가 짜준 하루</p>
    <p class="s">오늘 어디 갈래? AI 6곳의 실제 1순위 추천을<br>이름 가리고 골라 하루 동선 완성</p></div>`);
  for (const [slug, m] of Object.entries(meta)) {
    await shot(slug, `<div class="wrap"><span class="tag">AI가 짜준 하루</span><p class="t" style="font-size:84px">서울 ${esc(m.n)}</p>
      <p class="s" style="margin:10px 0 0">AI 싸움 지수 <span class="big">${m.f}</span> ${esc(m.t)}</p>
      <ol>${m.day.slice(0, 4).map(d => `<li><b>${d.t}</b>${esc(d.name)}</li>`).join('')}</ol></div>`);
  }
  console.log('og', Object.keys(meta).length + 1);
  await b.close();
})();
