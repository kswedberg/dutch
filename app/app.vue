<template>
  <NuxtRouteAnnouncer />
  <h1 class="text-2xl my-0 py-2 text-center">
    <NuxtLink class="no-underline text-white" to="/">Dutch!</NuxtLink>
  </h1>
  <nuxt-layout>
    <NuxtPage />
  </nuxt-layout>
</template>

<script setup>
useHead({
  title: 'Dutch!',
  meta: [
    {name: 'description', content: 'Dutch! is a card game for 2-6 players.'},
  ],
});
</script>
