// 입력 칸 자동 하이픈 (2026-12-22): 숫자를 치거나 붙여넣으면 모양대로 바로 바뀜, 커서는 같은 숫자 뒤에 남김
//   <input v-bizno v-model="…">  사업자등록번호 000-00-00000 (가입·관리자 회원 수정·판매자 정보)
//   <input v-tel v-model="…">    전화번호 010-1234-5678 / 02-123-4567 (회사 전화·관리자 전화, 검증은 안 함)
//   <input v-mobile v-model="…"> 휴대폰: 010 을 빼고 1234 5678 만 쳐도 010-1234-5678
// 휴대폰은 숫자 자판(inputmode). 바뀐 값은 input 이벤트로 v-model 에 알림
import { formatBizNo } from '@/domain/bizno';
import { formatTel, formatMobile } from '@/domain/tel';
function mask(fmt, attrs) {
  return {
    mounted(el) {
      Object.entries(attrs).forEach(([k, v]) => {
        if (!el.hasAttribute(k)) el.setAttribute(k, v);
      });
      el._mask = () => {
        const v = el.value,
          f = fmt(v);
        if (f === v) return;
        const pos = el.selectionStart ?? v.length,
          na = Math.min(v.slice(pos).replace(/\D/g, '').length, f.replace(/\D/g, '').length); // 커서 뒤 숫자 수 (앞에 010 이 붙어도 맞음)
        el.value = f;
        let p = f.length,
          c = 0;
        while (p > 0 && c < na) {
          p--;
          if (/\d/.test(f[p])) c++;
        }
        try {
          if (document.activeElement === el) el.setSelectionRange(p, p);
        } catch (e) {
          /* 커서 지정이 안 되는 칸 */
        }
        el.dispatchEvent(new Event('input')); // 같은 값이 되면 위에서 멈춤
      };
      el.addEventListener('input', el._mask);
    },
    unmounted(el) {
      el.removeEventListener('input', el._mask);
    }
  };
}
export const vBizno = mask(formatBizNo, {
  inputmode: 'numeric',
  maxlength: '12',
  autocomplete: 'off',
  placeholder: '000-00-00000'
});
export const vTel = mask(formatTel, { inputmode: 'tel', autocomplete: 'tel' });
export const vMobile = mask(formatMobile, {
  inputmode: 'tel',
  autocomplete: 'tel',
  maxlength: '13',
  placeholder: '010-0000-0000'
});

/** 금액 칸: 3자리마다 쉼표를 넣고 커서를 같은 자리에 둔다. 고치는 동안에는 맨 앞의 0도 남긴다
 * (6,000,000의 6을 지우고 다른 숫자를 넣을 수 있게). 앞의 0은 칸을 떠날 때 정리한다
 * @param {Event} e @param {number} [digits] 받을 숫자 자릿수. 넘는 숫자는 뺀다 @returns {string} 칸에 남은 글자 */
export function typeAmount(e, digits) {
  const el = /** @type {HTMLInputElement} */ (e.target),
    right = el.value.length - (el.selectionStart ?? el.value.length); // 커서 오른쪽에 남은 글자 수
  el.value = el.value
    .replace(/[^0-9]/g, '')
    .slice(0, digits)
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const at = Math.max(0, el.value.length - right);
  el.setSelectionRange(at, at);
  return el.value;
}
