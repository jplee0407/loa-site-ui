# GitHub Contents API 흉내: 쓰기 직후 LAG 초 동안은 이전 내용을 돌려줌(실제 GitHub의 읽기 지연 재현)
import json, base64, time, hashlib, os, re
from urllib.parse import urlparse, unquote
class FakeGH:
    def __init__(s, d, lag=3.0):
        s.v = {}; s.lag = lag; s.log = []
        for f in os.listdir(d):
            if f.endswith('.json'): s._set(f, open(os.path.join(d, f), 'rb').read(), at=0)
    def _set(s, path, data, at=None):
        prev = s.v.get(path); sha = hashlib.sha1(data + str(time.time()).encode()).hexdigest()
        s.v[path] = {'data': data, 'sha': sha, 'at': time.time() if at is None else at, 'prev': prev}
    def get(s, path):
        e = s.v.get(path)
        if not e: return None
        if e['prev'] and time.time() - e['at'] < s.lag: return e['prev']   # 지연된 읽기
        return e
    async def handle(s, route):
        req = route.request; u = urlparse(req.url); path = unquote(re.sub(r'^/repos/[^/]+/[^/]+/contents/', '', u.path))
        if req.method == 'GET':
            e = s.get(path)
            if not e: return await route.fulfill(status=404, body='{}')
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'sha': e['sha'], 'content': base64.b64encode(e['data']).decode()}))
        if req.method == 'PUT':
            b = json.loads(req.post_data); cur = s.v.get(path)
            if cur and b.get('sha') and b['sha'] != cur['sha']: s.log.append(('409', path)); return await route.fulfill(status=409, body='{}')
            s._set(path, base64.b64decode(b['content'])); s.log.append(('PUT', path, b.get('message')))
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'content': {'sha': s.v[path]['sha']}}))
        return await route.continue_()
    async def handle_raw(s, route):
        """올린 파일의 원본 주소(raw.githubusercontent.com). 여기서 올린 적 없는 파일은 진짜 GitHub에서 읽는다 (12-24)"""
        path = unquote(urlparse(route.request.url).path).split('/', 4)[-1]
        e = s.v.get(path)
        if not e: return await route.continue_()
        return await route.fulfill(status=200, content_type='application/octet-stream', body=e['data'])
