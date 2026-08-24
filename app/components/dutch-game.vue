<template>
  <div>
    <div>
      <div class="flex justify-between gap-4">
        <div>{{ game.deck.length }} cards left in the deck</div>
        <div>It is {{ whoseTurn.name }}'s turn</div>
      </div>
      <!-- Decks -->
      <div class="flex gap-2">
        <dutch-card
          v-if="game.deck.length"
          @click="() => drawCard(game.deck[0])"
          :card="game.deck[0]"
          :design="game.design"
          is-deck
          class="w-20"
        />
        <dutch-card
          v-if="game.discardPile.length"
          @click="() => dumpOrDrawCard(game.discardPile[0])"
          :card="game.discardPile[0]"
          :design="game.design"
          is-discard
          class="w-20"
        />
      </div>
    </div>
    <h2>Your Cards ({{ currentPlayer?.name }})</h2>
    <div v-if="me?.canFlip">
      You may look at {{ me?.canFlip }} {{ me?.canFlip === 1 ? 'card' : 'cards' }}.
    </div>

    <div :class="['grid gap-2', `grid-cols-${me?.hand.length}`]">
      <dutch-card

        v-for="card in me?.hand"
        @click="() => dumpCard(card)"
        @flip="() => flipCard(card)"
        @update="() => playCard(card)"
        :key="card.id"
        :card="card"
        :can-flip="me?.canFlip"
        :is-mine="true"
        :design="game.design"
        class="max-w-42"
      >
        <!-- {{ card.value }} -->
      </dutch-card>
    </div>
    <div v-for="player in otherPlayers" :key="player.name" class="border-t border-gray-300 mt-2 pt-1">
      {{ player.name }}
      <div class="flex gap-2">
        <dutch-card
          v-for="card in player.hand"
          :key="card.id"
          :card="card"
          :design="game.design"
          class="max-w-12"
        />
      </div>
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
    required: true,
  },
  canFlip: {
    type: Number,
    default: 0,
  },
});

const emit = defineEmits(['update']);

const me = computed(() => {
  return props.game.players.find((player) => player.id === props.currentPlayer?.id);
});

const otherPlayers = computed(() => {
  return props.game.players.filter((player) => player.id !== props.currentPlayer?.id);
});

const playCard = (card) => {
  emit('update', {
    action: 'playCard',
    player: props.currentPlayer,
    card,
  });
};

const flipCard = (card) => {
  emit('update', {
    action: 'flipCard',
    player: props.currentPlayer,
    card,
  });
};

const whoseTurn = computed(() => {
  const lastTurn = props.game.turns.at(-1);
  const index = props.game.players.findIndex((player) => player.id === lastTurn.playerId);
  const nextIndex = (index + 1) % props.game.players.length;

  return props.game.players[nextIndex];
});

const isMyTurn = computed(() => {
  return whoseTurn.value.id === props.currentPlayer?.id;
});

const drawCard = (card) => {
  if (!isMyTurn.value) {
    return console.log('not your turn');
  }

  emit('update', {
    action: 'drawCard',
    player: props.currentPlayer,
    card,
  });
};

const dumpCard = (card) => {
  if (isMyTurn.value && props.game.inProcess) {
    return;
  }

  if (card.value === props.game.discardPile[0].value) {
    emit('update', {
      action: 'discardCard',
      player: props.currentPlayer,
      card,
    });
  } else {
    emit('update', {
      action: 'addCardToHand',
      player: props.currentPlayer,
    });
  }

};

</script>
<style>
  /*
  grid-cols-1
  grid-cols-2
  grid-cols-3
  grid-cols-4
  grid-cols-5
  grid-cols-6
  grid-cols-7
  grid-cols-8
  grid-cols-9
  grid-cols-10
  grid-cols-11
  grid-cols-12
  */
</style>
