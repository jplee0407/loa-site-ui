// 신청서 α 안내의 공통 문구 (FR-49, FR-63): 양식 4종이 함께 쓴다. 이미 발급한 신청서는 발급 당시 문구를 따로 가지고 있다
import { mutate } from '../store/db';
import { audit, BizError, requireAdmin } from './common';
import { ALPHA_KINDS, unknownSlots } from '@/domain/alphaBox';

const MAX_LENGTH = 1000;
function cleanLines(kind, name, value) {
  const lines = (Array.isArray(value) ? value : []).map(t => String(t).trim()).filter(Boolean);
  if (!lines.length) throw new BizError(`α 안내 박스의 '${name}' 문구를 입력해 주세요.`);
  if (lines.join('').length > MAX_LENGTH) throw new BizError(`α 안내 박스의 '${name}' 문구가 너무 깁니다.`);
  const bad = unknownSlots(lines.join('\n'), kind);
  if (bad.length) throw new BizError(`'${name}' 문구에는 ${bad[0]} 자리를 쓸 수 없습니다.`);
  return lines;
}
export async function saveAlphaTexts({ texts }) {
  requireAdmin();
  const saved = ALPHA_KINDS.map(([kind, name]) => ({
    alpha_cd: kind.toUpperCase(),
    alpha_nm: '공통 ' + name,
    lines_json: JSON.stringify(cleanLines(kind, name, texts[kind]))
  }));
  await mutate(
    'tb_app_alpha',
    r =>
      saved.forEach(row => {
        const old = r.find(x => x.alpha_cd === row.alpha_cd);
        if (old) Object.assign(old, row);
        else r.push(row);
      }),
    'alpha texts'
  );
  await audit('UPDATE', '신청서 α 안내 문구');
  return { ok: true };
}
