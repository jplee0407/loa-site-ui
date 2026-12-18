<template>
  <Teleport to="body"><div class="modal-back" @click.self="$emit('close')"><div class="modal" :class="{ wide }" role="dialog" aria-modal="true" :aria-label="title">
    <header><h2>{{ title }}</h2><button class="x" type="button" aria-label="닫기" @click="$emit('close')">×</button></header>
    <div class="mbody"><slot /></div>
    <footer v-if="$slots.foot"><slot name="foot" /></footer>
  </div></div></Teleport>
</template>
<script setup>defineProps({ title: String, wide: Boolean }); defineEmits(['close']);</script>
