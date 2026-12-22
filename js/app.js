/* 화면: API 응답으로 방 채우기, 물건 창과 유통기한, 시간 막대, 장바구니와 달력, 목록 */
import { ITEMS, LANGS } from './items.js';
import { path, endpoint, call, winners, quote, firsts, shelf, odds, ADVICE, nextCheck } from './api.js';
import { LANG, createRoom } from './room.js';
const $ = s => document.querySelector(s), byId = Object.fromEntries(ITEMS.map(i => [i.id, i]));
const url = new URL(location.href), W = { ko: {}, en: {}, ja: {} }, answers = new Map();   // W[나라][물건] = 주마다 1위
let extra = { ask: {}, kor: {}, tr: {} }, lang = LANGS.includes(url.searchParams.get('l')) ? url.searchParams.get('l') : 'ko', wk = null, sel = null, room = null, talk = 0, friend = [];
/* 장바구니: 담은 날의 1위를 함께 적어 두고, 다시 열면 바뀌었는지 비교한다 */
let cart = []; try { cart = JSON.parse(localStorage.getItem('cart') || '[]').filter(c => byId[c.id]); } catch { /* 저장소를 못 쓰면 빈 장바구니 */ }
const keep = () => { try { localStorage.setItem('cart', JSON.stringify(cart)); } catch { /* 저장 못 해도 계속 */ } }, inCart = id => cart.find(c => c.id === id);

/* ---------- 계산 ---------- */
const weeks = (l = lang) => [...new Set(Object.values(W[l]).flatMap(t => t.map(x => x.week)))].sort();
const at = (id, l = lang, w = l === lang ? wk : null) => { const t = W[l][id]; if (!t?.length) return null; if (!w) return t.at(-1); return [...t].reverse().find(x => x.week <= w) || t[0]; };
const prevOf = (id, w) => { const t = W[lang][id] || [], i = t.findIndex(x => x.week === w); return i > 0 ? t[i - 1] : null; };
const changed = w => ITEMS.filter(({ id }) => { const p = prevOf(id, w), n = at(id, lang, w); return p && n?.week === w && p.id !== n.id; });
const md = s => { const [, m, d] = s.split('-'); return `${+m}월 ${+d}일`; };
const kor = n => extra.kor[n] || n;
const jong = w => { const c = w.replace(/\(.*?\)/g, '').trim().at(-1).charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 ? c % 28 > 0 : /[lmnr0136-8]$/i.test(w); };
const josa = (w, a, b) => w + (jong(w) ? a : b), ro = w => { const c = w.replace(/\(.*?\)/g, '').trim().at(-1).charCodeAt(0) - 0xac00, j = c >= 0 && c < 11172 ? c % 28 : 0; return w + (j && j !== 8 ? '으로' : '로'); }, label = i => i.name.replace(/\(.*/, '');
const exp = (id, w = wk) => lang === 'ko' && W.ko[id] ? shelf(W.ko[id], w) : null, now = id => shelf(W.ko[id] || [], null);
const stat = () => odds(Object.values(W.ko)), list = a => a.length > 3 ? `${a.slice(0, 3).join(', ')} 외 ${a.length - 3}개` : a.join(', ');

/* ---------- 방 주인의 말 ---------- */
function lines() {
  const T = W[lang], ws = weeks(), out = [], last = wk === ws.at(-1), ch = wk ? changed(wk) : [];
  if (last && lang === 'ko') {
    const moved = cart.filter(c => at(c.id, 'ko', null) && at(c.id, 'ko', null).id !== c.eid), same = cart.filter(c => now(c.id) && at(c.id, 'ko', null).id === c.eid);
    if (moved.length) { const c = moved[talk % moved.length]; out.push(`담아 둔 ${label(byId[c.id])}, AI 1위가 바뀌었어요! ${kor(c.name)} 말고 이제 ${kor(at(c.id, 'ko', null).name)}.`); }
    if (same.length) { const c = same[talk % same.length]; out.push(`담아 둔 ${josa(label(byId[c.id]), '은', '는')} 아직 그대로예요. ${now(c.id).age}주째 ${kor(c.name)}.`); }
  }
  if (last || !wk) out.push(lang === 'ko' ? '저는 AI 1위만 사는 랭커예요. 파리 꼬인 건 곧 바뀔 추천이에요. 살 물건을 눌러 보세요.' : `여긴 ${LANG[lang].n} AI가 시킨 대로 산 방이에요. 한국 방이랑 뭐가 다른지 눌러 보세요.`);
  if (ch.length) { const i = ch[talk % ch.length], p = prevOf(i.id, wk), n = at(i.id); out.push(`${last ? '이번 주에' : '이 주에'} ${josa(label(i), '을', '를')} 바꿨어요. ${kor(p.name)} 말고 이제 ${kor(n.name)}! AI 1위가 바뀌었거든요.`); }
  else if (wk && ws.length > 1 && !last) out.push(wk === ws[0] ? '여기가 기록의 시작이에요. 막대를 오른쪽으로 밀면 제가 뭘 갈아치웠는지 보여요.' : '이 주엔 하나도 안 바꿨어요. AI 마음이 그대로였거든요.');
  if (last && ws.length > 3) {
    const o = stat(); if (o.fresh[0] > 9) out.push(`막 1위가 된 추천은 ${o.freshPct}%가 다음 주에 바뀌었어요. 3주 이상 버틴 추천은 ${o.oldPct}%만요.`);
    const kinds = ITEMS.filter(i => T[i.id]).map(i => ({ i, n: new Set(T[i.id].map(x => x.id)).size, len: T[i.id].length })), f = kinds.reduce((a, b) => b.n > a.n ? b : a), s = kinds.filter(x => x.n === 1 && x.len === ws.length);
    if (f.n > 2) out.push(`${josa(label(f.i), '은', '는')} ${f.len}주 동안 ${f.n}가지나 썼어요. AI 1위가 자꾸 바뀌어서요.`);
    if (s.length) { const x = s[talk % s.length]; out.push(`${josa(label(x.i), '은', '는')} ${x.len}주 내내 ${kor(at(x.i.id).name)}. AI 마음이 한 번도 안 변했어요.`); }
  }
  if (lang !== 'ko') { const d = ITEMS.filter(({ id }) => at(id) && at(id, 'ko', null)); if (d.length) { const i = d[(talk * 5) % d.length]; out.push(`${josa(label(i), '은', '는')} 한국 방에선 ${kor(at(i.id, 'ko', null).name)}, 여기선 ${kor(at(i.id).name)}.`); } }
  return out;
}
let tick; const speak = reset => { if (reset) talk = 0; clearTimeout(tick); tick = setTimeout(next, 7000); const l = lines(); $('#say').textContent = l[talk % l.length] || ''; };
function next() { if (!sel && !document.hidden && wk) talk++; speak(); }

/* ---------- 불러오기: 분야마다 GenRank API history 응답 하나 ---------- */
const WHY = { timeout: '응답이 너무 늦어요.', network: '인터넷 연결이 끊긴 것 같아요.', missing: '자료를 찾지 못했어요.', broken: '받은 자료가 깨져 있어요.', http: 'GenRank 응답에 문제가 있어요.' };
const state = (msg, retry) => { $('#state').hidden = !msg; $('#state span').textContent = msg || ''; $('#retry').hidden = !retry; };
async function load(l) {
  const need = ITEMS.filter(i => !W[l][i.id]); if (!need.length) return; let why = '', done = 0;
  if (l === lang) state('방을 꾸미는 중이에요'); const slow = setTimeout(() => l === lang && state('조금 느리네요. 물건을 나르는 중이에요'), 5000);
  await Promise.all(need.map(async i => { try { const t = winners(await call(path.history(i.key), l)); if (!t.length) return; W[l][i.id] = t; if (l === lang && room) { if (!wk) wk = null; room.put(i.id, at(i.id).name, t.at(-1).name, done++ * .03); } } catch (e) { why = e.kind || 'network'; } }));
  clearTimeout(slow); if (l !== lang) return;
  const lost = ITEMS.filter(i => !W[l][i.id]).length; state(lost ? `${lost === ITEMS.length ? '방을 채우지 못했어요' : `물건 ${lost}개를 못 가져왔어요`}. ${WHY[why] || '아직 측정 기록이 없어요.'}` : '', lost);
}
async function show(l, keep) {
  lang = l; wk = null; room?.theme(l); document.documentElement.style.setProperty('--bg', LANG[l].bg); document.querySelectorAll('#lang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === l));
  ITEMS.forEach((i, n) => { room?.drop(i.id); const x = at(i.id); if (x) room?.put(i.id, x.name, x.name, n * .035); });
  await load(l); if (lang !== l) return; wk = weeks().at(-1) || null; const r = $('#week'); r.max = Math.max(0, weeks().length - 1); r.value = r.max; paint(true); if (sel) fill();
}
function paint(reset) {
  const ws = weeks(), i = ws.indexOf(wk), multi = ws.length > 1; $('#week').hidden = !multi;
  $('#wk').textContent = !wk ? '' : multi ? `${md(wk)} 주${i === ws.length - 1 ? ' (지금)' : ''}` : `${md(wk)} 주의 방`; $('#week').setAttribute('aria-valuetext', $('#wk').textContent);
  const c = wk ? changed(wk).length : 0; $('#news').textContent = !wk ? '' : !multi ? `${LANG[lang].n}판은 이때 한 번 측정했어요` : i === 0 ? '기록 시작' : c ? `파리 꼬인 추천 ${c}개` : '바뀐 추천 없음';
  for (const { id, name } of ITEMS) { const n = at(id); if (n && room) { const e = exp(id); room.el[id].setAttribute('aria-label', `${name}: ${n.name}${e ? `. ${ADVICE[e.level]}` : ''}`); room.el[id].classList.toggle('new', !!e && e.level === 'new'); } }
  room?.flies(new Set(ITEMS.filter(i => at(i.id) && exp(i.id)?.level === 'new').map(i => i.id)));
  $('#me').textContent = cart.length ? `장바구니 ${cart.length}` : '내일 뭐 사세요?'; speak(reset);
  const u = new URL(location.href); u.search = ''; if (lang !== 'ko') u.searchParams.set('l', lang); if (sel) u.searchParams.set('o', sel); history.replaceState(null, '', u);
}
function setWeek(w) {
  const old = Object.fromEntries(ITEMS.map(({ id }) => [id, at(id)?.id])); wk = w; let n = 0;
  for (const { id } of ITEMS) { const x = at(id); if (x && x.id !== old[id]) room?.put(id, x.name, W[lang][id].at(-1).name, n++ * .04); }
  paint(true); if (sel) fill();
}

/* ---------- 물건 창 ---------- */
const EDITION = { ko: 'ko-kr', en: 'en-us', ja: 'ja-jp' }, page = (key, l) => `https://www.genrank.com/${EDITION[l]}/c/${key}`;
function run(id) {
  const t = (W[lang][id] || []).filter(x => x.week <= wk), n = t.at(-1); if (!n) return ''; if (W[lang][id].length === 1) return `${md(n.week)} 주 측정에서 AI 1위예요.`;
  let s = 0; while (s < t.length && t[t.length - 1 - s].id === n.id) s++; const p = t[t.length - 1 - s], kinds = new Set(t.map(x => x.id)).size;
  return (!p ? s === 1 ? '첫 기록이에요.' : `기록이 시작된 뒤 ${s}주 내내 1위예요.` : s === 1 ? `이 주에 새로 바꿨어요. 바로 전에는 ${kor(p.name)}.` : `${s}주째 1위예요. 그 전에는 ${kor(p.name)}.`) + (kinds > 3 ? ` ${t.length}주 동안 1위가 ${kinds}가지나 나왔어요.` : '');
}
async function fill() {
  const i = byId[sel], n = at(sel), l = lang, id = sel; if (!n) return close();
  $('#s-cat').textContent = `${LANG[l].n} AI가 고른 ${i.name}`; $('#s-name').textContent = n.name; const k = extra.kor[n.name]; $('#s-ko').textContent = k || ''; $('#s-ko').hidden = !k; $('#s-run').textContent = run(sel);
  $('#s-other').replaceChildren(...LANGS.filter(x => x !== l).map(x => { const b = document.createElement('button'), t = document.createElement('i'), o = at(id, x, null); b.type = 'button'; t.textContent = `${LANG[x].n} 방`; b.append(t, o ? kor(o.name) : '보러 가기'); b.onclick = () => show(x); return b; }));
  const e = exp(sel), t = W[l][sel], past = e && wk !== t.at(-1).week; $('#s-exp').hidden = !e; $('#s-mine').hidden = !e || past; $('#s-cal').hidden = !e || past || e.level === 'ok';
  if (e) {
    const nx = past && t[t.findIndex(x => x.week === n.week) + 1], o = stat(); $('#s-exp').dataset.v = e.level; $('#s-avg').textContent = e.avgText; $('#s-do').textContent = (past ? '그때라면, ' : '') + ADVICE[e.level];
    $('#s-why').textContent = past ? (nx.id === n.id ? '실제로 그다음 주에도 그대로였어요.' : `실제로 그다음 주에 ${ro(kor(nx.name))} 바뀌었어요.`) : e.level === 'new' ? `막 1위가 된 추천은 ${o.freshPct}%가 다음 주에 바뀌었어요.` : e.level === 'ok' ? `3주 이상 버틴 추천은 ${o.oldPct}%만 다음 주에 바뀌었어요.` : e.age < 3 ? '아직 2주째라 조금 더 지켜볼 때예요.' : '자주 바뀌는 분야라 5주는 버텨야 안심이에요.';
    if (!past) $('#s-cal').textContent = `${day(nextCheck(t.at(-1).week))} 알림을 달력에 넣기`;
  }
  mark(); const a = $('#s-src'); a.href = page(i.key, l); a.textContent = `출처: GenRank.com ${label(i)} 순위`;
  const box = $('#s-q'), slug = extra.ask[i.key]?.[l], latest = n.id === W[l][id].at(-1).id; box.hidden = !(slug && latest); if (box.hidden) return;
  const p = path.results(slug), key = p + l; $('#s-ask').textContent = ''; $('#s-say').textContent = 'AI가 한 말을 가져오는 중이에요'; $('#s-org').hidden = true; $('#s-ai').textContent = ''; $('#s-again').hidden = true;
  let r; try { r = answers.get(key) || await call(p, l); answers.set(key, r); } catch (e) { if (sel === id && lang === l) { $('#s-say').textContent = `AI가 한 말을 못 가져왔어요. ${WHY[e.kind] || ''}`; $('#s-again').hidden = false; fit(); } return; }
  if (sel !== id || lang !== l) return; const q = quote(r, n, l); if (!q) { box.hidden = true; return fit(); }
  const tr = l !== 'ko' && extra.tr[`${i.key}.${l}`]?.[q.say.slice(0, 20)], f = firsts(r, n);
  $('#s-ask').textContent = `“${q.ask}”라고 물었더니`; $('#s-say').textContent = tr || q.say; $('#s-org').textContent = tr ? q.say : ''; $('#s-org').hidden = !tr;
  $('#s-ai').textContent = `${q.ai}의 실제 답변${tr ? ' (위는 요약 번역)' : ''}${f.length > 1 ? ` · ${f.join(', ')}도 이 질문에서 1위로 꼽음`.replace(`${q.ai}, `, '').replace(`, ${q.ai}도`, '도') : ''}`; $('#s-ai').title = endpoint(p, l); fit();
}
const mark = () => { const on = !!inCart(sel); $('#s-mine').setAttribute('aria-pressed', on); $('#s-mine').textContent = on ? '담았어요 (빼기)' : '장바구니에 담기'; };
function fit() { const wide = innerWidth > 860, h = $('#head').getBoundingClientRect(); room?.layout({ wide, top: wide ? 30 : Math.round(h.bottom) + 4, bottom: wide ? 30 : $('#dock').offsetHeight + 22, left: wide ? 440 : 0, sheet: $('#sheet').offsetHeight }); }
function open(id) { if (!at(id)) return; sel = id; $('#sheet').inert = false; $('#sheet').classList.add('on'); document.body.classList.add('open'); room?.focus(id); fill(); fit(); paint(); $('#sheet').scrollTop = 0; $('#s-close').focus({ preventScroll: true }); load(lang === 'ko' ? 'en' : 'ko').then(() => load('ja')).then(() => sel === id && fill()); }
function close() { if (!sel) return; const id = sel; sel = null; $('#sheet').inert = true; $('#sheet').classList.remove('on'); document.body.classList.remove('open'); room?.focus(null); fit(); paint(); room?.el[id].focus({ preventScroll: true }); }
$('#s-close').onclick = close; $('#s-again').onclick = () => fill(); addEventListener('keydown', e => e.key === 'Escape' && !document.querySelector('dialog[open]') && close());
const toggle = id => { const n = at(id, 'ko', null); if (!n) return; if (inCart(id)) cart = cart.filter(c => c.id !== id); else cart.push({ id, eid: n.id, name: n.name, week: n.week }); keep(); };
$('#s-mine').onclick = () => { toggle(sel); mark(); paint(true); if (inCart(sel)) toast('담았어요. 다음에 열면 바뀌었는지 알려 드려요'); };
$('#s-cal').onclick = () => remind([sel]);
document.querySelectorAll('#lang button').forEach(b => b.onclick = () => b.dataset.l !== lang && show(b.dataset.l));
$('#week').oninput = e => setWeek(weeks()[+e.target.value]); $('#retry').onclick = () => show(lang, true); $('#say').onclick = () => { talk++; speak(); };
addEventListener('resize', fit);

/* ---------- 장바구니: 내일 살 물건의 유통기한, 달력, 보내기 ---------- */
let st; const toast = t => { (document.querySelector('dialog[open]') || document.body).append($('#toast')); $('#toast').textContent = t; $('#toast').classList.add('on'); clearTimeout(st); st = setTimeout(() => $('#toast').classList.remove('on'), 2800); };
const day = d => `${d.getMonth() + 1}월 ${d.getDate()}일`, link = ids => `${location.origin}${location.pathname}?cart=${ids.join(',')}`, latest = () => Object.values(W.ko).map(t => t.at(-1).week).sort().at(-1);
const save = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); };
const event = ids => { const s = nextCheck(latest()), z = d => d.toISOString().replace(/[-:]|\.\d+/g, ''), e = new Date(+s + 18e5); return { s, from: z(s), to: z(e), title: `${list(ids.map(i => label(byId[i])))} 사기 전에 AI 추천 유통기한 확인`, url: link(ids) }; };
/* 휴대폰·컴퓨터 달력이 여는 .ics 파일. 저녁 8시(한국), 새 측정이 들어온 뒤 */
function remind(ids) {
  const e = event(ids), esc = s => s.replace(/[\\;,]/g, '\\$&'), fold = s => { let o = '', n = 0; for (const c of s) { const b = c.charCodeAt(0) > 127 ? 3 : 1; if (n + b > 73) { o += '\r\n '; n = 1; } o += c; n += b; } return o; };
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ranker-room//KO', 'BEGIN:VEVENT', `UID:${ids.join('-')}-${e.from}@ai-haru`, `DTSTAMP:${e.from}`, `DTSTART:${e.from}`, `DTEND:${e.to}`, `SUMMARY:${esc(e.title)}`, `DESCRIPTION:${esc('새 측정에서 AI 1위가 그대로인지 보세요. ' + e.url + ' 출처: GenRank.com')}`, `URL:${e.url}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', 'DESCRIPTION:AI 추천 유통기한 확인', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].map(fold).join('\r\n');
  for (const id of ids) if (!inCart(id)) toggle(id); mark(); paint(true); save(new Blob([ics], { type: 'text/calendar;charset=utf-8' }), '랭커의방_알림.ics'); toast(`${day(e.s)} 알림 파일을 받았어요. 열면 달력에 들어가요`);
}
const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text) x.textContent = text; return x; };
function drawCart() {
  const ids = friend.length ? friend : cart.map(c => c.id); $('#c-h').textContent = friend.length ? '친구가 보낸 장바구니' : '내일 뭐 사세요?'; $('#c-p').textContent = friend.length ? '친구가 사려는 물건의 AI 추천 유통기한이에요.' : 'AI가 추천한 물건, 결제하기 전에 유통기한부터 봐요.';
  $('#c-pick').hidden = !!friend.length; $('#c-pick').replaceChildren(...ITEMS.filter(i => now(i.id)).map(i => { const b = el('button', '', label(i)); b.type = 'button'; b.dataset.id = i.id; b.setAttribute('aria-pressed', !!inCart(i.id)); b.onclick = () => { toggle(i.id); drawCart(); paint(true); $(`#c-pick [data-id="${i.id}"]`).focus(); }; return b; }));
  $('#c-list').replaceChildren(...ids.filter(now).map(id => {
    const e = now(id), n = at(id, 'ko', null), c = !friend.length && inCart(id), li = el('li'), b = el('button'); li.dataset.v = e.level; b.type = 'button'; b.append(el('i', '', `${label(byId[id])} · 평균 ${e.avgText}`), el('b', '', kor(n.name)), el('span', '', ADVICE[e.level])); if (c && c.eid !== n.id) b.append(el('em', '', `담은 뒤에 바뀌었어요. 그때는 ${kor(c.name)}`));
    b.onclick = async () => { $('#cart').close(); if (lang !== 'ko') await show('ko'); else if (wk !== weeks().at(-1)) { $('#week').value = $('#week').max; setWeek(weeks().at(-1)); } open(id); }; li.append(b); return li;
  }));
  const wait = ids.filter(i => now(i) && now(i).level !== 'ok'), has = ids.length > 0; $('#c-sum').hidden = !has; $('#c-sum').textContent = wait.length ? `${ids.length}개 가운데 ${wait.length}개는 ${day(nextCheck(latest()))} 새 측정을 보고 정해요.` : '전부 오래 버틴 추천이에요. 지금 정해도 돼요.';
  $('#c-cal').hidden = !has; $('#c-g').hidden = !has; $('#c-send').hidden = !has; $('#c-cal').textContent = friend.length ? '나도 담고 달력에 넣기' : '새 측정 날을 달력에 넣기';
  if (has) { const e = event(ids); $('#c-g').href = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(e.title)}&dates=${e.from}/${e.to}&details=${encodeURIComponent('새 측정에서 AI 1위가 그대로인지 보세요.\n' + e.url + '\n출처: GenRank.com')}`; }
  return ids;
}
async function openCart() { close(); if (!Object.keys(W.ko).length) await load('ko'); if (!latest()) return toast('AI 추천 기록을 못 가져왔어요. 잠시 뒤에 다시 눌러 주세요'); drawCart(); $('#cart').showModal(); }
$('#me').onclick = () => { friend = []; openCart(); };
$('#c-cal').onclick = () => { const ids = drawCart(); friend = []; remind(ids); drawCart(); };
/* 영수증 그림을 만들어 친구에게 보낸다 */
async function receipt(ids) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), F = (w, s) => { x.font = `${w} ${s}px "Pretendard Variable",Pretendard,sans-serif`; }, H = 470 + ids.length * 176; c.width = 1080; c.height = Math.max(1080, H + 120); x.fillStyle = LANG.ko.bg; x.fillRect(0, 0, 1080, c.height);
  x.fillStyle = '#fffaf0'; x.beginPath(); x.moveTo(90, 70); x.lineTo(990, 70); const b = c.height - 80; x.lineTo(990, b); for (let i = 0; i < 20; i++) { x.lineTo(990 - i * 45 - 22.5, b + 26); x.lineTo(990 - (i + 1) * 45, b); } x.fill(); x.fillStyle = '#17181c'; F(900, 74); x.fillText('AI 추천 유통기한', 150, 190); F(600, 32); x.fillText(`${md(latest())} 주 측정 · 랭커의 방`, 150, 246); x.fillRect(150, 284, 780, 5);
  ids.forEach((id, i) => { const y = 366 + i * 176, e = now(id); let n = kor(at(id, 'ko', null).name); F(850, 46); while (x.measureText(n).width > 540) n = n.slice(0, -2) + '…'; x.fillText(n, 150, y); F(600, 30); x.fillText(`${label(byId[id])} · ${ADVICE[e.level]}`, 150, y + 48); x.textAlign = 'right'; F(900, 52); x.fillText(e.avgText, 930, y + 4); x.textAlign = 'left'; });
  F(600, 28); x.fillText('숫자는 그 분야 AI 1위가 버틴 평균 기간', 150, c.height - 170); x.fillText('출처: GenRank.com', 150, c.height - 126); return new Promise(r => c.toBlob(r, 'image/png'));
}
$('#c-send').onclick = async () => {
  const ids = drawCart(), text = `내일 살 건데, AI 추천 유통기한 좀 봐 줘: ${list(ids.map(i => label(byId[i])))}`, blob = await receipt(ids.slice(0, 8)), file = new File([blob], 'receipt.png', { type: 'image/png' });
  try { if (navigator.share) return await navigator.share({ text, url: link(ids), ...(navigator.canShare?.({ files: [file] }) ? { files: [file] } : {}) }); save(blob, 'AI추천_유통기한.png'); await navigator.clipboard.writeText(`${text} ${link(ids)}`); toast('영수증 그림을 저장하고 링크를 복사했어요'); } catch (e) { if (e.name !== 'AbortError') toast('보내지 못했어요. 다시 눌러 주세요'); }
};
$('#b-list').onclick = () => $('#list').showModal();
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => (e.target === d || e.target.closest('[data-close]')) && d.close()));

/* ---------- 시작 ---------- */
(async () => {
  const got = (url.searchParams.get('cart') || '').split(',').filter((x, i, a) => byId[x] && a.indexOf(x) === i), o = url.searchParams.get('o'); if (got.length) { lang = 'ko'; if (!got.every(inCart)) friend = got; }
  try { room = createRoom($('#cv'), $('#pins'), id => id ? open(id) : close()); } catch { document.body.classList.add('flat'); $('#list').showModal(); }
  const ex = fetch('room.json').then(r => r.ok ? r.json() : null).then(d => { if (d) extra = d; }).catch(() => {});
  await Promise.race([document.fonts.load('800 40px "Pretendard Variable"', '가A'), new Promise(r => setTimeout(r, 1800))]).catch(() => {});
  fit(); room?.theme(lang); room?.start(); document.body.classList.add('ready'); await show(lang, true); await ex; paint(true); fit(); if (got.length) openCart(); else if (o && byId[o]) open(o);
})();
