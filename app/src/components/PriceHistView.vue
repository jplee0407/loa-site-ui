<!-- 가격 변동 이력 (FR-43, SCR-A-04-3, 2026-12-21): 위 = 항목(행) × 시점(열) 표 — 최초 등록 → 변경마다 → 현재, 아래 = 변경 기록
     자료: api.getPriceHistory() → { cols, items, log } (상품 목록 팝업·상품 수정 화면 공용) -->
<template>
  <div class="phv" v-if="data">
    <p class="phv-help muted">
      단위: 항목마다 등록한 통화 · 부가세 별도 · <span class="phv-key">색칠한 칸</span>은 그 시점에 바뀐 가격(▲ 올림 · ▼
      내림)
    </p>
    <div class="phv-wrap" id="ph-matrix">
      <table class="phv-t">
        <thead>
          <tr>
            <th class="phv-item">항목</th>
            <th v-for="c in data.cols" :key="c.key" :class="{ cur: c.current }">
              <b>{{ c.label }}</b><span v-if="c.current" class="phv-now">현재</span><small>{{ ymd(c.at) || '-' }}</small
              ><small v-if="c.admin_nm">{{ c.admin_nm }}</small>
            </th>
          </tr>
        </thead>
        <tbody>
          <template v-for="(g, gi) in groups" :key="g.key"
            ><tr v-if="gi === 0 || groups[gi - 1].top !== g.top" class="phv-top">
              <th :colspan="data.cols.length + 1">{{ g.top }}</th>
            </tr>
            <tr class="phv-grp">
              <th :colspan="data.cols.length + 1">
                {{ g.t }} <small v-if="g.note">{{ g.note }}</small>
              </th>
            </tr>
            <tr v-for="it in g.items" :key="it.item_cd" :data-item="it.item_cd">
              <th class="phv-item" :title="it.item_nm">{{ it.label }}</th>
              <td
                v-for="(x, i) in it.cells"
                :key="i"
                :class="{ chg: x.changed, up: x.delta > 0, down: x.delta < 0, cur: data.cols[i].current }"
              >
                {{ x.amt == null ? '-' : money(x.amt, x.cur)
                }}<small v-if="x.changed && x.delta"
                  >{{ x.delta > 0 ? '▲' : '▼' }} {{ money(Math.abs(x.delta), x.cur) }}</small
                ><small v-else-if="x.changed">변경</small>
              </td>
            </tr></template
          >
          <tr v-if="!data.items.length">
            <td :colspan="data.cols.length + 1" class="empty">등록된 가격이 없습니다.</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="data.cols.length === 1" class="muted phv-none">최초 등록 뒤 바뀐 가격이 없습니다.</p>
    <h3 class="phv-h">
      변경 기록 <small class="muted">{{ data.log.length }}건</small>
    </h3>
    <div id="ph-log">
      <MockGrid :cols="cols" :rows="data.log" no-find date-key="reg_dt" empty-text="가격 변동 이력이 없습니다.">
        <template #c0="{ row }">{{ ymdhm(row.reg_dt) }}</template><template #c2="{ row }">{{
          money(row.before_amt, row.currency_cd)
        }}</template
        ><template #c3="{ row }"
          ><b>{{ money(row.after_amt, row.currency_cd) }}</b></template
        >
        <template #c4="{ row }"
          ><span
            v-if="row.before_amt != null && row.after_amt != null"
            :class="row.after_amt > row.before_amt ? 'up' : 'down'"
            >{{ row.after_amt > row.before_amt ? '▲' : '▼' }}
            {{ money(Math.abs(row.after_amt - row.before_amt), row.currency_cd) }}</span
          ><span v-else class="muted">-</span></template
        ></MockGrid
      >
    </div>
  </div>
  <p v-else class="muted">불러오는 중…</p>
</template>
<script setup>
import { computed } from 'vue';
import MockGrid from './MockGrid.vue';
import { money, ymd, ymdhm } from '@/domain/format';
import { PRICE_GROUPS, priceRowName } from '@/domain/priceGroups';
const props = defineProps({ data: Object });
// 가격 등록 화면과 같은 묶음 (domain/priceGroups.js). 금액이 한 번도 없던 항목은 나오지 않음
const groups = computed(() => {
  const by = Object.fromEntries((props.data?.items || []).map(i => [i.item_cd, i]));
  return PRICE_GROUPS.map(g => ({
    ...g,
    items: g.rows.flatMap(r =>
      r.cds.map((cd, i) => by[cd] && { ...by[cd], label: priceRowName(g, r, i) }).filter(Boolean)
    )
  })).filter(g => g.items.length);
});
const cols = [
  { key: 'reg_dt', label: '변경일' },
  { key: 'item_nm', label: '항목' },
  { key: 'before_amt', label: '이전' },
  { key: 'after_amt', label: '이후' },
  { label: '증감', v: r => (r.after_amt ?? 0) - (r.before_amt ?? 0) },
  { key: 'reg_admin_nm', label: '변경자' }
];
</script>
<style scoped>
.phv-help {
  font-size: 12.5px;
  margin: 0 0 8px;
}
.phv-key {
  background: #fff7d6;
  padding: 0 4px;
  border-radius: 3px;
}
.phv-wrap {
  overflow-x: auto;
  border: 1px solid var(--line);
  border-radius: 8px;
}
.phv-t {
  border-collapse: separate;
  border-spacing: 0;
  width: 100%;
  font-size: 13px;
}
.phv-t th,
.phv-t td {
  padding: 7px 10px;
  border-bottom: 1px solid #eef2f7;
  border-right: 1px solid #eef2f7;
  white-space: nowrap;
}
.phv-t thead th {
  background: #f1f5fb;
  color: var(--navy);
  text-align: center;
  vertical-align: top;
  position: sticky;
  top: 0;
}
.phv-t thead th small {
  display: block;
  font-weight: 400;
  color: var(--muted);
  font-size: 11.5px;
}
.phv-t thead th.cur {
  background: #e3ecff;
}
.phv-now {
  display: inline-block;
  margin-left: 4px;
  font-size: 11px;
  background: var(--navy);
  color: #fff;
  border-radius: 999px;
  padding: 0 7px;
}
.phv-item {
  text-align: left !important;
  position: sticky;
  left: 0;
  background: #fff;
  z-index: 1;
  min-width: 220px;
  font-weight: 600;
  color: var(--ink);
}
.phv-t thead .phv-item {
  background: #f1f5fb;
  z-index: 2;
}
.phv-top th {
  background: #e3ecff;
  color: var(--navy);
  text-align: left;
  font-weight: 700;
}
.phv-grp th small {
  font-weight: 400;
}
.phv-grp ~ tr .phv-item {
  padding-left: 22px;
  font-weight: 500;
}
.phv-grp th {
  background: #f8fafc;
  color: var(--ink);
  font-size: 12.5px;
  text-align: left;
  font-weight: 600;
  position: sticky;
  left: 0;
}
.phv-t td {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.phv-t td small {
  display: block;
  font-size: 11px;
}
.phv-t td.cur {
  font-weight: 700;
  background: #fbfcff;
}
.phv-t td.chg {
  background: #fff7d6;
}
.up {
  color: #c2410c;
}
.down {
  color: #1d4ed8;
}
.phv-none {
  font-size: 12.5px;
  margin: 6px 0 0;
}
.phv-h {
  margin: 16px 0 6px;
  font-size: 14px;
}
</style>
