/* 화면: API 응답으로 방 채우기, 물건 창, 시간 막대, 나와 비교하기, 목록 */
import { ITEMS, LANGS } from './items.js';
import { path, endpoint, call, winners, quote, firsts } from './api.js';
import { LANG, createRoom } from './room.js';
const $ = s => document.querySelector(s), byId = Object.fromEntries(ITEMS.map(i => [i.id, i]));
const url = new URL(location.href), W = { ko: {}, en: {}, ja: {} }, answers = new Map();   // W[나라][물건] = 주마다 1위
let extra = { ask: {}, kor: {}, tr: {} }, lang = LANGS.includes(url.searchParams.get('l')) ? url.searchParams.get('l') : 'ko', wk = null, sel = null, room = null, talk = 0, from = null;
const store = { get() { try { return JSON.parse(localStorage.getItem('mine') || '[]'); } catch { return []; } }, set(v) { try { localStorage.setItem('mine', JSON.stringify(v)); } catch { /* 저장 못 해도 계속 */ } } };
const mine = new Set(store.get());

/* ---------- 계산 ---------- */
const weeks = (l = lang) => [...new Set(Object.values(W[l]).flatMap(t => t.map(x => x.week)))].sort();
const at = (id, l = lang, w = l === lang ? wk : null) => { const t = W[l][id]; if (!t?.length) return null; if (!w) return t.at(-1); return [...t].reverse().find(x => x.week <= w) || t[0]; };
const prevOf = (id, w) => { const t = W[lang][id] || [], i = t.findIndex(x => x.week === w); return i > 0 ? t[i - 1] : null; };
const changed = w => ITEMS.filter(({ id }) => { const p = prevOf(id, w), n = at(id, lang, w); return p && n?.week === w && p.id !== n.id; });
const md = s => { const [, m, d] = s.split('-'); return `${+m}월 ${+d}일`; };
const kor = n => extra.kor[n] || n;
const jong = w => { const c = w.replace(/\(.*?\)/g, '').trim().at(-1).charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 ? c % 28 > 0 : /[lmnr0136-8]$/i.test(w); };
const josa = (w, a, b) => w + (jong(w) ? a : b), label = i => i.name.replace(/\(.*/, '');
const mineIds = () => ITEMS.filter(({ id }) => { const n = at(id); return n && mine.has(`${lang}|${id}|${n.id}`); }).map(i => i.id);
const shown = () => ITEMS.filter(({ id }) => at(id)).length, pct = n => Math.round(100 * n / (shown() || 1));

/* ---------- 방 주인의 말 ---------- */
function lines() {
  const T = W[lang], ws = weeks(), out = [], last = wk === ws.at(-1), ch = wk ? changed(wk) : [];
  if (from !== null) out.push(`친구는 저랑 ${from}% 같대요. 당신은요? 가진 물건을 눌러 “나도 이거”를 골라 보세요.`);
  if (last || !wk) out.push(lang === 'ko' ? '어서 오세요. 이 방 물건은 전부 AI가 1위라고 한 거예요. 아무거나 눌러 보세요.' : `여긴 ${LANG[lang].n} AI가 시킨 대로 산 방이에요. 한국 방이랑 뭐가 다른지 눌러 보세요.`);
  if (ch.length) { const i = ch[talk % ch.length], p = prevOf(i.id, wk), n = at(i.id); out.push(`${last ? '이번 주에' : '이 주에'} ${josa(label(i), '을', '를')} 바꿨어요. ${kor(p.name)} 말고 이제 ${kor(n.name)}! AI 1위가 바뀌었거든요.`); }
  else if (wk && ws.length > 1 && !last) out.push(wk === ws[0] ? '여기가 기록의 시작이에요. 막대를 오른쪽으로 밀면 제가 뭘 갈아치웠는지 보여요.' : '이 주엔 하나도 안 바꿨어요. AI 마음이 그대로였거든요.');
  if (last && ws.length > 3) {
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
  lang = l; wk = null; from = keep ? from : null; room?.theme(l); document.documentElement.style.setProperty('--bg', LANG[l].bg); document.querySelectorAll('#lang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === l));
  ITEMS.forEach((i, n) => { room?.drop(i.id); const x = at(i.id); if (x) room?.put(i.id, x.name, x.name, n * .035); });
  await load(l); if (lang !== l) return; wk = weeks().at(-1) || null; const r = $('#week'); r.max = Math.max(0, weeks().length - 1); r.value = r.max; paint(true); if (sel) fill();
}
function paint(reset) {
  const ws = weeks(), i = ws.indexOf(wk), multi = ws.length > 1; $('#week').hidden = !multi;
  $('#wk').textContent = !wk ? '' : multi ? `${md(wk)} 주${i === ws.length - 1 ? ' (지금)' : ''}` : `${md(wk)} 주의 방`; $('#week').setAttribute('aria-valuetext', $('#wk').textContent);
  const c = wk ? changed(wk).length : 0; $('#news').textContent = !wk ? '' : !multi ? `${LANG[lang].n}판은 이때 한 번 측정했어요` : i === 0 ? '기록 시작' : c ? `물건 ${c}개를 갈아치웠어요` : '바꾼 물건 없음';
  for (const { id, name } of ITEMS) { const n = at(id); if (n && room) room.el[id].setAttribute('aria-label', `${name}: ${n.name}`); }
  const n = mineIds().length; $('#me').textContent = n ? `나와 ${pct(n)}% 일치` : '나와 비교하기'; speak(reset);
  const u = new URL(location.href); u.search = ''; if (lang !== 'ko') u.searchParams.set('l', lang); if (sel) u.searchParams.set('o', sel); history.replaceState(null, '', u);
}
function setWeek(w) {
  const old = Object.fromEntries(ITEMS.map(({ id }) => [id, at(id)?.id])); wk = w; let n = 0; const c = new Set(changed(w).map(i => i.id));
  for (const { id } of ITEMS) { const x = at(id); room?.el[id].classList.toggle('new', c.has(id)); if (x && x.id !== old[id]) room?.put(id, x.name, W[lang][id].at(-1).name, n++ * .04); }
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
  mark(); const a = $('#s-src'); a.href = page(i.key, l); a.textContent = `출처: GenRank.com ${label(i)} 순위`;
  const box = $('#s-q'), slug = extra.ask[i.key]?.[l], latest = n.id === W[l][id].at(-1).id; box.hidden = !(slug && latest); if (box.hidden) return;
  const p = path.results(slug), key = p + l; $('#s-ask').textContent = ''; $('#s-say').textContent = 'AI가 한 말을 가져오는 중이에요'; $('#s-org').hidden = true; $('#s-ai').textContent = ''; $('#s-again').hidden = true;
  let r; try { r = answers.get(key) || await call(p, l); answers.set(key, r); } catch (e) { if (sel === id && lang === l) { $('#s-say').textContent = `AI가 한 말을 못 가져왔어요. ${WHY[e.kind] || ''}`; $('#s-again').hidden = false; fit(); } return; }
  if (sel !== id || lang !== l) return; const q = quote(r, n, l); if (!q) { box.hidden = true; return fit(); }
  const tr = l !== 'ko' && extra.tr[`${i.key}.${l}`]?.[q.say.slice(0, 20)], f = firsts(r, n);
  $('#s-ask').textContent = `“${q.ask}”라고 물었더니`; $('#s-say').textContent = tr || q.say; $('#s-org').textContent = tr ? q.say : ''; $('#s-org').hidden = !tr;
  $('#s-ai').textContent = `${q.ai}의 실제 답변${tr ? ' (위는 요약 번역)' : ''}${f.length > 1 ? ` · ${f.join(', ')}도 이 질문에서 1위로 꼽음`.replace(`${q.ai}, `, '').replace(`, ${q.ai}도`, '도') : ''}`; $('#s-ai').title = endpoint(p, l); fit();
}
const mark = () => { const on = mineIds().includes(sel); $('#s-mine').setAttribute('aria-pressed', on); $('#s-mine').textContent = on ? '나도 이거! (취소)' : '나도 이거'; };
function fit() { const wide = innerWidth > 860, h = $('#head').getBoundingClientRect(); room?.layout({ wide, top: wide ? 30 : Math.round(h.bottom) + 4, bottom: wide ? 30 : $('#dock').offsetHeight + 22, left: wide ? 440 : 0, sheet: $('#sheet').offsetHeight }); }
function open(id) { if (!at(id)) return; sel = id; $('#sheet').inert = false; $('#sheet').classList.add('on'); document.body.classList.add('open'); room?.focus(id); fill(); fit(); paint(); $('#sheet').scrollTop = 0; $('#s-close').focus({ preventScroll: true }); load(lang === 'ko' ? 'en' : 'ko').then(() => load('ja')).then(() => sel === id && fill()); }
function close() { if (!sel) return; const id = sel; sel = null; $('#sheet').inert = true; $('#sheet').classList.remove('on'); document.body.classList.remove('open'); room?.focus(null); fit(); paint(); room?.el[id].focus({ preventScroll: true }); }
$('#s-close').onclick = close; $('#s-again').onclick = () => fill(); addEventListener('keydown', e => e.key === 'Escape' && !document.querySelector('dialog[open]') && close());
$('#s-mine').onclick = () => { const k = `${lang}|${sel}|${at(sel).id}`; mine.has(k) ? mine.delete(k) : mine.add(k); store.set([...mine]); mark(); paint(); };
document.querySelectorAll('#lang button').forEach(b => b.onclick = () => b.dataset.l !== lang && show(b.dataset.l));
$('#week').oninput = e => setWeek(weeks()[+e.target.value]); $('#retry').onclick = () => show(lang, true); $('#say').onclick = () => { talk++; speak(); };
addEventListener('resize', fit);

/* ---------- 나와 비교하기 ---------- */
let card = null, st; const toast = t => { $('#toast').textContent = t; $('#toast').classList.add('on'); clearTimeout(st); st = setTimeout(() => $('#toast').classList.remove('on'), 2800); };
const link = () => `${location.origin}${location.pathname}?${lang !== 'ko' ? `l=${lang}&` : ''}me=${pct(mineIds().length)}`;
$('#me').onclick = async () => {
  const ids = mineIds(); if (!ids.length) { if (sel) return toast('“나도 이거”를 누르면 비교가 시작돼요'); return toast('가진 물건을 누르고 “나도 이거”를 골라 보세요'); }
  close(); const p = pct(ids.length), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 1080; c.height = 1350; x.fillStyle = LANG[lang].bg; x.fillRect(0, 0, 1080, 1350);
  if (room) { const im = room.snapshot(), h = 960, w = im.width * h / im.height; x.drawImage(im, 540 - w / 2, 262, w, h); }
  const F = (w, s) => `${w} ${s}px "Pretendard Variable",Pretendard,sans-serif`; x.fillStyle = '#17181c'; x.font = F(900, 92); x.fillText('나는 AI 인간과', 64, 142); x.fillText(`${p}% 같은 사람`, 64, 246);
  x.font = F(650, 32); x.fillText(`겹친 물건: ${ids.slice(0, 5).map(i => label(byId[i])).join(', ')}${ids.length > 5 ? ` 외 ${ids.length - 5}개` : ''}`, 64, 1246); x.fillText(`출처: GenRank.com · ${LANG[lang].n} AI 1위 ${shown()}개와 비교`, 64, 1294);
  card = await new Promise(r => c.toBlob(r, 'image/png')); const im = $('#r-img'); if (im.src) URL.revokeObjectURL(im.src); im.src = URL.createObjectURL(card); im.alt = `나는 AI 인간과 ${p}% 같은 사람. 겹친 물건 ${ids.length}개`; $('#result').showModal();
};
$('#r-save').onclick = () => { const a = document.createElement('a'); a.href = $('#r-img').src; a.download = 'AI말만듣는사람.png'; a.click(); };
$('#r-send').onclick = async () => {
  const text = `나는 AI 말만 듣는 사람과 ${pct(mineIds().length)}% 같대. 너는?`, file = new File([card], 'ai.png', { type: 'image/png' });
  try { if (navigator.share) return await navigator.share({ text, url: link(), ...(navigator.canShare?.({ files: [file] }) ? { files: [file] } : {}) }); await navigator.clipboard.writeText(`${text} ${link()}`); toast('링크를 복사했어요. 친구에게 붙여 넣어 보세요'); $('#result').close(); } catch (e) { if (e.name !== 'AbortError') toast('보내지 못했어요. 그림을 저장해 보내 주세요'); }
};
$('#b-list').onclick = () => $('#list').showModal();
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => (e.target === d || e.target.closest('[data-close]')) && d.close()));

/* ---------- 시작 ---------- */
(async () => {
  const me = url.searchParams.get('me'), o = url.searchParams.get('o'); if (/^\d{1,3}$/.test(me || '') && +me <= 100) from = +me;
  try { room = createRoom($('#cv'), $('#pins'), id => id ? open(id) : close()); } catch { document.body.classList.add('flat'); $('#list').showModal(); }
  const ex = fetch('room.json').then(r => r.ok ? r.json() : null).then(d => { if (d) extra = d; }).catch(() => {});
  await Promise.race([document.fonts.load('800 40px "Pretendard Variable"', '가A'), new Promise(r => setTimeout(r, 1800))]).catch(() => {});
  fit(); room?.theme(lang); room?.start(); document.body.classList.add('ready'); await show(lang, true); await ex; paint(true); fit(); if (o && byId[o]) open(o);
})();
