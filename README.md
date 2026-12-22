# AI가 짜준 하루

> 주말 아침 단톡방에서 "오늘 어디 갈래?"만 30분째일 때 여는 **AI 블라인드 결정 게임**.
> AI 6곳이 실제로 꼽은 1순위 가게를 **이름을 가린 채** 고르고, 다 고르면 단톡방에 올릴 회의록 카드가 나옵니다.
> 그리고 **단톡방 궁합 모드**: 내 선택을 링크로 보내면 친구가 같은 후보로 블라인드 선택을 하고, 둘의 **AI 취향 궁합 점수**와 겹친 곳·갈린 곳을 합친 **합의된 하루**가 나옵니다.

- **바로 해 보기:** https://jobless-fish.github.io/ai-haru/
- **소스 코드:** https://github.com/jobless-fish/ai-haru
- **시연 영상:** https://www.youtube.com/watch?v=Q04LNrxl3rk
- **출처:** [GenRank.com](https://www.genrank.com) 지역 지수 (GenRank는 매주 측정 · 이 데이터는 2026-12-20 주 측정분)

GenRank.com 개발·영상 공모전 2027 **개발 부문** 출품작입니다.

## GenRank.com API 호출 (어디서 부르나)

화면의 하루 카드는 모두 **GenRank.com API v2** `https://www.genrank.com/api/v2` 응답으로 만듭니다. 출처: GenRank.com

| 호출 | 부르는 코드 | 언제 |
|---|---|---|
| `GET https://www.genrank.com/api/v2/regions?language=ko` | [`scripts/fetch_seoul.py`](scripts/fetch_seoul.py) | 서울 25개 구·업종 목록 |
| `GET https://www.genrank.com/api/v2/questions/{업종}--{구}/results?language=ko` (200개) | [`scripts/fetch_seoul.py`](scripts/fetch_seoul.py) | 매주 월요일 [GitHub Actions](.github/workflows/refresh.yml)가 API 키(저장소 비밀 변수)로 호출 |
| 같은 경로, `meta.week_start`만 확인 | [`scripts/refresh.py`](scripts/refresh.py) `latest_week()` | 매주: 새 측정이 나왔으면 다시 받기 |
| 같은 경로, 브라우저 요청을 키를 숨긴 채 중계 | [`proxy/worker.js`](proxy/worker.js) | 중계 주소를 넣으면 화면이 실시간 호출 |
| 받은 응답 → 하루 카드 | [`js/api.js`](js/api.js) `results()`·`toQuestion()` | 동네를 고를 때마다 브라우저에서 |

```python
# scripts/fetch_seoul.py — GenRank.com API 호출 (핵심 줄만 줄여 옮김)
API = 'https://www.genrank.com/api/v2'
KEY = os.environ.get('GENRANK_API_KEY', '')          # 키는 저장소에 없음, GitHub 비밀 변수
def get(path):
    req = urllib.request.Request(API + path, headers={'Authorization': f'Bearer {KEY}'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()
regions = get('/regions?language=ko')
res = get(f'/questions/{leaf}--{slug}/results?language=ko')   # 서울 25개 구 × 업종 = 200개 질문
```

```python
# scripts/refresh.py — 매주 새 측정 확인 (줄여 옮김)
req = urllib.request.Request('https://www.genrank.com/api/v2/questions/places-cafes--seoul-gangnam/results?language=ko',
                             headers={'Authorization': f'Bearer {KEY}'})
week = json.load(urllib.request.urlopen(req))['meta']['week_start']
```

```js
// proxy/worker.js — 브라우저 요청을 GenRank.com API로 중계 (GenRank API는 브라우저 직접 호출(CORS)을 막음)
const up = await fetch(`https://www.genrank.com${url.pathname}?language=ko`,
                       { headers: { Authorization: `Bearer ${env.GENRANK_API_KEY}` } });
```

```js
// js/api.js — 받은 응답(responses[].entities·response_text·citations)으로 하루 카드 만들기
const e = r.entities.sort((x, y) => x.rank - y.rank).map(x => x.name);
a[r.model_id] = { e: e.slice(0, 4), q: quote(r.response_text, e[0]), c: r.citations.slice(0, 2), h: hood(e[0], r.response_text, reg) };
```

화면에도 카드마다 "GenRank.com API 응답 `https://www.genrank.com/api/v2/questions/…/results`에서 만든 카드"와 **출처: GenRank.com**을 적습니다.

## 한눈에 보기

**왜 이름을 가리나 (만든 사람의 관점):** 서울 200개 질문을 AI 6곳에 똑같이 물었더니 41%는 1순위가 6곳 모두 달랐고, 셋 이상이 같은 곳을 꼽은 건 20%뿐이었습니다. 가장 자주 겹치는 ChatGPT·Gemini도 16%, Claude·네이버 AI 탭는 5%입니다. AI 추천은 정답이 아니라 의견이라서, 누가 말했는지 모른 채 가게만 보고 고르게 했습니다. 이 숫자는 `scripts/build_pages.py`의 `insight()`가 매주 데이터로 다시 계산해 시작 화면에 적습니다.

**단톡방 궁합 모드 (이 작품만의 놀이):** 회의록의 “단톡방에 궁합 링크 보내기” → 내 선택이 `?duo=songpa~0e0b2c1c0d~20261220`처럼 주소에만 담김(서버·로그인 없음) → 친구가 열면 같은 동네·같은 업종의 AI 6곳 후보로 블라인드 선택, 고를 때마다 “통했다! 친구도 ○○을 골랐어요” → 궁합 점수(같은 가게 비율 60% + 따라간 AI 분포의 코사인 유사도 40%), “나는 ○○파, 친구는 ○○파”, 합의된 하루(같은 곳은 그대로, 갈린 곳은 1순위로 꼽은 AI 수가 많은 쪽). AI끼리도 41%는 의견이 다 갈리는 데이터라서 “둘이 같은 곳을 고를 확률”이 게임이 됩니다. 코드: [`js/duo.js`](js/duo.js) (링크 담기·풀기, 궁합 점수, 합의 규칙), `js/app.js`의 `partner()`·`duoPlan()`·`showDuoCard()`.

**따로 열리는 주소:** 구 페이지 25개 [`gu/{구}/`](https://jobless-fish.github.io/ai-haru/gu/seoul-songpa/) + 질문 페이지 200개 [`gu/{구}/{업종}/`](https://jobless-fish.github.io/ai-haru/gu/seoul-songpa/places-cafes/) (AI 6곳의 순위·답변 문장·인용 출처, 페이지마다 제목·설명·공유 그림)

**직접 실행하기** (빌드 없음, 저장소 폴더에서)

```bash
python3 -m http.server 8000
```

브라우저에서 `http://localhost:8000`을 엽니다. 데이터를 새로 받으려면 `GENRANK_API_KEY=키 python3 scripts/fetch_seoul.py && python3 scripts/build_data.py && python3 scripts/build_pages.py`를 실행합니다.

**화면 카드는 브라우저가 GenRank API 응답으로 만듭니다** ([`js/api.js`](js/api.js))

동네를 고르면 브라우저가 그 구의 시간대별 질문 5개를 `GET /api/v2/questions/{업종}--{구}/results?language=ko`로 받아, 응답의 `responses[]`에서 AI마다 `entities`(순위) 1순위·`response_text` 속 그 가게 문장·`citations` 출처·동네를 그 자리에서 뽑아 후보 카드를 만듭니다. 카드마다 "GenRank API `/questions/…/results` 응답에서 만든 카드"라고 받은 경로를 적어 둡니다.

```js
// js/api.js (줄여 옮김)
async function results(qslug) {
  if (LIVE) try { return await get(`${LIVE}/questions/${qslug}/results?language=ko`); } catch {}   // 1) 실시간 중계
  return await get(`api/v2/questions/${qslug}/results.json`);                                       // 2) 매주 받은 응답 사본
}
function toQuestion(resp, reg) {                       // 응답 → 카드
  for (const r of resp.responses) {
    const e = r.entities.sort((x, y) => x.rank - y.rank).map(x => x.name);
    a[r.model_id] = { s: r.status, e: e.slice(0, 4), q: quote(r.response_text, e[0]),
                      c: r.citations.slice(0, 2), h: hood(e[0], r.response_text, reg) };
  }
  return { q: resp.question.text, w: resp.week_start, a };
}
```

| GenRank API v2 경로 | 쓰는 곳 | 코드 |
|---|---|---|
| `GET /questions/{업종}--{구}/results?language=ko` | **하루 카드 전부** (질문 원문, AI 6곳 순위·답변 문장·인용 출처·측정 주) | 브라우저 [`js/api.js`](js/api.js) `results()`·`toQuestion()` → [`js/app.js`](js/app.js) `hydrate()`·`opts()` |
| `GET /regions?language=ko` | 서울 25개 구, 동네 별칭, 사이트에 공개된 업종 | [`scripts/fetch_seoul.py`](scripts/fetch_seoul.py) |
| 결과 응답의 `meta.week_start` | 매주 새 측정이 나왔는지 확인 → 나왔으면 200개 질문을 다시 받음 | [`scripts/refresh.py`](scripts/refresh.py), [매주 자동 실행](.github/workflows/refresh.yml) |

**응답을 받는 곳:** GenRank API는 다른 사이트의 브라우저 호출(CORS)을 막고, 키를 웹 페이지에 넣을 수도 없습니다. 그래서 ① 키를 숨긴 채 GET만 그대로 중계하는 [`proxy/worker.js`](proxy/worker.js)(Cloudflare Workers, 1시간 캐시) 주소가 `index.html`의 `<meta name="genrank-api">`에 있으면 실시간으로 부르고, ② 없거나 실패하면 GitHub Actions가 매주 같은 API를 불러 **같은 경로·같은 응답 모양**으로 둔 사본 [`api/v2/questions/{질문}/results.json`](api/v2/questions/places-cafes--seoul-songpa/results.json)을 받습니다. 사본에는 GenRank 약관(지수 전체 재배포는 서면 허가 필요)에 맞춰 앱이 쓰는 필드만 남깁니다: AI별 순위 4곳, 출처 2개, 답변 원문 중 1순위 가게가 나오는 줄과 그 뒤 3줄. `haru.json`(약 200KB)에는 동네 룰렛의 싸움 지수를 계산할 AI별 순위 요약만 있습니다. 브라우저 가공(`js/api.js`)과 파이썬 가공(`scripts/build_data.py`, 구 페이지용)은 같은 규칙이고, 1,200개 답변 전부에서 결과가 같은지 확인했습니다.

**빈 결과·느린 응답·오류 처리:** [`js/load.js`](js/load.js) (아래는 핵심 줄만 줄여 옮긴 것)

```js
const SLOW_MS = 6000, TIMEOUT_MS = 30000;          // 6초 넘으면 "조금 느리네요…", 30초면 중단
const slow = setTimeout(() => show('slow'), SLOW_MS);
if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { kind: 'http' });   // 404 등
try { return JSON.parse(text); } catch { throw ... { kind: 'broken' } }            // 깨진 데이터
if (isEmpty(d)) throw ... { kind: 'empty' };                                        // 빈 결과
catch (e) { show(kind, true) }   // 이유별 안내 + [다시 시도] 버튼
```

시간대 하나에 AI 답변이 없으면 그 칸은 "자유시간"으로 보여 줍니다(`js/app.js`의 `showDay()`).

**실제로 해 본 결과** (송파구, 2026-12-20 주 데이터, 게임 화면이 만든 그대로)

- 고른 가게: 10:00 트레스드 → 12:30 본디 → 15:00 CHOP헤어 잠실점 → 18:00 블리 필라테스 → 20:30 송파스터디독서실
- 완성된 동선: 잠실 → 송파 (이동 1번, 나머지는 같은 동네)
- 회의록: "블라인드로 골랐더니 **Claude파** · 우기는 AI 편드는 모험가" (우기기 편들기 3번)
- 화면: [후보 카드](docs/shot-2-blind.png) · [고른 뒤 공개](docs/shot-3-reveal.png) · [동선](docs/shot-4-route.png) · [회의록](docs/shot-5-card.png)

**GenRank.com으로 가는 링크:** 고른 가게마다 그 구·업종 순위 `genrank.com/ko-kr/c/{업종}/r/{구}`, 동네 룰렛과 회의록은 구 페이지 `genrank.com/ko-kr/r/{구}`. 구마다 따로 열리는 비교 페이지 25개: [`gu/{구}/`](https://jobless-fish.github.io/ai-haru/gu/seoul-songpa/).

**측정 주기:** GenRank.com은 매주 측정합니다. 지금 데이터는 2026-12-20 주 측정분이고, 이 날짜는 시작 화면·회의록·구 페이지에 표시합니다. 매주 월요일 자동으로 새 측정을 확인합니다.

---

## 누가, 언제 여나요

**사용자:** 주말 아침 단톡방에서 "오늘 어디 갈래?", "아무 데나", "너 정해"만 오가는 친구나 커플.

**지금은 어떻게 하나요:** 결국 한 명이 지도 앱이나 AI 하나에 "OO 카페 추천해 줘"라고 묻고, 그 답을 정답처럼 따라갑니다. 그런데 GenRank 기록을 보면 같은 질문에도 AI마다 1순위가 다릅니다. 송파구는 AI 둘을 짝지으면 98%가 서로 다른 가게를 1순위로 꼽습니다.

**무엇이 나아지나요:**

- **결정을 놀이로:** 동네는 룰렛이 정하고, 시간대마다 후보 카드 중 하나만 고르면 됩니다. 못 고르겠으면 진행자 삑이가 대신 뽑아 줍니다.
- **AI 하나에 기대지 않기:** 후보 카드는 AI 6곳의 1순위를 모은 것이고, 누가 추천했는지는 고른 뒤에 공개됩니다. 다수가 꼽은 곳인지, 한 AI만 우기던 곳인지 바로 보입니다.
- **바로 공유:** 다섯 칸을 다 고르면 동선과 "블라인드로 골랐더니 당신은 ○○파"가 담긴 회의록 카드가 나옵니다. 이미지로 저장하거나 텍스트로 복사해 단톡방에 붙이면 끝입니다.

---

## 어떻게 노나요

1. **회의 시작하기**: 진행자 삑이가 오늘의 회의를 엽니다.
2. **동네 뽑기**: 3D 슬롯 릴을 돌려 서울 25개 구 중 하나를 뽑습니다. 구마다 붙은 숫자는 **AI 싸움 지수**입니다. "잠실", "성수"처럼 직접 찾아도 됩니다.
3. **블라인드로 고르기**: 다섯 시간대(10:00 모닝 커피, 12:30 점심, 15:00 오후 일정, 18:00 운동, 20:30 하루 마무리)마다 AI 6곳의 1순위 가게가 A~F 후보 카드로 나옵니다.
   - 카드에는 가게 이름, 짐작한 동네, **1순위 표 수**(몇 곳이 1순위로 꼽았나)만 보이고 AI 이름은 가려져 있습니다.
   - 앞에서 고른 곳과 같은 동네면 "같은 동네", 이미 간 가게면 "OO:OO에 간 곳" 표시가 붙습니다.
   - 하나를 고르면 모든 카드의 추천 AI가 공개되고, 삑이가 반응합니다.
     - 셋 이상이 1순위로 꼽은 곳: "다수결 통과!"
     - 그 AI 말고는 아무도 순위에 안 올린 곳: "혼자 우기던 곳! 우기는 AI 편을 들었네요" (우기기 편들기 횟수가 쌓입니다)
     - 앞 시간대와 같은 동네: "동선 지킴이!"
     - 이미 간 가게: "하루에 두 번 갑니다"
   - 고른 가게의 AI 답변 원문, 인용 출처, 네이버 지도 링크가 함께 나옵니다.
   - **못 고르겠어요, 삑이가 골라 줘** 버튼으로 무작위로 정할 수도 있습니다.
4. **오늘 걸어야 할 길**: 고른 가게들로 하루 동선과 동네 이동을 보여 주고, 구글 지도 길찾기로 이어 줍니다.
5. **오늘의 회의록**: 고른 하루를 카드로 정리합니다.
   - **블라인드로 골랐더니 당신은 ○○파:** 이름을 모른 채 가장 많이 고른 AI입니다.
   - **결정 스타일:** 우기는 AI 편드는 모험가 / 다수결 믿는 진행자 / 걷기 싫은 동선 지킴이 / 골고루 듣는 균형파.
   - 이미지로 저장하거나 텍스트로 복사해 공유할 수 있습니다.

언제든 **다시 고르기**, **다른 동네로**, 뒤로 가기로 다시 할 수 있습니다.

### 이런 상황도 화면에서 안내합니다

- **느린 응답:** 데이터를 받는 동안 시작 버튼에 받은 용량을 보여 주고, 6초가 넘으면 "조금 느리네요…" 안내를 띄웁니다.
- **오류:** 데이터를 못 받거나 30초 넘게 응답이 없으면 이유와 함께 **다시 시도** 버튼을 보여 줍니다.
- **빈 결과:** 받은 데이터에 동네가 없으면 안내와 다시 시도 버튼을, 어떤 시간대에 AI 답변이 하나도 없으면 그 칸을 "자유시간"으로 보여 줍니다.
- 처리 코드: 느린 응답·오류·빈 데이터는 [`js/load.js`](js/load.js), 시간대에 답변이 없을 때의 자유시간은 [`js/app.js`](js/app.js)의 `showDay()`입니다.
- **측정 주기:** 시작 화면, 회의록 카드, 데이터 설명에 "GenRank는 매주 측정 · 이 데이터는 2026-12-20 주 측정분"을 표시합니다.

---

## 실제로 해 본 결과

2026-12-20 주 데이터로 송파구(싸움 지수 98)를 골라, 시간대마다 1순위 표가 가장 많은 후보를 골라 본 기록입니다. 게임 화면이 그대로 만든 결과입니다.

| 시작 | 블라인드 후보 | 고른 뒤 공개 | 동선 | 회의록 |
|---|---|---|---|---|
| ![시작 화면](docs/shot-1-start.png) | ![이름 가린 후보 카드](docs/shot-2-blind.png) | ![추천 AI 공개와 삑이 반응](docs/shot-3-reveal.png) | ![하루 동선](docs/shot-4-route.png) | ![회의록 카드](docs/shot-5-card.png) |

| 시간 | 고른 가게 | 고른 뒤 삑이 반응 |
|---|---|---|
| 10:00 | 트레스드 | 이건 Claude 혼자 우기던 곳! 나머지 AI는 이름도 안 꺼냈어요. 우기는 AI 편을 들었네요. |
| 12:30 | 본디 | 또 네이버 AI 브리핑 혼자 우기던 곳! 우기기 편들기 2번째, 당신 AI 취향이 독특해요. |
| 15:00 | CHOP헤어 잠실점 | ChatGPT의 1순위였어요. 다른 AI 1곳도 목록에는 올렸으니 꽤 아는 집! |
| 18:00 | 블리 필라테스 | 또 Claude 혼자 우기던 곳! 우기기 편들기 3번째, 당신 AI 취향이 독특해요. |
| 20:30 | 송파스터디독서실 | Gemini의 추천이에요. 아까 그 송파 그대로라 걸을 일이 없어요. 동선 지킴이! |

- **완성된 동선:** 잠실 → 송파 이동 1번, 나머지는 같은 동네 안에서 이동
- **회의록 결과:** 블라인드로 골랐더니 **Claude파** · 우기는 AI 편드는 모험가 (우기기 편들기 3번)

후보마다 1순위 표가 거의 1표씩이라, 다수결로 고르려 해도 한 AI만 꼽은 곳을 고르게 됩니다. 송파구에서 AI끼리 의견이 얼마나 갈리는지가 결과에 그대로 드러납니다.

---

## 구마다 따로 열리는 페이지

[`gu/<구>/`](gu/seoul-songpa/) 주소로 서울 25개 구가 각각 한 페이지씩 열립니다. 예: https://jobless-fish.github.io/ai-haru/gu/seoul-songpa/

- 그 구의 질문 10개마다 AI 6곳의 1순위 가게를 표로 보여 주고, 다수결로 짠 예시 하루와 동선을 보여 줍니다.
- 내용이 첫 HTML에 그대로 들어 있어 검색엔진이 바로 읽을 수 있습니다. `robots.txt`, `sitemap.xml`을 둡니다.
- 페이지마다 제목, 설명(meta description), 공유 그림(og:image, `og/<구>.png`)이 다릅니다.
- "이 구에서 블라인드 결정 게임 하기"를 누르면 `?gu=<구>` 주소로 게임이 그 구를 고른 채 시작됩니다.
- 시작 화면 아래 "서울 25개 구별 AI 추천 비교 페이지"에서 모두 열 수 있습니다.

## GenRank.com으로 이어지는 링크

데이터를 보여 주는 곳마다 그 데이터가 나온 GenRank.com 페이지로 링크를 답니다.

| 어디서 | 링크 |
|---|---|
| 가게를 고른 뒤 공개 화면 | 그 구·업종의 GenRank 순위 `https://www.genrank.com/ko-kr/c/{업종}/r/{구}` (예: [송파 카페](https://www.genrank.com/ko-kr/c/places-cafes/r/seoul-songpa)) |
| 동선의 각 가게 | 위와 같은 구·업종 순위 |
| 동네 룰렛 결과, 회의록 카드, 복사한 텍스트 | 그 구의 GenRank 페이지 `https://www.genrank.com/ko-kr/r/{구}` (예: [송파구](https://www.genrank.com/ko-kr/r/seoul-songpa)) |
| 구 페이지 `gu/{구}/` | 구 전체 순위, 질문마다 구·업종 순위, 예시 하루의 가게마다 순위 |

GenRank 사이트에 아직 공개되지 않은 업종(점심·맛집)은 업종 순위 대신 구 페이지로 연결하고 그렇게 표시합니다. 공개 여부는 `GET /api/v2/regions`의 `leaves[].published`로 판단합니다.

## 매주 새 측정 반영

GenRank.com은 같은 질문을 매주 AI들에게 다시 묻습니다([측정 방법](https://www.genrank.com/methodology?hl=ko)).

- [`scripts/refresh.py`](scripts/refresh.py)는 지금 데이터의 측정 주와 GenRank API가 돌려주는 최신 측정 주(`meta.week_start`)를 비교합니다. 같으면 API를 1번만 쓰고 끝냅니다. 다르면 200개 질문을 다시 받아 `haru.json`, 구 페이지, `sitemap.xml`을 새로 만듭니다.
- [`.github/workflows/refresh.yml`](.github/workflows/refresh.yml)가 매주 월요일 12:23(한국 시간)에 이 스크립트를 돌립니다. 새 측정이 있으면 공유 그림까지 다시 만들어 커밋하고 배포합니다.
- 키는 저장소 비밀값 `GENRANK_API_KEY`로만 받습니다. 없으면 갱신을 건너뜁니다.
- 화면에는 지금 데이터의 측정 주("이 데이터는 2026-12-20 주 측정분")를 시작 화면, 회의록 카드, 데이터 설명에 표시합니다.

---

## GenRank 데이터를 어떻게 쓰나요

이 앱의 모든 가게, 인용문, 출처 링크, 반응 문구는 GenRank가 실제로 기록한 AI 답변에서 나옵니다. 데이터가 없으면 놀이가 성립하지 않습니다.

| 쓰는 데이터 | 어디에 쓰나 |
|---|---|
| `GET /api/v2/regions` 서울 25개 구와 별칭 | 동네 목록, "성수·홍대·잠실" 같은 별칭 검색, 답변 속 동네 이름 찾기 |
| `GET /api/v2/questions/{업종}--{구}/results` 10개 업종 × 25개 구 = 200개 질문 | 질문 원문("마포 카페 추천해 줘"), AI 6곳 각각의 추천 순위, 답변 문장, 인용 출처 |
| AI 6곳: ChatGPT, Claude, Gemini, 구글 AI 개요, 네이버 AI 브리핑, 네이버 AI 탭 | 후보 카드(AI별 1순위 모음), 고른 뒤 공개되는 추천 AI, "○○파" 결과 |
| 질문 결과의 측정 주(`2026-12-20`) | 화면의 측정 주기 표시 |

**데이터에서 계산하는 것**

- **AI 싸움 지수 (0~100):** 한 구의 질문마다 AI를 둘씩 짝지었을 때 1순위 가게가 서로 다른 짝의 비율입니다. 금천구 78부터 강동·도봉·마포·송파 98까지 나옵니다. 95 이상은 "대혼란", 88 이상은 "말다툼 중", 그 밖은 "그나마 사이좋음"입니다.
- **후보 카드:** 한 질문에 AI 6곳이 답한 1순위를 모으고, 같은 가게는 한 장으로 합칩니다. 합친 수가 **1순위 표**입니다.
- **우기기:** 고른 가게를 추천한 AI 말고는 아무도 순위에 올리지 않은 경우입니다.
- **다수결:** 셋 이상의 AI가 같은 가게를 1순위로 꼽은 경우입니다.
- **○○파:** 고른 가게마다 그 가게를 1순위로 꼽은 AI에 한 표씩 더해 가장 많은 AI입니다. 셋 이상이 같으면 "AI 골고루파"입니다.
- **동네(동선):** 답변 문장과 가게 지점명에서 동네 이름을 짐작합니다. 괄호 속 지명, "OO점" 지점명, GenRank 지역 별칭, "OO역", "OO동" 순서로 찾습니다. 짐작이라 틀릴 수 있다고 화면에 밝혀 둡니다.
- **인용문:** 그 AI의 답변 원문에서 해당 가게를 설명한 문장을 뽑아 보여 주고, 답변이 인용한 출처 링크를 붙입니다.

삑이의 반응 문구는 위 규칙에 따라 정해지는 고정 문구입니다. 가게에 대한 평가가 아닙니다.
점심(맛집) 항목은 GenRank.com 공식 사이트에는 아직 공개되지 않은 측정값이며, 화면에도 그렇게 밝혀 두었습니다.

---

## 구조

```
index.html          화면 뼈대 (빌드 없음)
style.css           디자인
js/load.js          데이터 불러오기와 상태 화면: 느린 응답·오류·빈 결과 안내, 다시 시도
js/app.js           게임 진행: 동네 룰렛 → 블라인드 고르기 → 동선 → 회의록
js/api.js           GenRank API 응답(질문 결과)을 받아 하루 카드로 만들기: 실시간 중계 → 응답 사본 순서
js/duo.js           단톡방 궁합 모드: 선택을 링크에 담기·풀기, 궁합 점수, 합의된 하루 규칙
gu/<구>/index.html  구마다 따로 열리는 비교 페이지 25개 (scripts/build_pages.py가 만듦)
og/                 공유 그림 26장 (scripts/build_og.js가 만듦)
docs/               README용 실제 화면
robots.txt, sitemap.xml
haru.json           동네 룰렛용 요약: 구별·업종별 AI 순위 (약 200KB)
api/v2/questions/   GenRank API 질문 결과 응답 사본 200개 (매주 Actions가 받아 앱이 쓰는 필드만 남김)
proxy/worker.js     GenRank API 실시간 중계 (Cloudflare Workers, 키는 비밀 변수)
scripts/
  fetch_seoul.py    GenRank API v2에서 서울 200개 질문 결과 받기
  build_data.py     받은 원본으로 haru.json(요약)·api/v2/(응답 사본) 만들기
  build_pages.py    haru.json으로 구 페이지·sitemap.xml 만들기
  build_og.js       공유 그림 만들기 (Playwright)
  refresh.py        새 주 측정이 나왔으면 위 과정을 다시 실행
design/icons/       시간대 아이콘 원본 SVG (Figma)
```

- 프레임워크 없이 순수 HTML·CSS·JavaScript로 만들었습니다.
- 3D 슬롯 릴과 시작 화면의 AI 궤도는 [three.js](https://threejs.org) r128(cdnjs)로 그립니다. WebGL을 쓸 수 없으면 평면 화면으로 바뀝니다.
- 효과음은 WebAudio로 즉석에서 만듭니다. 오른쪽 위 버튼으로 끌 수 있습니다.
- 회의록 이미지는 canvas로 직접 그려 PNG로 저장합니다.
- 움직임 줄이기 설정을 켠 기기에서는 애니메이션을 멈춥니다.
- 화면 크기에 맞춰 배치를 바꿉니다. 360px 이하 좁은 화면에서는 버튼과 글자를 줄이고 회의록 버튼을 한 줄씩 놓습니다. 760px 이상 넓은 화면에서는 후보 카드를 두 줄로 놓습니다(`style.css` 끝의 `@media` 규칙).
- GenRank API는 브라우저에서 직접 부를 수 없어서(CORS), 브라우저는 키를 숨긴 중계(`proxy/worker.js`)나 매주 받은 응답 사본(`api/v2/`)에서 API 응답을 받아 카드를 만듭니다. 페이지 코드에는 API 키가 없습니다.

## 직접 실행하기

```bash
python3 -m http.server 8000
```

브라우저에서 `http://localhost:8000`을 엽니다. (`index.html`을 파일로 바로 열면 `haru.json`을 못 읽습니다.)

## 데이터 다시 만들기

```bash
GENRANK_API_KEY=발급받은_키 python3 scripts/fetch_seoul.py
python3 scripts/build_data.py
python3 scripts/build_pages.py
python3 -m http.server 8765 & node scripts/build_og.js   # 공유 그림
```

- 원본 응답은 `data/` 폴더에 저장되며 저장소에는 올리지 않습니다.
- 200개 질문을 받는 데 일일 한도 중 약 200회를 씁니다. 분당 30회 제한을 넘지 않게 2.2초씩 쉽니다.

---

## AI 도구 사용 고지

이 작품은 AI 도구의 도움을 받아 만들었습니다.

| 도구 | 쓴 곳 |
|---|---|
| **Claude Code** (Anthropic) | 기획 정리, 앱 코드 전체(HTML·CSS·JS, three.js 장면), 데이터 수집·가공 스크립트, 반응 문구 초안, 진행자 캐릭터 '삑이' SVG 그림, 화면 자동 테스트, 이 README |
| **Figma AI** (벡터 생성) | 시간대 아이콘 5종(커피, 점심, 오후 일정, 운동, 밤) — 원본은 `design/icons/` |
| **Supertonic** (Supertone, 공개 음성 모델) | 시연 영상의 안내 음성 |

제작자는 아이디어 선택, 방향 결정, 화면과 문구 검토·수정 요청을 맡았습니다.
화면에 보이는 가게, 순위, 인용문은 AI가 지어낸 것이 아니라 GenRank가 기록한 실제 AI 답변입니다.

## 출처와 이용 조건

- 데이터 출처: [GenRank.com](https://www.genrank.com). 앱의 시작 화면, 회의록 카드, "이 데이터는 어디서 왔나요"에 출처를 표기합니다.
- 이 저장소의 `haru.json`과 `api/v2/` 사본은 놀이에 필요한 항목만 남긴 것이며, GenRank 지수를 그대로 다시 배포하는 용도가 아닙니다.
- 폰트: Do Hyeon, Noto Sans KR (Google Fonts, SIL Open Font License).
