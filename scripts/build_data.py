import json, os, re, glob, shutil
base = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
out_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'haru.json')
regions = json.load(open(f'{base}/regions.json'))['regions']
seoul = {r['slug']: r for r in regions if r['level']=='sigungu' and r['slug'].startswith('seoul-')}
def clean(t):
    t = re.sub(r'\[([^\]]+)\]\((?:https?://)[^)]*\)', r'\1', t)
    t = re.sub(r'\(\[[^\]]*\]\([^)]*\)\)', '', t)
    t = re.sub(r'https?://\S+', '', t)
    t = re.sub(r'\[\d+(?:,\s*\d+)*\]', '', t)
    t = re.sub(r'\[강조 표시 (?:시작|끝)\]', '', t)
    t = t.replace('**','').replace('__','')
    return t
NOTHOOD={'본점','직영점','본사','신관','구관','1호점','2호점','분점','지점','매장'}  # 괄호 속이지만 동네가 아닌 말
STOP=set('운동 이동 활동 감동 자동 행동 노동 연동 진동 공동 작동 변동 충동 출동 가동 구동 기동'.split())
def hood(name, text, reg):
    gu = reg['name_ko'][:-1]
    al = sorted([a for a in reg.get('aliases', []) if not a.endswith('구') and a != gu], key=len, reverse=True)
    def spec(h):
        for a in al:
            if a in h: return a[:-1] if a.endswith('동') and len(a) > 2 else a
        return h
    m = re.search(r'\(([가-힣]{2,6})\)', name)
    if m and m.group(1) != gu and m.group(1) not in NOTHOOD: return spec(m.group(1))
    parts = name.split(); br = None
    for p in parts[1:][::-1]:
        m = re.fullmatch(r'([가-힣]{2,8}?)(?:본점|직영점|점)', p)
        if m: br = spec(m.group(1)); break
    if br and br != gu: return br
    t = clean(text); i = t.find(name)
    if i < 0: i = t.find(parts[0])
    if i >= 0:
        win = t[i:i + len(name) + 90]
        for a in al:
            if a in win: return a[:-1] if a.endswith('동') and len(a) > 2 else a
        m = re.search(r'([가-힣]{2,4})역', win)
        if m and m.group(1) != gu: return m.group(1) + '역'
        m = re.search(r'([가-힣]{2,3})동(?=[\s,·)/])', win)
        if m and m.group(1) + '동' not in STOP: return m.group(1)
    return None
def norm(s): return re.sub(r'[\s·\-()]', '', s).lower()
def quote(text, name):
    lines = []
    for ln in clean(text).split('\n'):
        ln = ln.strip().lstrip('#*->|').strip()
        if '|' in ln or len(ln) < 6: continue
        lines.extend(x.strip() for x in re.split(r'(?<=[.!?요다])\s+', ln) if x.strip())
    parts = name.split()
    keys = [norm(name)]
    if len(parts) > 1 and parts[-1].endswith('점'): keys.append(norm(' '.join(parts[:-1])))
    keys = [k for k in keys if len(k) >= 2]
    for ln in lines:
        n = norm(ln)
        if any(k and k in n for k in keys) and len(ln) > len(name) + 8:
            ln = re.sub(r'\s+', ' ', ln).strip(' :—-')
            return ln if len(ln) <= 110 else ln[:107].rstrip() + '…'
    return None
# 답변 원문 가운데 1순위 가게가 나오는 줄과 그 뒤 3줄만 (앱 사본·페이지가 같은 글을 쓰도록)
def trim_text(text, name):
    if not text or not name: return ''
    lines = text.split('\n'); parts = name.split()
    keys = [norm(name), norm(parts[0])] + ([norm(' '.join(parts[:-1]))] if len(parts) > 1 and parts[-1].endswith('점') else [])
    keys = [k for k in keys if len(k) >= 2]
    keep = [i for i, ln in enumerate(lines) if any(k in norm(clean(ln)) for k in keys)]
    out, prev = [], -2
    for i, ln in enumerate(lines):
        if any(0 <= i - k <= 3 for k in keep):
            if i != prev + 1 and out: out.append('…')   # 뺀 줄 자리 표시
            out.append(ln); prev = i
    return '\n'.join(out)
out = {}
for f in sorted(glob.glob(f'{base}/raw/*.json')):
    d = json.load(open(f))
    slug = d['question']['slug']; leaf, reg = slug.split('--')
    R = seoul[reg]
    ans = {}
    for r in d['responses']:
        ents = [e['name'] for e in sorted(r.get('entities') or [], key=lambda e: e['rank'])]
        cites = [{'d': c['domain'], 'u': c['url'], 't': (c.get('title') or '')[:80]} for c in (r.get('citations') or [])[:2]]
        txt = trim_text(r.get('response_text') or '', ents[0] if ents else '')
        ans[r['model_id']] = {'s': r['status'], 'e': ents[:4], 'q': quote(txt, ents[0]) if ents else None, 'c': cites, 'h': hood(ents[0], txt, R) if ents else None}
    out.setdefault(reg, {})[leaf] = {'q': d['question']['text'], 'w': d['week_start'], 'a': ans}
data = {
  'regions': [{'s': s, 'n': r['name_ko'], 'al': r.get('aliases', []), 'pub': [l['key'] for l in r['leaves'] if l.get('published') and l['key'] in out[s]]} for s, r in sorted(seoul.items(), key=lambda x: x[1]['name_ko']) if s in out],
  'data': out,
}
# 1) 페이지 만들기용 전체 가공본 (저장소에는 안 올림, scripts/build_pages.py가 읽음)
json.dump(data, open(f'{base}/haru_full.json', 'w'), ensure_ascii=False, separators=(',', ':'))
# 2) 앱용 요약 haru.json: 동네 룰렛·싸움 지수에 필요한 AI별 순위만. 하루 카드(문장·출처·동네)는 앱이 API 응답에서 직접 만든다(js/api.js)
slim = {'regions': data['regions'], 'data': {g: {l: {'q': q['q'], 'w': q['w'], 'a': {k: {'s': a['s'], 'e': a['e']} for k, a in q['a'].items()}} for l, q in v.items()} for g, v in out.items()}}
json.dump(slim, open(out_path, 'w'), ensure_ascii=False, separators=(',', ':'))
# 3) GenRank API 응답 사본: API와 같은 경로·같은 모양(api/v2/questions/{질문}/results.json)으로 두되,
#    약관(지수 전체 재배포는 서면 허가 필요)에 맞춰 앱이 쓰는 필드만 남긴다:
#    순위 4곳, 출처 2개, 답변 원문 가운데 1순위 가게가 나오는 줄과 그다음 줄
api_dir = os.path.join(os.path.dirname(out_path), 'api', 'v2', 'questions')
shutil.rmtree(api_dir, ignore_errors=True)
for f in glob.glob(f'{base}/raw/*.json'):
    d = json.load(open(f)); q = d['question']['slug']
    rs = []
    for r in d['responses']:
        ents = sorted(r.get('entities') or [], key=lambda e: e['rank'])[:4]
        rs.append({'model_id': r['model_id'], 'status': r['status'],
                   'entities': [{'name': e['name'], 'rank': e['rank']} for e in ents],
                   'citations': [{k: c.get(k) for k in ('domain', 'url', 'title')} for c in (r.get('citations') or [])[:2]],
                   'response_text': trim_text(r.get('response_text') or '', ents[0]['name'] if ents else '')})
    os.makedirs(f'{api_dir}/{q}', exist_ok=True)
    json.dump({'meta': d['meta'], 'question': {k: d['question'][k] for k in ('slug', 'text')}, 'week_start': d['week_start'], 'responses': rs},
              open(f'{api_dir}/{q}/results.json', 'w'), ensure_ascii=False, separators=(',', ':'))
n = sum(len(v) for v in out.values())
miss = sum(1 for v in out.values() for q in v.values() for a in q['a'].values() if a['e'] and not a['q'])
tot = sum(1 for v in out.values() for q in v.values() for a in q['a'].values() if a['e'])
print('regions', len(out), 'questions', n, 'quotes missing', miss, '/', tot, 'bytes', os.path.getsize(out_path))
