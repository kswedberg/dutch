// A fake database holding one game, for testing the server's game actions
import {beforeEach, vi} from 'vitest';
import {gameActions} from '../../server/utils/game.js';

export const ROOM = 'ROOM01';
export const ann = {id: 'ann', name: 'Ann', token: 'ann-secret'};
export const bob = {id: 'bob', name: 'Bob', token: 'bob-secret'};
export const deckById = Object.fromEntries(createDeck().map((c) => [c.id, c]));
export const cards = (...ids) => ids.map((id) => ({...deckById[id]}));

// One fake "database row", stored as JSON like a real round trip
let stored;

export const seed = (state = {}) => {
  stored = JSON.stringify(new GameSchema({
    roomId: ROOM,
    status: 'in_progress',
    design: 'waves',
    players: [
      {...ann, canFlip: 2, hand: cards('hearts-2', 'spades-5', 'clubs-9', 'diamonds-K')},
      {...bob, canFlip: 2, hand: cards('clubs-3', 'hearts-5', 'spades-J', 'hearts-K')},
    ],
    deck: cards('clubs-J', 'hearts-Q', 'diamonds-4'),
    discardPile: cards('diamonds-5'),
    // Ann dealt, so it is Bob's turn
    turns: [{playerId: ann.id, card: deckById['diamonds-5']}],
    rounds: [{totalCards: 4, faceUpCards: 2}],
    ...state,
  }));
};

export const saved = () => JSON.parse(stored);

/** Replace the stored game with this plain JSON */
export const store = (game) => {
  stored = JSON.stringify(game);
};

/** Run an action; return {error} or the saved game as plain JSON */
export const play = async(action, data) => {
  const result = await gameActions[action](ROOM, data);

  return result.error ? result : saved();
};

export const hand = (game, player) => game.players.find((p) => p.id === player.id).hand.map((c) => c.id);

beforeEach(() => {
  stored = null;
  vi.spyOn(GameSchema, 'findOne').mockImplementation(() => stored && GameSchema.hydrate(JSON.parse(stored)));
  vi.spyOn(GameSchema.prototype, 'save').mockImplementation(async function() {
    await this.validate();
    stored = JSON.stringify(this);

    return this;
  });
});
