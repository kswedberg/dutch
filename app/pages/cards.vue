<template>
  <div>
    <h1>Deck</h1>
    <button @click="shuffleDeck" type="button" class="my-4">Shuffle Deck</button>
    <div class="grid grid-cols-4 gap-2">
      <dutch-card
        v-for="card in cards"
        :key="card.id"
        :class="['aspect-7/10',
                 card.suit === 'hearts' || card.suit === 'diamonds' ? 'text-red-500' : 'text-black']"
        :card="card"
        face-up
      />
    </div>
  </div>
</template>

<script setup>
const suits = [
  'hearts',
  'clubs',
  'diamonds',
  'spades',
];
const values = [
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'jack',
  'queen',
  'king',
  'ace',
];
const deck = suits.flatMap((suit) => {
  return values.map((value) => {
    return {
      id: `deck-${suit}-${value}`,
      value,
      suit,
      side: 'front',
    };
  });
});
const cards = ref(deck);

const shuffleDeck = () => {
  cards.value = shuffle(cards.value);
};

</script>
