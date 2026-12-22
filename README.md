# AI 단골 판별기

> 친구가 단톡방에 "ChatGPT가 여기 추천했대" 하고 가게를 올렸을 때, 그 가게가 **AI들이 4주 내내 꼽는 단골**인지 **이번 주에만 튀어나온 깜짝 추천**인지 10초 안에 판정하는 서비스.
> AI 6곳(ChatGPT, Claude, Gemini, 구글 AI 개요, 네이버 AI 브리핑, 네이버 AI 탭)이 최근 4주 동안 그 가게를 몇 번 꼽았는지로 판정합니다. 서울 25개 구 × 10개 업종, 200개 질문.

- **바로 해 보기:** https://jobless-fish.github.io/ai-haru/
- **소스 코드:** https://github.com/jobless-fish/ai-haru
- **출처: GenRank.com** 지역 지수 (매주 측정, 지금 데이터는 2026-12-20 주 측정분)

GenRank.com 개발·영상 공모전 2027 **개발 부문** 출품작입니다.

## GenRank.com API 호출 (어디서 부르나)

화면의 모든 판정은 **GenRank.com API v2** `https://www.genrank.com/api/v2` 응답으로 계산합니다. 출처: GenRank.com

| 호출 | 부르는 코드 | 언제 |
|---|---|---|
| `GET https://www.genrank.com/api/v2/regions?language=ko` | [`scripts/fetch_seoul.py`](scripts/fetch_seoul.py) | 서울 25개 구·업종 목록 |
| `GET https://www.genrank.com/api/v2/questions/{업종}--{구}/results?language=ko` (200개) | [`scripts/fetch_seoul.py`](scripts/fetch_seoul.py) | 매주 월요일 [GitHub Actions](.github/workflows/refresh.yml)가 API 키(저장소 비밀 변수)로 호출 |
| 같은 경로, `meta.week_start`만 확인 | [`scripts/refresh.py`](scripts/refresh.py) `latest_week()` | 매주: 새 측정이 나왔으면 다시 받기 |
| 같은 경로, 브라우저 요청을 키를 숨긴 채 중계 | [`proxy/worker.js`](proxy/worker.js) | 중계 주소를 넣으면 화면이 실시간 호출 |
| 받은 응답 → 판정 | [`js/api.js`](js/api.js) `results()`·`analyze()`·`voices()` | 가게·성적판을 열 때마다 브라우저에서 |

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

```js
// js/api.js — 응답의 cells_4w(4주 기록)와 responses(이번 주 답변)로 판정 (줄여 옮김)
for (const c of resp.cells_4w.cells)                       // AI마다 4주 중 몇 주 꼽았나, 평균 순위
  at(c.entity_id).c4[c.model_id] = { n: c.mentions, t: c.trials, r: c.mean_rank };
for (const r of resp.responses) for (const e of r.entities) at(e.id).now[r.model_id] = e.rank;   // 이번 주 순위
p.rate   = Math.round(100 * p.sumN / p.sumT);              // AI 단골 지수 0~100
p.steady = models.filter(m => p.c4[m]?.n >= 3).length;    // 4주 중 3주 이상 꼽은 AI 수
p.badge  = p.steady >= 4 ? 'legend' : p.steady >= 2 ? 'steady'
         : p.nowAI > 0 && p.sumN === p.nowAI ? 'surprise' : ...;   // 이번 주에만 나왔으면 '깜짝'
```

```js
// proxy/worker.js — 브라우저 요청을 GenRank.com API로 중계 (GenRank API는 브라우저 직접 호출(CORS)을 막음)
const up = await fetch(`https://www.genrank.com${url.pathname}?language=ko`,
                       { headers: { Authorization: `Bearer ${env.GENRANK_API_KEY}` } });
```

**응답을 받는 곳:** GenRank API는 다른 사이트의 브라우저 호출(CORS)을 막고, 키를 웹 페이지에 넣을 수도 없습니다. 그래서 ① `index.html`의 `<meta name="genrank-api">`에 중계([`proxy/worker.js`](proxy/worker.js)) 주소가 있으면 실시간으로 받고, ② 없거나 실패하면 GitHub Actions가 매주 같은 API를 불러 **API와 같은 경로·같은 모양**으로 둔 사본 [`api/v2/questions/{질문}/results.json`](api/v2/questions/places-cafes--seoul-songpa/results.json)을 받습니다. 사본에는 GenRank 약관(지수 전체 재배포는 서면 허가 필요)에 맞춰 판정에 쓰는 필드만 남깁니다. 화면에는 카드마다 "GenRank.com API `https://www.genrank.com/api/v2/questions/…/results` 응답으로 계산"과 **출처: GenRank.com**을 적습니다.

## 이 서비스가 아니면 몰랐던 것 (2026-12-20 주, 서울 200개 질문)

GenRank.com은 같은 질문을 매주 AI들에게 다시 묻고, API는 최근 4주 동안 AI마다 그 가게를 몇 주 꼽았는지(`cells_4w`)를 줍니다. 이걸 이번 주 1순위와 겹쳐 보면:

- **이번 주 AI 1순위 1,186개 중 11%(135개)는 지난 3주 동안 어느 AI도 꼽지 않던 곳**입니다. 1순위라고 다 단골은 아닙니다.
- **AI마다 변덕이 다릅니다.** 이번 주 1순위가 그 AI도 처음 꼽은 곳인 비율: ChatGPT 38%, 네이버 AI 브리핑 27%, Gemini 19%, Claude 18%, 구글 AI 개요 18%, **네이버 AI 탭 5%**.
- **4주 내내 AI 4곳 이상이 꼽은 "AI 공인 단골"은 서울 전체에서 97곳**뿐입니다(4주 동안 이름이 나온 가게 12,050곳 중).

숫자는 [`scripts/derive.js`](scripts/derive.js)가 매주 같은 판정 코드(`js/api.js`)로 다시 계산해 첫 화면과 공유 그림에 넣습니다.

## 누가, 언제 쓰나요

- **사용자:** AI에게 "송파 카페 추천해 줘"를 묻거나, 친구가 "AI가 여기 추천하던데?" 하며 가게를 보내는 사람.
- **문제:** AI 추천은 매주 바뀝니다. 지금 받은 1순위가 AI들이 꾸준히 꼽는 곳인지, 이번 주에만 우연히 나온 곳인지 알 길이 없습니다.
- **쓰는 순간:** 약속 장소를 정하기 직전, 단톡방에 AI 추천 가게가 올라왔을 때.
- **다시 오는 이유:** 매주 월요일 새 측정이 들어오면 깜짝 1순위와 단골이 바뀝니다.

## 어떻게 쓰나요 (설명 없이 첫 화면에서)

1. **가게 이름을 넣거나, 친구 메시지를 통째로 붙여 넣습니다.** "ChatGPT가 건대 헬스장은 어게인짐 건대입구역점이 제일 낫대"를 붙여 넣으면 메시지 속 가게(어게인짐 건대입구역점)와 동네·업종(광진구 헬스장)을 찾아 줍니다.
2. **가게 성적표:** 판정(AI 공인 단골 / 꾸준한 단골 / 이번 주 깜짝 / 한 AI의 최애 / 잊혀 가는 중 / 가끔 등장), 단골 지수(0~100), AI 6곳마다 4주 중 꼽은 주·평균 순위·이번 주 순위, 이번 주 AI들이 한 말과 인용 출처.
3. **보내기:** "판정 결과 보내기"(공유 또는 복사)와 "판정 카드 저장"(1080×1350 이미지). 링크를 연 친구는 같은 성적표를 봅니다.
4. **동네·업종 성적판:** 구와 업종을 고르면 이번 주 AI별 1순위와 4주 단골 순위를 나란히 봅니다.

**실제 판정 예시 (2026-12-20 주)**

| 가게 | 판정 | 근거 |
|---|---|---|
| 어게인짐 건대입구역점 (광진 헬스장) | **AI 공인 단골**, 단골 지수 96 | AI 6곳 모두 4주 중 3~4주 꼽음, 이번 주 Claude·네이버 AI 탭 1순위 |
| 트레스드 (송파 카페) | **한 AI의 최애**, 단골 지수 17 | 이번 주 Claude 1순위, Claude는 4주 내내 꼽았지만 다른 AI 5곳은 한 번도 안 꼽음 |
| 스팀비 (강동 카페) | **이번 주 깜짝** | 이번 주 ChatGPT 1순위, 지난 3주엔 어느 AI도 안 꼽음 |

## 판정 규칙 ([`js/api.js`](js/api.js) `BADGE`·`badgeOf()`)

| 판정 | 조건 |
|---|---|
| AI 공인 단골 | AI 4곳 이상이 4주 중 3주 이상 꼽음 |
| 꾸준한 단골 | AI 2~3곳이 4주 중 3주 이상 꼽음 |
| 이번 주 깜짝 | 이번 주에 꼽혔지만, 지난 3주엔 어느 AI도 안 꼽음 |
| 한 AI의 최애 | 한 AI만 3주 이상 꼽고, 다른 AI들의 언급은 합쳐 2번 이하 |
| 잊혀 가는 중 | 전에는 꼽혔지만 이번 주엔 아무도 안 꼽음 |
| 가끔 등장 | 그 밖 |

단골 지수 = AI 6곳 × 4주 동안 꼽힌 횟수 ÷ 24 × 100.

## 빈 결과·느린 응답·오류

- 첫 데이터(`index.json`): 6초 넘으면 "조금 느리네요…", 30초면 중단, 404·깨진 JSON·빈 데이터·네트워크 오류마다 다른 안내와 [다시 시도] ([`js/load.js`](js/load.js)).
- 질문 응답(GenRank API): 15초 시간 초과, 없음(404), 깨짐, AI 답변 0개, 네트워크 오류마다 안내와 [다시 시도] (`js/app.js`의 `load()`).
- 검색 결과 없음: "최근 4주 동안 AI 6곳이 ○○을 꼽은 기록이 없어요. 서울 25개 구 10개 업종만 판정해요."
- 실시간 중계가 실패하면 사본으로 자동 전환합니다.

## 따로 열리는 주소 (검색 노출)

- 가게 성적표: `?q={업종}--{구}&p={가게 이름}` — 예: [어게인짐 건대입구역점](https://jobless-fish.github.io/ai-haru/?q=services-fitness-gyms--seoul-gwangjin&p=%EC%96%B4%EA%B2%8C%EC%9D%B8%EC%A7%90%20%EA%B1%B4%EB%8C%80%EC%9E%85%EA%B5%AC%EC%97%AD%EC%A0%90)
- 구 페이지 25개 [`gu/{구}/`](https://jobless-fish.github.io/ai-haru/gu/seoul-songpa/), 질문 성적판 200개 [`gu/{구}/{업종}/`](https://jobless-fish.github.io/ai-haru/gu/seoul-songpa/places-cafes/): JS 없이 읽히는 HTML, 페이지마다 제목·설명·공유 그림, [`sitemap.xml`](sitemap.xml), [`robots.txt`](robots.txt).

## GenRank.com으로 이어지는 링크

성적판·성적표·구 페이지마다 그 구·업종의 GenRank.com 순위 `https://www.genrank.com/ko-kr/c/{업종}/r/{구}`(사이트에 공개된 업종) 또는 구 페이지 `https://www.genrank.com/ko-kr/r/{구}`로 이어집니다. 측정 방법은 [GenRank.com 방법론](https://www.genrank.com/methodology?hl=ko)으로 연결합니다.

## 구조

```
index.html          화면 뼈대 (빌드 없음). 이번 주 발견 숫자·구 목록은 정적 HTML로도 들어 있음
style.css           디자인 (Pretendard)
js/load.js          첫 데이터 불러오기와 느린 응답·오류·빈 결과 안내, 다시 시도
js/api.js           GenRank API 응답 받기(실시간 중계 → 사본) + 판정 규칙(analyze, BADGE). 브라우저·빌드 공용
js/app.js           찾기(가게 이름·친구 메시지), 성적판, 성적표, 보내기
js/card.js          판정 카드 이미지(1080×1350)
api/v2/questions/   GenRank API 질문 결과 응답 사본 200개 (매주 Actions가 받아 판정에 쓰는 필드만 남김)
index.json          첫 화면용 요약: 이번 주 발견 숫자, 서울 공인 단골, 질문 목록 (약 90KB)
search.json         찾기용 가게 이름 7,651곳 (첫 화면이 뜬 뒤 받음)
gu/                 구 페이지 25개 + 질문 성적판 200개
proxy/worker.js     GenRank API 실시간 중계 (Cloudflare Workers, 키는 비밀 변수, 1시간 캐시)
scripts/
  fetch_seoul.py    GenRank API v2에서 서울 200개 질문 결과 받기
  derive.js         받은 응답 → 사본·index.json·search.json (js/api.js로 판정)
  build_pages.js    구·질문 페이지, 첫 화면 숫자, sitemap.xml
  build_og.js       공유 그림 og/main.png
  refresh.py        새 주 측정이 나왔으면 위 과정을 다시 실행
.github/workflows/refresh.yml   매주 월요일 12:23(한국 시간) 자동 실행
```

## 직접 실행하기

```bash
python3 -m http.server 8000
```

브라우저에서 `http://localhost:8000`을 엽니다. 데이터를 새로 받으려면 `GENRANK_API_KEY=키 python3 scripts/fetch_seoul.py && node scripts/derive.js && node scripts/build_pages.js`를 실행합니다(원본 응답은 `data/`에 저장되고 저장소에는 올리지 않습니다).

## AI 도구 사용 고지

이 작품은 AI 도구의 도움을 받아 만들었습니다.

| 도구 | 쓴 곳 |
|---|---|
| **Claude Code** (Anthropic) | 기획 정리, 데이터 분석, 앱 코드 전체(HTML·CSS·JS), 데이터 수집·가공 스크립트, 화면 자동 테스트, 이 README |

제작자는 아이디어 선택, 방향 결정, 화면과 문구 검토·수정 요청을 맡았습니다.
화면에 보이는 가게, 순위, 답변 문장은 AI가 지어낸 것이 아니라 GenRank가 기록한 실제 AI 답변입니다.

## 출처와 이용 조건

- 데이터 출처: [GenRank.com](https://www.genrank.com). 앱 머리말, 첫 화면, 성적판, 성적표, 판정 카드, 공유 문구에 "출처: GenRank.com"과 측정 주를 표기합니다.
- `api/v2/` 사본과 `index.json`·`search.json`은 판정에 필요한 항목만 남긴 것이며, GenRank 지수를 그대로 다시 배포하는 용도가 아닙니다.
- 폰트: Pretendard (SIL Open Font License).
