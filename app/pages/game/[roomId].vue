<template>
  <div class="">
    <div v-if="error" class="mb-2 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative" role="alert">
      <p>{{ error.message }}</p>
    </div>
    <waiting-room
      v-if="game?.status && game.status === 'pending'"
      @update="updateGame"
      :game="game"
      :isOwner="isOwner"
      :currentPlayer="currentPlayer"
    />
    <dutch-game
      v-if="game?.status && game.status === 'in_progress'"
      @update="updateGame"
      :game="game"
      :currentPlayer="currentPlayer"
    />
    <!-- <dutch-card
      v-for="card in deck"
      @flip="() => flipCard(card)"
      :key="card.id"
      :card="card"
    /> -->
  </div>
</template>

<script setup>

const route = useRoute();
const roomId = route.params.roomId;
const {data: game, error, refresh} = await useFetch(`/api/game/${roomId}`);
const c = createDeck();
const deck = ref(c);

const currentPlayer = useCookie(`${roomId}-CurrentPlayer`, {
  // readonly: true,
  maxAge: 60 * 60 * 24,
});

const socket = useSocket(roomId);

watch(socket.data, (newValue) => {
  if (!newValue) {
    error.value = 'Unknown error';
    console.log('error', error.value);

    return;
  }

  try {
    const json = JSON.parse(newValue);

    if (json.error) {
      error.value = json;
      console.log('error', error.value);

      return;
    }
    const {action, player} = json;

    if (action === 'addPlayer' && currentPlayer.value.name === player.name) {
      currentPlayer.value = player;
    }

    game.value = json;

  } catch (error) {
    console.error('Error updating game', error);
  }
});

const isOwner = useCookie(`${roomId}-IsOwner`, {
  readonly: true,
  maxAge: 60 * 60 * 24,
  default: () => false,
});

const updateGame = (data) => {
  console.log('sending ws data', data);
  socket.send(data);
  if (data.action === 'addPlayer') {
    currentPlayer.value = data.player;
  }
};

</script>
