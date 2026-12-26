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

export const suitSymbols = {
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
  spades: '♠',
};

/** @param {Object} card @returns {string} e.g. "7♥" */
export const cardLabel = (card) => `${card.value}${suitSymbols[card.suit] || ''}`;

/** @param {Array} hand @returns {number} */
export const handScore = (hand = []) => hand.reduce((sum, card) => sum + (card.points || 0), 0);

/**
 * The player whose turn it is: the one after whoever played last
 * @param {Object} game
 * @returns {string|null}
 */
export const currentPlayerId = (game) => {
  const lastTurn = game.turns?.at(-1);

  if (!lastTurn) {
    return null;
  }
  const index = game.players.findIndex((p) => p.id === lastTurn.playerId);

  return game.players[(index + 1) % game.players.length]?.id ?? null;
};

/** Players who hold up play: they have start-of-round peeks left to use, or a card still turned face up */
export const playersPeeking = (game) => game.players.filter((p) => p.canFlip > 0 || p.peeking.length);

/** Each player deals once per game, starting with the Dutch Master (players[0]), then clockwise */
export const nextDealer = (game) => game.players[game.rounds.length % game.players.length];

/** @returns {Object<string, number>} rounds won, by player id */
export const roundWins = (game) => {
  return Object.fromEntries(game.players.map((p) => [p.id, game.rounds.filter((r) => r.winner === p.id).length]));
};

/**
 * The player with the most round wins once everyone has dealt;
 * null while rounds remain or the lead is tied
 */
export const gameWinnerId = (game) => {
  if (game.rounds.filter((r) => r.winner).length < game.players.length) {
    return null;
  }

  const [first, second] = Object.entries(roundWins(game)).sort((a, b) => b[1] - a[1]);

  return first[1] > (second?.[1] ?? -1) ? first[0] : null;
};

/** @returns {string|undefined} the name of the player with this id */
export const playerName = (game, id) => game.players.find((p) => p.id === id)?.name;

/** Who starts the next round: the next dealer, or the Dutch Master deciding a tiebreaker once everyone has dealt */
export const dealsNext = (game) => (game.rounds.length >= game.players.length ? game.players[0] : nextDealer(game));

/** Most cards each player can get while leaving no more than 20 in the deck */
export const maxCardsPerPlayer = (playerCount) => Math.ceil(32 / playerCount);

export const isValidDeal = ({totalCards, faceUpCards}, playerCount) => {
  return Number.isInteger(totalCards) && Number.isInteger(faceUpCards) &&
    totalCards >= 2 && totalCards <= maxCardsPerPlayer(playerCount) &&
    faceUpCards >= 0 && faceUpCards <= totalCards;
};
