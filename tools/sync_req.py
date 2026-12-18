# 요구사항 분석서(Claude Doc)에서 내보낸 markdown으로 docs/requirements.md와 docs/screen-list.md 표를 맞춘다.
# 사용: python3 tools/sync_req.py <내보낸.md> <버전> <날짜>
import re, sys, os
src, ver, date = sys.argv[1], sys.argv[2], sys.argv[3]
D = os.path.join(os.path.dirname(__file__), '..', 'docs')
md = open(src, encoding='utf-8').read()
m2 = re.sub(r'\s*\([a-z0-9._-]+@[a-z0-9.-]+\)', '', md)  # 공개 저장소: 메일 주소 제거
body = '## 1. 문서 개요' + m2.split('## 1. 문서 개요', 1)[1]
old = open(os.path.join(D, 'requirements.md'), encoding='utf-8').read()
flow = re.search(r'```mermaid.*?```', old, re.S).group(0)
body = re.sub(r'^\*Diagram:.*\*$', flow, body, flags=re.M)
rows = re.findall(r'^\| (SCR-[PMA]-[\d-]+) \| (.*?) \| (.*?) \|$', md, re.M)
s7 = body.index('## 7. 화면 목록'); s8 = body.index('## 8.')
body = body[:s7] + f'## 7. 화면 목록\n\n화면 {len(rows)}개의 목록과 화면별 관련 요구사항은 [screen-list.md](screen-list.md)에 정리했습니다.\n\n' + body[s8:]
head = re.sub(r'원본은 요구사항 분석서\(v[\d.]+, [\d-]+\)', f'원본은 요구사항 분석서({ver}, {date})', old.split('## 1. 문서 개요')[0])
open(os.path.join(D, 'requirements.md'), 'w', encoding='utf-8').write(head + body)

fr = {}
for f, scr in re.findall(r'^\| (FR-\d+) \| .*? \| (.*?) \|$', md, re.M):
    pre = None
    for tok in [t.strip() for t in scr.split(',')]:
        sid = tok if tok.startswith('SCR-') else ('SCR-' + tok if re.match(r'[PMA]-', tok) else tok)
        fr.setdefault(sid, []).append(f)
done = {os.path.splitext(n)[0] for n in os.listdir(os.path.join(D, 'screens'))}
popup = lambda sid, name: '팝업' if ('팝업' in name or '안내' in name or sid == 'SCR-M-05-1') else '페이지'
NOGRID = ('SCR-A-01', 'SCR-A-01-1', 'SCR-A-02-1', 'SCR-A-04-1', 'SCR-A-04-2', 'SCR-A-04-3', 'SCR-A-05-1', 'SCR-A-07', 'SCR-A-08', 'SCR-A-10')
def tbl(prefix):
    out = '| 화면 ID | 화면명 | 형태 | 주요 내용 | 관련 요구사항 | 화면 설명 |\n| --- | --- | --- | --- | --- | --- |\n'
    for sid, name, desc in rows:
        if sid.split('-')[1] != prefix: continue
        f = list(fr.get(sid, []))
        if prefix == 'A' and sid not in NOGRID: f.append('FR-32')
        if sid == 'SCR-P-01': f += ['FR-08', 'FR-15', 'FR-52', 'FR-53']
        f = sorted(set(f), key=lambda x: int(x[3:]))
        link = f'[{sid}.md](screens/{sid}.md)' if sid in done else '작성 예정'
        out += f'| {sid} | {name} | {popup(sid, name)} | {desc.replace("하단 링크", "바닥글 링크")} | {", ".join(f) or "-"} | {link} |\n'
    return out
p = os.path.join(D, 'screen-list.md'); s = open(p, encoding='utf-8').read()
s = re.sub(r'(## 공통·비회원 \(P\)\n\n).*?(\n## 회원 \(M\))', lambda m: m.group(1) + tbl('P') + m.group(2), s, flags=re.S)
s = re.sub(r'(## 회원 \(M\)\n\n).*?(\n## 관리자 \(A\))', lambda m: m.group(1) + tbl('M') + m.group(2), s, flags=re.S)
s = re.sub(r'(## 관리자 \(A\)\n\n).*', lambda m: m.group(1) + tbl('A'), s, flags=re.S)
cnt = {k: sum(1 for r in rows if r[0].split('-')[1] == k) for k in 'PMA'}
s = re.sub(r'- 화면 수: .*', f'- 화면 수: 공통·비회원 {cnt["P"]}, 회원 {cnt["M"]}, 관리자 {cnt["A"]}, 합계 {len(rows)}', s)
open(p, 'w', encoding='utf-8').write(s)
print('screens', len(rows), cnt, 'FR', len(re.findall(r'^\| FR-\d+ \|', md, re.M)))
