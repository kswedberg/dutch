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
const {data: game, error, refresh} = await useFetch(`/api/game/${roomId}`);

const currentPlayer = useCookie(`${roomId}-CurrentPlayer`, {
  maxAge: 60 * 60 * 24,
});

const isOwner = useCookie(`${roomId}-IsOwner`, {
  readonly: true,
  maxAge: 60 * 60 * 24,
  default: () => false,
});

const notice = ref('');
let noticeTimer;
let pendingName = '';

const showNotice = (message) => {
  notice.value = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    notice.value = '';
  }, NOTICE_MS);
};

// Re-sync on (re)connect, e.g. after a phone wakes from sleep
const socket = useSocket(roomId, {onConnected: () => refresh()});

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

  if (json.action === 'addPlayer' && pendingName && json.player?.name === pendingName) {
    currentPlayer.value = json.player;
    pendingName = '';
  }

  game.value = json;
});

const updateGame = (data) => {
  if (data.action === 'addPlayer') {
    pendingName = data.player.name;
  }
  socket.send(data);
};
</script>
