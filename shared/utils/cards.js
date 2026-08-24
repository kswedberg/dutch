export const createDeck = function() {
  const suits = ['hearts', 'diamonds', 'clubs', 'spades'];
  const values = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const deck = [];

  for (const suit of suits) {
    for (const value of values) {
      const card = {
        side: 'back',
        suit,
        value,
        id: `${suit}-${value}`,
        color: suit === 'hearts' || suit === 'diamonds' ? 'red' : 'black',
        points: 0,
      };

      if (value === 'A') {
        card.points = 1;
      } else if (value === 'K' && ['hearts', 'spades'].includes(suit)) {
        card.points = suit === 'spades' ? 13 : 0;
      } else if (['K', 'Q', 'J'].includes(value)) {
        card.points = 10;
      } else {
        card.points = parseInt(value);
      }
      deck.push(card);
    }
  }

  return deck;
};
/**

 * Fisher-Yates (aka Knuth) shuffle. Takes an array of elements and returns the same array, but with its elements shuffled
 * @function shuffle
 * @see [knuth-shuffle]{@link https://github.com/coolaj86/knuth-shuffle}
 * @param  {array} els Array to be shuffled
 * @returns {array}     The array passed to `arr`, shuffled
 */
export const shuffle = function(els) {
  let temporaryValue, randomIndex;
  let currentIndex = els.length;

  // While there remain elements to shuffle...
  while (currentIndex !== 0) {

    // Pick a remaining element...
    randomIndex = Math.floor(Math.random() * currentIndex);
    currentIndex -= 1;

    // And swap it with the current element.
    temporaryValue = els[currentIndex];
    els[currentIndex] = els[randomIndex];
    els[randomIndex] = temporaryValue;
  }

  return els;
};
