<template>
  <div class="flex justify-end">
    <button
      type="button"
      popovertarget="game-menu"
      aria-label="Game menu"
      class="absolute top-2 px-3 pt-1 pb-2 leading-none text-xl [anchor-name:--game-menu]"
    >
      ☰
    </button>
    <div
      id="game-menu"
      ref="menu"
      popover
      class="inset-auto right-[anchor(right)] top-[anchor(bottom)] m-0 mt-1 rounded-md border border-border bg-bg p-2 shadow-lg [position-anchor:--game-menu]"
    >
      <div class="flex flex-col gap-2">
        <button
          @click="() => menu.hidePopover()"
          type="button"
          commandfor="rules-dialog"
          command="show-modal"
          class="p-1 text-link bg-bg-strong"
        >
          Rules
        </button>
        <button
          v-if="canQuit"
          @click="quitGame"
          type="button"
          class="bg-red-700"
        >
          Quit Game
        </button>
      </div>
    </div>
    <rules-dialog />
  </div>
</template>

<script setup>
const props = defineProps({
  game: {
    type: Object,
    required: true,
  },
  currentPlayer: {
    type: Object,
    default: () => ({}),
  },
  isOwner: {
    type: [String, Boolean],
    default: false,
  },
});

const emit = defineEmits(['update']);
const menu = useTemplateRef('menu');

const canQuit = computed(() => props.isOwner && ['in_progress', 'round_over'].includes(props.game.status));

const quitGame = () => {
  if (window.confirm('Quit the game for everyone? This can’t be undone.')) {
    menu.value.hidePopover();
    emit('update', {action: 'endGame', player: props.currentPlayer});
  }
};
</script>
