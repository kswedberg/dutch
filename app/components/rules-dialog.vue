<template>
  <dialog
    id="rules-dialog"
    closedby="any"
    aria-labelledby="rules-title"
    class="m-auto max-h-[85vh] w-[min(40rem,calc(100%-2rem))] overflow-y-auto rounded-lg bg-bg p-6 text-text shadow-xl backdrop:bg-black/50"
  >
    <div class="flex items-start justify-between gap-4">
      <h2 id="rules-title" class="m-0 text-xl">How to play Dutch!</h2>
      <form method="dialog">
        <button type="submit" aria-label="Close rules" class="px-3 py-1">✕</button>
      </form>
    </div>

    <div class="rules flex flex-col gap-2 text-sm">
      <h3>Goal</h3>
      <p>Have the lowest total score when a round ends. Win the most rounds to win the game.</p>

      <h3>Scoring</h3>
      <ul>
        <li>Ace: 1 point</li>
        <li>2–10: face value</li>
        <li>Jack, Queen, King: 10 points</li>
        <li>King of spades: 13 points</li>
        <li>King of hearts: 0 points</li>
      </ul>

      <h3>Starting a round</h3>
      <p>
        The Dutch Master chooses how many cards each player gets and how many of them each player may look at.
        Peek at that many of your cards, then remember them and where they are:
        that is the only time you get to see your own cards (unless you use a Queen).
        A card you peek at stays face up, for your eyes only, until you click it again,
        and the first turn can’t begin until everyone has used all their peeks and every card is face down.
      </p>
      <p>
        You can rearrange your cards at any time by dragging them (on a touch screen, press and hold first; or use Alt and an arrow key),
        but everyone can see you do it, and you’ll have to remember where they went.
      </p>

      <h3>Your turn</h3>
      <p>Draw the top card of the deck, or take the top card of the discard pile.</p>
      <ul>
        <li>A card from the deck: discard it, or swap it for one of your cards. The card you replace goes face up on the discard pile.</li>
        <li>A card from the discard pile must replace one of your cards.</li>
        <li>If you discard a <strong>Jack</strong>, you may swap one of your cards with another player’s card, without looking at either.</li>
        <li>If you discard a <strong>Queen</strong>, you may peek at any one card, yours or another player’s.</li>
      </ul>
      <p>It doesn’t matter whether the Jack or Queen was just drawn or came from your hand, but one you get rid of by matching doesn’t count.</p>

      <h3>Matching</h3>
      <p>
        Whenever you think one of your cards has the same value as the top of the discard pile, press
        <strong>Match</strong> and pick it, even when it isn’t your turn.
        If you’re right, it goes on the pile and leaves an empty spot in your hand.
        If you’re wrong, you keep it and take a penalty card from the deck.
      </p>

      <h3>Knocking twice</h3>
      <p>
        Right after your turn, if you think you have the lowest score, <strong>knock twice</strong> (the Knock Knock button).
        Everyone else gets one more turn, then all cards are revealed and the lowest score wins the round.
      </p>

      <h3>Rounds</h3>
      <p>
        Each player deals one round, starting with the Dutch Master and moving clockwise.
        After everyone has dealt, whoever has won the most rounds wins the game.
        If the lead is tied, the Dutch Master chooses whether to call it a draw or play another round.
      </p>

      <h3>Tip</h3>
      <p>
        Replace your known high cards with low ones. If the cards you know are already low,
        take a chance on swapping a low card for one you haven’t seen yet.
      </p>
    </div>
  </dialog>
</template>

<style scoped>
.rules :where(h3) {
  margin: 0.75rem 0 0;
  font-size: 1rem;
}

.rules :where(p, ul) {
  margin: 0;
}

.rules :where(ul) {
  padding-inline-start: 1.25rem;
  list-style: disc;
}
</style>
