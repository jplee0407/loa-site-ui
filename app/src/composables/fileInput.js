// 파일 고르기 칸 (2026-12-22): <input type="file" v-file> — 브라우저 언어와 상관없이 한국어 [파일 선택] 버튼 + 고른 파일 이름
// 실제 input 은 그대로 두고(아이디·@change·화면 테스트 그대로) 보이지만 않게 함. 비워지면(value='') 다음 선택 때 이름도 바뀜
function label(el) {
  const fs = el.files ? [...el.files] : [];
  return fs.length === 0
    ? '선택된 파일 없음'
    : fs.length === 1
      ? fs[0].name
      : fs[0].name + ' 외 ' + (fs.length - 1) + '개';
}
export const vFile = {
  mounted(el) {
    const box = document.createElement('span');
    box.className = 'kfile';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn sm kfile-btn';
    btn.textContent = '파일 선택';
    const nm = document.createElement('span');
    nm.className = 'kfile-nm muted';
    nm.textContent = label(el);
    el.parentNode.insertBefore(box, el);
    box.append(el, btn, nm);
    el.classList.add('kfile-in');
    btn.addEventListener('click', () => {
      if (!el.disabled) el.click();
    });
    el._kfile = () => {
      nm.textContent = label(el);
      nm.classList.toggle('muted', !(el.files && el.files.length));
    };
    el.addEventListener('change', el._kfile);
    el._kfileBtn = btn;
  },
  updated(el) {
    if (el._kfile) {
      el._kfile();
      el._kfileBtn.disabled = el.disabled;
    }
  },
  unmounted(el) {
    if (el._kfile) el.removeEventListener('change', el._kfile);
  }
};
