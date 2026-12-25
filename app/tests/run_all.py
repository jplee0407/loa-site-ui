# 화면 자동 테스트 전체 실행기 (2026-12-21, 이관 준비 8-2 #4)
#
#   python tests/run_all.py                          # 기본 대상(localhost:4173) 전체
#   python tests/run_all.py https://대상주소/app/      # 대상 주소만 바꿔 전체
#   python tests/run_all.py --only buyer,admin       # 일부만
#   python tests/run_all.py --skip-slow              # 오래 걸리는 것(보안 40초·운영 전 확인 3분) 빼고
#
# 각 테스트를 차례로 실행하고 마지막 '결과: n / m 통과' 줄을 모아 표로 보여 준다.
# 하나라도 실패하면 종료 코드 1 (GitHub Actions 등에서 '실패'로 표시됨).
import os, re, subprocess, sys, time, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from conf import target

# (이름, 파일, 추가 환경변수, 오래 걸림)
SUITES = [
    ('phase1', 'e2e_phase1.py', {}, False),
    ('buyer', 'e2e_buyer.py', {}, False),
    ('admin', 'e2e_admin.py', {}, False),
    ('admin-gh3', 'e2e_admin.py', {'GH_LAG': '3'}, False),   # GitHub 저장 지연 흉내
    ('quote', 'e2e_quote.py', {}, False),
    ('inquiry', 'e2e_inquiry.py', {}, False),   # 문의·1,000톤 이상·적용 환율 (12-23)
    ('order', 'e2e_order.py', {}, False),   # 후발·변경등록 금액·문서·권한 (12-23)
    ('security', 'e2e_security.py', {}, True),
    ('seo', 'e2e_seo.py', {}, False),
    ('tabs', 'e2e_tabs.py', {}, False),
    ('lists', 'e2e_lists.py', {}, False),
    ('preprod', 'e2e_preprod.py', {}, True),
    ('ops', 'e2e_ops.py', {}, False),
    ('aggrid', 'e2e_aggrid.py', {}, False),   # AG Grid 시범(감사로그)
]


def arg(name):
    a = sys.argv[1:]
    return a[a.index(name) + 1] if name in a and a.index(name) + 1 < len(a) else None


def main():
    url = target()
    only = set((arg('--only') or '').split(',')) - {''}
    slow = '--skip-slow' not in sys.argv
    part = arg('--part')  # 한 묶음 안의 주제만 (지금은 ops: stop, owner, import, excel)
    if part and only != {'ops'}:
        print('--part 는 --only ops 와 함께 씁니다'); sys.exit(2)
    try:
        urllib.request.urlopen(url, timeout=10)
    except Exception as e:
        print(f'대상 주소에 연결할 수 없습니다: {url}\n  ({e})\n  로컬이면 다른 창에서 먼저 실행: npm run build ; npx vite preview --port 4173')
        sys.exit(2)
    print(f'대상: {url}\n')
    rows, bad = [], 0
    for name, f, env, is_slow in SUITES:
        if only and name not in only:
            continue
        if is_slow and not slow:
            rows.append((name, '건너뜀', '-', 0)); continue
        t = time.time()
        p = subprocess.run([sys.executable, os.path.join(HERE, f), url, *(['--part', part] if part else [])], env={**os.environ, 'PYTHONIOENCODING': 'utf-8', **env},
                           capture_output=True, text=True, encoding='utf-8', errors='replace')
        out = p.stdout + p.stderr
        m = re.findall(r'결과:\s*(\d+)\s*/\s*(\d+)', out)
        score = f'{m[-1][0]}/{m[-1][1]}' if m else '?'
        ok = p.returncode == 0 and bool(m)
        if not ok:
            bad += 1
            fails = [l for l in out.splitlines() if l.startswith('FAIL') or 'Error' in l][:8]
            print(f'[{name}] 실패 {score}\n  ' + '\n  '.join(fails or out.splitlines()[-8:]) + '\n')
        rows.append((name, '통과' if ok else '실패', score, time.time() - t))
        print(f'  {name:<10} {"통과" if ok else "실패"}  {score:<7} {time.time() - t:5.0f}초', flush=True)
    print('\n' + ('전체 통과' if not bad else f'실패 {bad}건') + f'  ({sum(r[3] for r in rows):.0f}초)')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
