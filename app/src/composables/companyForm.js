// 회사 정보 수정 칸 공통 처리 (내 정보·관리자 회원 수정, FR-46·88): 고친 칸만 보내고, 번호를 바꾸면 이미 등록된 회사인지 확인
import { ref, watch } from 'vue';
import { api } from '@/api';
import { bizNoCheck } from '@/domain/bizno';
import { COMPANY_KEYS, changedFields } from '@/domain/company';
const pickCompany = src => Object.fromEntries(COMPANY_KEYS.map(k => [k, (src && src[k]) || '']));

/** @param {() => any} form 화면이 쓰는 입력 객체를 돌려주는 함수 */
export function useCompanyForm(form) {
  const found = ref(null); // 바꾼 번호가 이미 등록된 회사면 그 회사 정보
  let original = {}, // 처음 불러온 값
    base = {}; // 지금 화면에 채워 준 값: 이것과 다른 칸만 저장
  function fill(info) {
    base = pickCompany(info);
    Object.assign(form(), base, { addr_ref: '' }); // 고르던 주소의 참고항목이 다른 회사 주소에 붙지 않게
  }
  function start(src) {
    original = { biz_no: src.biz_no, ...pickCompany(src) };
    base = pickCompany(src);
    found.value = null;
  }
  watch(
    () => form() && form().biz_no,
    async bizNo => {
      if (!form()) return;
      if (found.value) {
        found.value = null;
        fill(original);
      }
      if (bizNo === original.biz_no || bizNoCheck(bizNo) === 'format') return;
      const r = await api.checkBizNo({ biz_no: bizNo }).catch(() => null); // 틀린 번호는 저장할 때 안내
      if (!r || !r.exists || !form() || form().biz_no !== bizNo) return;
      found.value = r;
      fill(r.company);
    }
  );
  const changes = () => ({
    ...changedFields(form(), base),
    ...changedFields(form(), original, ['biz_no'])
  });
  return { found, start, changes };
}
