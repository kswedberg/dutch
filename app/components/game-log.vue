<template>
  <section v-if="log?.length">
    <h2 class="m-0 mb-1 text-base">What’s happening</h2>
    <ol aria-live="polite" class="m-0 flex list-none flex-col gap-1 p-0 text-sm">
      <li
        v-for="(entry, index) in recent"
        :key="log.length - index"
        :class="index ? 'text-muted' : 'font-bold'"
      >
        {{ entry }}
      </li>
    </ol>
  </section>
</template>

<script setup>
const props = defineProps({
  log: {
    type: Array,
    default: () => [],
  },
});

const recent = computed(() => props.log.slice(-6).reverse());
</script>
