<template>
  <Teleport to="body"
    ><div class="modal-back" @click.self="$emit('close')">
      <div class="modal" :class="{ wide, a4m: a4, stick }" role="dialog" aria-modal="true" :aria-label="title">
        <header>
          <slot name="head"
            ><h2>{{ title }}</h2></slot
          >
          <button class="x" type="button" aria-label="닫기" @click="$emit('close')">×</button>
        </header>
        <div class="mbody"><slot /></div>
        <footer v-if="$slots.foot"><slot name="foot" /></footer>
      </div></div
  ></Teleport>
</template>
<script setup>
defineProps({ title: String, wide: Boolean, a4: Boolean, stick: Boolean }); // stick: 아래 버튼 줄을 늘 보이게
defineEmits(['close']);
</script>
