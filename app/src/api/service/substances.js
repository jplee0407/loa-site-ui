// 기존화학물질 목록 (FR-90, SCR-A-19). 테스트 사이트용이며 서버는 substance 폴더가 같은 일을 한다
import { rows, mutate, now } from '../store/db';
import { BizError, audit, requireAdmin } from './common';
import { byFound, normCas } from '@/domain/search';
import { keKey, substanceBook, substanceErrors } from '@/domain/substance';
import { countNoCas, countOddCas, listDiff, listProblems, productProblems, toSubstance } from '@/domain/substanceList';

export const TEST_MAX_ROWS = 3000; // 브라우저와 공개 저장소에 저장하므로 전체 목록(약 37,000종)은 받지 않는다

/** 하이픈 없이 적은 CAS 번호는 숫자가 모두 같을 때만 찾는다 */
const exactDigits = (cas, q) => ((cas || '').replaceAll('-', '') === q.trim() ? q.trim() : '');
export async function searchSubstances({ q = '', size = 50 } = {}) {
  requireAdmin();
  const all = (await rows('tb_substance')).toSorted((a, b) => a.seq_no - b.seq_no),
    found = byFound(all, q, r => [r.ke_no, r.name_en, r.cas_no, exactDigits(r.cas_no, q)]);
  return { rows: found.slice(0, size), total: found.length };
}

/** 개별 상품 등록 화면이 KE 번호와 영문명을 채우고 견줄 때 쓴다 */
export async function matchSubstance({ cas_no, ke_no } = {}) {
  requireAdmin();
  const list = await rows('tb_substance'),
    cas = normCas(cas_no),
    ke = keKey(ke_no);
  return { in_use: !!list.length, rows: list.filter(r => (cas && r.cas_no === cas) || r.ke_no === ke) };
}

export async function listSubstanceChanges() {
  requireAdmin();
  const list = [...(await rows('tb_substance_change'))].sort((a, b) => b.change_id - a.change_id);
  return { rows: list, total: list.length };
}

export async function previewSubstances({ rows: sent }) {
  requireAdmin();
  requireRows(sent);
  const problems = listProblems(sent),
    list = sent.map(toSubstance),
    products = (await rows('tb_product')).filter(p => p.del_yn !== 'Y');
  return {
    total: list.length,
    no_cas: countNoCas(list),
    odd_cas: countOddCas(list),
    ...listDiff(await rows('tb_substance'), list),
    problem_cnt: problems.length,
    problems: problems.slice(0, 20),
    products: productProblems(products, list)
  };
}

export async function replaceSubstances({ file_nm, rows: sent }) {
  const me = requireAdmin();
  requireRows(sent);
  const [problem] = listProblems(sent);
  if (problem) throw new BizError('목록을 바꾸지 못했습니다. ' + problem);
  const list = sent.map(toSubstance);
  const diff = await mutate(
    'tb_substance',
    r => {
      const counted = listDiff(r, list);
      r.splice(0, r.length, ...list);
      return counted;
    },
    'substance list'
  );
  const change = {
    file_nm: String(file_nm || '').slice(-200),
    total_cnt: list.length,
    no_cas_cnt: countNoCas(list),
    added_cnt: diff.added,
    removed_cnt: diff.removed,
    changed_cnt: diff.changed,
    admin_id: me.id,
    admin_nm: me.name,
    reg_dt: now()
  };
  await mutate('tb_substance_change', (r, nextId) => void r.push({ change_id: nextId(), ...change }), 'substance log');
  await audit('UPLOAD', `기존화학물질 목록 ${list.length.toLocaleString('ko-KR')}종 · ${change.file_nm}`);
  return change;
}

function requireRows(sent) {
  if (!sent?.length) throw new BizError('목록에 물질이 없습니다.');
  if (sent.length > TEST_MAX_ROWS)
    throw new BizError(
      `테스트 사이트에는 ${TEST_MAX_ROWS.toLocaleString('ko-KR')}종까지만 올릴 수 있습니다. 전체 목록은 서버에서 올려 주세요.`
    );
}

/** 엑셀 일괄 등록과 상품 저장에서 견줄 준비 */
export async function openSubstanceBook() {
  const list = await rows('tb_substance');
  return substanceBook(!!list.length, list);
}

/** 상품 한 건을 저장할 때: CAS와 KE 번호를 새로 적거나 바꿨는데 목록과 어긋나면 막는다 */
export async function requireListedNumbers(product, old) {
  if (product.cas_no === old.cas_no && String(product.ke_no || '').trim() === (old.ke_no || '')) return;
  const [problem] = substanceErrors(product, await openSubstanceBook());
  if (problem) throw new BizError(problem.text);
}
