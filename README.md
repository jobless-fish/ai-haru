# 랭커의 방

> 랭커는 고양이도 자동차도 과자도 **AI가 1위라고 한 것만 사는 사람**입니다. 여기는 그 사람의 3D 방.
> 물건을 누르면 AI가 실제로 한 말이 나오고, 나라를 바꾸면 방이 통째로 바뀝니다. 마지막엔 "나는 랭커와 몇 % 같은 사람"인지 그림으로 나옵니다.

- **바로 해 보기:** https://jobless-fish.github.io/ai-haru/
- **시연 영상(44초):** https://www.youtube.com/shorts/mvTWyqoQuMo
- **소스 코드:** https://github.com/jobless-fish/ai-haru
- **출처: GenRank.com** (분야 24개 × 한국·북미·일본)

GenRank.com 개발·영상 공모전 2027 **개발 부문** 출품작입니다.

## GenRank.com API 호출 (어디서 부르나)

방에 놓인 물건의 이름은 전부 **GenRank.com API v2** `https://www.genrank.com/api/v2` 응답에서 나옵니다. 코드에 적어 둔 순위는 없습니다. 응답이 없으면 방은 비어 있습니다.

| 호출 | 부르는 코드 | 방에서 하는 일 |
|---|---|---|
| `GET https://www.genrank.com/api/v2/categories/{분야}/history?language=ko\|en\|ja` | [`scripts/fetch_room.js`](scripts/fetch_room.js), [`js/api.js`](js/api.js) `winners()` | 주마다 AI 1위 → 놓이는 물건, 시간 막대, 갈아치운 기록 |
| `GET https://www.genrank.com/api/v2/categories/{분야}/questions?language=…` | [`scripts/fetch_room.js`](scripts/fetch_room.js) | 그 분야에서 사람들이 AI에게 묻는 질문 찾기 |
| `GET https://www.genrank.com/api/v2/questions/{질문}/results?language=…` | [`scripts/fetch_room.js`](scripts/fetch_room.js), [`js/api.js`](js/api.js) `quote()`·`firsts()` | 물건을 누르면 나오는 AI의 실제 답변, 1위로 꼽은 AI들 |
| 위 두 경로(history, results)를 키를 숨긴 채 중계 | [`proxy/worker.js`](proxy/worker.js) | 중계 주소를 넣으면 화면이 실시간 호출 |

```js
// js/api.js — GenRank.com API v2 (줄여 옮김)
export const GENRANK_API = 'https://www.genrank.com/api/v2';
export const path = { history: key => `/categories/${key}/history`, results: slug => `/questions/${slug}/results` };

// scripts/fetch_room.js — 매주 호출. 키는 GitHub 비밀 변수에만 있음
const r = await fetch(`${GENRANK_API}${p}?language=${lang}`, { headers: { Authorization: `Bearer ${process.env.GENRANK_API_KEY}` } });

// js/api.js — history 응답의 points에서 주마다 1위를 골라 방에 놓을 물건을 정한다
for (const p of h.points) { const c = by.get(p.week_start); if (!c || p.rank < c.rank) by.set(p.week_start, p); }

// js/app.js — 화면이 분야 24개의 응답을 받아 도착하는 대로 물건을 놓는다
const t = winners(await call(path.history(i.key), l));
room.put(i.id, at(i.id).name, …);
```

**응답을 받는 곳:** GenRank API는 다른 사이트의 브라우저 호출(CORS)을 막고, 키를 웹 페이지에 넣을 수도 없습니다. 그래서 ① `index.html`의 `<meta name="genrank-api">`에 중계 주소가 있으면 실시간으로 받고, ② 없거나 실패하면 [GitHub Actions](.github/workflows/refresh.yml)가 매주 같은 API를 불러 같은 모양으로 둔 사본(예: [`api/v2/categories/animals-cats/history.ko.json`](api/v2/categories/animals-cats/history.ko.json))을 받습니다. **지금 공개된 주소는 ②로 동작합니다.** 사본에는 GenRank 약관(지수 전체 재배포는 서면 허가 필요)에 맞춰 1위와 그 답변 일부만 남깁니다.

## 방을 만들고 나서 알게 된 것 (2026-10-18 ~ 12-20, 한국 10주)

- **AI 말을 그대로 따르면 10주 동안 물건 24개를 59번 갈아치워야 합니다.**
- **TV는 8가지나 썼습니다.** 가장 자주 바뀐 물건이고, 어떤 주에는 TV 1위로 컴퓨터 모니터가 뽑혔습니다.
- **끝까지 안 바뀐 건 4개뿐입니다.** 고양이(랙돌), 휴대폰(삼성 갤럭시 S26 울트라), 냉장고(LG전자), 오토바이(혼다 PCX 125).
- **물건이 아닌 것도 1위가 됩니다.** 북미의 식물 1위는 식물이 아니라 씨앗 회사(조니스 셀렉티드 시드)입니다.

읽을 때 주의할 점: 이 기간에 GenRank의 측정 방식 버전도 몇 번 바뀌었으므로 바뀐 횟수가 전부 AI의 변덕은 아닙니다. 북미와 일본은 아직 한 번(2026-11-29 주)만 측정돼 시간 막대가 한국 방에만 있습니다.

## 어떻게 쓰나요

1. 방에 물건이 하나씩 놓입니다. **아무 물건이나 누르면** AI에게 한 질문과 AI가 실제로 한 말이 나옵니다.
2. **시간 막대**를 밀면 그 주의 방으로 돌아갑니다. 그 주에 바뀐 물건은 점이 빨개지고, 방 주인이 무엇을 왜 바꿨는지 말합니다.
3. **한국·북미·일본**을 누르면 같은 사람의 방이 그 나라 AI의 1위로 바뀝니다.
4. 내가 가진 물건이면 **나도 이거**를 누릅니다. **나와 비교하기**에서 결과 그림을 저장하거나, 휴대폰의 공유 기능으로 친구에게 보냅니다. 친구가 링크를 열면 내 %를 보고 이어서 해 볼 수 있습니다.

3D가 안 되는 기기나 화면 낭독기에서는 **목록으로 보기**로 같은 내용을 읽을 수 있습니다.

## 빈 결과·느린 응답·오류

- 물건마다 따로 받으므로 하나가 실패해도 나머지 방은 그대로 쓸 수 있고, 못 가져온 개수와 이유, **다시 가져오기**가 나옵니다.
- 5초가 넘으면 느리다고 알리고, 15초가 넘으면 멈추고 다시 시도하게 합니다.
- 1위의 이름이 나온 답변 문장을 찾지 못한 물건(지금 72개 중 5개)은 지어내지 않고 인용 칸을 숨깁니다.
- 움직임 줄이기 설정이 켜져 있으면 움직임 없이 보여 줍니다.

## GenRank.com으로 이어지는 링크

물건 창마다 그 분야 순위로 가는 "출처: GenRank.com … 순위" 링크가 있고, 목록의 이름 72개도 각각 `https://www.genrank.com/{ko-kr|en-us|ja-jp}/c/{분야}`로 이어집니다. 결과 그림에도 출처를 적습니다.

## 구조

```
index.html          화면 뼈대와 목록(정적 HTML). 빌드 도구 없음
style.css           디자인. 나라마다 배경색 하나가 바뀜
js/items.js         물건 24개와 GenRank 분야 키
js/api.js           GenRank API 받기(실시간 중계 → 사본)와 계산. 브라우저·수집 공용
js/room.js          3D 방. 가구와 물건은 전부 코드로 만든 모형 (three.js)
js/app.js           방 채우기, 물건 창, 시간 막대, 비교 그림, 공유
api/v2/             GenRank API 응답 사본 (매주 갱신, 방에 쓰는 필드만)
room.json           분야마다 읽을 질문, 우리말 이름과 번역 (words/ko.json에서)
proxy/worker.js     GenRank API 실시간 중계 (Cloudflare Workers)
scripts/            fetch_room.js 받기 → build_room.js 사본·목록 → build_og.js 공유 그림, refresh.js 새 주 확인
```

직접 실행하기:

```bash
python3 -m http.server 8000
```

데이터를 새로 받기:

```bash
GENRANK_API_KEY=키 node scripts/fetch_room.js && node scripts/build_room.js
```

## AI 도구 사용 고지

| 도구 | 쓴 곳 |
|---|---|
| **Claude Code** (Anthropic) | 기획 정리, 데이터 분석, 앱 코드와 3D 모형 전체, 수집·가공 스크립트, 화면 자동 시험, 북미·일본 답변의 우리말 요약 번역, 이 README |
| **Supertonic** (Supertone, 공개 음성 모델) | 시연 영상의 안내 음성 |

제작자는 아이디어 선택, 방향 결정, 화면과 문구 검토·수정 요청을 맡았습니다.
AI가 한 말은 지어낸 것이 아니라 GenRank가 기록한 실제 답변의 일부입니다. 외국어 답변은 원문과 함께 "요약 번역"이라고 적습니다. 방 주인의 혼잣말은 위 응답의 숫자로 만든 문장입니다.

## 출처와 이용 조건

- 데이터 출처: [GenRank.com](https://www.genrank.com). `api/v2/` 사본은 이 방에 필요한 항목만 남긴 것이며 지수를 다시 배포하는 용도가 아닙니다.
- 3D: [three.js](https://threejs.org) (MIT, [`vendor/three-LICENSE.txt`](vendor/three-LICENSE.txt)). 글꼴: Pretendard (SIL Open Font License).
- 물건 모형은 직접 만든 단순한 모양이며 실제 제품의 생김새나 상표가 아닙니다.
