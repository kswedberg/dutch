<template>
  <div class="flex flex-col gap-4">
    <p class="m-0 text-sm font-bold">{{ roundLabel }}</p>

    <p
      role="status"
      :class="[
        'm-0 rounded-md px-4 py-2 font-bold',
        iAmPeeking || peeksLeft || selecting || (isMyTurn && !peekers.length) ? 'bg-amber-300 text-amber-950' : 'bg-sky-100 text-sky-950',
      ]"
    >
      {{ prompt }}
    </p>
    <p v-if="knocker" class="m-0 rounded-md bg-red-700 px-4 py-2 font-bold text-white">
      {{ knocker.name }} knocked twice!
      {{ game.turnsLeftAfterKnock }} {{ game.turnsLeftAfterKnock === 1 ? 'turn' : 'turns' }} left.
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
          <span v-if="player.id === game.knockerId" class="font-normal">· knocked</span>
        </h3>
        <transition-group name="card" tag="div" class="mt-1 flex gap-1">
          <dutch-card
            v-for="card in player.hand"
            @click="onOtherCardClick(player, card, $event)"
            :key="card.id"
            :card="card"
            :design="game.design"
            :face-up="isPeeking(card)"
            :selectable="isPeeking(card) || (canPickOpponentCard && !card.gap)"
            :class="['w-12 sm:w-14', isPeeking(card) && 'card-peeking']"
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
      <figure v-if="game.inProcess?.card && !game.inProcess.discarded" class="m-0 flex flex-col items-center gap-1">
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
      <template v-if="iAmHolding && !selecting && !peekers.length">
        <button v-if="heldFromDeck" @click="dumpHeld" type="button">Discard it</button>
      </template>
      <template v-if="myPower && !selecting && !peekers.length">
        <button v-if="myPower === 'J'" @click="selecting = 'jackMine'" type="button">Use Jack: blind swap</button>
        <button v-else @click="selecting = 'queen'" type="button">Use Queen: peek at a card</button>
        <button @click="send('skipPower')" type="button" class="bg-gray-600">Skip</button>
      </template>
      <button v-if="canMatch" @click="selecting = 'match'" type="button">
        Match the {{ topDiscard.value }}
      </button>
      <button
        v-if="canKnock"
        @click="knock"
        type="button"
        class="bg-red-700"
      >
        Knock Knock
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
          :tabindex="canClickOwn(card) ? undefined : 0"
          class="rounded-md"
          aria-describedby="reorder-hint"
          aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight"
        >
          <dutch-card
            @click="onHandClick(card, $event)"
            :card="card"
            :design="game.design"
            :face-up="isPeeking(card)"
            :selectable="canClickOwn(card)"
            :class="[
              'w-20 sm:w-28',
              jackMyCard?.id === card.id && '-translate-y-2 ring-4 ring-sky-500',
              isPeeking(card) && 'card-peeking',
            ]"
          />
        </li>
      </transition-group>
    </section>
    <p v-else>You are watching this game.</p>
  </div>
</template>

<script setup>
import {dragAndDrop, tearDown} from '@formkit/drag-and-drop';

const props = defineProps({
  game: {
    type: Object,
    required: true,
  },
  currentPlayer: {
    type: Object,
    default: () => ({}),
  },
});

const emit = defineEmits(['update']);

/** @type {Ref<null|'match'|'jackMine'|'jackTheirs'|'queen'>} what the next card click means */
const selecting = ref(null);
const jackMyCard = ref(null);

const me = computed(() => props.game.players.find((p) => p.id === props.currentPlayer?.id));
const otherPlayers = computed(() => props.game.players.filter((p) => p.id !== me.value?.id));
const nameOf = (id) => playerName(props.game, id);

/** Play waits for these players. The server sends the face of a peeked-at card only to the peeker. */
const peekers = computed(() => playersPeeking(props.game));
const iAmPeeking = computed(() => Boolean(me.value?.peeking.length));
const isPeeking = (card) => Boolean(me.value?.peeking.includes(card.id));

const whoseTurnId = computed(() => currentPlayerId(props.game));
const isMyTurn = computed(() => Boolean(me.value) && whoseTurnId.value === me.value.id);
const topDiscard = computed(() => props.game.discardPile[0]);

const holdingPlayerId = computed(() => props.game.inProcess?.playerId);
const iAmDeciding = computed(() => Boolean(me.value) && holdingPlayerId.value === me.value.id);
const iAmHolding = computed(() => iAmDeciding.value && !props.game.inProcess.discarded);
/** 'J' or 'Q' while I may use the one I just discarded */
const myPower = computed(() => (iAmDeciding.value && props.game.inProcess.discarded ? props.game.inProcess.card.value : null));
const holderName = computed(() => nameOf(holdingPlayerId.value));
const heldFromDeck = computed(() => Boolean(props.game.inProcess?.fromDeck));

const peeksLeft = computed(() => me.value?.canFlip || 0);
const knocker = computed(() => props.game.players.find((p) => p.id === props.game.knockerId));

const canTakeCard = computed(() => isMyTurn.value && !holdingPlayerId.value && !selecting.value && !peekers.value.length);
const canMatch = computed(() => {
  return Boolean(me.value?.hand.some((c) => !c.gap) && topDiscard.value) &&
    !iAmDeciding.value &&
    !selecting.value &&
    !peekers.value.length;
});
const canKnock = computed(() => {
  return Boolean(me.value) &&
    !knocker.value &&
    !peekers.value.length &&
    !holdingPlayerId.value &&
    props.game.turns.length > 1 &&
    props.game.turns.at(-1).playerId === me.value.id;
});
const canPickOwnCard = computed(() => {
  if (selecting.value) {
    return selecting.value !== 'jackTheirs';
  }

  return (iAmHolding.value && !peekers.value.length) || peeksLeft.value > 0;
});
const canClickOwn = (card) => isPeeking(card) || (canPickOwnCard.value && !card.gap);
const canPickOpponentCard = computed(() => ['jackTheirs', 'queen'].includes(selecting.value));

const roundLabel = computed(() => {
  const {rounds, players} = props.game;
  const of = rounds.length > players.length ? '(tiebreaker)' : `of ${players.length}`;

  return `Round ${rounds.length} ${of} · ${nameOf(props.game.turns[0]?.playerId)} dealt`;
});

const prompt = computed(() => {
  const n = peeksLeft.value;

  if (iAmPeeking.value) {
    return 'Memorize! Click a face-up card again to turn it back over.';
  }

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

  if (n) {
    return `Memorize! Click ${n} of your cards to peek at ${n === 1 ? 'it' : 'them'}.`;
  }
  if (peekers.value.length) {
    return `Waiting for ${peekers.value.map((p) => p.name).join(' and ')} to finish peeking…`;
  }
  if (!me.value) {
    return `Watching. It is ${nameOf(whoseTurnId.value)}’s turn.`;
  }
  if (myPower.value) {
    return myPower.value === 'J' ?
      'You discarded a Jack: swap one of your cards with another player’s, or skip.' :
      'You discarded a Queen: peek at any one card, or skip.';
  }
  if (iAmHolding.value) {
    return heldFromDeck.value ?
      'Click one of your cards to swap it for this one, or discard it.' :
      'Click one of your cards to replace it with this one.';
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
  title: () => (isMyTurn.value ? 'Your turn! · Dutch!' : 'Dutch!'),
});

const cancelSelecting = () => {
  selecting.value = null;
  jackMyCard.value = null;
};

onKeyStroke('Escape', cancelSelecting);

// A finished turn (or a new round) ends any pending Jack/Queen choice
watch(myPower, (power) => {
  if (!power && selecting.value !== 'match') {
    cancelSelecting();
  }
});

// No Jack, Queen or match choice can go through while someone is peeking
watch(() => peekers.value.length, (count) => count && cancelSelecting());

const send = (action, data = {}) => {
  emit('update', {action, player: props.currentPlayer, ...data});
};

const drawCard = () => canTakeCard.value && send('drawCard');
const takeDiscard = () => canTakeCard.value && send('takeDiscard');
const dumpHeld = () => send('playCard', {mode: 'dump'});
const knock = () => send('knock');

const peekWithQueen = (player, card) => {
  send('useQueen', {theirPlayerId: player.id, theirCard: card});
  cancelSelecting();
};

const flipBack = (card, event) => {
  // The second click of a double click would hide the card before anyone could read it
  if (event.detail < 2) {
    send('flipBack', {card});
  }
};

const onHandClick = (card, event) => {
  if (isPeeking(card)) {
    flipBack(card, event);

    return;
  }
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

  if (peeksLeft.value) {
    send('flipCard', {card});
  } else {
    send('playCard', {mode: 'swap', card});
  }
};

const onOtherCardClick = (player, card, event) => {
  if (card.gap) {
    return;
  }
  if (isPeeking(card)) {
    flipBack(card, event);
  } else if (selecting.value === 'queen') {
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

// Peeking is part of the key because a card gains its face when peeked at and loses it when turned back
watch(() => [...idsOf(me.value?.hand || []), ...me.value?.peeking || []].join(), async() => {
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
