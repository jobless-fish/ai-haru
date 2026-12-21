import json, os, re, glob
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
out = {}
for f in sorted(glob.glob(f'{base}/raw/*.json')):
    d = json.load(open(f))
    slug = d['question']['slug']; leaf, reg = slug.split('--')
    R = seoul[reg]
    ans = {}
    for r in d['responses']:
        ents = [e['name'] for e in sorted(r.get('entities') or [], key=lambda e: e['rank'])]
        cites = [{'d': c['domain'], 'u': c['url'], 't': (c.get('title') or '')[:80]} for c in (r.get('citations') or [])[:2]]
        ans[r['model_id']] = {'s': r['status'], 'e': ents[:4], 'q': quote(r.get('response_text') or '', ents[0]) if ents else None, 'c': cites, 'h': hood(ents[0], r.get('response_text') or '', R) if ents else None}
    out.setdefault(reg, {})[leaf] = {'q': d['question']['text'], 'w': d['week_start'], 'a': ans}
data = {
  'regions': [{'s': s, 'n': r['name_ko'], 'al': r.get('aliases', []), 'pub': [l['key'] for l in r['leaves'] if l.get('published') and l['key'] in out[s]]} for s, r in sorted(seoul.items(), key=lambda x: x[1]['name_ko']) if s in out],
  'data': out,
}
json.dump(data, open(out_path, 'w'), ensure_ascii=False, separators=(',', ':'))
n = sum(len(v) for v in out.values())
miss = sum(1 for v in out.values() for q in v.values() for a in q['a'].values() if a['e'] and not a['q'])
tot = sum(1 for v in out.values() for q in v.values() for a in q['a'].values() if a['e'])
print('regions', len(out), 'questions', n, 'quotes missing', miss, '/', tot, 'bytes', os.path.getsize(out_path))
