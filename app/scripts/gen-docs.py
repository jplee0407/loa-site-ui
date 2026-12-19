# 목업 full.js 의 견적서·신청서 그리기 코드를 앱 모듈로 옮긴다 (화면·PDF 모양을 목업과 같게 유지). 결과: src/domain/docs-render.js
import re, pathlib
root = pathlib.Path(__file__).resolve().parents[2]
L = (root / 'site/full/assets/full.js').read_text(encoding='utf8').split('\n')
def grab(start_pat, end_pat=None, n=None):
    i = next(k for k, l in enumerate(L) if start_pat in l)
    if n: return L[i:i+n]
    j = next(k for k in range(i+1, len(L)) if end_pat in L[k]); return L[i:j]
parts = []
parts += grab('  function esc(s)', n=1) + grab('  function num(n)', n=1)
parts += grab('  function money(v, c)', n=1) + grab('  function toKRW(v, c)', n=1) + grab('  function curs(m)', n=1) + grab('  function hasEUR(m)', n=1)
parts += grab('  function template(m)', n=2) + grab('  function bandOk(m, i)', n=1)
parts += grab('  // 견적 항목 계산', '  function amtText')
parts += grab('  function optText(opt)', n=1) + grab('  function fxNote()', n=1)
parts += grab('  function stampFor(size)', n=1)
parts += grab('  function sealImg(cls)', '  function quoteModal(')
parts += grab('  var WMC = {};', '  var COMMONAPP = {')
parts += grab('  function appDef()', n=1)
parts += grab('  function resolveApp(m) {', '  function paginateQuote(doc)')
parts += grab('  function itemName(k)', n=1)
parts += grab('  function paginateQuote(doc)', '  function savePdf(')
src = '\n'.join(parts)
src = src.replace('window.WMIMG', 'W.WMIMG').replace('window.APPFORMS', 'W.APPFORMS')
src = src.replace('function korDate() { var t = today().split("-");', 'function korDate() { var t = (ctx.date || today()).split("-");')
src = src.replace('var A = { kind:', 'var A = { kind:')
src = src.replace('function issuedAt() { var d = new Date();', 'function issuedAt() { if (ctx.issued) return ctx.issued; var d = new Date();')  # 발급일시: snapshot 값
head = '''// 자동 생성: app/scripts/gen-docs.py (목업 site/full/assets/full.js 에서 복사). 직접 고치지 말고 목업을 고친 뒤 다시 생성
/* eslint-disable */
export function createDocs(ctx) {
  var ITEMS = ctx.ITEMS, ALPHA = ctx.ALPHA, COMMONAPP = ctx.COMMONAPP, FX = ctx.FX, ME = ctx.ME, BANDS = ctx.BANDS, GROUPS = ctx.GROUPS, QM = ctx.QM, WMIMG = ctx.WMIMG;
  var W = { WMIMG: ctx.WMIMG, APPFORMS: ctx.APPFORMS };
  var QSET_DEF = ctx.QSET; function qset() { return ctx.QSET; }
  function mById(id) { return ctx.products.filter(function (m) { return m.id === +id; })[0]; }
  function today() { return ctx.today || new Date().toISOString().slice(0, 10); }
  function $all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function $(s, r) { return (r || document).querySelector(s); }
'''
tail = '''
  return { quoteDoc: quoteDoc, fullApp: fullApp, agreeRows: agreeRows, costRows: costRows, calc: calc, resolveApp: resolveApp, appDiff: appDiff, visItems: visItems, money: money, num: num, optText: optText, template: template, watermark: watermark, bandOk: bandOk, paginateQuote: paginateQuote, itemName: itemName, hasEUR: hasEUR, appNotesHtml: appNotesHtml };
}
'''
out = root / 'app/src/domain/docs-render.js'
out.write_text(head + src + tail, encoding='utf8')
print('written', out, len(src))
