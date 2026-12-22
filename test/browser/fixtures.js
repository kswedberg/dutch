import {createDeck} from '../../shared/utils/cards.js';

const deckById = Object.fromEntries(createDeck().map((card) => [card.id, card]));

export const cards = (...ids) => ids.map((id) => ({...deckById[id]}));

export const ann = {id: 'ann', name: 'Ann'};
export const bob = {id: 'bob', name: 'Bob'};

/**
 * A game where Ann dealt, so it's Bob's turn.
 * Ann holds 2♥ 5♠ 9♣ K♦ (26 pts), Bob holds 3♣ 5♥ J♠ K♥ (18 pts), and 5♦ tops the discard pile.
 */
export const makeGame = (overrides = {}) => ({
  roomId: 'ROOM01',
  status: 'in_progress',
  design: 'waves',
  players: [
    {...ann, canFlip: 0, peeking: [], hand: cards('hearts-2', 'spades-5', 'clubs-9', 'diamonds-K')},
    {...bob, canFlip: 0, peeking: [], hand: cards('clubs-3', 'hearts-5', 'spades-J', 'hearts-K')},
  ],
  deck: cards('clubs-J', 'hearts-Q', 'diamonds-4'),
  discardPile: cards('diamonds-5'),
  turns: [{playerId: ann.id, card: deckById['diamonds-5']}],
  rounds: [{totalCards: 4, faceUpCards: 2}],
  ...overrides,
});
