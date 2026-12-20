<template>
  <h1>상품 목록</h1>
  <div id="g"><MockGrid ref="grid" :cols="cols" :rows="list" pager :filter="flt" row-key="product_id" :freeze="2" :date-key="[{ key: 'reg_dt' }, { key: 'upd_dt' }]">
    <template #tools><select class="field" id="f-k" v-model="k"><option value="">판매 구분 전체</option><option value="Y">판매</option><option value="N">비판매</option></select><select class="field" id="f-c" v-model="c"><option value="">화산협 구분 전체</option><option value="Y">화산협</option><option value="N">비화산협</option></select><select class="field" id="f-s" v-model="s"><option value="">상태 전체</option><option value="ON_SALE">판매중</option><option value="STOPPED">판매중지</option></select><select class="field" id="f-a" v-model="a"><option value="">신청서 문구 전체</option><option value="c">공통</option><option value="p">개별</option></select><button class="btn sm ghost" id="p-xls" type="button" @click="excel">엑셀 다운로드</button><router-link class="btn sm primary" to="/admin/product-new">상품 등록</router-link></template>
    <template #c3="{ row }">{{ row.sale_yn === 'Y' ? '판매' : '비판매' }}</template>
    <template #c4="{ row }"><span v-if="row.sale_yn === 'Y'" class="tag" :class="row.kcia_yn === 'Y' ? 'blue' : ''">{{ row.kcia_yn === 'Y' ? '화산협' : '비화산협' }}</span><span v-else class="muted">-</span></template>
    <template #c5="{ row }">{{ BANDS[row.max_band] }}</template><template #c6="{ row }">{{ row.sale_yn === 'Y' ? row.currencies.map(x => CUR[x]).join('+') : '-' }}</template>
    <template #c8="{ row }">{{ ymd(row.reg_dt) }}</template><template #c9="{ row }">{{ ymd(row.upd_dt) }}</template>
    <template #c10="{ row }"><button v-if="row.sale_yn === 'Y'" class="btn sm ghost" :data-hist="row.product_id" @click="hist = row">이력 보기</button><span v-else class="muted">-</span></template>
    <template #c11="{ row }"><span class="tag" :class="row.status_cd === 'ON_SALE' ? 'ok' : 'no'">{{ row.status_cd === 'ON_SALE' ? '판매중' : '판매중지' }}</span></template>
    <template #c12="{ row }"><span v-if="row.sale_yn !== 'Y'" class="muted">-</span><template v-else-if="row.app_diff.length"><router-link class="tag warn" :to="'/admin/products/' + row.product_id" title="공통 양식과 다른 칸">개별</router-link> <small>{{ row.app_diff.join('·') }}</small></template><span v-else class="tag">공통</span></template>
    <template #c13="{ row }"><router-link class="btn sm" :to="'/admin/products/' + row.product_id">수정</router-link></template></MockGrid></div>
  <PriceHistModal v-if="hist" :p="hist" @close="hist = null" />
</template>
<script setup>
import { ref, onMounted } from 'vue'; import MockGrid from '@/components/MockGrid.vue'; import PriceHistModal from '@/components/PriceHistModal.vue';
import { api } from '@/api'; import { BANDS, ymd } from '@/domain/format'; import { run } from '@/composables/ui'; import { useAdmin } from '@/composables/admin'; import { downloadListReport } from '@/composables/report';
const CUR = { KRW: '원', EUR: '유로', USD: '달러' };
const cols = [{ key: 'name_ko', label: '물질명', nm: true }, { key: 'cas_no', label: 'CAS No.' }, { key: 'ke_no', label: 'KE 번호' }, { key: 'sale_yn', label: '판매 구분' }, { key: 'kcia_yn', label: '구분' }, { key: 'max_band', label: '최대 톤수' }, { label: '통화', v: r => r.currencies.join('') }, { key: 'owner_nm', label: '담당자' }, { key: 'reg_dt', label: '최초 등록일' }, { key: 'upd_dt', label: '최종 수정일' }, { label: '가격 이력', nosort: true }, { key: 'status_cd', label: '상태' }, { label: '신청서 문구', v: r => r.app_diff.length }, { label: '', nosort: true }];
const grid = ref(null), { me } = useAdmin(); const list = ref([]), k = ref(''), c = ref(''), s = ref(''), a = ref(''), hist = ref(null);
const flt = r => (!k.value || r.sale_yn === k.value) && (!c.value || (r.sale_yn === 'Y' && r.kcia_yn === c.value)) && (!s.value || r.status_cd === s.value) && (!a.value || (r.sale_yn === 'Y' && (a.value === 'p') === (r.app_diff.length > 0)));
onMounted(async () => { list.value = await api.listProductsAdmin(); });
// 상품 목록 엑셀 (보고서 형식, 12-20): 화면에서 걸러진 줄(검색·필터·기간)을 그대로
const FL = { k: { Y: '판매', N: '비판매' }, c: { Y: '화산협', N: '비화산협' }, s: { ON_SALE: '판매중', STOPPED: '판매중지' }, a: { c: '공통', p: '개별' } };
async function excel() {
  const rows = grid.value.visible; const cond = [FL.k[k.value], FL.c[c.value], FL.s[s.value], FL.a[a.value] && '신청서 문구 ' + FL.a[a.value]].filter(Boolean).join(', ') || '전체';
  const d = new Date(), z = x => ('0' + x).slice(-2), when = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`;
  await run(() => downloadListReport({ file: '상품목록', title: '상품 목록', sheetName: '상품 목록', metas: ['조건: ' + cond + ' · ' + rows.length + '건 (화면에 보이는 목록 그대로)', '작성: ' + ((me.value && me.value.name) || '') + ' · ' + when + ' · LOAHUB'], rows,
    cols: [{ label: '물질명', width: 26, wrap: true, v: r => r.name_ko }, { label: '영문명', width: 26, wrap: true, v: r => r.name_en }, { label: 'CAS No.', width: 13, align: 'center', v: r => r.cas_no }, { label: 'KE 번호', width: 13, align: 'center', v: r => r.ke_no }, { label: '판매 구분', width: 9, align: 'center', v: r => (r.sale_yn === 'Y' ? '판매' : '비판매') },
      { label: '화산협 구분', width: 10, align: 'center', v: r => (r.sale_yn === 'Y' ? (r.kcia_yn === 'Y' ? '화산협' : '비화산협') : '-') }, { label: '최대 톤수', width: 12, align: 'center', v: r => BANDS[r.max_band] }, { label: '통화', width: 9, align: 'center', v: r => (r.sale_yn === 'Y' ? r.currencies.map(x => CUR[x]).join('+') : '-') }, { label: '담당자', width: 10, align: 'center', v: r => r.owner_nm },
      { label: '상태', width: 9, align: 'center', v: r => (r.status_cd === 'ON_SALE' ? '판매중' : '판매중지') }, { label: '신청서 문구', width: 16, v: r => (r.sale_yn !== 'Y' ? '-' : r.app_diff.length ? '개별 (' + r.app_diff.join('·') + ')' : '공통') }, { label: '최초 등록일', width: 11, align: 'center', v: r => ymd(r.reg_dt) }, { label: '최종 수정일', width: 11, align: 'center', v: r => ymd(r.upd_dt) }] }), '상품 목록 엑셀을 내려받았습니다.');
}
</script>
