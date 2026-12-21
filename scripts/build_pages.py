"""haru.json으로 구마다 따로 열리는 페이지 25개와 sitemap.xml을 만듭니다.

사용법:  python3 scripts/build_pages.py
- gu/<구 slug>/index.html : 그 구의 질문 10개, AI 6곳의 1순위, 다수결로 짠 예시 하루와 동선
  (내용이 첫 HTML에 들어 있어 검색엔진이 바로 읽을 수 있고, 페이지마다 제목·설명·공유 그림이 다릅니다)
- index.html 의 <!-- gu-links --> 사이에 25개 구 페이지 링크 목록
- sitemap.xml
공유 그림(og/*.png)은 scripts/build_og.js 가 만듭니다.
"""
import json, os, re, html, datetime

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SITE = 'https://jobless-fish.github.io/ai-haru/'
GENRANK = 'https://www.genrank.com'
METHOD = 'https://www.genrank.com/methodology?hl=ko'

AI = {
    'openai/gpt-6-luna': 'ChatGPT', 'anthropic/claude-haiku-5.5': 'Claude', 'google/gemini-3.5-flash-lite': 'Gemini',
    'serpapi/google-ai-overview': '구글 AI 개요', 'serpapi/naver-ai-overview': '네이버 AI 브리핑', 'serpapi/naver-ai-mode': '네이버 AI 탭'}
COL = {
    'openai/gpt-6-luna': '#3d4049', 'anthropic/claude-haiku-5.5': '#c2562f', 'google/gemini-3.5-flash-lite': '#2f6bd8',
    'serpapi/google-ai-overview': '#9a6a00', 'serpapi/naver-ai-overview': '#11864a', 'serpapi/naver-ai-mode': '#0b6b8a'}
LEAF = {
    'places-cafes': '카페', 'places-dining': '맛집', 'services-beauty-hair': '미용실', 'services-beauty-nails': '네일숍',
    'services-events-florists': '꽃집', 'services-events-photography': '사진관', 'services-fitness-yoga': '요가·필라테스',
    'services-fitness-gyms': '헬스장', 'services-beauty-spa': '마사지', 'places-study-cafes': '스터디카페'}
SLOTS = [('10:00', '모닝 커피', ['places-cafes']), ('12:30', '점심', ['places-dining']),
         ('15:00', '오후 일정', ['services-beauty-hair', 'services-beauty-nails', 'services-events-florists', 'services-events-photography']),
         ('18:00', '운동', ['services-fitness-yoga', 'services-fitness-gyms']),
         ('20:30', '하루 마무리', ['places-study-cafes', 'services-beauty-spa'])]

e = lambda s: html.escape(str(s or ''), quote=True)
norm = lambda s: re.sub(r'\s', '', str(s))


def gr_url(slug, leaf=None, pub=()):  # GenRank.com 페이지: 구 /ko-kr/r/{구}, 구 안의 업종 /ko-kr/c/{업종}/r/{구}
    return f'{GENRANK}/ko-kr/c/{leaf}/r/{slug}' if leaf and leaf in pub else f'{GENRANK}/ko-kr/r/{slug}'


def top(q, k):
    a = (q.get('a') or {}).get(k)
    return a if a and a.get('s') == 'ok' and a.get('e') else None


def fight(reg):  # js/app.js의 fight()와 같은 계산
    agree = tot = 0
    for q in reg.values():
        t = [norm(top(q, k)['e'][0]) for k in AI if top(q, k)]
        for i in range(len(t)):
            for j in range(i + 1, len(t)):
                tot += 1; agree += t[i] == t[j]
    return round(100 * (1 - agree / tot)) if tot else 0


def tier(f):
    return '대혼란' if f >= 95 else '말다툼 중' if f >= 88 else '그나마 사이좋음'


def options(q):  # js/app.js의 opts()와 같은 묶음: 같은 가게를 꼽은 AI는 한 카드로
    o = []
    for k in AI:
        a = top(q, k)
        if not a: continue
        f = next((x for x in o if norm(x['name']) == norm(a['e'][0])), None)
        if f: f['ais'].append(k); f['h'] = f['h'] or a.get('h')
        else: o.append({'name': a['e'][0], 'ais': [k], 'h': a.get('h'), 'a': a})
    for x in o:
        x['any'] = sum(1 for k in AI if top(q, k) and any(norm(v) == norm(x['name']) for v in top(q, k)['e']))
    return o


def badge(k):
    return f'<span class="ai" style="--c:{COL[k]}">{e(AI[k])}</span>'


def sample_day(reg):
    """시간대마다 1순위 표가 가장 많은 후보를 고른 '다수결 하루'."""
    day = []
    for t, n, leaves in SLOTS:
        leaf = next((l for l in leaves if l in reg and options(reg[l])), None)
        if not leaf:
            day.append({'t': t, 'n': n, 'leaf': None, 'pick': None}); continue
        o = options(reg[leaf])
        best = max(o, key=lambda x: (len(x['ais']), x['any']))
        day.append({'t': t, 'n': n, 'leaf': leaf, 'pick': best, 'cnt': len(o)})
    return day


CSS = '''*{box-sizing:border-box;min-width:0}
ol.rk{margin:6px 0;padding-left:22px}
.box h3 .ai{margin-right:6px}
body{margin:0;background:#ffd23f;color:#16171c;font:16px/1.6 "Noto Sans KR",system-ui,sans-serif}
main{max-width:720px;margin:0 auto;padding:20px max(4vw,16px) 48px}
a{color:inherit}
.home{display:inline-block;font:400 22px/1 "Do Hyeon",sans-serif;text-decoration:none;padding:10px 14px;border:3px solid #16171c;border-radius:14px;background:#fff;box-shadow:0 4px 0 #16171c}
h1{font:400 clamp(36px,9vw,56px)/1.05 "Do Hyeon",sans-serif;margin:22px 0 8px}
h2{font:400 26px/1.2 "Do Hyeon",sans-serif;margin:34px 0 10px}
h3{font:400 21px/1.25 "Do Hyeon",sans-serif;margin:0 0 6px}
.lead{font-size:18px;font-weight:700;margin:0 0 16px}
.cta{display:flex;align-items:center;justify-content:center;min-height:62px;border:3px solid #16171c;border-radius:20px;background:#ff4d2e;color:#fff;font:400 26px/1 "Do Hyeon",sans-serif;text-decoration:none;box-shadow:0 6px 0 #16171c;margin:18px 0}
.box{background:rgba(255,255,255,.82);border-radius:18px;padding:14px 16px;margin:10px 0}
.big{font:400 44px/1 "Do Hyeon",sans-serif;color:#ff4d2e}
ol.day{list-style:none;margin:0;padding:0;display:grid;gap:8px}
ol.day li{display:grid;grid-template-columns:70px minmax(0,1fr);gap:10px;background:rgba(255,255,255,.82);border-radius:14px;padding:10px 12px}
ol.day b{font:400 20px/1.2 "Do Hyeon",sans-serif}
ol.day strong{display:block;font:400 22px/1.15 "Do Hyeon",sans-serif}
ol.day small,.muted{color:#4a4c55;font-size:14px}
.route{font:400 24px/1.3 "Do Hyeon",sans-serif}
table{width:100%;border-collapse:collapse;background:rgba(255,255,255,.82);border-radius:14px;overflow:hidden;font-size:15px}
th,td{text-align:start;padding:8px 10px;border-bottom:1px solid rgba(0,0,0,.08);vertical-align:top}
th{font-weight:700;white-space:nowrap}
td.n{font-weight:700}
.ai{display:inline-block;padding:2px 10px;border-radius:99px;background:var(--c,#333);color:#fff;font:700 13px/1.5 "Noto Sans KR",sans-serif;white-space:nowrap}
.q{margin:26px 0 8px}
.gus{display:flex;flex-wrap:wrap;gap:6px;padding:0;list-style:none}
.gus a{display:inline-block;padding:6px 10px;border-radius:10px;background:rgba(255,255,255,.82);text-decoration:none;font-weight:700}
footer{margin-top:40px;font-size:14px;color:#3b3c44}
@media(max-width:380px){th,td{padding:6px 6px;font-size:14px}ol.day li{grid-template-columns:58px minmax(0,1fr)}.cta{font-size:22px}}
@media(min-width:760px){ol.day{grid-template-columns:1fr 1fr}ol.day li:last-child{grid-column:span 2}}
'''


def page(r, reg, f, all_regions):
    slug, gu = r['s'], r['n']
    pub = r.get('pub', [])
    short = gu[:-1]
    w = next(iter(reg.values()))['w']
    day = sample_day(reg)
    picks = [d for d in day if d['pick']]
    hoods = []
    for d in picks:
        h = d['pick']['h']
        if h and (not hoods or hoods[-1] != h): hoods.append(h)
    url = f'{SITE}gu/{slug}/'
    title = f'서울 {gu} AI 추천 비교: 싸움 지수 {f} {tier(f)} | AI가 짜준 하루'
    first = picks[0]['pick']['name'] if picks else ''
    desc = (f'“{short} 카페 추천해 줘” 같은 질문 {len(reg)}개에 ChatGPT·Claude·Gemini·구글·네이버 AI 6곳이 꼽은 1순위를 비교했어요. '
            f'AI 싸움 지수 {f}. 다수결로 짠 하루는 {first}에서 시작해요. {w} 주 GenRank.com 측정.')
    rows = []
    for d in day:
        p = d['pick']
        if not p:
            rows.append(f'<li><b>{d["t"]}</b><div><strong>자유시간</strong><small>{e(d["n"])} · 이 시간대 답변 없음</small></div></li>'); continue
        rows.append(f'<li><b>{d["t"]}</b><div><strong>{e(p["name"])}</strong><small>{e(d["n"])} · {e(LEAF[d["leaf"]])} · '
                    f'후보 {d["cnt"]}곳 중 1순위 표 {len(p["ais"])} · {e(" · ".join(AI[k] for k in p["ais"]))}'
                    f'{" · " + e(p["h"]) + " 근처" if p["h"] else ""} · <a href="{gr_url(slug, d["leaf"], pub)}" rel="noopener">GenRank 순위</a></small></div></li>')
    qs = []
    for leaf, q in reg.items():
        o = options(q)
        trs = ''.join(
            f'<tr><th>{badge(k)}</th><td class="n">{e(top(q, k)["e"][0]) if top(q, k) else "대답 없음"}</td>'
            f'<td>{e(top(q, k).get("h") or "") if top(q, k) else ""}</td></tr>' for k in AI)
        most = max(o, key=lambda x: len(x['ais'])) if o else None
        note = ('AI가 하나도 가게를 꼽지 않았어요.' if not o else
                f'1순위가 {len(o)}곳으로 갈렸어요.' + (f' {e(most["name"])}을(를) {len(most["ais"])}곳이 함께 꼽았어요.' if len(most['ais']) > 1 else ' 겹친 1순위가 하나도 없어요.'))
        link = (f'<a href="{gr_url(slug, leaf, pub)}" rel="noopener">GenRank.com {e(gu)} {e(LEAF.get(leaf, leaf))} 순위 ↗</a>' if leaf in pub
                else f'<a href="{gr_url(slug)}" rel="noopener">GenRank.com {e(gu)} 페이지 ↗</a> (이 업종 순위는 아직 사이트에 공개 전)')
        qs.append(f'<section><h3 class="q"><a href="{leaf}/">“{e(q["q"])}”</a> <span class="muted">{e(LEAF.get(leaf, leaf))}</span></h3>'
                  f'<p class="muted">{link}</p>'
                  f'<p class="muted">{note}</p><table><thead><tr><th>AI</th><th>1순위 가게</th><th>동네(짐작)</th></tr></thead><tbody>{trs}</tbody></table></section>')
    others = ''.join(f'<li><a href="../{x["s"]}/">{e(x["n"])}</a></li>' for x in all_regions if x['s'] != slug)
    return f'''<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="AI가 짜준 하루">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}og/{slug}.png">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:locale" content="ko_KR">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffd23f">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Do+Hyeon&family=Noto+Sans+KR:wght@400;700&display=swap">
<style>{CSS}</style>
</head>
<body>
<main>
<a class="home" href="../../">← AI가 짜준 하루</a>
<h1>서울 {e(gu)}, AI 6곳의 추천은 얼마나 갈릴까</h1>
<p class="lead">{e(short)}에서 오늘 어디 갈지, AI 6곳의 실제 1순위 추천을 비교하고 블라인드로 골라 정해 보세요.</p>
<a class="cta" href="../../?gu={slug}">{e(gu)}에서 블라인드 결정 게임 하기</a>
<div class="box"><span class="big">{f}</span> AI 싸움 지수 · {tier(f)}
<p><a href="{gr_url(slug)}" rel="noopener">GenRank.com에서 {e(gu)} 전체 순위 보기 ↗</a></p>
<p class="muted">같은 질문에 AI를 둘씩 짝지었을 때 1순위 가게가 서로 다른 짝의 비율(0~100)이에요. 높을수록 AI마다 딴소리를 해요.</p></div>

<h2>다수결로 짠 {e(gu)} 하루 (예시)</h2>
<p class="muted">시간대마다 1순위 표를 가장 많이 받은 가게를 골랐어요. 게임에서는 AI 이름을 가린 채 직접 고릅니다.</p>
<ol class="day">{''.join(rows)}</ol>
<p class="route">동선: {e(" → ".join(hoods)) if hoods else "동네 미상"}</p>

<h2>질문별 AI 6곳의 1순위</h2>
{''.join(qs)}

<h2>서울 다른 구</h2>
<ul class="gus">{others}</ul>

<footer>
<p>출처: <a href="{gr_url(slug)}" rel="noopener">GenRank.com {e(gu)} 지역 지수</a>. GenRank.com은 같은 질문을 매주 AI들에게 다시 묻습니다(<a href="{METHOD}" rel="noopener">측정 방법</a>). 이 페이지는 {e(w)} 주 측정분입니다.</p>
<p>동네 이름은 AI 답변과 지점명에서 짐작한 것이라 틀릴 수 있습니다. 점심(맛집) 항목은 GenRank.com 공식 사이트에는 아직 공개되지 않은 측정값입니다.</p>
</footer>
</main>
</body>
</html>
'''


def head(title, desc, url, img):
    return f"""<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="AI가 짜준 하루">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{img}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:locale" content="ko_KR">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffd23f">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Do+Hyeon&family=Noto+Sans+KR:wght@400;700&display=swap">
<style>{CSS}</style>
</head>
"""


def qpage(r, leaf, q, reg):
    """질문 하나의 페이지: gu/<구>/<업종>/ — AI 6곳의 추천 순위·답변 문장·출처"""
    slug, gu = r['s'], r['n']
    pub = r.get('pub', [])
    o = options(q)
    url = f'{SITE}gu/{slug}/{leaf}/'
    lname = LEAF.get(leaf, leaf)
    most = max(o, key=lambda x: (len(x['ais']), x['any'])) if o else None
    title = f'“{q["q"]}” AI 6곳의 1순위 비교 | AI가 짜준 하루'
    desc = (f'ChatGPT·Claude·Gemini·구글·네이버 AI에 “{q["q"]}”라고 물었더니 1순위가 {len(o)}곳으로 갈렸어요. '
            + (f'가장 많이 꼽힌 곳은 {most["name"]}({len(most["ais"])}곳). ' if most else '') + f'{q["w"]} 주 GenRank.com 측정.')
    cards = []
    for k in AI:
        a = top(q, k)
        if not a:
            cards.append(f'<div class="box"><h3>{badge(k)}</h3><p class="muted">이번 주에는 가게를 꼽지 않았어요.</p></div>'); continue
        c = (a.get('c') or [None])[0]
        rank = ''.join(f'<li>{e(x)}</li>' for x in a['e'])
        cards.append(f'<div class="box"><h3>{badge(k)} 1순위 {e(a["e"][0])}{" · " + e(a["h"]) + " 근처" if a.get("h") else ""}</h3>'
                     f'<ol class="rk">{rank}</ol>' + (f'<p>“{e(a["q"])}”</p>' if a.get('q') else '') +
                     (f'<p class="muted">인용 출처: <a href="{e(c["u"])}" rel="noopener">{e(c["d"])}</a></p>' if c else '') + '</div>')
    verdict = ('AI가 하나도 가게를 꼽지 않았어요.' if not o else
               f'1순위가 {len(o)}곳으로 갈렸어요. ' + (f'{e(most["name"])}을(를) {len(most["ais"])}곳({e(" · ".join(AI[k] for k in most["ais"]))})이 함께 꼽았어요.' if len(most['ais']) > 1 else '겹친 1순위가 하나도 없어요.'))
    gr = (f'<a href="{gr_url(slug, leaf, pub)}" rel="noopener">GenRank.com {e(gu)} {e(lname)} 순위 ↗</a>' if leaf in pub
          else f'<a href="{gr_url(slug)}" rel="noopener">GenRank.com {e(gu)} 페이지 ↗</a> (이 업종 순위는 아직 사이트에 공개 전)')
    others = ''.join(f'<li><a href="../{l}/">{e(LEAF.get(l, l))}</a></li>' for l in reg if l != leaf)
    return head(title, desc, url, f'{SITE}og/{slug}.png') + f"""<body>
<main>
<a class="home" href="../">← 서울 {e(gu)} 비교</a>
<h1>“{e(q["q"])}”</h1>
<p class="lead">AI 6곳에 같은 질문을 했을 때 각자 꼽은 가게 순위와 답변 문장, 인용 출처예요. {verdict}</p>
<a class="cta" href="../../../?gu={slug}">{e(gu)}에서 블라인드 결정 게임 하기</a>
<p>{gr} · {e(q["w"])} 주 측정</p>
{''.join(cards)}
<h2>{e(gu)}의 다른 질문</h2>
<ul class="gus">{others}</ul>
<footer><p>출처: <a href="{gr_url(slug, leaf, pub)}" rel="noopener">GenRank.com</a> 지역 지수. GenRank.com은 같은 질문을 매주 AI들에게 다시 묻습니다(<a href="{METHOD}" rel="noopener">측정 방법</a>). 동네 이름은 답변에서 짐작한 것이라 틀릴 수 있습니다.</p></footer>
</main>
</body>
</html>
"""


def insight(D):
    """서울 전체 질문에서 AI 1순위가 얼마나 겹치나: 시작 화면의 '왜 이름을 가리나' 근거"""
    import itertools
    from collections import Counter
    tot = diff = maj = 0; solo = {k: [0, 0] for k in AI}; pair = {}
    for reg in D['data'].values():
        for q in reg.values():
            t = {k: norm(top(q, k)['e'][0]) for k in AI if top(q, k)}
            if len(t) < 2: continue
            tot += 1; c = Counter(t.values())
            diff += len(c) == len(t); maj += c.most_common(1)[0][1] >= 3
            for k, v in t.items():
                others = {norm(x) for kk in AI if kk != k and top(q, kk) for x in top(q, kk)['e']}
                solo[k][1] += 1; solo[k][0] += v not in others
            for a, b in itertools.combinations(t, 2):
                pr = pair.setdefault((a, b), [0, 0]); pr[1] += 1; pr[0] += t[a] == t[b]
    pc = lambda x, y: round(100 * x / y) if y else 0
    hi = max(pair.items(), key=lambda z: z[1][0] / z[1][1]); lo = min(pair.items(), key=lambda z: z[1][0] / z[1][1])
    sk = max(solo, key=lambda k: solo[k][0] / solo[k][1])
    return {'tot': tot, 'diff': pc(diff, tot), 'maj': pc(maj, tot),
            'hi': (AI[hi[0][0]], AI[hi[0][1]], pc(*hi[1])), 'lo': (AI[lo[0][0]], AI[lo[0][1]], pc(*lo[1])),
            'solo': (AI[sk], pc(*solo[sk]))}


def main():
    D = json.load(open(os.path.join(ROOT, 'data', 'haru_full.json'), encoding='utf-8'))  # scripts/build_data.py가 만든 전체 가공본
    regs = [r for r in D['regions'] if D['data'].get(r['s'])]
    F = {r['s']: fight(D['data'][r['s']]) for r in regs}
    meta = {}
    for r in regs:
        d = os.path.join(ROOT, 'gu', r['s']); os.makedirs(d, exist_ok=True)
        open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(page(r, D['data'][r['s']], F[r['s']], regs))
        for leaf, q in D['data'][r['s']].items():
            os.makedirs(os.path.join(d, leaf), exist_ok=True)
            open(os.path.join(d, leaf, 'index.html'), 'w', encoding='utf-8').write(qpage(r, leaf, q, D['data'][r['s']]))
        day = sample_day(D['data'][r['s']])
        meta[r['s']] = {'n': r['n'], 'f': F[r['s']], 't': tier(F[r['s']]),
                        'day': [{'t': x['t'], 'name': x['pick']['name'] if x['pick'] else '자유시간'} for x in day]}
    json.dump(meta, open(os.path.join(ROOT, 'og', 'regions.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    # index.html 의 구 링크 목록
    p = os.path.join(ROOT, 'index.html'); s = open(p, encoding='utf-8').read()
    links = ''.join(f'<li><a href="gu/{r["s"]}/">{e(r["n"])} <span>{F[r["s"]]}</span></a> <a class="gr" href="{gr_url(r["s"])}" rel="noopener">GenRank</a></li>'
                    for r in sorted(regs, key=lambda r: -F[r['s']]))
    s = re.sub(r'<!-- gu-links -->.*?<!-- /gu-links -->', f'<!-- gu-links --><ul class="gulist">{links}</ul><!-- /gu-links -->', s, flags=re.S)
    w = next(iter(next(iter(D['data'].values())).values()))['w']  # 측정 주를 첫 HTML에 바로 적기
    I = insight(D)
    ex = next(r for r in regs if r['s'] == 'seoul-songpa')
    day = sample_day(D['data'][ex['s']]); hoods = []
    for x in day:
        h = x['pick']['h'] if x['pick'] else None
        if h and (not hoods or hoods[-1] != h): hoods.append(h)
    rows = ''.join(f'<li><b>{x["t"]}</b> {e(x["pick"]["name"]) if x["pick"] else "자유시간"}'
                   f'{" <small>" + e(" · ".join(AI[k] for k in x["pick"]["ais"])) + " 1순위</small>" if x["pick"] else ""}</li>' for x in day)
    why = (f'<section class="why" aria-labelledby="why-h"><h2 id="why-h">왜 AI 이름을 가리고 고르나요</h2>'
           f'<p>서울 {I["tot"]}개 질문을 AI 6곳에 똑같이 물었더니, <b>{I["diff"]}%는 1순위가 6곳 모두 달랐고</b> 셋 이상이 같은 곳을 꼽은 건 {I["maj"]}%뿐이었어요. '
           f'AI 추천은 정답이 아니라 <b>의견</b>이에요. 그래서 누가 말했는지 모른 채 가게만 보고 고르고, 고른 뒤에 누구 의견이었는지 확인해요.</p>'
           f'<ul><li>1순위가 가장 자주 겹치는 짝: {e(I["hi"][0])}·{e(I["hi"][1])} ({I["hi"][2]}%)</li>'
           f'<li>가장 안 겹치는 짝: {e(I["lo"][0])}·{e(I["lo"][1])} ({I["lo"][2]}%)</li>'
           f'<li>혼자 우기기 1등: {e(I["solo"][0])}, 1순위의 {I["solo"][1]}%를 다른 AI는 순위에도 안 올렸어요</li></ul>'
           f'<h3>이렇게 끝나요: 송파구 다수결 하루 (예시)</h3><ol class="exday">{rows}</ol>'
           f'<p>동선 {e(" → ".join(hoods)) if hoods else "동네 미상"} · 다 고르면 “블라인드로 골랐더니 당신은 ○○파” 회의록이 나와요. '
           f'<a href="gu/seoul-songpa/">송파구 전체 비교</a></p>'
           f'<h3>단톡방 궁합 모드</h3><p>다 고른 뒤 <b>“단톡방에 궁합 링크 보내기”</b>를 누르면 내 선택이 담긴 링크가 나와요(서버 없이 주소에만 담아요). '
           f'친구가 열면 같은 동네·같은 후보 카드로 블라인드로 고르고, 고를 때마다 “친구도 같은 곳!”인지 바로 보여요. '
           f'끝나면 <b>궁합 점수</b>, “나는 ○○파, 친구는 ○○파”, 그리고 같은 곳은 그대로·갈린 곳은 AI 다수결로 합친 <b>합의된 하루</b>가 나와요. '
           f'AI끼리도 {I["diff"]}%는 의견이 다 갈리는데, 둘은 얼마나 맞을까요?</p></section>')
    s = re.sub(r'<!-- why -->.*?<!-- /why -->', f'<!-- why -->{why}<!-- /why -->', s, flags=re.S)
    json.dump(I, open(os.path.join(ROOT, 'og', 'insight.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    s = re.sub(r'<span id="wk">[^<]*</span>', f'<span id="wk">GenRank는 매주 측정 · 이 데이터는 {w} 주 측정분</span>', s)
    open(p, 'w', encoding='utf-8').write(s)
    # sitemap
    today = datetime.date.today().isoformat()
    urls = [SITE] + [f'{SITE}gu/{r["s"]}/' for r in regs] + [f'{SITE}gu/{r["s"]}/{l}/' for r in regs for l in D['data'][r['s']]]
    open(os.path.join(ROOT, 'sitemap.xml'), 'w').write(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
        ''.join(f'  <url><loc>{u}</loc><lastmod>{today}</lastmod><changefreq>weekly</changefreq></url>\n' for u in urls) + '</urlset>\n')
    print('pages', len(regs))


if __name__ == '__main__':
    main()
