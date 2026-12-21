<template>
  <div v-if="card.gap" class="block shrink-0 rounded-md border-2 border-dashed border-gray-400/70 aspect-7/10">
    <span class="sr-only">Empty spot</span>
  </div>
  <component
    :is="selectable ? 'button' : 'div'"
    v-else
    :type="selectable ? 'button' : undefined"
    :class="[
      'block shrink-0 overflow-hidden rounded-md border border-gray-300 bg-white aspect-7/10 transition',
      faceUp ? 'p-1' : 'p-0',
      isRed ? 'text-red-600' : 'text-black',
      selectable && 'cursor-pointer ring-3 ring-amber-400 hover:-translate-y-1 focus-visible:-translate-y-1',
    ]"
  >
    <span v-if="faceUp" class="flex h-full items-center justify-center">
      <component :is="cardFront" aria-hidden="true" />
      <span class="sr-only">{{ cardLabel(card) }}</span>
    </span>
    <card-design v-else :design="design" />
  </component>
</template>

<script setup>
const props = defineProps({
  card: {
    type: Object,
    required: true,
  },
  faceUp: {
    type: Boolean,
    default: false,
  },
  selectable: {
    type: Boolean,
    default: false,
  },
  design: {
    type: String,
    default: 'super-waves',
  },
});

const cardInitialToName = {
  J: 'jack',
  Q: 'queen',
  K: 'king',
  A: 'ace',
};

const isRed = computed(() => ['hearts', 'diamonds'].includes(props.card.suit));

const cardFront = computed(() => {
  const name = (cardInitialToName[props.card.value] || props.card.value).toLowerCase();

  return `deck-${props.card.suit}-${name}`;
});
</script>
