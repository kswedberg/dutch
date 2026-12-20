<template>
  <div>
    <div v-if="game.status === 'completed'" class="mb-4 p-4 border border-gray-300 rounded">
      <h2 class="text-xl font-bold mb-2">Game over</h2>
      <p v-if="winner" class="mb-2">{{ winner.name }} wins with {{ scoreFor(winner) }} points!</p>
      <ul class="list-disc pl-5">
        <li v-for="player in game.players" :key="player.id">
          {{ player.name }}: {{ scoreFor(player) }}
        </li>
      </ul>
    </div>

    <template v-else>
      <div>
        <div class="flex justify-between gap-4 flex-wrap">
          <div>{{ game.deck.length }} cards left in the deck</div>
          <div>
            <span v-if="dutchActive">Dutch called — {{ game.dutchTurnsLeft }} turn(s) left. </span>
            It is {{ whoseTurn?.name }}'s turn
          </div>
        </div>
        <div class="flex gap-2 items-end mt-2">
          <dutch-card
            v-if="game.deck.length"
            @click="drawCard"
            :card="deckTop"
            :design="game.design"
            is-deck
            class="w-20"
          />
          <dutch-card
            v-if="game.discardPile.length"
            @click="dumpOrDrawCard"
            :card="game.discardPile[0]"
            :design="game.design"
            is-discard
            class="w-20"
          />
          <div v-if="iAmHolding" class="flex flex-col gap-1">
            <p class="text-sm">{{ holdHint }}</p>
            <dutch-card
              @click="dumpHeld"
              :card="heldCardFaceUp"
              :design="game.design"
              is-discard
              class="w-20"
            />
            <button
              v-if="canUseQueen"
              @click="useQueen"
              type="button"
              class="text-sm underline"
            >
              Use Queen (peek one card)
            </button>
            <p v-if="jackPickMyCard" class="text-sm font-medium">Jack: click one of your cards</p>
            <p v-else-if="jackMyCard" class="text-sm font-medium">Jack: click an opponent's card to swap</p>
            <button
              v-if="canUseJack && !jackPickMyCard && !jackMyCard"
              @click="startJack"
              type="button"
              class="text-sm underline"
            >
              Use Jack (blind swap)
            </button>
            <button
              v-if="jackPickMyCard || jackMyCard"
              @click="cancelJack"
              type="button"
              class="text-sm underline"
            >
              Cancel Jack
            </button>
          </div>
          <p v-else-if="someoneHolding" class="text-sm self-center">
            {{ holderName }} is choosing a card…
          </p>
        </div>
        <div v-if="canCallDutch" class="mt-2">
          <button
            @click="callDutch"
            type="button"
            class="px-3 py-1 border border-gray-400 rounded"
          >
            Call Dutch
          </button>
        </div>
      </div>

      <h2 class="mt-4">Your Cards ({{ currentPlayer?.name }})</h2>
      <div v-if="me?.canFlip">
        You may look at {{ me?.canFlip }} {{ me?.canFlip === 1 ? 'card' : 'cards' }}.
      </div>

      <div :class="['grid gap-2', `grid-cols-${me?.hand.length}`]">
        <dutch-card
          v-for="card in me?.hand"
          @click="() => onHandClick(card)"
          @flip="() => flipCard(card)"
          :key="card.id"
          :card="card"
          :can-flip="handCanFlip"
          :is-mine="true"
          :design="game.design"
          class="max-w-42"
          :class="{'ring-2 ring-blue-500': jackMyCard?.id === card.id}"
        />
      </div>
      <div v-for="player in otherPlayers" :key="player.name" class="border-t border-gray-300 mt-2 pt-1">
        {{ player.name }}
        <div class="flex gap-2">
          <dutch-card
            v-for="card in player.hand"
            @click="() => onOtherCardClick(player, card)"
            :key="card.id"
            :card="card"
            :design="game.design"
            class="max-w-12"
          />
        </div>
      </div>
    </template>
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

const jackMyCard = ref(null);
const jackPickMyCard = ref(false);

const me = computed(() => {
  return props.game.players.find((player) => player.id === props.currentPlayer?.id);
});

const otherPlayers = computed(() => {
  return props.game.players.filter((player) => player.id !== props.currentPlayer?.id);
});

const whoseTurn = computed(() => {
  const lastTurn = props.game.turns.at(-1);

  if (!lastTurn) {
    return null;
  }
  const index = props.game.players.findIndex((player) => player.id === lastTurn.playerId);
  const nextIndex = (index + 1) % props.game.players.length;

  return props.game.players[nextIndex];
});

const isMyTurn = computed(() => {
  return whoseTurn.value?.id === props.currentPlayer?.id;
});

const holdingPlayerId = computed(() => props.game.inProcess?.playerId);
const iAmHolding = computed(() => holdingPlayerId.value === props.currentPlayer?.id);
const someoneHolding = computed(() => Boolean(holdingPlayerId.value));
const holderName = computed(() => {
  return props.game.players.find((p) => p.id === holdingPlayerId.value)?.name;
});

const heldFromDeck = computed(() => Boolean(props.game.inProcess?.fromDeck));
const heldValue = computed(() => props.game.inProcess?.card?.value);
const canUseJack = computed(() => iAmHolding.value && heldFromDeck.value && heldValue.value === 'J');
const canUseQueen = computed(() => iAmHolding.value && heldFromDeck.value && heldValue.value === 'Q');

const dutchActive = computed(() => Boolean(props.game.dutchCallerId));
const canCallDutch = computed(() => {
  return props.game.status === 'in_progress' &&
    !dutchActive.value &&
    !someoneHolding.value &&
    props.game.turns.at(-1)?.playerId === props.currentPlayer?.id;
});

const winner = computed(() => {
  const winnerId = props.game.rounds?.at(-1)?.winner;

  return props.game.players.find((p) => p.id === winnerId);
});

const handCanFlip = computed(() => {
  if (iAmHolding.value || jackPickMyCard.value || jackMyCard.value) {
    return 0;
  }

  return me.value?.canFlip || 0;
});

const holdHint = computed(() => {
  if (canUseJack.value) {
    return 'Jack — discard, swap into hand, or use blind swap.';
  }
  if (canUseQueen.value) {
    return 'Queen — discard, swap into hand, or use peek.';
  }

  return 'Drawn card — click it to discard, or click a hand card to swap.';
});

const deckTop = computed(() => ({
  ...props.game.deck[0],
  side: 'back',
}));

const heldCardFaceUp = computed(() => ({
  ...props.game.inProcess.card,
  side: 'front',
}));

const scoreFor = (player) => {
  return (player.hand || []).reduce((sum, c) => sum + (c.points || 0), 0);
};

watch(iAmHolding, (holding) => {
  if (!holding) {
    jackMyCard.value = null;
    jackPickMyCard.value = false;
  }
});

const flipCard = (card) => {
  emit('update', {
    action: 'flipCard',
    player: props.currentPlayer,
    card,
  });
};

const drawCard = () => {
  if (!isMyTurn.value || someoneHolding.value) {
    return;
  }

  emit('update', {
    action: 'drawCard',
    player: props.currentPlayer,
  });
};

const dumpOrDrawCard = () => {
  if (!isMyTurn.value || someoneHolding.value) {
    return;
  }

  emit('update', {
    action: 'takeDiscard',
    player: props.currentPlayer,
  });
};

const dumpHeld = () => {
  if (!iAmHolding.value || jackPickMyCard.value || jackMyCard.value) {
    return;
  }

  emit('update', {
    action: 'playCard',
    mode: 'dump',
    player: props.currentPlayer,
  });
};

const startJack = () => {
  jackPickMyCard.value = true;
  jackMyCard.value = null;
};

const cancelJack = () => {
  jackPickMyCard.value = false;
  jackMyCard.value = null;
};

const useQueen = () => {
  emit('update', {
    action: 'useQueen',
    player: props.currentPlayer,
  });
};

const callDutch = () => {
  emit('update', {
    action: 'callDutch',
    player: props.currentPlayer,
  });
};

const onHandClick = (card) => {
  if (jackPickMyCard.value) {
    jackMyCard.value = card;
    jackPickMyCard.value = false;

    return;
  }

  if (jackMyCard.value) {
    return;
  }

  if (iAmHolding.value) {
    emit('update', {
      action: 'playCard',
      mode: 'swap',
      player: props.currentPlayer,
      card,
    });

    return;
  }

  if (someoneHolding.value) {
    return;
  }

  if (card.value === props.game.discardPile[0]?.value) {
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

const onOtherCardClick = (player, card) => {
  if (!jackMyCard.value) {
    return;
  }

  emit('update', {
    action: 'useJack',
    player: props.currentPlayer,
    myCard: jackMyCard.value,
    theirPlayerId: player.id,
    theirCard: card,
  });

  jackMyCard.value = null;
};
</script>
<style>
  /*
  grid-cols-1
  */
</style>
