<template>
  <section class="flex flex-col gap-3">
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
          <td>{{ playerName(game, round.winner) || '—' }}</td>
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
      <button v-else-if="dealer.id === currentPlayer?.id" @click="dealNext" type="button">
        Deal round {{ game.rounds.length + 1 }}
      </button>
      <p v-else class="m-0">Waiting for {{ dealer.name }} to deal round {{ game.rounds.length + 1 }}…</p>
    </div>
    <nuxt-link v-else to="/">Start a new game</nuxt-link>
  </section>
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

const send = (action, data = {}) => {
  emit('update', {action, player: props.currentPlayer, ...data});
};

const dealer = computed(() => dealsNext(props.game));
const wins = computed(() => roundWins(props.game));
const winsList = computed(() => [...props.game.players].sort((a, b) => wins.value[b.id] - wins.value[a.id]));
// round_over always means every round so far has a winner, so this is a tie after everyone has dealt
const isTiebreak = computed(() => props.game.rounds.length >= props.game.players.length);
const standings = computed(() => {
  return [...props.game.players].sort((a, b) => handScore(a.hand) - handScore(b.hand));
});

const resultTitle = computed(() => {
  const {rounds, players} = props.game;

  if (props.game.status === 'round_over') {
    return `${playerName(props.game, rounds.at(-1)?.winner)} wins round ${rounds.length}!`;
  }

  const winnerId = gameWinnerId(props.game);

  if (winnerId) {
    return `${playerName(props.game, winnerId)} wins the game!`;
  }

  return rounds.filter((r) => r.winner).length >= players.length ?
    'The game ended in a draw.' :
    'The Dutch Master ended the game.';
});

const dealNext = () => {
  const {totalCards, faceUpCards} = props.game.rounds.at(-1) || {};

  send('startGame', {totalCards, faceUpCards});
};
</script>
