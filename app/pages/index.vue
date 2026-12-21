<template>
  <div>
    <h1>The name of the game is Dutch!</h1>
    <form @submit.prevent="createGame">
      <p>Create a new game to play with your friends.</p>
      <div class="players flex flex-col gap-2">
        <label for="playerName">Your Name</label>
        <input
          v-model="player"
          class="block"
          id="playerName"
          autocomplete="name"
          type="text"
          placeholder="Enter player name"
          required
        >
      </div>

      <div class="flex flex-col gap-2">
        <div class="mt-4 font-bold">Card Design</div>
        <div class="grid grid-cols-5 gap-2 max-w-120">
          <div
            v-for="option in designs"
            :key="option"
            class="aspect-7/10 rounded-md overflow-hidden relative has-checked:shadow-[0_0_0_4px] has-checked:shadow-green-600 has-focus-visible:shadow-blue-600"
          >
            <input
              v-model="design"
              type="radio"
              :id="option"
              :value="option"
              name="design"
              class="absolute opacity-0"
            >
            <label :for="option" class="block p-0 h-full">
              <card-design :design="option" />
              <span class="sr-only">{{ option }}</span>
            </label>
          </div>
        </div>
      </div>

      <div class="mt-8">
        <button type="submit" :disabled="creating">Create Game</button>
      </div>
    </form>
  </div>
</template>

<script setup>
const player = ref('');
const creating = ref(false);
const designs = ['super-waves', 'waves', 'dog', 'boxy', 'ornate'];
const design = ref(designs[0]);

const createGame = async() => {
  creating.value = true;

  try {
    const {roomId, players} = await $fetch('/api/game', {
      method: 'POST',
      body: {
        player: {name: player.value},
        design: design.value,
      },
    });
    const cookieOptions = {maxAge: 60 * 60 * 24};

    useCookie(`${roomId}-CurrentPlayer`, cookieOptions).value = players[0];
    useCookie(`${roomId}-IsOwner`, cookieOptions).value = true;
    await navigateTo(`/game/${roomId}`);
  } finally {
    creating.value = false;
  }
};
</script>
