/*
 * 검색에 걸리는 정적 페이지 만들기 (JS 없이도 읽히는 HTML)
 *   gu/{구}/index.html          구 페이지 25개: 업종별 공인 단골·이번 주 깜짝 1순위
 *   gu/{구}/{업종}/index.html   질문 성적판 200개: AI별 1순위, 4주 단골 순위
 *   index.html                  <!-- facts --> 이번 주 발견 숫자, <!-- gu-links --> 구 페이지 목록, 측정 주
 *   sitemap.xml
 * 판정은 data/boards.json(scripts/derive.js가 js/api.js로 계산)을 그대로 쓴다.
 * 사용법: node scripts/derive.js && node scripts/build_pages.js
 */
const fs = require('fs'), path = require('path');
const A = require('../js/api.js');
const ROOT = path.join(__dirname, '..'), SITE = 'https://jobless-fish.github.io/ai-haru/', GR = 'https://www.genrank.com/ko-kr';
const IX = JSON.parse(fs.readFileSync(path.join(ROOT, 'index.json')));
const { boards, week, from, to } = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'boards.json')));
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reg = s => IX.regions.find(r => r.s === s);
const grUrl = (gu, leaf) => leaf && reg(gu)?.pub?.includes(leaf) ? `${GR}/c/${leaf}/r/${gu}` : `${GR}/r/${gu}`;
const badge = b => `<span class="badge b-${b}">${e(A.BADGE[b].t)}</span>`;
const app = (q, p) => `?q=${encodeURIComponent(q)}${p ? '&p=' + encodeURIComponent(p) : ''}`;

function page({ title, desc, url, depth, body }) {
  const up = '../'.repeat(depth);
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(title)}</title>
<meta name="description" content="${e(desc)}">
<link rel="canonical" href="${SITE}${url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="AI 단골 판별기">
<meta property="og:title" content="${e(title)}">
<meta property="og:description" content="${e(desc)}">
<meta property="og:url" content="${SITE}${url}">
<meta property="og:image" content="${SITE}og/main.png">
<meta property="og:locale" content="ko_KR">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="${up}style.css">
</head>
<body>
<header class="top"><a class="logo" href="${up}"><span class="mark" aria-hidden="true">✓</span>AI 단골 판별기</a><span class="src">출처: <a href="https://www.genrank.com" rel="noopener">GenRank.com</a> · ${e(week)} 주 측정</span></header>
<main>${body}
<p class="srcline">출처: GenRank.com · AI 6곳(ChatGPT, Claude, Gemini, 구글 AI 개요, 네이버 AI 브리핑, 네이버 AI 탭)의 실제 답변을 GenRank.com API v2로 받아 ${e(from)} ~ ${e(to)} 4주 기록으로 판정했어요. 판정 규칙: <a href="https://github.com/jobless-fish/ai-haru/blob/main/js/api.js" rel="noopener">js/api.js</a> · <a href="https://www.genrank.com/methodology?hl=ko" rel="noopener">GenRank 측정 방법</a></p>
</main>
</body>
</html>`;
}

const byGu = {};
for (const [q, an] of Object.entries(boards)) (byGu[an.gu] ||= []).push([q, an]);
const urls = [''];
for (const [gu, list] of Object.entries(byGu)) {
  const G = reg(gu); if (!G) continue;
  list.sort((a, b) => Object.keys(A.LEAF).indexOf(a[1].leaf) - Object.keys(A.LEAF).indexOf(b[1].leaf));
  // 질문 성적판
  for (const [q, an] of list) {
    const lab = `${G.n} ${A.LEAF[an.leaf]}`, cnt = b => an.places.filter(p => p.badge === b).length;
    const now = an.models.map(m => ({ m, p: an.places.find(p => p.now[m] === 1) }));
    const sur = now.filter(x => x.p?.badge === 'surprise').length;
    const lg = an.places.filter(p => p.badge === 'legend').map(p => p.name);
    const desc = `“${an.text}” AI 6곳의 4주 기록: ${lg.length ? `공인 단골 ${lg.slice(0, 2).join(', ')}` : '공인 단골 없음'}, 이번 주 깜짝 1순위 ${sur}곳. 서울 ${lab} AI 추천이 단골인지 깜짝인지 판정.`;
    const body = `
<a class="back" href="../">← ${e(G.n)} 전체</a>
<p class="crumb">서울 ${e(G.n)} · ${e(A.LEAF[an.leaf])}</p>
<h1>“${e(an.text)}”<br>AI 단골 성적판</h1>
<p class="lead">4주 동안 AI 6곳이 이름을 꺼낸 가게 ${an.places.length}곳 중 공인 단골 ${cnt('legend')}곳, 꾸준한 단골 ${cnt('steady')}곳. 이번 주 1순위 가운데 깜짝 추천 ${sur}곳.</p>
<p><a class="btn go" style="display:inline-grid;place-items:center" href="../../../${app(q)}">판별기에서 열기</a></p>
<h2>이번 주 AI별 1순위</h2>
<ol class="nowlist">${now.map(({ m, p }) => `<li><a href="../../../${app(q, p?.name)}"><span class="ai">${e(A.AI[m])}</span><span class="nm">${p ? e(p.name) : '가게를 안 꼽음'}${p ? `<small>4주 중 이 AI가 ${p.c4[m]?.n || 0}주 꼽음</small>` : ''}</span>${p ? badge(p.badge) : ''}</a></li>`).join('')}</ol>
<h2>4주 단골 순위</h2>
<ol class="plist">${an.places.slice(0, 15).map((p, i) => `<li><a href="../../../${app(q, p.name)}"><span class="n">${i + 1}</span><span class="nm">${e(p.name)}<small>단골 지수 ${p.rate} · AI ${p.steady}곳이 3주 이상 · 이번 주 ${p.nowAI}곳</small></span>${badge(p.badge)}</a></li>`).join('')}</ol>
<p class="links"><a href="${e(grUrl(gu, an.leaf))}" rel="noopener">GenRank.com ${e(lab)} 순위 ↗</a><a href="${e(A.endpoint(q))}" rel="noopener">GenRank.com API 경로</a></p>`;
    const dir = path.join(ROOT, 'gu', gu, an.leaf); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), page({ title: `${lab} AI 추천, 단골일까 깜짝일까 | AI 단골 판별기`, desc, url: `gu/${gu}/${an.leaf}/`, depth: 3, body }));
    urls.push(`gu/${gu}/${an.leaf}/`);
  }
  // 구 페이지
  const allLg = list.flatMap(([q, an]) => an.places.filter(p => p.badge === 'legend').map(p => [q, p, an]));
  const allSur = list.flatMap(([q, an]) => an.places.filter(p => p.badge === 'surprise' && p.top1.length).map(p => [q, p, an]));
  const body = `
<a class="back" href="../../">← 처음으로</a>
<p class="crumb">서울 ${e(G.n)}</p>
<h1>${e(G.n)} AI 추천,<br>단골은 어디고 깜짝은 어디?</h1>
<p class="lead">AI 6곳에 ${e(G.n)} ${list.length}개 업종을 매주 물은 4주 기록이에요. 공인 단골 ${allLg.length}곳, 이번 주 깜짝 1순위 ${allSur.length}곳.</p>
<h2>${e(G.n)} AI 공인 단골</h2>
<ol class="plist">${allLg.length ? allLg.sort((a, b) => b[1].rate - a[1].rate).map(([q, p, an]) => `<li><a href="../../${app(q, p.name)}"><span class="nm">${e(p.name)}<small>${e(A.LEAF[an.leaf])} · 단골 지수 ${p.rate}</small></span>${badge('legend')}</a></li>`).join('') : '<li class="note">아직 없어요. AI들 의견이 매주 바뀌는 동네예요.</li>'}</ol>
<h2>이번 주 깜짝 1순위</h2>
<ol class="plist">${allSur.length ? allSur.map(([q, p, an]) => `<li><a href="../../${app(q, p.name)}"><span class="nm">${e(p.name)}<small>${e(A.LEAF[an.leaf])} · ${e(p.top1.map(m => A.AI[m]).join('·'))} 1순위</small></span>${badge('surprise')}</a></li>`).join('') : '<li class="note">이번 주엔 없어요.</li>'}</ol>
<h2>업종별 성적판</h2>
<ul class="plist">${list.map(([q, an]) => `<li><a href="${an.leaf}/"><span class="nm">${e(A.LEAF[an.leaf])}<small>“${e(an.text)}” · 가게 ${an.places.length}곳</small></span><span class="sc">→</span></a></li>`).join('')}</ul>
<p class="links"><a href="${e(grUrl(gu))}" rel="noopener">GenRank.com ${e(G.n)} 페이지 ↗</a></p>`;
  fs.writeFileSync(path.join(ROOT, 'gu', gu, 'index.html'), page({ title: `${G.n} AI 추천 단골·깜짝 판정 | AI 단골 판별기`, desc: `${G.n} AI 공인 단골 ${allLg.length}곳, 이번 주 깜짝 1순위 ${allSur.length}곳. AI 6곳의 4주 기록으로 판정. 출처: GenRank.com`, url: `gu/${gu}/`, depth: 2, body }));
  urls.push(`gu/${gu}/`);
}

// 첫 화면: 이번 주 발견(정적 HTML), 구 페이지 목록, 측정 주
const S = IX.stats, fk = Object.entries(S.fickle).sort((a, b) => b[1] - a[1]);
let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const facts = `<section class="facts" aria-labelledby="f-h">
      <h2 id="f-h">이번 주 데이터에서 찾은 것</h2>
      <div class="big"><b>${S.surprisePct}%</b><p>이번 주 AI 1순위 ${S.top1.toLocaleString()}개 중 ${S.top1Surprise}개는 <strong>지난 3주 동안 어느 AI도 안 꼽던 곳</strong>이에요. 1순위라고 다 단골은 아니에요.</p></div>
      <h3>AI별 변덕: 이번 주 1순위가 그 AI도 처음 꼽은 곳인 비율</h3>
      <ol class="bars">
${fk.map(([m, v]) => `        <li><span>${e(A.AI[m])}</span><i style="--v:${v}"></i><b>${v}%</b></li>`).join('\n')}
      </ol>
      <p class="note">서울 ${S.questions}개 질문(25개 구 × 업종), ${e(from)} ~ ${e(to)} 주. 4주 내내 AI 4곳 이상이 꼽은 서울 공인 단골은 ${S.legendCount}곳. 출처: GenRank.com</p>
    </section>`;
html = html.replace(/<!-- facts -->[\s\S]*?<!-- \/facts -->/, `<!-- facts -->\n    ${facts}\n    <!-- /facts -->`);
html = html.replace(/<!-- gu-links -->[\s\S]*?<!-- \/gu-links -->/, `<!-- gu-links --><ul>${IX.regions.map(r => `<li><a href="gu/${r.s}/">${e(r.n)}</a></li>`).join('')}</ul><!-- /gu-links -->`);
html = html.replace(/<span id="wk">[^<]*<\/span>/, `<span id="wk">${e(week)} 주 측정</span>`);
fs.writeFileSync(path.join(ROOT, 'index.html'), html);
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${SITE}${u}</loc><lastmod>${week}</lastmod></url>`).join('\n')}\n</urlset>\n`);
console.log('pages', urls.length - 1, 'week', week);
