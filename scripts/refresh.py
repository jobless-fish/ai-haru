"""GenRank에 새 주 측정이 나왔는지 확인하고, 나왔으면 데이터와 구 페이지를 다시 만듭니다.

사용법:  GENRANK_API_KEY=grk_... python3 scripts/refresh.py
- 지금 index.json의 측정 주와 GenRank가 돌려주는 최신 측정 주(meta.week_start)를 비교합니다.
- 같으면 아무것도 바꾸지 않습니다(API 1회 사용).
- 다르면 data/raw를 비우고 200개 질문을 다시 받아(scripts/fetch_seoul.py)
  응답 사본 api/v2/, index.json, search.json(scripts/derive.js)과 구·질문 페이지, sitemap.xml(scripts/build_pages.js)을 새로 만듭니다.
- GitHub Actions(.github/workflows/refresh.yml)가 매주 월요일에 실행합니다.
결과는 GITHUB_OUTPUT의 changed=true/false 로도 알립니다.
"""
import json, os, glob, subprocess, sys, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
KEY = os.environ.get('GENRANK_API_KEY', '')


def out(changed):
    if os.environ.get('GITHUB_OUTPUT'):
        open(os.environ['GITHUB_OUTPUT'], 'a').write(f'changed={"true" if changed else "false"}\n')


def current_week():
    try:
        return json.load(open(os.path.join(ROOT, 'index.json'), encoding='utf-8')).get('week')
    except FileNotFoundError:
        return None


def latest_week():
    req = urllib.request.Request('https://www.genrank.com/api/v2/questions/places-cafes--seoul-gangnam/results?language=ko',
                                 headers={'Authorization': f'Bearer {KEY}'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)['meta'].get('week_start')


if not KEY:
    print('GENRANK_API_KEY가 없어 갱신을 건너뜁니다.'); out(False); sys.exit(0)
cur, new = current_week(), latest_week()
print('지금 데이터', cur, '/ GenRank 최신', new)
if not new or new == cur:
    print('새 측정 없음'); out(False); sys.exit(0)
for f in glob.glob(os.path.join(ROOT, 'data', 'raw', '*.json')):
    os.remove(f)
subprocess.run([sys.executable, os.path.join(ROOT, 'scripts', 'fetch_seoul.py')], check=True)
for s in ('derive.js', 'build_pages.js'):
    subprocess.run(['node', os.path.join(ROOT, 'scripts', s)], check=True)
if current_week() != new:
    print('받은 데이터의 측정 주가 예상과 다릅니다', current_week()); out(False); sys.exit(1)
print('갱신 완료', new); out(True)
