<template>
  <span :class="['block h-full', classes]">
    <img :src="images[design]" alt="Card Back" :class="imgClasses">
  </span>
</template>

<script setup>
import {filename} from 'pathe/utils';

const props = defineProps({
  design: {
    type: String,
    default: 'super-waves',
  },
});
const classes = computed(() => {
  if (props.design === 'dog') {
    return 'bg-[#b3e1f8] p-2 w-full flex items-center';
  }

  return props.design === 'ornate' ? 'bg-[#a6bcf1]' : 'bg-[#8e44ad]';
});
const imgClasses = computed(() => {
  if (props.design === 'dog') {
    return 'block w-full object-contain';
  }

  return 'block w-full h-full object-cover';
});
const glob = import.meta.glob('@/assets/svg/*.svg', /* */ {eager: true});
const images = Object.fromEntries(
  Object.entries(glob).map(([key, value]) => [filename(key), value.default])
);

</script>
