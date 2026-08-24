<template>
  <button
    @click="onClick"
    type="button"
    :class="[
      card.color === 'red' ? 'text-red-500' : 'text-black',
      'overflow-hidden bg-white rounded-md',
      card.side === 'front' ? 'p-2' : 'p-0',
      'text-2xl font-bold border border-gray-300 aspect-7/10',
    ]"
  >
    <slot />
    <span v-if="card.side === 'front'" class="flex items-center justify-center h-full">
      <component :is="cardFront" />
      <span class="sr-only">{{ card.value }} {{ symbols[card.suit] }}</span>
    </span>
    <card-design v-else :design="design" />
  </button>
</template>

<script setup>

const props = defineProps({
  card: {
    type: Object,
    required: true,
  },
  design: {
    type: String,
    default: 'super-waves',
  },
  isMine: {
    type: Boolean,
    default: false,
  },
  isDeck: {
    type: Boolean,
    default: false,
  },
  isDiscard: {
    type: Boolean,
    default: false,
  },
  canFlip: {
    type: Number,
    default: 0,
  },
});

const emit = defineEmits(['flip']);

const symbols = {
  hearts: '♥︎',
  diamonds: '♦︎',
  clubs: '♣︎',
  spades: '♠︎',
};
const card = ref(props.card);
const cardInitialToName = {
  J: 'jack',
  Q: 'queen',
  K: 'king',
  A: 'ace',
};
const cardNumber = computed(() => {
  return (cardInitialToName[props.card.value] || props.card.value).toLowerCase();
});

const cardFront = computed(() => {
  return `deck-${props.card.suit}-${cardNumber.value}`;
});

if (props.isDiscard && card.value) {
  card.value.side = 'front';
}
const onClick = async() => {
  if (props.isMine && props.canFlip && card.value.side !== 'front') {
    card.value.side = 'front';
    emit('flip', card.value);
    await delay(5000);
    // eslint-disable-next-line require-atomic-updates
    card.value.side = 'back';
  }
};
</script>
