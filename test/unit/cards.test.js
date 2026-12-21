import {describe, expect, it} from 'vitest';
import {cardLabel, createDeck, currentPlayerId, handScore, shuffle} from '../../shared/utils/cards.js';

const pointsOf = (deck, id) => deck.find((card) => card.id === id).points;

describe('createDeck', () => {
  const deck = createDeck();

  it('has 52 unique cards and no jokers', () => {
    expect(deck).toHaveLength(52);
    expect(new Set(deck.map((card) => card.id)).size).toBe(52);
  });

  it('scores cards per the README', () => {
    expect(pointsOf(deck, 'clubs-A')).toBe(1);
    expect(pointsOf(deck, 'clubs-7')).toBe(7);
    expect(pointsOf(deck, 'diamonds-10')).toBe(10);
    expect(pointsOf(deck, 'clubs-J')).toBe(10);
    expect(pointsOf(deck, 'hearts-Q')).toBe(10);
    expect(pointsOf(deck, 'diamonds-K')).toBe(10);
    expect(pointsOf(deck, 'clubs-K')).toBe(10);
    expect(pointsOf(deck, 'spades-K')).toBe(13);
    expect(pointsOf(deck, 'hearts-K')).toBe(0);
  });

  it('colors hearts and diamonds red', () => {
    expect(deck.find((card) => card.id === 'hearts-2').color).toBe('red');
    expect(deck.find((card) => card.id === 'diamonds-2').color).toBe('red');
    expect(deck.find((card) => card.id === 'spades-2').color).toBe('black');
  });
});

describe('shuffle', () => {
  it('shuffles in place and keeps every card', () => {
    const deck = createDeck();
    const ids = deck.map((card) => card.id).sort();
    const result = shuffle(deck);

    expect(result).toBe(deck);
    expect(result.map((card) => card.id).sort()).toEqual(ids);
  });
});

describe('cardLabel', () => {
  it('combines value and suit symbol', () => {
    expect(cardLabel({value: '7', suit: 'hearts'})).toBe('7♥');
    expect(cardLabel({value: 'K', suit: 'spades'})).toBe('K♠');
  });
});

describe('handScore', () => {
  it('sums points', () => {
    expect(handScore([{points: 1}, {points: 13}, {points: 0}])).toBe(14);
  });

  it('treats a missing or empty hand as zero', () => {
    expect(handScore()).toBe(0);
    expect(handScore([])).toBe(0);
  });
});

describe('currentPlayerId', () => {
  const players = [{id: 'a'}, {id: 'b'}, {id: 'c'}];

  it('is the player after whoever played last', () => {
    expect(currentPlayerId({players, turns: [{playerId: 'a'}]})).toBe('b');
  });

  it('wraps around to the first player', () => {
    expect(currentPlayerId({players, turns: [{playerId: 'b'}, {playerId: 'c'}]})).toBe('a');
  });

  it('is null before the first deal', () => {
    expect(currentPlayerId({players, turns: []})).toBeNull();
  });
});
