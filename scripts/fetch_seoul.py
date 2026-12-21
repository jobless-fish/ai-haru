"""GenRank API v2에서 서울 25개 구 × 10개 업종의 AI 답변을 내려받습니다.

사용법:  GENRANK_API_KEY=grk_... python3 scripts/fetch_seoul.py
- 키는 환경 변수로만 받고 저장소에는 넣지 않습니다.
- 받은 원본은 data/ 폴더에 저장되며 .gitignore로 저장소에서 제외됩니다.
- 중간에 끊겨도 다시 실행하면 받은 파일은 건너뜁니다.
"""
import json, os, time, urllib.request, urllib.error

API = 'https://www.genrank.com/api/v2'
KEY = os.environ.get('GENRANK_API_KEY', '')
base = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
LEAVES = ['places-cafes', 'places-dining', 'services-beauty-hair', 'services-beauty-nails', 'services-events-florists',
          'services-events-photography', 'services-fitness-yoga', 'services-fitness-gyms', 'services-beauty-spa', 'places-study-cafes']

def get(path):
    req = urllib.request.Request(API + path, headers={'Authorization': f'Bearer {KEY}'} if KEY else {})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()

os.makedirs(f'{base}/raw', exist_ok=True)
if not os.path.exists(f'{base}/regions.json'):
    open(f'{base}/regions.json', 'wb').write(get('/regions?language=ko'))
regions = json.load(open(f'{base}/regions.json'))['regions']
seoul = [r for r in regions if r['level'] == 'sigungu' and r['slug'].startswith('seoul-')]
todo = [(r['slug'], l['key']) for r in seoul for l in r['leaves'] if l['key'] in LEAVES]
print('pairs', len(todo), flush=True)
done = fail = 0
for slug, leaf in todo:
    out = f'{base}/raw/{leaf}--{slug}.json'
    if os.path.exists(out):
        continue
    try:
        open(out, 'wb').write(get(f'/questions/{leaf}--{slug}/results?language=ko'))
        done += 1
    except urllib.error.HTTPError as e:
        fail += 1
        print('FAIL', e.code, leaf, slug, flush=True)
        if e.code == 429:
            time.sleep(60)
    time.sleep(2.2)  # 분당 30회 제한 아래로
print('done', done, 'fail', fail, flush=True)
