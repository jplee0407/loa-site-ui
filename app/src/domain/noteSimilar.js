// 개별 비고에 공통 비고와 같거나 비슷한 문구를 또 적었는지 찾는다 (FR-85, 12-31). 글자를 두 자씩 끊어 겹치는 비율로 본다
const SIMILAR_RATE = 0.7; // 짧은 쪽의 두 글자 묶음 가운데 이만큼 겹치면 비슷한 문구
const MIN_PAIRS = 4; // 이보다 짧은 줄은 비교하지 않는다

/** 견적서에서 같은 줄인지 볼 때: 앞뒤 빈칸만 뺀 줄 @param {string} text @returns {string[]} */
export const noteLines = text =>
  String(text || '')
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean);
/** 띄어쓰기와 기호를 빼고 견준다 */
const lettersOf = line => line.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
const pairsOf = letters =>
  new Set(Array.from({ length: Math.max(0, letters.length - 1) }, (_, i) => letters.slice(i, i + 2)));

function overlap(a, b) {
  const [small, big] = [pairsOf(a), pairsOf(b)].sort((x, y) => x.size - y.size);
  if (small.size < MIN_PAIRS) return 0;
  return [...small].filter(pair => big.has(pair)).length / small.size;
}
/** 공통 비고 한 줄에 문장이 여럿이면 문장마다도 견준다 */
const partsOf = line => [line, ...line.split(/(?<=[.。])\s+/)];

/** @param {string} own 개별 문구 @param {string} common 공통 비고
 * @returns {{line: string, common: string, same: boolean}[]} 개별 문구의 줄마다 가장 비슷한 공통 비고의 줄 */
export function similarNotes(own, common) {
  const shared = noteLines(common);
  return noteLines(own).flatMap(
    /** @returns {{line: string, common: string, same: boolean}[]} */ line => {
      const letters = lettersOf(line),
        same = letters && shared.find(c => lettersOf(c) === letters);
      if (same) return [{ line, common: same, same: true }];
      const rate = c => Math.max(...partsOf(c).map(part => overlap(letters, lettersOf(part)))),
        best = [...shared].sort((a, b) => rate(b) - rate(a))[0];
      return best && rate(best) >= SIMILAR_RATE ? [{ line, common: best, same: false }] : [];
    }
  );
}
