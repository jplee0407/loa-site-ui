<template>
  <div class="modal-back" @click.self="$emit('close')"><div class="modal" role="dialog" aria-modal="true" :style="wide ? 'width:min(900px,100%)' : ''">
    <header><h2>{{ title }}</h2><button class="xbtn" aria-label="닫기" @click="$emit('close')">×</button></header>
    <div class="mbody"><slot /></div>
    <footer v-if="$slots.foot"><slot name="foot" /></footer>
  </div></div>
</template>
<script setup>defineProps({ title: String, wide: Boolean }); defineEmits(['close']);</script>
