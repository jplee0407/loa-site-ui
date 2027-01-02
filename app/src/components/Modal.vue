<template>
  <Teleport to="body"
    ><div class="modal-back" @click.self="$emit('close')">
      <div
        class="modal"
        :class="{ wide, a4m: a4, stick, tight, compact }"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
      >
        <header>
          <h2>{{ title }}</h2>
          <button class="x" type="button" aria-label="닫기" @click="$emit('close')">×</button>
        </header>
        <div class="mbody"><slot /></div>
        <footer v-if="$slots.foot"><slot name="foot" /></footer>
      </div></div
  ></Teleport>
</template>
<script setup>
defineProps({ title: String, wide: Boolean, a4: Boolean, stick: Boolean, tight: Boolean, compact: Boolean }); // stick: 아래 버튼 줄을 늘 보이게, tight: 위아래 여백을 줄임, compact: 묻거나 알리기만 하는 창(본문 13px). 입력칸이 있는 창에는 쓰지 않음
defineEmits(['close']);
</script>
