/*
 * 단톡방 궁합 모드
 * 1) 내가 블라인드로 고른 하루를 링크 하나에 담아 단톡방에 보낸다 (서버 없이 주소의 ?duo= 값만으로)
 * 2) 친구가 링크를 열면 같은 동네·같은 업종의 후보 카드로 블라인드 선택을 한다
 * 3) 다 고르면 궁합 점수, 서로의 "○○파", 겹친 곳과 갈린 곳을 합친 "합의된 하루"가 나온다
 *
 * 링크 값 예: songpa~0a1b0c2d0e~20261220
 *   - 구 slug에서 "seoul-"을 뺀 것
 *   - 시간대 5개마다 2글자: [업종 번호(0~3, 없으면 x)][고른 가게를 1순위로 꼽은 AI 번호(0~5, 자유시간이면 x)]
 *     AI 번호 하나만 있어도 친구 화면에서 같은 후보 카드를 찾을 수 있다(같은 가게를 꼽은 AI는 한 카드로 묶이므로)
 *   - GenRank 측정 주(yyyymmdd): 친구가 다른 주의 데이터로 열면 알려 준다
 */
const HaruDuo = (() => {
  const LET = 'abcdef';

  function encode({ slug, leafIdx, aiIdx, week }) {
    const slots = leafIdx.map((l, i) => (l < 0 ? 'x' : String(l)) + (aiIdx[i] < 0 ? 'x' : LET[aiIdx[i]])).join('');
    return `${slug.replace(/^seoul-/, '')}~${slots}~${String(week || '').replace(/-/g, '')}`;
  }

  function decode(code) {
    const m = /^([a-z-]+)~((?:[0-9x][a-fx]){5})~(\d{8})?$/.exec(String(code || '').trim());
    if (!m) return null;
    const pairs = m[2].match(/../g);
    const w = m[3] ? `${m[3].slice(0, 4)}-${m[3].slice(4, 6)}-${m[3].slice(6)}` : null;
    return {
      slug: 'seoul-' + m[1],
      leafIdx: pairs.map(p => (p[0] === 'x' ? -1 : +p[0])),
      aiIdx: pairs.map(p => (p[1] === 'x' ? -1 : LET.indexOf(p[1]))),
      week: w
    };
  }

  const norm = s => String(s).replace(/\s/g, '');

  /* 궁합: 같은 가게를 고른 비율 60% + 따라간 AI가 얼마나 비슷한지(코사인 유사도) 40% */
  function score(mine, friend, aiKeys) {
    let both = 0, same = 0;
    const va = Object.fromEntries(aiKeys.map(k => [k, 0])), vb = { ...va };
    mine.forEach((a, i) => {
      const b = friend[i];
      if (a) a.ais.forEach(k => va[k]++);
      if (b) b.ais.forEach(k => vb[k]++);
      if (a && b) { both++; if (norm(a.name) === norm(b.name)) same++; }
    });
    const dot = aiKeys.reduce((s, k) => s + va[k] * vb[k], 0);
    const len = v => Math.sqrt(aiKeys.reduce((s, k) => s + v[k] * v[k], 0));
    const cos = len(va) && len(vb) ? dot / (len(va) * len(vb)) : 0;
    const pts = both ? Math.round(100 * (0.6 * same / both + 0.4 * cos)) : 0;
    const label = pts >= 80 ? '운명의 단톡방' : pts >= 60 ? '같이 다녀도 되는 사이' : pts >= 35 ? '반반 양보가 필요한 사이' : '각자 하루를 추천하는 사이';
    return { pts, same, both, cos, label };
  }

  /* 합의된 하루의 한 칸: 같으면 그대로, 한 명만 골랐으면 그쪽, 갈리면 1순위 표가 많은 쪽(AI 다수결)
     a = 링크를 보낸 친구의 선택, b = 링크를 받은 나의 선택 */
  function agree(a, b) {
    if (a && b && norm(a.name) === norm(b.name)) return { pick: a, how: '둘 다 고름' };
    if (!a || !b) return { pick: a || b, how: a || b ? '한 명만 고름' : '자유시간' };
    if (a.ais.length !== b.ais.length) return { pick: a.ais.length > b.ais.length ? a : b, how: 'AI 다수결' };
    if (a.any !== b.any) return { pick: a.any > b.any ? a : b, how: '목록에 더 많이 오른 곳' };
    return { pick: a, how: '동점이라 친구 선택' };
  }

  return { encode, decode, score, agree };
})();
