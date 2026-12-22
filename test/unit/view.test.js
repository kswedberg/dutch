import {describe, expect, it} from 'vitest';
import {ann, bob, deckById, seed, saved} from './fake-game.js';

const viewOf = (state, ...args) => {
  seed(state);

  return viewFor(GameSchema.hydrate(saved()), ...args);
};
const faces = (cards) => cards.map((c) => c.value);

describe('viewFor', () => {
  it('hides every hand, the deck and the buried discards during a round, and never shows tokens', () => {
    const view = viewOf({discardPile: [deckById['diamonds-5'], deckById['clubs-7']]}, bob.id);

    expect(view.players.map((p) => p.token)).toEqual([undefined, undefined]);
    expect(view.players.flatMap((p) => faces(p.hand))).toEqual(Array(8).fill(undefined));
    expect(view.players[1].hand.map((c) => c.id)).toEqual(['clubs-3', 'hearts-5', 'spades-J', 'hearts-K']);
    expect(faces(view.deck)).toEqual([undefined, undefined, undefined]);
    expect(faces(view.discardPile)).toEqual(['5', undefined]);
  });

  it('shows a card drawn from the deck only to the player holding it', () => {
    const state = {inProcess: {playerId: bob.id, fromDeck: true, card: deckById['clubs-7']}};

    expect(viewOf(state, bob.id).inProcess.card.value).toBe('7');
    expect(viewOf(state, ann.id).inProcess.card.value).toBeUndefined();
    expect(viewOf({inProcess: {...state.inProcess, fromDeck: false}}, ann.id).inProcess.card.value).toBe('7');
  });

  it('shows a card being peeked at only to the player peeking', () => {
    const state = {players: [{...ann, hand: [deckById['diamonds-K'], deckById['clubs-9']]}, {...bob, peeking: ['diamonds-K']}]};

    expect(faces(viewOf(state, bob.id).players[0].hand)).toEqual(['K', undefined]);
    expect(faces(viewOf(state, ann.id).players[0].hand)).toEqual([undefined, undefined]);
    expect(faces(viewOf(state).players[0].hand)).toEqual([undefined, undefined]);
  });

  it('shows every hand once the round is over', () => {
    expect(faces(viewOf({status: 'round_over'}).players[0].hand)).toEqual(['2', '5', '9', 'K']);
  });
});
