/*
 * AI 단골 판별기 화면
 *   첫 화면(v-home): 가게 이름·친구 메시지로 찾기, 동네·업종 고르기, 이번 주 발견, 서울 공인 단골
 *   성적판(v-board, ?q=업종--구): 이번 주 AI별 1순위와 4주 단골 순위
 *   성적표(v-place, ?q=업종--구&p=가게 이름): AI 6곳의 4주 기록, 판정, 이번 주 답변 문장, 공유
 * 판정 계산은 모두 js/api.js(GenRank API 응답 → analyze)에서 한다.
 */
{
const A = GenRankAPI, $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GR = 'https://www.genrank.com/ko-kr';
let IX = null, SX = null, NAMES = null;          // index.json, search.json, 검색용 이름 목록
const RESP = new Map();                           // 질문별 API 응답 (한 번 받으면 다시 안 받음)

const reg = s => IX.regions.find(r => r.s === s);
const guName = s => reg(s)?.n || '';
const qParts = q => { const [leaf, gu] = String(q).split('--'); return { leaf, gu }; };
const qLabel = q => { const { leaf, gu } = qParts(q); return `${guName(gu)} ${A.LEAF[leaf] || ''}`; };
function grUrl(q) {   // GenRank.com 구 안의 업종 순위(사이트에 공개된 업종만), 아니면 구 페이지
  const { leaf, gu } = qParts(q);
  return reg(gu)?.pub?.includes(leaf) ? `${GR}/c/${leaf}/r/${gu}` : `${GR}/r/${gu}`;
}
const badge = b => `<span class="badge b-${b}">${esc(A.BADGE[b].t)}</span>`;
const here = (q, p) => `?q=${encodeURIComponent(q)}${p ? '&p=' + encodeURIComponent(p) : ''}`;
const josa = (w, a, b) => { const t = String(w).replace(/\s*\([^)]*\)\s*$/, ''), c = t.charCodeAt(t.length - 1) - 0xac00; return c >= 0 && c < 11172 ? (c % 28 ? a : b) : a + '(' + b + ')'; };

/* ---------- 화면 전환 ---------- */
function view(name) {
  for (const v of ['home', 'board', 'place']) $('v-' + v).hidden = v !== name;
  scrollTo(0, 0);
}
function route() {
  const u = new URLSearchParams(location.search), q = u.get('q'), p = u.get('p');
  if (q && IX.qs[q]) { p ? showPlace(q, p) : showBoard(q); }
  else { view('home'); document.title = 'AI 단골 판별기: AI가 추천한 그 가게, 4주 단골일까 이번 주 깜짝일까'; }
}
function go(url) { history.pushState(null, '', url); route(); }
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-go]'); if (!a || e.metaKey || e.ctrlKey) return;
  e.preventDefault(); go(a.getAttribute('href'));
});
addEventListener('popstate', route);

/* ---------- API 응답 받기 (실패·빈 결과 안내 포함) ---------- */
async function load(q, box) {
  if (RESP.has(q)) return RESP.get(q);
  $(box).innerHTML = `<div class="state"><p>GenRank.com API 응답 받는 중… <code>${esc(A.endpoint(q))}</code></p></div>`;
  try {
    const r = await A.results(q);
    if (!r?.responses?.length) throw Object.assign(new Error('empty'), { kind: 'empty' });
    RESP.set(q, r); $(box).innerHTML = ''; return r;
  } catch (e) {
    const why = { missing: '이 질문의 응답이 아직 없어요.', timeout: '응답이 15초 넘게 없어요.', network: '인터넷 연결이 끊긴 것 같아요.', broken: '받은 응답이 깨져 있어요.', empty: 'AI 답변이 하나도 없는 응답이에요.' }[e.kind] || '응답을 받지 못했어요.';
    $(box).innerHTML = `<div class="state"><p>${esc(why)} 잠시 뒤 다시 시도해 주세요.</p><button class="btn lite" type="button" data-retry>다시 시도</button></div>`;
    $(box).querySelector('[data-retry]').onclick = route;
    return null;
  }
}
const srcLine = q => `출처: GenRank.com · GenRank.com API <code>${esc(A.endpoint(q))}</code> 응답으로 계산 (${A.source === 'live' ? '방금 실시간으로 받음' : '매주 받은 응답 사본'})`;

/* ---------- 성적판 ---------- */
let boardN = 12;
async function showBoard(q) {
  view('board'); boardN = 12;
  const { leaf, gu } = qParts(q), lab = qLabel(q);
  document.title = `${lab} AI 단골 성적판 | AI 단골 판별기`;
  $('b-crumb').textContent = `서울 ${guName(gu)} · ${A.LEAF[leaf]}`;
  $('b-title').textContent = `“${IX.qs[q].t}”`;
  $('b-lead').textContent = ''; $('b-now').innerHTML = ''; $('b-more').hidden = true; $('b-src').innerHTML = '';
  const r = await load(q, 'b-rank'); if (!r) return;
  const an = A.analyze(r), cnt = b => an.places.filter(p => p.badge === b).length;
  const now = an.models.map(m => ({ m, p: an.places.find(p => p.now[m] === 1) }));
  const surprise = now.filter(x => x.p?.badge === 'surprise').length;
  $('b-lead').textContent = `AI 6곳에 매주 이 질문을 했어요. 4주 동안 이름이 나온 가게 ${an.places.length}곳 중 공인 단골 ${cnt('legend')}곳, 꾸준한 단골 ${cnt('steady')}곳. 이번 주 1순위 가운데 깜짝 추천은 ${surprise}곳이에요.`;
  $('b-now').innerHTML = now.map(({ m, p }) => p
    ? `<li><a href="${here(q, p.name)}" data-go><span class="ai">${esc(A.AI[m])}</span><span class="nm">${esc(p.name)}<small>4주 중 이 AI가 ${p.c4[m]?.n || 0}주 꼽음</small></span>${badge(p.badge)}</a></li>`
    : `<li><a><span class="ai">${esc(A.AI[m])}</span><span class="nm">이번 주 가게를 안 꼽았어요</span></a></li>`).join('');
  const draw = () => {
    $('b-rank').innerHTML = an.places.slice(0, boardN).map((p, i) =>
      `<li><a href="${here(q, p.name)}" data-go><span class="n">${i + 1}</span><span class="nm">${esc(p.name)}<small>단골 지수 ${p.rate} · AI ${p.steady}곳이 3주 이상 · 이번 주 ${p.nowAI}곳</small></span>${badge(p.badge)}</a></li>`).join('');
    $('b-more').hidden = boardN >= an.places.length;
  };
  draw(); $('b-more').onclick = () => { boardN += 20; draw(); };
  $('b-src').innerHTML = `${srcLine(q)} · <a href="${esc(grUrl(q))}" rel="noopener">GenRank.com ${esc(lab)} 순위 ↗</a>`;
}

/* ---------- 가게 성적표 ---------- */
let cur = null;
async function showPlace(q, name) {
  view('place'); cur = null;
  const { leaf, gu } = qParts(q), lab = qLabel(q);
  $('p-back').href = here(q); $('p-back').setAttribute('data-go', '');
  $('p-crumb').textContent = `서울 ${guName(gu)} · ${A.LEAF[leaf]}`;
  $('p-name').textContent = name; document.title = `${name}: AI 단골 판정 | AI 단골 판별기`;
  for (const id of ['p-verdict', 'p-voices', 'p-links', 'p-more', 'p-src', 'p-msg']) $(id).innerHTML = '';
  $('p-grid').querySelector('tbody').innerHTML = '';
  const r = await load(q, 'p-verdict'); if (!r) return;
  const an = A.analyze(r), p = an.places.find(x => x.name === name) || an.places.find(x => A.norm(x.name) === A.norm(name));
  if (!p) { $('p-verdict').innerHTML = `<div class="state"><p>최근 4주 동안 AI 6곳 누구도 “${esc(name)}”${josa(name, '을', '를')} 이 질문에서 꼽지 않았어요.</p></div>`; return; }
  const V = A.voices(r, p.id, p.name, reg(gu)), hood = V.find(v => v.h)?.h;
  $('p-crumb').textContent = `서울 ${guName(gu)} · ${A.LEAF[leaf]}${hood ? ` · ${hood} 근처(답변 기준)` : ''}`;
  $('p-verdict').style.setProperty('--c', `var(--${p.badge})`);
  const top1 = p.top1.map(m => A.AI[m]);
  $('p-verdict').innerHTML = `${badge(p.badge)}<p>${esc(A.BADGE[p.badge].d)}</p>
    <div class="score"><b>${p.rate}</b><span>/ 100 단골 지수 (AI 6곳 × ${an.weeks}주 중 ${p.sumN}번 꼽힘)</span></div>
    ${top1.length ? `<p>이번 주 <b>${esc(top1.join('·'))}</b>의 1순위예요.</p>` : ''}`;
  $('p-grid').querySelector('tbody').innerHTML = an.models.map(m => {
    const c = p.c4[m], n = c?.n || 0, now = p.now[m];
    return `<tr><td>${esc(A.AI[m])}</td><td><span class="dots" aria-label="${an.weeks}주 중 ${n}주">${Array.from({ length: an.weeks }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span><small>${n}/${an.weeks}</small></td><td>${c?.r ? c.r.toFixed?.(1).replace(/\.0$/, '') + '위' : '—'}</td><td>${now ? `<span class="${now === 1 ? 'now1' : ''}">${now}위</span>` : '—'}</td></tr>`;
  }).join('');
  $('p-voices').innerHTML = V.length ? V.map(v => `<div class="voice"><b>${esc(A.AI[v.m])} · ${v.rank}위</b>${v.q ? `<q>${esc(v.q)}</q>` : ''}${v.c.length ? `<small>인용 출처: ${v.c.map(c => `<a href="${esc(c.u)}" rel="noopener">${esc(c.d)}</a>`).join(' · ')}</small>` : ''}</div>`).join('')
    : `<p class="note">이번 주엔 아무 AI도 이 가게를 꼽지 않았어요. 위 표는 지난 기록이에요.</p>`;
  $('p-links').innerHTML = `<a href="https://map.naver.com/p/search/${encodeURIComponent(p.name)}" rel="noopener">네이버 지도에서 보기 ↗</a><a href="${esc(grUrl(q))}" rel="noopener">GenRank.com ${esc(lab)} 순위 ↗</a>`;
  const more = an.places.filter(x => x !== p && (x.badge === 'legend' || x.badge === 'steady')).slice(0, 4);
  $('p-more').innerHTML = more.length ? more.map(x => `<li><a href="${here(q, x.name)}" data-go><span class="nm">${esc(x.name)}<small>단골 지수 ${x.rate}</small></span>${badge(x.badge)}</a></li>`).join('')
    : '<li class="note">이 동네 이 업종엔 아직 꾸준한 단골이 없어요. AI들 의견이 매주 바뀌는 곳이에요.</li>';
  $('p-src').innerHTML = srcLine(q);
  cur = { q, p, an, gu, leaf, lab, hood };
}
function shareText() {
  const { p, lab } = cur;
  return `“${p.name}” AI 단골 판정: ${A.BADGE[p.badge].t} (단골 지수 ${p.rate}/100)\nAI 6곳이 4주 동안 ${p.sumN}번 꼽았어요 · 서울 ${lab}\n출처: GenRank.com (${IX.week} 주 측정)`;
}
$('p-share').onclick = async () => {
  if (!cur) return;
  const url = location.origin + location.pathname + here(cur.q, cur.p.name);
  try { if (navigator.share) { await navigator.share({ title: 'AI 단골 판정', text: shareText(), url }); $('p-msg').textContent = '보냈어요!'; return; } }
  catch (e) { if (e?.name === 'AbortError') { $('p-msg').textContent = '보내기를 취소했어요.'; return; } }
  try { await navigator.clipboard.writeText(`${shareText()}\n${url}`); $('p-msg').textContent = '판정 결과와 링크를 복사했어요. 단톡방에 붙여 넣어 보세요!'; }
  catch { $('p-msg').textContent = `이 링크를 보내 주세요: ${url}`; }
};
$('p-save').onclick = async () => {
  if (!cur) return;
  try {
    const { p, an, lab } = cur;
    const blob = await HaruCard.draw({ name: p.name, where: `서울 ${lab}`, badge: p.badge, title: A.BADGE[p.badge].t, desc: A.BADGE[p.badge].d, rate: p.rate, sumN: p.sumN, weeks: an.weeks,
      rows: an.models.map(m => ({ ai: A.AI[m], n: p.c4[m]?.n || 0, now: p.now[m] || null })), week: IX.week });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `AI단골판정-${p.name}.png`;
    document.body.append(a); a.click(); a.remove();
    $('p-msg').textContent = '판정 카드를 저장했어요. 안 받아졌다면 화면을 캡처해 주세요.';
  } catch { $('p-msg').textContent = '여기서는 저장이 막혀 있어요. 화면을 캡처해 주세요.'; }
};

/* ---------- 찾기: 가게 이름 또는 친구 메시지 ---------- */
const LEAFWORD = [['스터디카페', 'places-study-cafes'], ['독서실', 'places-study-cafes'], ['카페', 'places-cafes'], ['커피', 'places-cafes'], ['맛집', 'places-dining'], ['식당', 'places-dining'],
  ['미용실', 'services-beauty-hair'], ['헤어', 'services-beauty-hair'], ['네일', 'services-beauty-nails'], ['꽃집', 'services-events-florists'], ['꽃', 'services-events-florists'],
  ['사진관', 'services-events-photography'], ['스튜디오', 'services-events-photography'], ['필라테스', 'services-fitness-yoga'], ['요가', 'services-fitness-yoga'],
  ['헬스', 'services-fitness-gyms'], ['피트니스', 'services-fitness-gyms'], ['마사지', 'services-beauty-spa'], ['스파', 'services-beauty-spa']];
function guess(text) {   // 메시지에 나온 구·업종
  const t = A.norm(text);
  const g = IX.regions.find(r => [r.n, r.n.slice(0, -1), ...r.al].some(a => a.length >= 2 && t.includes(A.norm(a))));
  const l = LEAFWORD.find(([w]) => t.includes(w));
  return { gu: g?.s, leaf: l?.[1] };
}
function find(text) {
  const t = A.norm(text); if (t.length < 2) return [];
  const msg = text.trim().length > 14 && /\s/.test(text.trim());
  const { gu, leaf } = guess(text);
  const out = [];
  for (const x of NAMES) {
    let s = 0;
    if (msg) { if (x.n.length >= 3 && t.includes(x.n)) s = 100 + x.n.length; else if (x.n0.length >= 3 && t.includes(x.n0)) s = 50 + x.n0.length; }
    else { if (x.n === t) s = 200; else if (x.n.startsWith(t)) s = 120; else if (x.n.includes(t)) s = 80; }
    if (!s) continue;
    if (gu && x.q.endsWith('--' + gu)) s += 30;
    if (leaf && x.q.startsWith(leaf + '--')) s += 20;
    out.push({ ...x, s: s + x.rate / 10 });
  }
  return out.sort((a, b) => b.s - a.s).slice(0, 8);
}
function showHits(text) {
  const box = $('hits');
  if (!text.trim()) { box.innerHTML = ''; return; }
  if (!NAMES) { box.innerHTML = '<p class="hint">가게 목록을 받는 중이에요…</p>'; return; }
  const H = find(text), { gu, leaf } = guess(text), q = gu && leaf ? `${leaf}--${gu}` : null;
  let html = '';
  if (q && IX.qs[q]) html += `<a class="hit" href="${here(q)}" data-go><span class="nm">${esc(qLabel(q))} 성적판 보기<small>메시지에서 찾은 동네·업종</small></span><span class="sc">→</span></a>`;
  html += H.map(x => `<a class="hit" href="${here(x.q, x.name)}" data-go><span class="nm">${esc(x.name)}<small>${esc(qLabel(x.q))} · 단골 지수 ${x.rate}</small></span>${badge(x.b)}</a>`).join('');
  box.innerHTML = html || `<p class="hint">최근 4주 동안 AI 6곳이 “${esc(text.trim().slice(0, 20))}”${josa(text.trim().slice(0, 20), '을', '를')} 꼽은 기록이 없어요. 서울 25개 구 10개 업종만 판정해요. 이름을 조금 줄여서 넣어 보세요.</p>`;
}
$('q').addEventListener('input', e => showHits(e.target.value));
$('ask').addEventListener('submit', e => {
  e.preventDefault(); const v = $('q').value;
  const H = NAMES ? find(v) : [];
  if (H.length && (H[0].s >= 200 || H.length === 1)) go(here(H[0].q, H[0].name)); else showHits(v);
});
$('q').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('ask').requestSubmit(); } });
document.querySelector('.eg').addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; $('q').value = c.dataset.q; showHits(c.dataset.q); });
$('pick').addEventListener('submit', e => {
  e.preventDefault(); const q = `${$('sel-leaf').value}--${$('sel-gu').value}`;
  if (IX.qs[q]) go(here(q)); else $('sel-leaf').focus();
});
$('sel-gu').addEventListener('change', () => {
  const g = $('sel-gu').value;
  $('sel-leaf').innerHTML = '<option value="">업종 선택</option>' + Object.entries(A.LEAF).filter(([l]) => IX.qs[`${l}--${g}`]).map(([l, n]) => `<option value="${l}">${esc(n)}</option>`).join('');
});

/* ---------- 시작 ---------- */
function home() {
  $('wk').textContent = `${IX.week} 주 측정`;
  $('sel-gu').innerHTML = '<option value="">구 선택</option>' + IX.regions.map(r => `<option value="${r.s}">${esc(r.n)}</option>`).join('');
  $('legends').innerHTML = IX.legends.slice(0, 8).map(([n, q, rate]) => `<li><a href="${here(q, n)}" data-go><span class="nm">${esc(n)}<small>${esc(qLabel(q))} · 단골 지수 ${rate}</small></span>${badge('legend')}</a></li>`).join('');
  $('rules').innerHTML = Object.entries(A.BADGE).map(([k, b]) => `<li>${badge(k)}<span>${esc(b.d)}</span></li>`).join('');
}
async function searchList() {
  try {
    const r = await fetch('search.json'); if (!r.ok) throw 0;
    SX = await r.json();
    NAMES = Object.entries(SX.q).flatMap(([q, arr]) => arr.map(([name, b, rate]) => ({ name, q, b: SX.badges[b], rate, n: A.norm(name), n0: A.norm(name.split(/\s+/)[0]) })));
    if ($('q').value) showHits($('q').value);
  } catch { $('hits').innerHTML = '<p class="hint">가게 목록을 못 받았어요. 동네·업종으로 골라 보거나 새로고침해 주세요.</p>'; }
}
HaruLoad.start({
  onStart: () => { document.querySelector('#ask .btn').disabled = true; },
  onReady: d => { IX = d; document.querySelector('#ask .btn').disabled = false; home(); route(); searchList(); },
  onFail: () => { document.querySelector('#ask .btn').disabled = true; }
});
}
