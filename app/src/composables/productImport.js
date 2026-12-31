// 상품 엑셀 일괄 등록 (FR-40, FR-42): 파일 읽기와 묶음으로 나눠 등록하기. 화면은 views/admin/ProductExcel.vue
import { readSheets } from './xlsx';
import { readConfirmed, REVIEW_SHEET } from './importReview';
import { headerRowOf, missingHeaders, readHeader, readValue } from './importForm';

export const CHECK_BATCH = 200; // 한 번에 검증하는 상품 수
export const BATCH = 100; // 한 번에 보내는 상품 수. 서버는 200건까지 받는다
const MAX_DROPS = 2; // 연결이 잇달아 이만큼 끊기면 나머지는 보내지 않는다
const DROPPED = '서버와 연결이 끊겨 등록을 확인하지 못했습니다. 다시 올려 주세요.';

const clean = v => String(v == null ? '' : v).trim();
const guide = message => Object.assign(new Error(message), { code: 'IMPORT_FILE' });

/** '예)'로 시작하는 줄은 양식의 예시. 예전 양식은 CAS 칸에, 지금 양식은 물질명 칸에 적혀 있다 */
const isExample = (head, cells) =>
  head.some((h, c) => h && ['cas_no', 'name_ko'].includes(h.key) && clean(cells[c]).startsWith('예)'));

/** 엑셀 파일 → { items, sheetName, confirmed: 등록자가 "맞음"을 고른 주의 } */
export async function readImportFile(file) {
  const sheets = await readSheets(file),
    sheet = sheets.find(s => s.name !== REVIEW_SHEET && headerRowOf(s.rows) >= 0);
  if (!sheet) throw guide("머리글('CAS No.')을 찾을 수 없습니다. [양식 다운로드]로 받은 양식에 입력해 주세요.");
  const headAt = headerRowOf(sheet.rows),
    head = [...sheet.rows[headAt]].map(readHeader),
    missing = missingHeaders(head);
  if (missing.length)
    throw guide(
      `머리글에서 읽을 수 없는 칸이 있습니다: ${missing.join(', ')}. [양식 다운로드]로 받은 양식의 머리글 이름을 그대로 두고 올려 주세요.`
    );
  // CAS를 빠뜨린 줄도 오류로 알려야 하므로 통화 말고 무엇이든 적힌 줄은 모두 읽는다
  const typed = r => r.some((v, c) => clean(v) && !(head[c] && head[c].currency));
  const rows = sheet.rows
    .map((cells, at) => ({ cells, no: at + 1 }))
    .filter(r => r.no > headAt + 1 && typed(r.cells) && !isExample(head, r.cells));
  if (!rows.length)
    throw guide('등록할 상품이 없습니다. 양식의 머리글 아래 칸에 상품 정보를 입력했는지 확인해 주세요.');
  return {
    items: rows.map(r => ({ row_no: r.no, ...toItem(head, r.cells) })), // row_no: 엑셀 줄 번호
    sheetName: sheet.name,
    confirmed: readConfirmed(sheets)
  };
}

// 양식에 있는 가격 칸만 담는다: 예전 양식처럼 칸이 없는 항목은 지금 가격을 그대로 둔다
function toItem(head, cells) {
  const item = { prices: {} },
    currencies = {};
  head.forEach((h, c) => {
    const value = clean(cells[c]);
    if (!h) return;
    if (h.key) item[h.key] = readValue(h.key, value);
    else if (h.currency) currencies[h.currency] = value.toUpperCase();
    else item.prices[h.price] = [value.replace(/,/g, '') || null, 'KRW'];
  });
  for (const code of Object.keys(item.prices)) item.prices[code][1] = currencies[code] || 'KRW';
  return item;
}

export const newProgress = (total = 0) => ({
  total,
  done: 0,
  created: 0,
  updated: 0, // 이미 있던 상품
  same: 0, // 이미 있던 상품 가운데 내용이 같던 상품
  now: null, // 지금 보낸 묶음의 첫 상품
  failures: [] // [{ item, err }]
});

/** 나눠서 검증하며 progress를 고친다. 한 묶음이라도 받지 못하면 멈춘다. onRows(검증한 줄) */
export async function checkInBatches(items, progress, send, onRows) {
  const earlier_cas = [];
  for (let at = 0; at < items.length; at += CHECK_BATCH) {
    const batch = items.slice(at, at + CHECK_BATCH);
    progress.now = batch[0];
    onRows(await send({ items: batch, earlier_cas }));
    earlier_cas.push(...batch.map(item => item.cas_no || ''));
    progress.done += batch.length;
  }
}

/** 묶음마다 차례로 보내며 progress를 고친다. 실패한 상품이나 묶음이 있어도 끝까지 간다. */
export async function registerInBatches(items, progress, send) {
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
        progress.same += result.same;
        progress.failures.push(...result.failures.map(f => ({ item: batch[f.index], err: f.err })));
      } catch (e) {
        drops++;
        failAll(batch, e && e.code && e.message ? e.message : DROPPED);
      }
    progress.done += batch.length;
  }
}
