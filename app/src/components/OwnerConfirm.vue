<template>
  <Modal title="실무 담당자 변경" @close="$emit('close')"
    ><div id="owner-confirm">
      <p class="oc-product">
        <b class="nm1" style="--nmw: 100%" :title="change.name_ko">{{ change.name_ko }}</b>
        <b>({{ change.cas_no }})</b>의 실무 담당자를 바꿉니다.
      </p>
      <p class="oc-names">{{ change.owner_nm || '지정 안 됨' }} → {{ change.new_nm }}</p>
      <ul>
        <li>
          이 물질의 <b>구매요청 {{ change.request_cnt }}건</b>과 문의, 앞으로 들어올 건도 모두 {{ change.new_nm }} 님이
          맡습니다.
        </li>
        <li>상품 정보의 실무 담당자도 함께 바뀝니다.</li>
        <li>{{ change.owner_nm ? '두 담당자에게' : '새 담당자에게' }} 메일로 알립니다.</li>
      </ul>
    </div>
    <template #foot
      ><button class="btn ghost" type="button" @click="$emit('close')">취소</button
      ><button class="btn primary" id="owner-ok" type="button" :disabled="busy" @click="save">변경</button></template
    ></Modal
  >
</template>
<script setup>
// 상품 목록에서 실무 담당자를 바꿀 때의 확인 창 (FR-36). 그 물질의 구매요청도 모두 함께 넘어간다
import { ref } from 'vue';
import Modal from '@/components/Modal.vue';
import { api } from '@/api';
import { run, toast } from '@/composables/ui';
import { casName } from '@/domain/format';
/** change: api.getProductOwner 의 값 + { product_id, admin_id, new_nm } */
const props = defineProps({ change: { type: Object, required: true } });
const emit = defineEmits(['close', 'done']);
const busy = ref(false);
async function save() {
  busy.value = true;
  try {
    const { product_id, admin_id } = props.change;
    const r = await run(() => api.changeProductOwner({ product_id, admin_id }));
    toast(casName(props.change) + ': ' + r.old_nm + ' → ' + r.new_nm + ' 담당자를 바꾸고 메일로 알렸습니다.');
    emit('done');
  } finally {
    busy.value = false;
  }
}
</script>
<style scoped>
.oc-product {
  margin: 0 0 12px;
  overflow-wrap: anywhere;
}
.oc-names {
  margin: 0 0 14px;
  font-size: 18px;
  font-weight: 700;
}
ul {
  margin: 0;
  padding-left: 18px;
  line-height: 1.8;
  font-size: 14px;
}
</style>
