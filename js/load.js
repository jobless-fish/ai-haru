/*
 * 데이터 불러오기와 상태 화면
 * - 불러오는 중: 판정하기 버튼에 받은 용량(KB)을 보여 줌
 * - 느린 응답: 6초가 지나도 다 못 받으면 "조금 느리네요…" 안내
 * - 오류: 네트워크 오류·HTTP 오류·JSON 오류·30초 시간 초과 때 이유와 [다시 시도] 버튼
 * - 빈 결과: 동네(regions)나 질문(qs)이 비어 있으면 안내와 [다시 시도] 버튼
 * 화면 요소: index.html의 #load-state(안내 상자), #load-msg(문구), #b-retry(다시 시도)
 * 질문 하나의 API 응답을 못 받거나 비었을 때, 검색 결과가 없을 때의 안내는 js/app.js(showBoard, showHits)에서 처리합니다.
 */
const HaruLoad = (() => {
  const SLOW_MS = 6000, TIMEOUT_MS = 30000;
  const MSG = {
    slow: '조금 느리네요… 서울 200개 질문의 판정 요약을 받는 중이에요. 잠시만요!',
    timeout: '응답이 30초 넘게 없어요. 인터넷 연결을 확인하고 다시 시도해 주세요.',
    http: '데이터 파일을 찾지 못했어요. 잠시 뒤 다시 시도해 주세요.',
    broken: '받은 데이터가 깨져 있어요. 다시 시도해 주세요.',
    network: '데이터를 불러오다 문제가 생겼어요. 인터넷 연결을 확인하고 다시 시도해 주세요.',
    empty: '받아 온 데이터가 비어 있어요. 잠시 뒤 다시 시도해 주세요.'
  };
  const $ = id => document.getElementById(id);

  /* 안내 상자 보이기: kind가 없으면 숨김, retry가 참이면 [다시 시도] 버튼 표시 */
  function show(kind, retry = false) {
    $('load-state').hidden = !kind;
    $('load-msg').textContent = kind ? MSG[kind] : '';
    $('b-retry').hidden = !retry;
    if (kind) $('load-state').scrollIntoView({ block: 'nearest' });
  }

  /* 내려받기: 진행 상황은 onProgress(받은 바이트), 실패는 종류가 붙은 오류로 던짐 */
  async function fetchJSON(url, signal, onProgress) {
    let r;
    try { r = await fetch(url, { signal, cache: 'no-cache' }); }
    catch (e) { throw Object.assign(new Error(e.message), { kind: e.name === 'AbortError' ? 'timeout' : 'network' }); }
    if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { kind: 'http' });
    let text;
    try {
      if (!r.body) text = await r.text();
      else {
        const rd = r.body.getReader(), parts = []; let n = 0;
        for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onProgress?.(n); }
        text = new TextDecoder().decode(await new Blob(parts).arrayBuffer());
      }
    } catch (e) { throw Object.assign(new Error(e.message), { kind: e.name === 'AbortError' ? 'timeout' : 'network' }); }
    try { return JSON.parse(text); }
    catch { throw Object.assign(new Error('JSON'), { kind: 'broken' }); }
  }

  /* 빈 결과 검사 */
  const isEmpty = d => !d?.regions?.length || !d.qs || !Object.keys(d.qs).length;

  /* 시작: 성공하면 onReady(데이터), 실패하면 onFail(종류) 후 [다시 시도]로 처음부터 */
  function start({ url = 'index.json', onStart, onProgress, onReady, onFail }) {
    const run = async () => {
      show(null); onStart?.();
      const ac = new AbortController();
      const slow = setTimeout(() => show('slow'), SLOW_MS);
      const dead = setTimeout(() => ac.abort(), TIMEOUT_MS);
      try {
        const d = await fetchJSON(url, ac.signal, onProgress);
        if (isEmpty(d)) throw Object.assign(new Error('empty'), { kind: 'empty' });
        show(null); onReady(d);
      } catch (e) {
        const kind = MSG[e.kind] ? e.kind : 'network';
        show(kind, true); onFail?.(kind);
      } finally { clearTimeout(slow); clearTimeout(dead); }
    };
    $('b-retry').addEventListener('click', run);
    run();
  }

  return { start, show, MSG, SLOW_MS, TIMEOUT_MS };
})();
