/* AI가 짜준 하루: 게임 진행 (동네 룰렛 → 블라인드 고르기 → 동선 → 회의록) */
{
const AI = {
  'openai/gpt-6-luna':'ChatGPT','anthropic/claude-haiku-5.5':'Claude','google/gemini-3.5-flash-lite':'Gemini',
  'serpapi/google-ai-overview':'구글 AI 개요','serpapi/naver-ai-overview':'네이버 AI 브리핑','serpapi/naver-ai-mode':'네이버 AI 탭'
};
const COL = {
  'openai/gpt-6-luna':'#3d4049','anthropic/claude-haiku-5.5':'#c2562f','google/gemini-3.5-flash-lite':'#2f6bd8',
  'serpapi/google-ai-overview':'#9a6a00','serpapi/naver-ai-overview':'#11864a','serpapi/naver-ai-mode':'#0b6b8a'
};
const LEAF = {
  'places-cafes':'카페','places-dining':'맛집','services-beauty-hair':'미용실','services-beauty-nails':'네일숍',
  'services-events-florists':'꽃집','services-events-photography':'사진관','services-fitness-yoga':'요가·필라테스',
  'services-fitness-gyms':'헬스장','services-beauty-spa':'마사지','places-study-cafes':'스터디카페'
};
const SLOTS = [
  {t:'10:00', n:'모닝 커피', l:['places-cafes'], bg:'#ffd23f'},
  {t:'12:30', n:'점심', l:['places-dining'], bg:'#ffaa3b'},
  {t:'15:00', n:'오후 일정', l:['services-beauty-hair','services-beauty-nails','services-events-florists','services-events-photography'], bg:'#ff7f50'},
  {t:'18:00', n:'운동', l:['services-fitness-yoga','services-fitness-gyms'], bg:'#e0607a', night:true},
  {t:'20:30', n:'하루 마무리', l:['places-study-cafes','services-beauty-spa'], bg:'#27306a', night:true}
];
const SCENES = ['start','region','day','route','card'];
const BG = {start:'#ffd23f', region:'#ffe98a', route:'#d9556c', card:'#1d2350'};
const KEYS = 'ABCDEF';
const SOLO = [
  n => `AI 6곳 중 ${n}만 꼽은 곳. 나머지 다섯은 이름도 안 꺼냈어요. 혼자 우기는 중!`,
  n => `이번엔 ${n} 혼자 우깁니다. 오늘 벌써 두 번째 우기기예요.`,
  (n, k) => `${n}까지 혼자 우기기 합류. 오늘 우기기 ${k}번째, 회의가 안 돼요!`
];
const TIER = f => f >= 95 ? '대혼란' : f >= 88 ? '말다툼 중' : '그나마 사이좋음';
const TDESC = f => f >= 95 ? 'AI들이 거의 매번 서로 다른 곳을 꼽아요. 하루가 꼬일 확률 높음.' : f >= 88 ? 'AI들이 자주 엇갈려요. 가끔은 의견이 맞아요.' : 'AI들이 그나마 비슷한 곳을 꼽아요. 평화로운 하루 예상.';
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const jong = n => { const c = n.charCodeAt(n.length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28; };
const eun = n => n + (jong(n) ? '은' : '는');
const ICO = ["<path d=\"M47 35C33 25 55 23 44 12\" stroke-width=\"7\" stroke-linecap=\"round\" stroke=\"#202B43\"/><path d=\"M72 35C60 27 81 21 73 12\" stroke-width=\"7\" stroke-linecap=\"round\" stroke=\"#202B43\"/><path d=\"M14 103H108C105 113 89 117 61 117C33 117 17 113 14 103Z\" fill=\"#FFF1D5\" stroke-width=\"7\" stroke-linejoin=\"round\" stroke=\"#202B43\"/><path d=\"M91 54H102C122 54 123 82 105 89L91 93V54ZM96 66V79L102 77C108 75 108 66 102 66H96Z\" fill-rule=\"evenodd\" clip-rule=\"evenodd\" fill=\"#F7953D\" stroke-width=\"7\" stroke-linejoin=\"round\" stroke=\"#202B43\"/><path d=\"M25 55H97L92 85C90 101 79 107 61 107C43 107 32 101 30 85L25 55Z\" fill=\"#F7953D\" stroke-width=\"7\" stroke-linejoin=\"round\" stroke=\"#202B43\"/><path d=\"M41 75L43 85C44 90 47 92 51 93\" stroke-width=\"7\" stroke-linecap=\"round\" stroke=\"#FFF1D5\"/><path d=\"M61 66C80.8823 66 97 60.6274 97 54C97 47.3726 80.8823 42 61 42C41.1177 42 25 47.3726 25 54C25 60.6274 41.1177 66 61 66Z\" fill=\"#FFF1D5\" stroke-width=\"7\" stroke=\"#202B43\"/><path d=\"M45 55C53 51 69 51 77 55\" stroke-width=\"5\" stroke-linecap=\"round\" stroke=\"#202B43\"/>", "<path d=\"M57 64L100 13C101.333 11 103 11 105 13L108 16L64 70L57 64Z\" fill=\"#FFD34E\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke=\"#17233D\"/><path d=\"M71 67L115 25C117 23.6667 118.667 24.3333 120 27L121 30L78 73L71 67Z\" fill=\"#FFD34E\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke=\"#17233D\"/><path d=\"M13 64H115C111 91 94 113 64 113C34 113 17 91 13 64Z\" fill=\"#FF653D\" stroke-width=\"7\" stroke-linejoin=\"round\" stroke=\"#17233D\"/><path d=\"M64 80C92.1665 80 115 71.9411 115 62C115 52.0589 92.1665 44 64 44C35.8335 44 13 52.0589 13 62C13 71.9411 35.8335 80 64 80Z\" fill=\"#FF653D\" stroke-width=\"7\" stroke=\"#17233D\"/><path d=\"M25 63C23 55 29 48 38 49C38 39 49 34 57 40C64 31 78 34 81 43C91 38 101 46 100 55C109 59 104 69 95 70H35C29 70 25.6667 67.6667 25 63Z\" fill=\"#FFD34E\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke=\"#17233D\"/><path d=\"M39 60C36 52 47 47 52 54C57 63 65 62 66 54C67 47 76 47 79 53\" stroke-width=\"5\" stroke-linecap=\"round\" stroke=\"#17233D\"/><path d=\"M81 64C88.3333 64.6667 92 62.3333 92 57\" stroke-width=\"5\" stroke-linecap=\"round\" stroke=\"#17233D\"/><path d=\"M14 65C29 80 98 81 114 65\" stroke-width=\"7\" stroke-linecap=\"round\" stroke=\"#17233D\"/><path d=\"M35 88C40.3333 94.6667 47.3333 98.6667 56 100\" stroke-width=\"7\" stroke-linecap=\"round\" stroke=\"#FFD34E\"/>", "<path d=\"M96 43C88 64 88 85 98 106\" stroke-width=\"7\" stroke-linecap=\"round\" stroke=\"#20233E\"/><path d=\"M91 88C94 73 106 77 114 75C113 88 102 94 91 88Z\" fill=\"#F9CF48\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke=\"#20233E\"/><path d=\"M86 16C84 5 100 5 103 16C113 10 123 23 114 31C125 37 117 51 106 47C105 59 89 59 86 48C75 54 65 40 75 32C64 25 74 11 86 16Z\" fill=\"#F48BAD\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke=\"#20233E\"/><path d=\"M95 42C100.523 42 105 37.5228 105 32C105 26.4772 100.523 22 95 22C89.4772 22 85 26.4772 85 32C85 37.5228 89.4772 42 95 42Z\" fill=\"#F9CF48\" stroke-width=\"5\" stroke=\"#20233E\"/><path d=\"M31 84L73 35C76.3333 31.6667 78 32.6667 78 38C77 57 61 78 44 94L31 84Z\" fill=\"#F9CF48\" stroke-width=\"6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke=\"#20233E\"/><path d=\"M46 99L48 78C64.6667 66.6667 83.6667 61 105 61C109 61 109.333 62.6667 106 66C92 80 76 84 61 87V101L46 99Z\" fill=\"#F9CF48\" stroke-width=\"6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke=\"#20233E\"/><path d=\"M39 72C29 65 14 73 9.99997 84C4.99997 97 17 107 29 102C41 97 49 80 39 72ZM32 81C28 78 21 83 20 88C18 94 23 95 27 92C32 89 35 83 32 81Z\" fill-rule=\"evenodd\" clip-rule=\"evenodd\" fill=\"#F48BAD\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke=\"#20233E\"/><path d=\"M57 88C46 86 36 96 36 106C35 119 49 124 60 117C71 110 71 91 57 88ZM55 98C51 97 46 102 46 106C46 111 50 112 54 109C58 106 59 99 55 98Z\" fill-rule=\"evenodd\" clip-rule=\"evenodd\" fill=\"#F48BAD\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke=\"#20233E\"/><path d=\"M55 81C57.7614 81 60 78.7614 60 76C60 73.2386 57.7614 71 55 71C52.2386 71 50 73.2386 50 76C50 78.7614 52.2386 81 55 81Z\" fill=\"#F48BAD\" stroke-width=\"5\" stroke=\"#20233E\"/>", "<path d=\"M89.4415 45.2189L32.3781 63.7599C29.7518 64.6133 28.3146 67.434 29.1679 70.0603L32.2581 79.5709C33.1114 82.1971 35.9322 83.6344 38.5584 82.7811L95.6218 64.2401C98.2481 63.3867 99.6853 60.566 98.832 57.9397L95.7418 48.4291C94.8885 45.8029 92.0677 44.3656 89.4415 45.2189Z\" fill=\"#FFD34E\" stroke-width=\"7\" stroke=\"#17263F\"/><path d=\"M58.0086 61.7409L60.4807 69.3493M67.5192 58.6507L69.9913 66.2591\" stroke-width=\"4\" stroke-linecap=\"round\" stroke=\"#17263F\"/><path d=\"M22.9395 57.3636L16.2822 59.5267C12.6054 60.7213 10.5932 64.6704 11.7879 68.3472L19.2043 91.1725C20.3989 94.8493 24.348 96.8615 28.0248 95.6668L34.6822 93.5037C38.359 92.309 40.3711 88.36 39.1765 84.6832L31.7601 61.8578C30.5654 58.1811 26.6163 56.1689 22.9395 57.3636Z\" fill=\"#20BDB5\" stroke-width=\"7\" stroke=\"#17263F\"/><path d=\"M32.5462 41.6246L26.8398 43.4787C23.1631 44.6734 21.1509 48.6225 22.3456 52.2993L37.1784 97.95C38.373 101.627 42.3221 103.639 45.9989 102.444L51.7052 100.59C55.382 99.3955 57.3942 95.4464 56.1995 91.7696L41.3667 46.1189C40.172 42.4421 36.2229 40.43 32.5462 41.6246Z\" fill=\"#20BDB5\" stroke-width=\"7\" stroke=\"#17263F\"/><path d=\"M30.881 52.6803L35.2073 65.9951\" stroke-width=\"4\" stroke-linecap=\"round\" stroke=\"#8AE6D8\"/><path d=\"M99.9751 32.3332L93.3177 34.4963C89.641 35.691 87.6288 39.64 88.8235 43.3168L96.2399 66.1422C97.4345 69.8189 101.384 71.8311 105.06 70.6364L111.718 68.4733C115.395 67.2787 117.407 63.3296 116.212 59.6528L108.796 36.8275C107.601 33.1507 103.652 31.1385 99.9751 32.3332Z\" fill=\"#20BDB5\" stroke-width=\"7\" stroke=\"#17263F\"/><path d=\"M82.0011 25.5558L76.2947 27.4099C72.6179 28.6045 70.6058 32.5536 71.8004 36.2304L86.6333 81.8811C87.8279 85.5579 91.777 87.57 95.4538 86.3754L101.16 84.5213C104.837 83.3266 106.849 79.3775 105.654 75.7007L90.8216 30.05C89.6269 26.3733 85.6778 24.3611 82.0011 25.5558Z\" fill=\"#20BDB5\" stroke-width=\"7\" stroke=\"#17263F\"/><path d=\"M80.3359 36.6114L84.6622 49.9262\" stroke-width=\"4\" stroke-linecap=\"round\" stroke=\"#8AE6D8\"/>", "<path d=\"M75 17C44 8 17 32 18 65C19 99 52 118 82 105C91 101 98 94 102 85C79 98 51 85 44 63C37 42 51 24 75 17Z\" fill=\"#FFD45A\" stroke-width=\"7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke=\"#20213F\"/><path d=\"M96 17L101 29L113 34L101 39L96 51L91 39L79 34L91 29L96 17Z\" fill=\"#AE83EB\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke=\"#20213F\"/><path d=\"M73 51L76 59L84 62L76 65L73 73L70 65L62 62L70 59L73 51Z\" fill=\"#AE83EB\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke=\"#20213F\"/>"];
const sic = i => `<svg class="sic" aria-hidden="true"><use href="#ic-${i}"/></svg>`;
const lab = (id, t, ic) => { const b = $(id), s = b.querySelector('span'); (s || b).textContent = t; if (ic) b.querySelector('use')?.setAttribute('href', '#u-' + ic); };
// 진행자 마이크 '삑이' — mood: talk | howl | clap | sweat | sleep
const MIC = (() => {
  const N = '#20213F', S = 'stroke="#20213F" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"';
  const arms = {
    down: `<path d="M52 112Q38 120 34 134M88 112Q102 120 106 134" fill="none" ${S}/><circle cx="34" cy="136" r="7" fill="#fff" ${S}/><circle cx="106" cy="136" r="7" fill="#fff" ${S}/>`,
    up: `<path d="M52 110Q34 100 28 80M88 110Q106 100 112 80" fill="none" ${S}/><circle cx="27" cy="76" r="7" fill="#fff" ${S}/><circle cx="113" cy="76" r="7" fill="#fff" ${S}/>`,
    ears: `<path d="M52 110Q26 104 24 62M88 110Q114 104 116 62" fill="none" ${S}/><circle cx="25" cy="58" r="8" fill="#fff" ${S}/><circle cx="115" cy="58" r="8" fill="#fff" ${S}/>`,
    wave: `<path d="M52 112Q38 120 34 134M88 110Q106 100 112 80" fill="none" ${S}/><circle cx="34" cy="136" r="7" fill="#fff" ${S}/><circle cx="113" cy="76" r="7" fill="#fff" ${S}/>`
  };
  const face = {
    talk: `<ellipse cx="56" cy="50" rx="5" ry="7" fill="${N}"/><ellipse cx="84" cy="50" rx="5" ry="7" fill="${N}"/><path d="M61 64Q70 76 79 64Z" fill="${N}" ${S.replace('"6"', '"4"')}/>`,
    howl: `<path d="M50 43L61 50L50 57M90 43L79 50L90 57" fill="none" ${S.replace('"6"', '"5"')}/><ellipse cx="70" cy="70" rx="10" ry="9" fill="${N}"/><path d="M6 34l9 6-9 6 9 6M134 34l-9 6 9 6-9 6" fill="none" stroke="#ff4d2e" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
    clap: `<path d="M49 54Q56 42 63 54M77 54Q84 42 91 54" fill="none" ${S.replace('"6"', '"5"')}/><path d="M57 63Q70 82 83 63Z" fill="${N}" ${S.replace('"6"', '"4"')}/><path d="M14 22l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM126 12l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#ffd23f" stroke="${N}" stroke-width="3" stroke-linejoin="round"/>`,
    sweat: `<circle cx="56" cy="51" r="5" fill="${N}"/><circle cx="84" cy="51" r="5" fill="${N}"/><path d="M59 69q5.5-5 11 0t11 0" fill="none" ${S.replace('"6"', '"4"')}/><path d="M106 14Q97 28 106 33Q115 28 106 14Z" fill="#8fd6ff" stroke="${N}" stroke-width="3.5" stroke-linejoin="round"/>`,
    sleep: `<path d="M49 52Q56 58 63 52M77 52Q84 58 91 52" fill="none" ${S.replace('"6"', '"5"')}/><circle cx="70" cy="68" r="4" fill="${N}"/><path d="M104 16h10l-10 11h10M120 2h8l-8 9h8" fill="none" stroke="${N}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`
  };
  const armOf = { talk: 'wave', howl: 'ears', clap: 'up', sweat: 'down', sleep: 'down' };
  return (m = 'talk') => `<svg class="mic ${m}" viewBox="0 0 140 170" aria-hidden="true" fill="none">` +
    `<path d="M70 150C70 166 102 168 116 156" ${S}/>` +
    `<path d="M50 98H90L84 146Q70 156 56 146Z" fill="#ff4d2e" ${S}/>` +
    `<path d="M56 106v32" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".45"/>` +
    arms[armOf[m]] +
    `<rect x="40" y="86" width="60" height="16" rx="7" fill="#ffd23f" ${S}/>` +
    `<circle cx="70" cy="50" r="40" fill="#eef0f6" ${S}/>` +
    `<path d="M36 36Q70 24 104 36M32 54Q70 44 108 54M70 12Q58 50 70 88" fill="none" stroke="${N}" stroke-width="3" opacity=".09"/>` +
    `<ellipse cx="54" cy="32" rx="9" ry="5" fill="#fff" transform="rotate(-25 54 32)"/>` +
    `<circle cx="45" cy="64" r="6" fill="#ff9aa8" opacity=".7"/><circle cx="95" cy="64" r="6" fill="#ff9aa8" opacity=".7"/>` +
    face[m] + `</svg>`;
})();
let JM = 'talk';
const say = (m, html) => `${MIC(m)}<p class="say"><span class="nm">진행자 삑이</span>${html}</p>`;
const host = (id, m, html) => { $(id).innerHTML = say(m, html); };
host('h-start', 'talk', '“오늘 어디 갈래?”만 30분째죠? 다섯 번만 고르면 <b>단톡방에 올릴 회의록</b>이 나와요.');
const badge = k => `<span class="ai" style="--c:${COL[k]}">${esc(AI[k])}</span>`;
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const norm = s => String(s).replace(/\s/g, '');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, still ? 0 : ms));
let AC = null, MUTE = false;
try { MUTE = localStorage.getItem('haru-mute') === '1'; } catch {}
function tone(f, d = .05, type = 'square', v = .05, at = 0) {
  if (MUTE) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const t = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d + .02);
  } catch {}
}
const tick = () => tone(1400, .03, 'square', .03);
const ding = () => { tone(880, .18, 'triangle', .09); tone(1320, .28, 'triangle', .08, .09); };
const pop = () => tone(520, .08, 'sine', .08);
function confetti() {
  if (still) return;
  const c = $('fx'), x = c.getContext('2d'), W = c.width = innerWidth, H = c.height = innerHeight;
  const cols = ['#ffd23f','#ff4d2e','#2f6bd8','#11864a','#c2562f','#ffffff'];
  const ps = Array.from({ length: 140 }, () => ({ x: W / 2 + (Math.random() - .5) * 80, y: H * .45, vx: (Math.random() - .5) * 14, vy: -Math.random() * 14 - 4, r: Math.random() * 6 + 4, a: Math.random() * 6, c: pick(cols) }));
  let n = 0;
  const f = () => {
    x.clearRect(0, 0, W, H);
    for (const p of ps) { p.vy += .35; p.x += p.vx; p.y += p.vy; p.a += .2; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); x.restore(); }
    if (++n < 110) requestAnimationFrame(f); else x.clearRect(0, 0, W, H);
  };
  f();
}
let booted = false;
let D = null, FIGHT = {}, ORDER = [], busy = false, REEL = null;
let st = Object.assign({ scene: 'start', r: null, plan: null, i: 0, duo: null }, window.claude?.hot?.data ?? {});
const save = () => window.claude?.hot?.snapshot?.(() => ({ scene: st.scene, r: st.r, plan: st.plan, i: st.i, duo: st.duo }));

function top(q, ai) { const a = q?.a?.[ai]; return a && a.s === 'ok' && a.e.length ? a : null; }
/* GenRank.com 페이지 주소: 구 페이지 /ko-kr/r/{구}, 구 안의 업종 순위 /ko-kr/c/{업종}/r/{구} (사이트에 공개된 업종만) */
const GR = 'https://www.genrank.com/ko-kr';
function grUrl(slug, leaf) {
  const r = D.regions.find(x => x.s === slug);
  return leaf && r?.pub?.includes(leaf) ? `${GR}/c/${leaf}/r/${slug}` : `${GR}/r/${slug}`;
}
function grLink(slug, leaf) {
  const ok = D.regions.find(x => x.s === slug)?.pub?.includes(leaf);
  return `<a href="${esc(grUrl(slug, leaf))}" rel="noopener">GenRank.com ${esc(guName(slug))} ${ok ? esc(LEAF[leaf]) + ' 순위' : '페이지'} ↗</a>${ok ? '' : ' (이 업종 순위는 아직 사이트에 공개 전)'}`;
}
function guName(s) { return D.regions.find(x => x.s === s)?.n || ''; }
function fight(slug) {
  let agree = 0, tot = 0;
  for (const q of Object.values(D.data[slug] || {})) {
    const t = Object.keys(AI).map(k => top(q, k)).filter(Boolean).map(a => norm(a.e[0]));
    for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) { tot++; if (t[i] === t[j]) agree++; }
  }
  return tot ? Math.round(100 * (1 - agree / tot)) : 0;
}
function newPlan(slug) {
  const reg = D.data[slug] || {};
  return { ch: SLOTS.map(() => null), s: SLOTS.map(s => { const have = s.l.filter(l => reg[l]); return { leaf: have.length ? pick(have) : null, ord: shuffle(Object.keys(AI)) }; }) };
}
/* 한 시간대의 후보: AI마다 1순위를 모아 같은 가게는 한 장으로 */
function opts(i) {
  const s = st.plan.s[i], q = s.leaf ? D.data[st.r]?.[s.leaf] : null;
  if (!q) return { q: null, o: [] };
  const o = [];
  for (const k of s.ord || Object.keys(AI)) {
    const a = top(q, k); if (!a) continue;
    const f = o.find(x => norm(x.name) === norm(a.e[0]));
    if (f) { f.ais.push(k); f.h = f.h || a.h; } else o.push({ name: a.e[0], ais: [k], a, h: a.h });
  }
  for (const x of o) x.any = Object.keys(AI).filter(k => { const b = top(q, k); return b && b.e.some(e => norm(e) === norm(x.name)); }).length;
  return { q, o };
}
function chosen(i) { const c = st.plan.ch[i]; return c == null || c < 0 ? null : opts(i).o[c] || null; }
/* 단톡방 궁합 모드(js/duo.js): 링크를 보낸 친구가 고른 후보 = 친구가 고른 가게를 1순위로 꼽은 AI가 들어 있는 카드 */
const AIK = Object.keys(AI);
function partner(i) { const k = st.duo?.aiIdx[i]; return k == null || k < 0 ? null : opts(i).o.find(x => x.ais.includes(AIK[k])) || null; }
function duoPlan(d) {
  const reg = D.data[d.slug] || {};
  return { ch: SLOTS.map(() => null), s: SLOTS.map((S, i) => { const l = S.l[d.leafIdx[i]]; return { leaf: l && reg[l] ? l : null, ord: shuffle(AIK) }; }) };
}
/* 하루 카드는 GenRank API 응답으로 만든다(js/api.js). haru.json에는 동네 룰렛용 요약(AI별 순위 4곳)만 있다. */
const FULL = new Set(), APIFAIL = new Set();
async function hydrate(slug, leaves) {
  const reg = D.regions.find(r => r.s === slug), need = leaves.filter(l => l && !FULL.has(slug + '|' + l));
  if (!reg || !need.length) return;
  const R = await GenRankAPI.loadDay(reg, need);
  for (const [l, q] of Object.entries(R.data)) { D.data[slug][l] = q; FULL.add(slug + '|' + l); APIFAIL.delete(slug + '|' + l); }
  for (const l of R.fail) APIFAIL.add(slug + '|' + l);
}
async function startDay(btn) {
  if (busy) return;
  busy = true; const b = $(btn), old = b.querySelector('span').textContent;
  b.disabled = true; lab(btn, 'GenRank API 응답 받는 중…');
  try { await hydrate(st.r, st.plan.s.map(s => s.leaf)); } finally { b.disabled = false; lab(btn, old); busy = false; }
  st.i = 0; go('day');
}
/* 동선과 회의록에 쓰는 그 시간대의 가게: 혼자면 내 선택, 궁합 모드면 둘의 합의 */
function dayPick(i) { return st.duo ? HaruDuo.agree(partner(i), chosen(i)).pick : chosen(i); }
function duoLink() {
  const code = HaruDuo.encode({ slug: st.r, leafIdx: st.plan.s.map((s, i) => SLOTS[i].l.indexOf(s.leaf)), aiIdx: SLOTS.map((_, i) => AIK.indexOf(chosen(i)?.ais[0])), week: wkRaw() });
  return `${location.origin}${location.pathname}?duo=${code}`;
}
function teamOf(list) {
  const n = {}; let picks = 0;
  for (const c of list) { if (!c) continue; picks++; for (const k of c.ais) n[k] = (n[k] || 0) + 1; }
  const max = Math.max(0, ...Object.values(n)), best = Object.keys(n).filter(k => n[k] === max);
  return { team: !picks ? '무소속' : best.length > 2 ? 'AI 골고루파' : best.map(k => AI[k]).join('·') + '파', max, picks, n };
}
function duoResult() {
  const mine = SLOTS.map((_, i) => chosen(i)), fr = SLOTS.map((_, i) => partner(i));
  return { sc: HaruDuo.score(mine, fr, AIK), me: teamOf(mine).team, fr: teamOf(fr).team, ag: SLOTS.map((_, i) => HaruDuo.agree(fr[i], mine[i])), mine, frs: fr };
}
const hoodBefore = i => { for (let j = i - 1; j >= 0; j--) { const c = chosen(j); if (c?.h) return c.h; } return null; };

function go(scene) {
  st.scene = scene;
  for (const n of SCENES) { const el = $('s-' + n); el.hidden = n !== scene; el.classList.remove('in'); }
  const el = $('s-' + scene); void el.offsetWidth; el.classList.add('in');
  const k = SCENES.indexOf(scene);
  $('dots').innerHTML = SCENES.slice(1).map((_, j) => `<i class="${j < k ? 'on' : ''}"></i>`).join('');
  $('back').style.visibility = k ? 'visible' : 'hidden';
  const day = scene === 'day' ? SLOTS[st.i] : null;
  document.body.style.setProperty('--bg', day ? day.bg : BG[scene]);
  $('tc').content = day ? day.bg : BG[scene];
  document.body.classList.toggle('night', day ? !!day.night : scene === 'card');
  ({ region: showRegion, day: showDay, route: showRoute, card: showCard })[scene]?.();
  scrollTo(0, 0); save();
  if (booted) el.querySelector('h1,h2')?.focus({ preventScroll: true });
  booted = true;
}

/* 3D reel (Three.js) */
async function makeReel() {
  if (!window.THREE) return null;
  try {
    await document.fonts.load('100px "Do Hyeon"');
    const box = $('reel'), N = ORDER.length, step = 2 * Math.PI / N, H = 1, W = 3.2, R = (H / 2) / Math.tan(step / 2) + 0.02;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    box.prepend(renderer.domElement);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
    cam.position.set(0, 0, R + 3.3); cam.lookAt(0, 0, R);
    const drum = new THREE.Group(); scene.add(drum);
    ORDER.forEach((slug, i) => {
      const c = document.createElement('canvas'); c.width = 744; c.height = 232;
      const x = c.getContext('2d'), f = FIGHT[slug];
      x.fillStyle = i % 2 ? '#fff4d1' : '#ffffff'; x.fillRect(0, 0, 744, 232);
      x.fillStyle = '#16171c'; x.font = '104px "Do Hyeon"'; x.textAlign = 'center'; x.fillText(guName(slug), 372, 126);
      x.fillStyle = '#ff4d2e'; x.font = '44px "Do Hyeon"'; x.fillText(`싸움 지수 ${f}`, 372, 196);
      const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: t }));
      const th = i * step; m.position.set(0, R * Math.sin(th), R * Math.cos(th)); m.rotation.x = -th;
      drum.add(m);
    });
    const size = () => { const w = box.clientWidth, h = box.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    const ro = new ResizeObserver(size); ro.observe(box); size();
    let anim = null, idle = 0;
    const loop = t => {
      requestAnimationFrame(loop);
      if (st.scene !== 'region') return;
      if (anim) {
        const p = Math.min(1, (t - anim.t0) / anim.ms), e = 1 - (1 - p) ** 4;
        drum.rotation.x = anim.from + (anim.to - anim.from) * e;
        const cell = Math.floor(drum.rotation.x / step + .5); if (cell !== anim.cell) { anim.cell = cell; tick(); }
        if (p >= 1) { const done = anim.done; anim = null; done(); }
      } else if (!st.r && !still) { idle += 0.004; drum.rotation.x += 0.004; }
      renderer.render(scene, cam);
    };
    requestAnimationFrame(loop);
    box.classList.add('on3d');
    return {
      spinTo(slug) {
        const k = ORDER.indexOf(slug), cur = drum.rotation.x, base = k * step;
        let to = base + Math.ceil((cur - base) / (2 * Math.PI)) * 2 * Math.PI + (still ? 0 : 3 * 2 * Math.PI);
        if (to < cur) to += 2 * Math.PI;
        return new Promise(res => { anim = { from: cur, to, t0: performance.now(), ms: still ? 1 : 2600, done: res }; });
      },
      set(slug) { drum.rotation.x = ORDER.indexOf(slug) * step; }
    };
  } catch { return null; }
}

/* 3D start (Three.js) */
function makeOrbit() {
  if (!window.THREE || still === undefined) return;
  try {
    const box = $('orbit'), r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); box.prepend(r.domElement);
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, .1, 100);
    cam.position.set(0, 3, 9.4); cam.lookAt(0, 0, 0);
    sc.add(new THREE.AmbientLight(0xffffff, .55));
    const L = new THREE.DirectionalLight(0xffffff, .9); L.position.set(-4, 6, 5); sc.add(L);
    const sun = new THREE.Mesh(new THREE.SphereGeometry(1.35, 48, 32), new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff8a1f, emissiveIntensity: .35, roughness: .6 }));
    sc.add(sun);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.75, .05, 12, 80), new THREE.MeshBasicMaterial({ color: 0x16171c }));
    ring.rotation.x = Math.PI / 2.2; sc.add(ring);
    const keys = Object.keys(AI), planets = keys.map((k, i) => {
      const g = new THREE.Group(); g.rotation.x = (i % 3 - 1) * .28; g.rotation.z = (i % 2 ? .18 : -.12); sc.add(g);
      const m = new THREE.Mesh(new THREE.SphereGeometry(.34, 32, 20), new THREE.MeshStandardMaterial({ color: COL[k], roughness: .45 }));
      g.add(m);
      const c = document.createElement('canvas'); c.width = 320; c.height = 96; const x = c.getContext('2d');
      x.fillStyle = COL[k]; x.beginPath(); x.roundRect(4, 14, 312, 68, 34); x.fill();
      x.fillStyle = '#fff'; x.font = 'bold 40px "Noto Sans KR"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(AI[k], 160, 50);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
      sp.scale.set(2.1, .63, 1); g.add(sp);
      return { g, m, sp, R: 2.1 + (i % 3) * .4, w: .35 + (i % 4) * .07, a: i / 6 * Math.PI * 2 };
    });
    const size = () => { const w = box.clientWidth, h = box.clientHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    new ResizeObserver(size).observe(box); size();
    let tx = 0, ty = 0, cx = 0, cy = 0, last = performance.now();
    box.addEventListener('pointermove', e => { const b = box.getBoundingClientRect(); tx = ((e.clientX - b.left) / b.width - .5) * 2; ty = ((e.clientY - b.top) / b.height - .5) * 2; });
    box.addEventListener('pointerleave', () => { tx = ty = 0; });
    const loop = t => {
      requestAnimationFrame(loop);
      if (st.scene !== 'start') { last = t; return; }
      const dt = Math.min(.05, (t - last) / 1000); last = t;
      for (const p of planets) {
        if (!still) p.a += p.w * dt;
        const x = Math.cos(p.a) * p.R, z = Math.sin(p.a) * p.R;
        p.m.position.set(x, 0, z); p.sp.position.set(x, .72, z);
      }
      sun.rotation.y += still ? 0 : dt * .3;
      cx += (tx - cx) * .06; cy += (ty - cy) * .06;
      cam.position.set(cx * 1.6, 3 - cy * 1.1, 9.4); cam.lookAt(0, 0, 0);
      r.render(sc, cam);
    };
    requestAnimationFrame(loop);
    box.classList.add('on3d');
  } catch {}
}

/* region */
function setWin(slug, done) {
  $('w-name').textContent = guName(slug);
  $('w-fight').textContent = done ? `서울 ${guName(slug)} · 싸움 지수 ${FIGHT[slug]} · ${TIER(FIGHT[slug])}` : '두구두구…';
  $('w-desc').textContent = done ? TDESC(FIGHT[slug]) : '';
  $('w-gr').hidden = !done; if (done) { $('w-gr').href = grUrl(slug); $('w-gr').textContent = `GenRank.com에서 ${guName(slug)} 순위 보기 ↗`; }
  if (done) { const f = FIGHT[slug];
    if (f >= 95) host('h-region', 'howl', `싸움 지수 ${f}, 대혼란 동네! 벌써 귀에서 삐이익—`);
    else if (f >= 88) host('h-region', 'sweat', `싸움 지수 ${f}. 말다툼이 잦은 동네네요… 진행 잘 해 볼게요.`);
    else host('h-region', 'clap', `싸움 지수 ${f}. 오, 그나마 말이 통하는 동네예요!`); }
}
const regionIntro = () => host('h-region', 'talk', '숫자는 <b>AI 싸움 지수</b>예요. 같은 질문에 AI끼리 1순위가 갈리는 정도. 높을수록 회의가 엉망이고 제 귀가 아파요.');
function showRegion() {
  if (st.r) { setWin(st.r, true); REEL?.set(st.r); $('b-region-ok').hidden = false; lab('b-spin', '다시 돌리기'); }
  else { regionIntro(); $('b-region-ok').hidden = true; lab('b-spin', '룰렛 돌리기'); $('w-fight').textContent = '버튼을 누르면 동네가 정해져요'; $('w-desc').textContent = ''; }
  markTiles();
}
function markTiles() { for (const t of document.querySelectorAll('.tile')) t.setAttribute('aria-pressed', t.dataset.s === st.r ? 'true' : 'false'); }
function chooseRegion(slug, fromSpin) {
  st.r = slug; st.plan = null;
  if (!fromSpin) REEL?.set(slug);
  setWin(slug, true); $('b-region-ok').hidden = false; lab('b-spin', '다시 돌리기'); markTiles(); save();
}
async function spin() {
  if (busy) return; busy = true; $('b-spin').disabled = true; $('b-region-ok').hidden = true;
  const end = pick(ORDER);
  $('w-fight').textContent = '두구두구…'; $('w-desc').textContent = ''; host('h-region', 'talk', '두구두구… 어느 동네 회의실로 갈까요?');
  if (REEL) await REEL.spinTo(end);
  else { for (let k = 0, n = still ? 0 : 26; k < n; k++) { $('w-name').textContent = guName(pick(ORDER)); tick(); await wait(40 + 220 * (k / n) ** 3); } }
  chooseRegion(end, true); ding();
  $('win').classList.remove('pop'); void $('win').offsetWidth; $('win').classList.add('pop');
  $('b-spin').disabled = false; busy = false;
}

/* day: 블라인드 결정 */
function react(i) {
  const c = chosen(i), { o } = opts(i), names = c.ais.map(k => AI[k]).join('·'), v = c.ais.length;
  for (let j = 0; j < i; j++) { const p = chosen(j); if (p && norm(p.name) === norm(c.name)) { JM = 'sweat'; return `${SLOTS[j].t}에 간 곳에 또 가요! AI끼리 상의를 안 해서 하루에 두 번 갑니다.`; } }
  if (o.length === 1) { JM = 'clap'; return `후보가 하나뿐, 만장일치예요! 오늘 처음으로 AI들이 말이 통했어요.`; }
  if (v >= 3) { JM = 'clap'; return `정답은 ${names}! AI ${v}곳이 1순위로 꼽은 곳, 다수결 통과예요.`; }
  if (c.any === 1) { JM = 'howl'; const k = soloPicks(i + 1); return k > 1 ? `또 ${names} 혼자 우기던 곳! 우기기 편들기 ${k}번째, 당신 AI 취향이 독특해요.` : `이건 ${names} 혼자 우기던 곳! 나머지 AI는 이름도 안 꺼냈어요. 우기는 AI 편을 들었네요.`; }
  const hb = hoodBefore(i);
  if (hb && c.h && hb === c.h) { JM = 'clap'; return `${names}의 추천이에요. 아까 그 ${c.h} 그대로라 걸을 일이 없어요. 동선 지킴이!`; }
  JM = 'talk';
  const k = c.any - v;
  return `${names}의 1순위였어요.` + (k > 0 ? ` 다른 AI ${k}곳도 목록에는 올렸으니 꽤 아는 집!` : ' 다른 AI 목록엔 없지만 1순위는 1순위!');
}
const soloPicks = (n = SLOTS.length) => { let c = 0; for (let j = 0; j < n; j++) { const x = chosen(j); if (x && x.any === 1 && opts(j).o.length > 1) c++; } return c; };
function optHTML(x, k, i, open) {
  const hb = hoodBefore(i), prev = [];
  for (let j = 0; j < i; j++) { const p = chosen(j); if (p && norm(p.name) === norm(x.name)) prev.push(SLOTS[j].t); }
  const tags = [x.h ? esc(x.h) + ' 근처' : '', hb && x.h === hb ? '<span class="tg">같은 동네</span>' : '', prev.length ? `<span class="tg">${prev[0]}에 간 곳</span>` : ''].filter(Boolean).join(' · ');
  return `<li><button class="opt${open && st.plan.ch[i] === k ? ' chosen' : ''}" type="button" data-k="${k}"${open ? ' disabled' : ''} aria-label="후보 ${KEYS[k]}: ${esc(x.name)}">
    <span class="k">${KEYS[k]}</span><strong>${esc(x.name)}</strong>
    <small><span class="v">1순위 표 ${x.ais.length}</span>${tags ? '<span>' + tags + '</span>' : ''}</small>
    ${open ? `<span class="by">${x.ais.map(badge).join('')}</span>` : ''}</button></li>`;
}
function showDay() {
  const i = st.i, S = SLOTS[i], s = st.plan.s[i], { q, o } = opts(i), done = st.plan.ch[i] != null;
  $('tl').innerHTML = SLOTS.map((x, j) => `<span class="${j < i ? 'done' : j === i ? 'now' : ''}">${sic(j)}${x.t}</span>`).join('');
  $('d-time').textContent = S.t;
  { const d = $('d-ic'); d.querySelector('use').setAttribute('href', '#ic-' + i); d.classList.remove('pop'); void d.getBoundingClientRect(); d.classList.add('pop'); }
  $('d-slot').textContent = S.n + (s.leaf ? ' · ' + LEAF[s.leaf] : '');
  lab('b-next', i < SLOTS.length - 1 ? `다음: ${SLOTS[i + 1].t} ${SLOTS[i + 1].n}` : '오늘의 동선 보기', i < SLOTS.length - 1 ? 'next' : 'pin');
  $('d-more').innerHTML = '';
  if (!o.length) {
    st.plan.ch[i] = -1; save();
    $('d-who').innerHTML = q ? `<span>“${esc(q.q)}”</span>` : '';
    $('d-opts').innerHTML = ''; $('d-opts').className = 'opts';
    $('d-more').innerHTML = `<div class="host pop">${say('sleep', q ? 'AI 여섯 곳 모두 가게를 하나도 안 꼽았어요. 이 시간은 자유시간! 쿨쿨.' : '이 동네는 이 시간대 기록이 없어요. 자유시간으로 쉬어 갑시다. 쿨쿨.')}</div>`;
    $('b-next').disabled = false; $('b-luck').hidden = true; return;
  }
  $('d-who').innerHTML = `<span>“${esc(q.q)}” 물었더니 AI 6곳의 1순위가 <b>${o.length}곳</b>으로 갈렸어요. 누가 꼽았는지는 고른 뒤 공개!${st.duo ? ' <b class="duo-hint">친구는 이미 골랐어요. 같은 곳을 고를까요?</b>' : ''}</span>`;
  $('d-opts').className = 'opts' + (done ? ' done' : '');
  $('d-opts').innerHTML = o.map((x, k) => optHTML(x, k, i, done)).join('');
  $('b-luck').hidden = done; $('b-next').disabled = !done;
  if (done) reveal(i, false);
}
function reveal(i, fresh) {
  const c = chosen(i), a = c.a, cit = a.c?.[0], nv = `https://map.naver.com/p/search/${encodeURIComponent(c.name)}`;
  const jk = react(i);
  $('d-more').innerHTML = `<div class="bubble${fresh ? ' pop' : ''}">
    <div class="host">${say(JM, `<span class="joke">${esc(jk)}</span>`)}</div>
    ${a.q ? `<q>${esc(a.q)}</q>` : ''}
    <div class="meta">${badge(c.ais[0])} 답변에서 · <a href="${esc(nv)}" rel="noopener">네이버 지도</a>${cit ? ` · 인용 출처 <a href="${esc(cit.u)}" rel="noopener">${esc(cit.d)}</a>` : ''}</div>
    ${st.duo ? duoLine(i) : ''}
    <div class="meta">출처: GenRank.com · ${grLink(st.r, st.plan.s[i].leaf)}</div>
    <div class="meta api">${APIFAIL.has(st.r + '|' + st.plan.s[i].leaf) ? 'GenRank API 응답을 못 받아 가게 이름만 보여요. “다시 고르기”로 다시 받아요.' : `GenRank.com API 응답 <code>${esc(GenRankAPI.endpoint(st.plan.s[i].leaf + '--' + st.r))}</code>에서 만든 카드 · ${GenRankAPI.source === 'live' ? '방금 실시간으로 받음' : '매주 받은 응답 사본'}`}</div>
  </div>`;
  if (fresh && JM === 'clap') confetti();
}
/* 받침에 맞춰 을/를 (괄호 속 지점명은 빼고 마지막 글자를 봄) */
function eul(w) { const t = String(w).replace(/\s*\([^)]*\)\s*$/, '').trim(), c = t.charCodeAt(t.length - 1) - 0xac00; return c >= 0 && c < 11172 ? (c % 28 ? '을' : '를') : '을(를)'; }
function duoLine(i) {
  const p = partner(i), c = chosen(i);
  if (!p) return '<p class="duo-line">친구는 이 시간에 고른 곳이 없어요. 이번 칸은 내 선택으로!</p>';
  return norm(p.name) === norm(c.name) ? `<p class="duo-line same">통했다! 친구도 <b>${esc(p.name)}</b>${eul(p.name)} 골랐어요.</p>`
    : `<p class="duo-line">친구는 <b>${esc(p.name)}</b>${eul(p.name)} 골랐어요 (${esc(p.ais.map(k => AI[k]).join('·'))} 1순위).</p>`;
}
async function choose(k) {
  const i = st.i;
  if (busy || st.plan.ch[i] != null) return;
  busy = true; st.plan.ch[i] = k; save();
  const b = $('d-opts').querySelectorAll('.opt');
  b.forEach(x => x.disabled = true); b[k]?.classList.add('chosen'); pop();
  await wait(350);
  if (st.scene !== 'day' || st.i !== i) { busy = false; return; }
  $('d-opts').className = 'opts done';
  $('d-opts').innerHTML = opts(i).o.map((x, j) => optHTML(x, j, i, true)).join('');
  ding(); reveal(i, true);
  $('b-luck').hidden = true; $('b-next').disabled = false; busy = false;
  $('d-more').scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'nearest' });
}
async function luck() {
  if (busy || st.plan.ch[st.i] != null) return;
  const b = [...$('d-opts').querySelectorAll('.opt')]; if (!b.length) return;
  busy = true; const end = Math.floor(Math.random() * b.length);
  host2('삑이가 고르는 중… 두구두구');
  for (let n = still ? 0 : 12 + end, k = 0; k <= n; k++) { b.forEach(x => x.classList.remove('chosen')); b[still ? end : k % b.length].classList.add('chosen'); tick(); await wait(60 + 10 * k); }
  b.forEach(x => x.classList.remove('chosen'));
  busy = false; choose(end);
}
const host2 = t => { $('d-more').innerHTML = `<div class="host">${say('talk', esc(t))}</div>`; };

/* route */
function stops() {
  return st.plan.s.map((s, i) => ({ i, s, c: dayPick(i) })).filter(x => x.c).map(x => ({ i: x.i, place: x.c.name, h: x.c.h, leaf: x.s.leaf, ais: x.c.ais }));
}
function showRoute() {
  const S = stops(), gu = guName(st.r);
  let html = '', moves = 0;
  S.forEach((s, k) => {
    if (k) {
      const p = S[k - 1];
      const m = !p.h || !s.h ? ['', 0] : p.h === s.h ? [`같은 ${s.h} 안에서 이동`, 0] : (moves++, [`${p.h} → ${s.h}`, 1]);
      html += `<li class="move${m[1] ? ' far' : ''}">${esc(m[0])}</li>`;
    }
    html += `<li class="stop"><b>${sic(s.i)}${SLOTS[s.i].t}</b><div><strong>${esc(s.place)}</strong><small>${esc(LEAF[s.leaf])} · ${esc(s.h ? s.h + ' 근처' : gu + ' 어딘가')} · <a href="${esc(grUrl(st.r, s.leaf))}" rel="noopener">GenRank 순위</a></small></div></li>`;
  });
  $('legs').innerHTML = html || '<li class="stop"><b>—</b><div><strong>하루 종일 자유시간</strong></div></li>';
  const hoods = [...new Set(S.map(s => s.h).filter(Boolean))];
  if (st.duo) host('h-route', 'talk', `둘이 고른 걸 합친 하루예요. 같은 곳은 그대로, 갈린 곳은 AI 다수결로 정했어요. 동네 ${hoods.length || '?'}곳을 지나요.`);
  else if (hoods.length >= 4) host('h-route', 'sweat', `하루에 동네 ${hoods.length}곳을 도는 강행군. AI들은 다리가 없어서 몰라요.`);
  else if (hoods.length >= 2) host('h-route', 'talk', `동네 ${hoods.length}곳을 오가는 하루예요. 걸을 만해요… 아마도.`);
  else if (hoods.length === 1) host('h-route', 'clap', `거의 ${esc(hoods[0])} 한 동네에서 끝나요. AI들이 우연히 배려했네요!`);
  else host('h-route', 'sleep', '어느 동네인지 답변에 안 나온 곳뿐이에요. 지도로 확인해 주세요.');
  const q = s => `${s.place} 서울 ${gu}`, g = new URL('https://www.google.com/maps/dir/');
  if (S.length) {
    g.searchParams.set('api', '1'); g.searchParams.set('origin', q(S[0])); g.searchParams.set('destination', q(S[S.length - 1]));
    if (S.length > 2) g.searchParams.set('waypoints', S.slice(1, -1).map(q).join('|'));
    $('b-map').href = g.href; $('b-map').hidden = false;
  } else $('b-map').hidden = true;
}

/* card */
function verdict() {
  const { team, max, picks, n } = teamOf(SLOTS.map((_, i) => chosen(i)));
  const solo = soloPicks(), major = [...Array(SLOTS.length).keys()].filter(i => (chosen(i)?.ais.length || 0) >= 3).length;
  const S = stops(); let moves = 0, known = 0;
  for (let k = 1; k < S.length; k++) if (S[k - 1].h && S[k].h) { known++; if (S[k - 1].h !== S[k].h) moves++; }
  const style = solo >= 2 ? '우기는 AI 편드는 모험가' : major >= 3 ? '다수결 믿는 진행자' : known >= 2 && moves <= 1 ? '걷기 싫은 동선 지킴이' : '골고루 듣는 균형파';
  return { team, style, max, picks, solo, n };
}
function wkRaw() { return D && Object.values(Object.values(D.data)[0] || {})[0]?.w || ''; }
function wkText() { const w = D && Object.values(Object.values(D.data)[0] || {})[0]?.w; return w ? `GenRank는 매주 측정 · 이 데이터는 ${w} 주 측정분` : 'GenRank는 매주 측정해요'; }
function showCard() {
  setTimeout(confetti, 250); setTimeout(ding, 250);
  const gu = guName(st.r), hoods = [...new Set(stops().map(s => s.h).filter(Boolean))], V = verdict();
  $('msg').textContent = '';
  lab('b-duo', st.duo ? '궁합 링크 다시 보내기' : '단톡방에 궁합 링크 보내기', 'swap');
  if (st.duo) return showDuoCard(gu, hoods, V);
  host('h-card', 'clap', V.picks ? `회의 끝! 이름 가리고 골랐더니 당신은 <b>${esc(V.team)}</b>. ${V.max > 1 ? `${V.picks}번 중 ${V.max}번이 ${V.team.includes('·') ? '두 AI 각각' : '그 AI'}의 1순위였어요.` : '고를 때마다 다른 AI의 1순위였어요. 한 AI만 믿지 않는 타입!'}` : '회의 끝! 오늘은 하루 종일 자유시간이에요.');
  $('poster').innerHTML = `<header><h3>AI가 짜준 나의 하루</h3><div class="stk">${SLOTS.map((_, i) => sic(i)).join('')}</div><p>서울 ${esc(gu)} · 싸움 지수 ${FIGHT[st.r]} ${esc(TIER(FIGHT[st.r]))}</p><p class="style">블라인드로 골랐더니 ${esc(V.team)} · ${esc(V.style)}</p></header>` +
    st.plan.s.map((s, i) => { const c = chosen(i);
      return `<div class="prow"><b>${sic(i)}${SLOTS[i].t}</b><div><strong>${c ? esc(c.name) : '자유시간'}</strong><small>${s.leaf ? esc(LEAF[s.leaf]) + ' · ' : ''}${c ? esc(c.ais.map(k => AI[k]).join('·')) + ' 1순위' : '추천 없음'}${c && c.h ? ' · ' + esc(c.h) : ''}</small></div></div>`; }).join('') +
    `<footer><b>${hoods.length ? esc(hoods.join(' → ')) : '동선 미상'}</b><span>우기기 편들기 ${V.solo}번 · ${esc(wkText())} · 출처: <a href="${esc(grUrl(st.r))}" rel="noopener">GenRank.com ${esc(gu)}</a></span></footer>`;
}
function showDuoCard(gu, hoods, V) {
  const R = duoResult(), s = R.sc;
  if (s.pts >= 60) setTimeout(confetti, 600);
  host('h-card', s.pts >= 60 ? 'clap' : s.pts >= 35 ? 'talk' : 'sweat', `궁합 결과! 5칸 중 <b>${s.same}칸</b>에서 같은 곳을 골랐어요. 나는 <b>${esc(R.me)}</b>, 친구는 <b>${esc(R.fr)}</b>. 갈린 칸은 AI 다수결로 합쳤어요.`);
  $('poster').innerHTML = `<header><h3>우리 단톡방 AI 궁합</h3><div class="duo-score"><b>${s.pts}</b><span>점</span><em>${esc(s.label)}</em></div><p>서울 ${esc(gu)} · 같은 곳 ${s.same}/${s.both}칸 · 따라간 AI 닮은 정도 ${Math.round(s.cos * 100)}%</p><p class="style">나 ${esc(R.me)} · 친구 ${esc(R.fr)}</p></header>` +
    R.ag.map((g, i) => { const c = g.pick, m = R.mine[i], f = R.frs[i];
      return `<div class="prow"><b>${sic(i)}${SLOTS[i].t}</b><div><strong>${c ? esc(c.name) : '자유시간'}</strong><small>${esc(g.how)}${c && g.how !== '둘 다 고름' ? ` · 나 ${m ? esc(m.name) : '—'} / 친구 ${f ? esc(f.name) : '—'}` : c ? ' · ' + esc(c.ais.map(k => AI[k]).join('·')) + ' 1순위' : ''}</small></div></div>`; }).join('') +
    `<footer><b>합의된 동선 ${hoods.length ? esc(hoods.join(' → ')) : '미상'}</b><span>${esc(wkText())} · 출처: <a href="${esc(grUrl(st.r))}" rel="noopener">GenRank.com ${esc(gu)}</a></span></footer>`;
}
function cardText() {
  if (st.duo) {
    const R = duoResult(), s = R.sc;
    return `우리 단톡방 AI 궁합 ${s.pts}점 · ${s.label}\n서울 ${guName(st.r)} · 같은 곳 ${s.same}/${s.both}칸 · 나 ${R.me} / 친구 ${R.fr}\n합의된 하루\n` +
      R.ag.map((g, i) => `${SLOTS[i].t} ${SLOTS[i].n} — ${g.pick ? g.pick.name : '자유시간'} (${g.how})`).join('\n') +
      `\n출처: GenRank.com (${wkText()}) ${grUrl(st.r)}\n나도 해 보기: ${duoLink()}`;
  }
  const V = verdict();
  return `AI가 짜준 나의 하루 · 서울 ${guName(st.r)} (싸움 지수 ${FIGHT[st.r]})\n블라인드로 골랐더니 ${V.team} · ${V.style}\n` + st.plan.s.map((s, i) => { const c = chosen(i);
    return `${SLOTS[i].t} ${SLOTS[i].n} — ${c ? c.name + (c.h ? ' @' + c.h : '') + ` [${c.ais.map(k => AI[k]).join('·')}]` : '자유시간'}`; }).join('\n') + `\n우기기 편들기 ${V.solo}번\n출처: GenRank.com (${wkText()}) ${grUrl(st.r)}\n같은 후보로 궁합 보기: ${duoLink()}`;
}
async function saveImg() {
  try {
    const gu = guName(st.r), W = 760, H = 1180, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); await document.fonts.ready;
    const g = x.createLinearGradient(0, 0, 0, H);
    [['#ffe98a',0],['#ffb347',.3],['#ff7f50',.52],['#d9556c',.74],['#27306a',1]].forEach(([k, o]) => g.addColorStop(o, k));
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = '#16171c'; x.font = '64px "Do Hyeon"'; const R0 = st.duo ? duoResult() : null; x.fillText(R0 ? `우리 AI 궁합 ${R0.sc.pts}점` : 'AI가 짜준 나의 하루', 44, 100);
    x.font = 'bold 28px "Noto Sans KR"'; x.fillText(`서울 ${gu} · 싸움 지수 ${FIGHT[st.r]} ${TIER(FIGHT[st.r])}`, 44, 150);
    const imgs = await Promise.all(ICO.map(s => new Promise(r => { const m = new Image(); m.onload = () => r(m); m.onerror = () => r(null); m.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128" fill="none">' + s + '</svg>'); })));
    const V = verdict(), R = st.duo ? duoResult() : null;
    x.fillStyle = '#16171c'; x.font = '30px "Do Hyeon"'; x.fillText(R ? `${R.sc.label} · 나 ${R.me} / 친구 ${R.fr}` : `블라인드로 골랐더니 ${V.team} · ${V.style}`, 44, 182, W - 88);
    st.plan.s.forEach((s, i) => {
      const y = 200 + i * 156, a = dayPick(i);
      x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.roundRect(28, y, W - 56, 140, 26); x.fill();
      if (imgs[i]) x.drawImage(imgs[i], 58, y + 10, 84, 84);
      x.fillStyle = '#16171c'; x.font = '28px "Do Hyeon"'; x.textAlign = 'center'; x.fillText(SLOTS[i].t, 100, y + 124); x.textAlign = 'left';
      x.font = '42px "Do Hyeon"'; x.fillText((a ? a.name : '자유시간').slice(0, 16), 190, y + 64);
      x.fillStyle = '#4a4c55'; x.font = '26px "Noto Sans KR"';
      x.fillText(`${R ? R.ag[i].how + ' · ' : ''}${s.leaf ? LEAF[s.leaf] + ' · ' : ''}${a ? a.ais.map(k => AI[k]).join('·') + ' 1순위' : '추천 없음'}${a && a.h ? ' · ' + a.h : ''}`, 190, y + 108, W - 260);
    });
    const hoods = [...new Set(stops().map(s => s.h).filter(Boolean))];
    x.fillStyle = '#fff'; x.font = '40px "Do Hyeon"'; x.fillText(hoods.length ? hoods.join(' → ') : '동선 미상', 44, 1060, 540);
    const mi = await new Promise(r => { const m = new Image(); m.onload = () => r(m); m.onerror = () => r(null); m.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(MIC('clap').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="140" height="170" ')); });
    if (mi) x.drawImage(mi, 604, 978, 128, 155);
    x.font = '26px "Noto Sans KR"'; x.fillText(R ? `같은 곳 ${R.sc.same}/${R.sc.both}칸 · 출처: GenRank.com` : `우기기 편들기 ${V.solo}번 · 출처: GenRank.com`, 44, 1104, 540);
    x.font = '20px "Noto Sans KR"'; x.fillText(wkText(), 44, 1140, 540);
    const blob = await new Promise(r => c.toBlob(r, 'image/png')), name = `AI가짜준하루-${gu}${R ? '-궁합' : ''}.png`;
    const dl = window.claude?.use ? await Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(() => r(null), 3000))]) : undefined;
    if (dl) {
      try { await dl.save({ filename: name, data: blob }); $('msg').textContent = '저장했어요!'; }
      catch (e) { $('msg').textContent = e?.code === 'declined' ? '저장을 취소했어요.' : '여기서는 저장이 안 돼요. 카드를 스크린샷으로 찍어 주세요.'; }
      return;
    }
    if (dl === null) { $('msg').textContent = '여기서는 저장이 안 돼요. 카드를 스크린샷으로 찍어 주세요.'; return; }
    const l = document.createElement('a'); l.href = URL.createObjectURL(blob); l.download = name;
    document.body.append(l); l.click(); l.remove();
    $('msg').textContent = '저장했어요. 안 받아졌다면 카드를 스크린샷으로!';
  } catch { $('msg').textContent = '여기서는 저장이 막혀 있어요. 카드를 스크린샷으로 찍어 주세요.'; }
}

function drawClock() {
  $('clock').insertAdjacentHTML('beforeend', Object.keys(AI).map((k, i) => {
    const t = (i / 6) * 2 * Math.PI - Math.PI / 2;
    return `<span class="ai" style="--c:${COL[k]};left:${50 + 50 * Math.cos(t)}%;top:${50 + 50 * Math.sin(t)}%">${esc(AI[k])}</span>`;
  }).join(''));
}

async function boot() {
  for (const r of D.regions) FIGHT[r.s] = fight(r.s);
  ORDER = D.regions.map(r => r.s);
  const wk = Object.values(Object.values(D.data)[0])[0]?.w;
  $('wk').textContent = wkText(); $('cyc').textContent = `측정 주기: ${wkText()}. GenRank.com은 같은 질문을 매주 AI들에게 다시 묻고, 이 앱은 매주 월요일 새 측정이 나왔는지 확인해 데이터를 바꿉니다. 그래서 다음 주에는 후보가 달라질 수 있어요.`;
  $('tiles').innerHTML = D.regions.slice().sort((a, b) => FIGHT[b.s] - FIGHT[a.s]).map(r =>
    `<button class="tile" type="button" data-s="${esc(r.s)}" aria-pressed="false"><b>${esc(r.n)}</b><span>${FIGHT[r.s]}</span><small>${TIER(FIGHT[r.s])}</small></button>`).join('');
  drawClock();
  document.fonts.load('bold 40px "Noto Sans KR"').finally(makeOrbit);
  if (st.r && !D.data[st.r]) st = { scene: 'start', r: null, plan: null, i: 0 };
  if (['day','route','card'].includes(st.scene) && !st.plan?.ch) { st.plan = null; st.scene = st.r ? 'region' : 'start'; }
  { const g = new URLSearchParams(location.search).get('gu');  // gu/<구>/ 페이지에서 들어오면 그 구를 고른 채 시작
    if (g && D.data[g] && st.r !== g) { st = { scene: 'region', r: g, plan: null, i: 0, duo: null }; } }
  { const raw = new URLSearchParams(location.search).get('duo');  // 단톡방 궁합 링크로 들어온 친구
    if (raw != null) {
      const d = HaruDuo.decode(raw);
      if (d && D.data[d.slug]) {
        if (st.duo?.code !== raw) st = { scene: 'start', r: d.slug, plan: duoPlan(d), i: 0, duo: { ...d, code: raw } };
        const old = d.week && d.week !== wkRaw() ? ` 친구는 ${d.week} 주 데이터로 골랐고 지금은 ${wkRaw()} 주라 후보가 조금 다를 수 있어요.` : '';
        host('h-start', 'clap', `친구가 <b>서울 ${esc(guName(d.slug))}</b> 하루를 AI 이름 가리고 골라서 보냈어요! 같은 후보 카드로 골라 보고 <b>AI 취향 궁합</b>을 확인해요.${esc(old)}`);
        lab('b-start', '친구와 궁합 보기');
      } else host('h-start', 'sweat', '궁합 링크가 중간에 잘린 것 같아요. 친구에게 다시 보내 달라고 하거나, 혼자 먼저 시작해 봐요!');
    } }
  if (st.plan && st.r) await hydrate(st.r, st.plan.s.map(s => s.leaf));  // 새로고침해도 카드는 API 응답으로
  go(st.scene);
  REEL = await makeReel();
  if (REEL && st.r) REEL.set(st.r);
}

$('b-start').addEventListener('click', () => { pop(); if (st.duo && st.plan && st.r === st.duo.slug) startDay('b-start'); else go('region'); });
const sndLabel = () => { lab('snd', MUTE ? '소리 끔' : '소리 켬', MUTE ? 'off' : 'on'); $('snd').setAttribute('aria-pressed', MUTE ? 'false' : 'true'); };
sndLabel();
$('snd').addEventListener('click', () => { MUTE = !MUTE; try { localStorage.setItem('haru-mute', MUTE ? '1' : '0'); } catch {} sndLabel(); pop(); });
$('b-spin').addEventListener('click', spin);
const freshPlan = () => { if (st.duo && st.duo.slug !== st.r) st.duo = null; return st.duo ? duoPlan(st.duo) : newPlan(st.r); };
$('b-region-ok').addEventListener('click', () => { if (busy) return; st.plan = freshPlan(); startDay('b-region-ok'); });
$('tiles').addEventListener('click', e => { const t = e.target.closest('.tile'); if (t && !busy) chooseRegion(t.dataset.s); });
$('q').addEventListener('input', e => {
  const v = norm(e.target.value); if (!v || busy) return;
  const r = D.regions.find(r => norm(r.n).startsWith(v) || r.al.some(a => norm(a).startsWith(v)));
  if (r) chooseRegion(r.s);
});
$('d-opts').addEventListener('click', e => { const b = e.target.closest('.opt'); if (b && !b.disabled) choose(+b.dataset.k); });
$('b-luck').addEventListener('click', luck);
$('b-next').addEventListener('click', () => { if (busy || st.plan.ch[st.i] == null) return; if (st.i < SLOTS.length - 1) { st.i++; go('day'); } else go('route'); });
{
  let sx = 0, sy = 0;
  $('s-day').addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  $('s-day').addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (busy || Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx)) return;
    if (dx < 0) { if (!$('b-next').disabled) $('b-next').click(); } else $('back').click();
  }, { passive: true });
}
$('b-card').addEventListener('click', () => go('card'));
$('b-save').addEventListener('click', saveImg);
$('b-copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(cardText()); $('msg').textContent = '복사했어요. 단톡방에 붙여 넣어 보세요!'; }
  catch { $('msg').textContent = '여기서는 복사가 막혀 있어요.'; }
});
$('b-again').addEventListener('click', () => { if (busy) return; st.plan = freshPlan(); startDay('b-again'); });
$('b-other').addEventListener('click', () => { st.r = null; st.plan = null; st.i = 0; st.duo = null; go('region'); });
$('b-duo').addEventListener('click', async () => {
  const url = duoLink(), gu = guName(st.r);
  const text = `AI가 짜준 하루 궁합 테스트! 나는 서울 ${gu} 하루를 AI 이름 가리고 골랐어. 같은 후보로 너도 골라 봐, 우리 AI 취향 궁합 나와.`;
  try { if (navigator.share) { await navigator.share({ title: 'AI가 짜준 하루 궁합', text, url }); $('msg').textContent = '보냈어요! 친구가 다 고르면 궁합이 나와요.'; return; } }
  catch (e) { if (e?.name === 'AbortError') { $('msg').textContent = '보내기를 취소했어요.'; return; } }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); $('msg').textContent = '궁합 링크를 복사했어요. 단톡방에 붙여 넣어 보세요!'; }
  catch { $('msg').textContent = `이 링크를 단톡방에 보내 주세요: ${url}`; }
});
$('back').addEventListener('click', () => {
  if (busy) return;
  if (st.scene === 'day' && st.i > 0) { st.i--; go('day'); return; }
  const k = SCENES.indexOf(st.scene);
  if (k > 0) { if (SCENES[k - 1] === 'day') st.i = SLOTS.length - 1; go(SCENES[k - 1]); }
});

/* 데이터 불러오기·느린 응답·오류·빈 결과 처리는 js/load.js */
HaruLoad.start({
  onStart: () => { $('b-start').disabled = true; lab('b-start', 'AI들 부르는 중…'); },
  onProgress: n => lab('b-start', `AI들 부르는 중… ${Math.round(n / 1024)}KB`),
  onReady: d => { D = d; $('b-start').disabled = false; lab('b-start', '회의 시작하기'); boot(); },
  onFail: kind => lab('b-start', kind === 'empty' ? '데이터가 비어 있어요' : '데이터를 못 불러왔어요')
});
}
