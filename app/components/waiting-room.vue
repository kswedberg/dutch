<template>
  <div>
    <h2>Waiting Room</h2>
    <div v-if="isOwner">
      <p>You are the Dutch Master of this game. When everyone is ready, choose the number of cards per player and the number of cards that can be viewed, and then click the button to start the game.</p>
      <form @submit.prevent="startGame" novalidate class="flex flex-col gap-2 items-start">
        <div>
          <label for="totalCards">Number of cards per player</label>
          <input
            v-model="totalCards"
            ref="totalCardsInput"
            class="w-50 block  invalid:border-red-500 invalid:shadow invalid:shadow-red-500"
            id="totalCards"
            type="number"
            min="2"
            autocomplete="off"
            :max="maxCardsPerPlayer"
            :placeholder="`2-${maxCardsPerPlayer}`"
          >
        </div>
        <div>
          <label for="faceUpCards">Each player can view</label>
          <input
            v-model="faceUpCards"
            ref="faceUpCardsInput"
            class="w-50 block  invalid:border-red-500 invalid:shadow invalid:shadow-red-500"
            id="faceUpCards"
            type="number"
            min="0"
            autocomplete="off"
            placeholder="<= total cards"
          >
        </div>
        <div class="pt-3">
          <button type="submit" :disabled="game.players.length < 2">
            {{ game.players.length > 1 ? 'Start Game' : 'Waiting for players…' }}
          </button>
        </div>
      </form>

      <h3>Invite Players</h3>
      <invite-players :game="game" />
    </div>
    <div v-if="currentPlayer.name && !isOwner">
      <h3>You are all set</h3>
      <div>Waiting for the Dutch Master to start the game</div>
    </div>
    <div v-if="!currentPlayer.name">
      <h3>You are not in this game. Do you want to join?</h3>
      <form @submit.prevent="joinGame">
        <div>
          <label for="playerName">Your Name</label>
          <input
            v-model="playerName"
            class="block"
            id="playerName"
            type="text"
            placeholder="Enter your name"
            autocomplete="name"
            required
          >
        </div>
        <div class="pt-3">
          <button type="submit">Join game</button>
        </div>
      </form>
    </div>

    <h2>Players</h2>
    <div v-for="player in game.players" :key="player.id">
      {{ player.name }} {{ currentPlayer?.id === player.id ? ' (You)' : '' }}
    </div>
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
    default() {
      return {};
    },
  },
  isOwner: {
    type: [String, Boolean],
    default: false,
  },
});
const emit = defineEmits(['update']);

const playerName = ref('');
const totalCards = ref(4);
const faceUpCards = ref(2);

const joinGame = () => {
  emit('update', {
    action: 'addPlayer',
    player: {name: playerName.value.trim()},
  });
};

const totalCardsInput = useTemplateRef('totalCardsInput');
const faceUpCardsInput = useTemplateRef('faceUpCardsInput');
const maxCardsPerPlayer = computed(() => {
  let max = 0;

  while (52 - (props.game.players.length * max) > 20) {
    max++;
  }

  return max;
});

const constraints = {
  totalCards() {
    const pass = totalCards.value >= 2 && totalCards.value <= maxCardsPerPlayer.value;

    totalCardsInput.value.setCustomValidity(pass ? '' : `Total cards must be between 2 and ${maxCardsPerPlayer.value}`);

    return pass;
  },
  faceUpCards() {
    const pass = faceUpCards.value >= 0 && totalCards.value >= faceUpCards.value;

    faceUpCardsInput.value.setCustomValidity(pass ? '' : 'Players can\'t view more cards than they get');

    return pass;
  },
};

const startGame = () => {
  // Each check sets its own validity message, so run both before reporting
  const valid = [constraints.totalCards(), constraints.faceUpCards()].every(Boolean);

  if (!valid) {
    totalCardsInput.value.form.reportValidity();

    return;
  }

  emit('update', {
    action: 'startGame',
    player: props.currentPlayer,
    totalCards: totalCards.value,
    faceUpCards: faceUpCards.value,
  });
};
</script>
