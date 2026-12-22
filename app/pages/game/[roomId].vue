<template>
  <div>
    <p v-if="error" role="alert" class="mb-2 rounded border border-red-400 bg-red-100 px-4 py-3 text-red-700">
      {{ error.message }}
    </p>
    <p
      v-if="notice"
      role="alert"
      class="fixed inset-x-4 bottom-4 z-20 mx-auto max-w-md rounded-md bg-red-700 px-4 py-3 text-center font-bold text-white shadow-lg"
    >
      {{ notice }}
    </p>
    <game-menu
      v-if="game"
      @update="updateGame"
      :game="game"
      :is-owner="isOwner"
      :current-player="currentPlayer"
    />
    <waiting-room
      v-if="game?.status === 'pending'"
      @update="updateGame"
      :game="game"
      :is-owner="isOwner"
      :current-player="currentPlayer"
    />
    <dutch-game
      v-else-if="game?.status === 'in_progress'"
      @update="updateGame"
      :game="game"
      :current-player="currentPlayer"
    />
    <round-results
      v-else-if="game"
      @update="updateGame"
      :game="game"
      :is-owner="isOwner"
      :current-player="currentPlayer"
    />
  </div>
</template>

<script setup>
const NOTICE_MS = 4000;
const route = useRoute();
const roomId = route.params.roomId;
const {data: game, error} = await useFetch(`/api/game/${roomId}`);

/** {id, name, token}: the token proves to the server that this browser is this player */
const currentPlayer = useCookie(`${roomId}-CurrentPlayer`, {
  maxAge: 60 * 60 * 24,
});

// The first player is the Dutch Master
const isOwner = computed(() => Boolean(currentPlayer.value?.id) && game.value?.players[0]?.id === currentPlayer.value.id);

const notice = ref('');
let noticeTimer;

const showNotice = (message) => {
  notice.value = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    notice.value = '';
  }, NOTICE_MS);
};

// Say who we are on every (re)connect, e.g. after a phone wakes from sleep; the reply is the game as we may see it
const socket = useSocket(roomId, {
  onConnected: () => socket.send({action: 'hello', player: currentPlayer.value}),
});

watch(socket.data, (raw) => {
  let json;

  try {
    json = JSON.parse(raw);
  } catch {
    return;
  }

  if (json.error) {
    showNotice(json.message);

    return;
  }

  if (json.you) {
    currentPlayer.value = json.you;
  }

  game.value = json;
});

const updateGame = (data) => socket.send(data);
</script>
