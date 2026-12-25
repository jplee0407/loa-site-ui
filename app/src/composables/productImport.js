// 상품 엑셀 일괄 등록 (FR-40, FR-42): 파일 읽기와 묶음으로 나눠 등록하기. 화면은 views/admin/ProductExcel.vue
import { readXlsx } from './xlsx';
import { IMPORT_BASE } from './report';

export const BATCH = 100; // 한 번에 보내는 상품 수. 서버는 200건까지 받는다
const MAX_DROPS = 2; // 연결이 잇달아 이만큼 끊기면 나머지는 보내지 않는다
const DROPPED = '서버와 연결이 끊겨 등록을 확인하지 못했습니다. 다시 올려 주세요.';

const clean = v => String(v == null ? '' : v).trim();
const guide = message => Object.assign(new Error(message), { code: 'IMPORT_FILE' });

// A열이 'CAS No.'인 줄을 머리글로 찾고 칸은 이름으로 찾는다(예전 양식도 읽힘). '예)'로 시작하는 줄(예시)은 건너뜀
export async function readImportFile(file) {
  const all = await readXlsx(file);
  const headAt = all.findIndex(r => /^CAS No\./.test(clean(r[0])));
  if (headAt < 0) throw guide("머리글('CAS No.')을 찾을 수 없습니다. [양식 다운로드]로 받은 양식에 입력해 주세요.");
  const head = all[headAt].map(h => clean(h).replace(/\s*\*$/, ''));
  const rows = all.slice(headAt + 1).filter(r => clean(r[0]) && !clean(r[0]).startsWith('예)'));
  if (!rows.length)
    throw guide('등록할 상품이 없습니다. 양식의 머리글 아래 칸에 상품 정보를 입력했는지 확인해 주세요.');
  // 양식에 있는 가격 칸만 읽음: 예전 양식처럼 칸이 없는 항목은 지금 가격을 그대로 둠
  const priceCodes = head.filter(h => / 금액$/.test(h)).map(h => h.replace(/ 금액$/, ''));
  return rows.map(r => toItem(name => (head.includes(name) ? clean(r[head.indexOf(name)]) : ''), priceCodes));
}

function toItem(at, priceCodes) {
  const prices = {};
  for (const code of priceCodes) {
    const amount = at(code + ' 금액').replace(/,/g, '');
    prices[code] = [amount === '' ? null : amount, (at(code + ' 통화') || 'KRW').toUpperCase()];
  }
  return {
    cas_no: at(IMPORT_BASE[0]),
    name_ko: at('물질명'),
    name_en: at('영문명'),
    ke_no: at('KE 번호'),
    max_band: at('최대 톤수(0~3)'),
    sale_yn: at('판매(Y/N)').toUpperCase(),
    kcia_yn: at('화산협(Y/N)').toUpperCase(),
    owner_login: at('실무 담당자 아이디'),
    quote_login: at('견적 담당자 아이디'),
    quote_note: at('견적서 비고'),
    prices
  };
}

export const newProgress = (total = 0) => ({
  total,
  done: 0,
  created: 0,
  updated: 0,
  now: null, // 지금 보낸 묶음의 첫 상품
  failures: [], // [{ item, err }]
  mailFailed: false
});

/** 묶음마다 차례로 보내며 progress를 고친다. 실패한 상품이나 묶음이 있어도 끝까지 간다. */
export async function registerInBatches(items, progress, { send, finish }) {
  let drops = 0;
  const failAll = (batch, err) => progress.failures.push(...batch.map(item => ({ item, err })));
  for (let at = 0; at < items.length; at += BATCH) {
    const batch = items.slice(at, at + BATCH);
    progress.now = batch[0];
    if (drops >= MAX_DROPS) failAll(batch, DROPPED);
    else
      try {
        const result = await send(batch);
        drops = 0;
        progress.created += result.created;
        progress.updated += result.updated;
        progress.failures.push(...result.failures.map(f => ({ item: batch[f.index], err: f.err })));
      } catch (e) {
        drops++;
        failAll(batch, e && e.code && e.message ? e.message : DROPPED);
      }
    progress.done += batch.length;
  }
  try {
    await finish(); // 바뀐 실무 담당자에게 메일
  } catch (e) {
    console.error(e);
    progress.mailFailed = true;
  }
}
