<template>
  <client-only>
    <div class="flex flex-col gap-2">
      <div><strong>Room ID:</strong> <code>{{ game?.roomId }}</code></div>
      <div class="flex gap-2">
        <div v-if="canShare">
          <button @click="share" type="button" class="flex gap-1 items-center">
            <svg class="w-4 h-4">
              <use href="#share" />
            </svg>
            Share Link
          </button>
        </div>
        <div>
          <div class="flex gap-1 items-center">
            <div class="flex items-stretch">
              <input
                id="copyUrl"
                class="sr-only"
                type="text"
                :value="url"
                arial-label="Game URL"
                readonly
              >
              <div class="tooltip relative">
                <span id="copyUrlTooltip" class="clipboard-tip hidden-tip">Copy to clipboard</span>
                <button
                  class="h-full flex gap-1 items-center"
                  type="button"
                  :data-clipboard="url"
                  aria-describedby="copyUrlTooltip"
                >
                  <svg class="w-4 h-4">
                    <use href="#copy" />
                  </svg>
                  <span>Copy Link</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div v-if="route.path === '/'">
        <NuxtLink :to="`/game/${game?.roomId}`">Join the Game</NuxtLink>
      </div>
    </div>
  </client-only>
</template>

<script setup>
const props = defineProps({
  game: {
    type: Object,
    required: true,
  },
});

useClipboard();

const route = useRoute();

const url = computed(() => {
  if (typeof window === 'undefined') {
    return '';
  }

  return `${window.location.origin}/game/${props.game?.roomId}`;
});

const canShare = computed(() => {
  return typeof navigator !== 'undefined' && navigator.share;
});

const share = async() => {
  try {
    await navigator.share({
      title: 'Dutch!',
      text: 'Join me in playing the Dutch card game!',
      url: url.value,
    });
  } catch (error) {
    // console.error('Error sharing', error);
  }
};
</script>
