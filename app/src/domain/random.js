// 보안용 난수 (Math.random 금지): 0 ≤ 값 < max
export function randomInt(max) {
  const lim = Math.floor(0x100000000 / max) * max;
  let v;
  do {
    v = globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
  } while (v >= lim);
  return v % max;
}
