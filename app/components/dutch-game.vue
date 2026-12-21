<template>
  <div class="flex flex-col gap-4">
    <p v-if="roundLabel" class="m-0 text-sm font-bold">{{ roundLabel }}</p>

    <section v-if="game.status !== 'in_progress'" class="flex flex-col gap-3">
      <h2 class="m-0 text-xl font-bold">{{ resultTitle }}</h2>

      <table class="w-auto border-collapse text-left text-sm">
        <caption class="text-left font-bold">Rounds</caption>
        <thead>
          <tr>
            <th scope="col" class="pr-4">Round</th>
            <th scope="col" class="pr-4">Dealer</th>
            <th scope="col">Winner</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(round, index) in game.rounds" :key="index">
            <th scope="row" class="pr-4 font-normal">{{ index + 1 }}</th>
            <td class="pr-4">{{ game.players[index % game.players.length].name }}</td>
            <td>{{ nameOf(round.winner) || '—' }}</td>
          </tr>
        </tbody>
      </table>
      <p class="m-0">
        <strong>Rounds won:</strong>
        {{ winsList.map((p) => `${p.name} ${wins[p.id]}`).join(' · ') }}
      </p>

      <h3 class="m-0 text-base">Round {{ game.rounds.length }} hands</h3>
      <ol class="m-0 flex list-none flex-col gap-3 p-0">
        <li
          v-for="player in standings"
          :key="player.id"
          class="flex flex-wrap items-center gap-3"
        >
          <span class="w-40 font-bold">
            {{ player.name }}: {{ handScore(player.hand) }} pts
          </span>
          <span class="flex gap-1">
            <dutch-card
              v-for="card in player.hand"
              :key="card.id"
              :card="card"
              :design="game.design"
              face-up
              class="w-12 sm:w-14"
            />
          </span>
        </li>
      </ol>

      <div v-if="game.status === 'round_over'" class="flex flex-wrap items-center gap-2">
        <template v-if="isTiebreak">
          <template v-if="isOwner">
            <button @click="dealNext" type="button">Play another round</button>
            <button @click="send('endGame')" type="button" class="bg-gray-600">End in a draw</button>
          </template>
          <p v-else class="m-0">Tied! Waiting for the Dutch Master to choose a draw or another round…</p>
        </template>
        <button v-else-if="dealer.id === me?.id" @click="dealNext" type="button">
          Deal round {{ game.rounds.length + 1 }}
        </button>
        <p v-else class="m-0">Waiting for {{ dealer.name }} to deal round {{ game.rounds.length + 1 }}…</p>
      </div>
      <nuxt-link v-else to="/">Start a new game</nuxt-link>
    </section>

    <template v-else>
      <p
        role="status"
        :class="[
          'm-0 rounded-md px-4 py-2 font-bold',
          isMyTurn || selecting ? 'bg-amber-300 text-amber-950' : 'bg-sky-100 text-sky-950',
        ]"
      >
        {{ prompt }}
      </p>
      <p v-if="dutchCaller" class="m-0 rounded-md bg-red-700 px-4 py-2 font-bold text-white">
        {{ dutchCaller.name }} called Dutch!
        {{ game.dutchTurnsLeft }} {{ game.dutchTurnsLeft === 1 ? 'turn' : 'turns' }} left.
      </p>

      <div class="flex flex-wrap gap-3">
        <section
          v-for="player in otherPlayers"
          :key="player.id"
          :aria-label="`${player.name}’s cards`"
          :class="[
            'rounded-md border p-2',
            player.id === whoseTurnId ? 'border-amber-400 ring-2 ring-amber-400' : 'border-border',
          ]"
        >
          <h3 class="m-0 text-sm font-bold">
            {{ player.name }}
            <span v-if="player.id === whoseTurnId" class="font-normal">· playing</span>
            <span v-if="player.id === game.dutchCallerId" class="font-normal">· called Dutch</span>
          </h3>
          <transition-group name="card" tag="div" class="mt-1 flex gap-1">
            <dutch-card
              v-for="card in player.hand"
              @click="onOtherCardClick(player, card)"
              :key="card.id"
              :card="card"
              :design="game.design"
              :face-up="revealed.includes(card.id)"
              :selectable="canPickOpponentCard && !card.gap"
              class="w-12 sm:w-14"
            />
          </transition-group>
        </section>
      </div>

      <div class="flex flex-wrap items-end gap-4">
        <figure class="m-0 flex flex-col items-center gap-1">
          <dutch-card
            v-if="game.deck.length"
            @click="drawCard"
            :card="{}"
            :design="game.design"
            :selectable="canTakeCard"
            class="w-20 sm:w-24"
          />
          <figcaption class="text-xs">Deck ({{ game.deck.length }})</figcaption>
        </figure>
        <figure class="m-0 flex flex-col items-center gap-1">
          <transition name="card">
            <dutch-card
              v-if="topDiscard"
              @click="takeDiscard"
              :key="topDiscard.id"
              :card="topDiscard"
              :design="game.design"
              :selectable="canTakeCard"
              face-up
              class="w-20 sm:w-24"
            />
          </transition>
          <figcaption class="text-xs">Discard pile</figcaption>
        </figure>
        <figure v-if="game.inProcess?.card" class="m-0 flex flex-col items-center gap-1">
          <transition name="card" appear>
            <dutch-card
              :card="game.inProcess.card"
              :design="game.design"
              :face-up="iAmHolding || !heldFromDeck"
              class="w-20 -rotate-3 shadow-lg sm:w-24"
            />
          </transition>
          <figcaption class="text-xs">{{ iAmHolding ? 'Your card' : `${holderName}’s card` }}</figcaption>
        </figure>
      </div>

      <div class="flex min-h-10 flex-wrap gap-2">
        <template v-if="iAmHolding && !selecting">
          <button v-if="heldFromDeck" @click="dumpHeld" type="button">Discard it</button>
          <button v-if="canUseJack" @click="selecting = 'jackMine'" type="button">Use Jack: blind swap</button>
          <button v-if="canUseQueen" @click="selecting = 'queen'" type="button">Use Queen: peek at a card</button>
        </template>
        <button v-if="canMatch" @click="selecting = 'match'" type="button">
          Match the {{ topDiscard.value }}
        </button>
        <button
          v-if="canCallDutch"
          @click="callDutch"
          type="button"
          class="bg-red-700"
        >
          Call Dutch!
        </button>
        <button
          v-if="selecting"
          @click="cancelSelecting"
          type="button"
          class="bg-gray-600"
        >
          Cancel
        </button>
      </div>

      <section v-if="me" aria-label="Your cards">
        <h2 class="m-0 mb-2 text-base">Your cards</h2>
        <p id="reorder-hint" class="sr-only">Drag a card (on a touch screen, press and hold it first), or press Alt and an arrow key, to move it.</p>
        <transition-group
          ref="handList"
          name="card"
          tag="ol"
          class="m-0 flex list-none flex-wrap gap-2 p-0"
        >
          <li
            v-for="(card, index) in hand"
            @keydown.alt.left.prevent="moveCardByKey(index, index - 1)"
            @keydown.alt.right.prevent="moveCardByKey(index, index + 1)"
            :key="card.id"
            :data-card-id="card.id"
            :tabindex="canPickOwnCard && !card.gap ? undefined : 0"
            class="rounded-md"
            aria-describedby="reorder-hint"
            aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight"
          >
            <dutch-card
              @click="onHandClick(card)"
              :card="card"
              :design="game.design"
              :face-up="revealed.includes(card.id)"
              :selectable="canPickOwnCard && !card.gap"
              :class="['w-20 sm:w-28', jackMyCard?.id === card.id && '-translate-y-2 ring-4 ring-sky-500']"
            />
          </li>
        </transition-group>
      </section>
      <p v-else>You are watching this game.</p>
    </template>
  </div>
</template>

<script setup>
import {dragAndDrop, tearDown} from '@formkit/drag-and-drop';

const REVEAL_MS = 4000;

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

/** @type {Ref<null|'match'|'jackMine'|'jackTheirs'|'queen'>} what the next card click means */
const selecting = ref(null);
const jackMyCard = ref(null);
const revealed = ref([]);

const me = computed(() => props.game.players.find((p) => p.id === props.currentPlayer?.id));
const otherPlayers = computed(() => props.game.players.filter((p) => p.id !== me.value?.id));
const nameOf = (id) => props.game.players.find((p) => p.id === id)?.name;

const whoseTurnId = computed(() => currentPlayerId(props.game));
const isMyTurn = computed(() => Boolean(me.value) && whoseTurnId.value === me.value.id);
const topDiscard = computed(() => props.game.discardPile[0]);

const holdingPlayerId = computed(() => props.game.inProcess?.playerId);
const iAmHolding = computed(() => Boolean(me.value) && holdingPlayerId.value === me.value.id);
const holderName = computed(() => nameOf(holdingPlayerId.value));
const heldFromDeck = computed(() => Boolean(props.game.inProcess?.fromDeck));
const heldValue = computed(() => props.game.inProcess?.card?.value);
const canUseJack = computed(() => iAmHolding.value && heldFromDeck.value && heldValue.value === 'J');
const canUseQueen = computed(() => iAmHolding.value && heldFromDeck.value && heldValue.value === 'Q');

const peeksLeft = computed(() => (iAmHolding.value ? 0 : me.value?.canFlip || 0));
const dutchCaller = computed(() => props.game.players.find((p) => p.id === props.game.dutchCallerId));

const canTakeCard = computed(() => isMyTurn.value && !holdingPlayerId.value && !selecting.value);
const canMatch = computed(() => {
  return Boolean(me.value?.hand.some((c) => !c.gap) && topDiscard.value) && !iAmHolding.value && !selecting.value;
});
const canCallDutch = computed(() => {
  return Boolean(me.value) &&
    !dutchCaller.value &&
    !holdingPlayerId.value &&
    props.game.turns.length > 1 &&
    props.game.turns.at(-1).playerId === me.value.id;
});
const canPickOwnCard = computed(() => {
  if (selecting.value) {
    return selecting.value !== 'jackTheirs';
  }

  return iAmHolding.value || peeksLeft.value > 0;
});
const canPickOpponentCard = computed(() => ['jackTheirs', 'queen'].includes(selecting.value));

const dealer = computed(() => nextDealer(props.game));
const wins = computed(() => roundWins(props.game));
const winsList = computed(() => [...props.game.players].sort((a, b) => wins.value[b.id] - wins.value[a.id]));
// round_over always means every round so far has a winner, so this is a tie after everyone has dealt
const isTiebreak = computed(() => props.game.rounds.length >= props.game.players.length);
const standings = computed(() => {
  return [...props.game.players].sort((a, b) => handScore(a.hand) - handScore(b.hand));
});

const roundLabel = computed(() => {
  const {rounds, players} = props.game;

  if (props.game.status !== 'in_progress') {
    return '';
  }
  const of = rounds.length > players.length ? '(tiebreaker)' : `of ${players.length}`;

  return `Round ${rounds.length} ${of} · ${nameOf(props.game.turns[0]?.playerId)} dealt`;
});

const resultTitle = computed(() => {
  const {rounds, players} = props.game;

  if (props.game.status === 'round_over') {
    return `${nameOf(rounds.at(-1)?.winner)} wins round ${rounds.length}!`;
  }

  const winnerId = gameWinnerId(props.game);

  if (winnerId) {
    return `${nameOf(winnerId)} wins the game!`;
  }

  return rounds.filter((r) => r.winner).length >= players.length ?
    'The game ended in a draw.' :
    'The Dutch Master ended the game.';
});

const prompt = computed(() => {
  const n = peeksLeft.value;

  switch (selecting.value) {
    case 'match':
      return `Click the card you think is a ${topDiscard.value?.value}. Wrong guess = penalty card!`;
    case 'jackMine':
      return 'Jack: pick one of your cards to give away.';
    case 'jackTheirs':
      return 'Jack: now pick an opponent’s card to take in exchange.';
    case 'queen':
      return 'Queen: click any card to peek at it.';
  }

  if (!me.value) {
    return `Watching. It is ${nameOf(whoseTurnId.value)}’s turn.`;
  }
  if (iAmHolding.value) {
    return heldFromDeck.value ?
      'Click one of your cards to swap it for this one, or discard it.' :
      'Click one of your cards to replace it with this one.';
  }
  if (n) {
    return `Memorize! Click ${n} of your cards to peek at ${n === 1 ? 'it' : 'them'}.`;
  }
  if (isMyTurn.value) {
    return 'Your turn! Draw from the deck or take the top discard.';
  }
  if (holdingPlayerId.value) {
    return `${holderName.value} is deciding what to do with their card…`;
  }

  return `Waiting for ${nameOf(whoseTurnId.value)} to play…`;
});

useHead({
  title: () => (isMyTurn.value && props.game.status === 'in_progress' ? 'Your turn! · Dutch!' : 'Dutch!'),
});

const cancelSelecting = () => {
  selecting.value = null;
  jackMyCard.value = null;
};

onKeyStroke('Escape', cancelSelecting);

// A finished turn (or a new round) ends any pending Jack/Queen choice
watch(iAmHolding, (holding) => {
  if (!holding && selecting.value !== 'match') {
    cancelSelecting();
  }
});

const reveal = async(cardId) => {
  revealed.value.push(cardId);
  await delay(REVEAL_MS);
  revealed.value = revealed.value.filter((id) => id !== cardId);
};

const send = (action, data = {}) => {
  emit('update', {action, player: props.currentPlayer, ...data});
};

const drawCard = () => canTakeCard.value && send('drawCard');
const takeDiscard = () => canTakeCard.value && send('takeDiscard');
const dumpHeld = () => send('playCard', {mode: 'dump'});
const callDutch = () => send('callDutch');

const dealNext = () => {
  const {totalCards, faceUpCards} = props.game.rounds.at(-1) || {};

  send('startGame', {totalCards, faceUpCards});
};

const peekWithQueen = (player, card) => {
  reveal(card.id);
  send('useQueen', {theirPlayerId: player.id, theirCard: card});
  cancelSelecting();
};

const onHandClick = (card) => {
  if (!canPickOwnCard.value || card.gap) {
    return;
  }

  switch (selecting.value) {
    case 'match':
      send('matchCard', {card});
      cancelSelecting();

      return;
    case 'jackMine':
      jackMyCard.value = card;
      selecting.value = 'jackTheirs';

      return;
    case 'queen':
      peekWithQueen(me.value, card);

      return;
  }

  if (iAmHolding.value) {
    send('playCard', {mode: 'swap', card});
  } else if (!revealed.value.includes(card.id)) {
    reveal(card.id);
    send('flipCard', {card});
  }
};

const onOtherCardClick = (player, card) => {
  if (card.gap) {
    return;
  }
  if (selecting.value === 'queen') {
    peekWithQueen(player, card);
  } else if (selecting.value === 'jackTheirs') {
    send('useJack', {myCard: jackMyCard.value, theirPlayerId: player.id, theirCard: card});
    cancelSelecting();
  }
};

// Rearranging your own cards: everyone sees the move via the card transition-group.
// `hand` is a local copy so the library can sort it live during a drag; the server's order wins on every change.
const hand = ref([]);
const handList = useTemplateRef('handList');
const idsOf = (cards) => cards.map((c) => c.id);
let refocusCardId = null;

const sendOrder = (order) => {
  if (order.join() !== idsOf(me.value.hand).join()) {
    send('reorderHand', {order});
  }
};

const moveCardByKey = (from, to) => {
  const order = idsOf(me.value.hand);

  if (to < 0 || to >= order.length) {
    return;
  }
  order.splice(to, 0, ...order.splice(from, 1));
  refocusCardId = order[to];
  sendOrder(order);
};

watch(() => handList.value?.$el, (parent) => {
  if (!parent) {
    return;
  }
  dragAndDrop({
    parent,
    getValues: () => hand.value,
    setValues: (values) => {
      hand.value = values;
    },
    config: {
      // On touch screens, hold a card before dragging so a swipe still scrolls the page
      longPress: true,
      longPressDuration: 300,
      dragPlaceholderClass: 'opacity-40',
      synthDragPlaceholderClass: 'opacity-40',
      onDragend: () => sendOrder(idsOf(hand.value)),
    },
  });
  onWatcherCleanup(() => tearDown(parent));
}, {flush: 'post'});

watch(() => idsOf(me.value?.hand || []).join(), async() => {
  hand.value = [...me.value?.hand || []];
  if (!refocusCardId) {
    return;
  }

  // Keep keyboard focus on a moved card once the server confirms its new position
  await nextTick();
  const li = document.querySelector(`[data-card-id="${refocusCardId}"]`);

  (li?.querySelector('button') || li)?.focus();
  refocusCardId = null;
}, {immediate: true});
</script>
