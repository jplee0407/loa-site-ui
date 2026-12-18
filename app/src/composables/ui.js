// 알림·확인 공통 (화면 전역)
import { reactive } from 'vue';
export const ui = reactive({ toast: null, toastErr: false });
let timer;
export function toast(msg, err = false) { ui.toast = msg; ui.toastErr = err; clearTimeout(timer); timer = setTimeout(() => { ui.toast = null; }, err ? 4500 : 2800); }
export async function run(fn, okMsg) { try { const r = await fn(); if (okMsg) toast(okMsg); return r; } catch (e) { toast(e.message || String(e), true); throw e; } }
