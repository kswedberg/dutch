import {beforeEach, describe, expect, it} from 'vitest';
import {dealCards} from '../../server/utils/game.js';
import {ann, bob, cards, deckById, hand, play, saved, seed, store} from './fake-game.js';

describe('dealCards', () => {
  it('deals round-robin, resets old hands and sets peeks', () => {
    const players = [{hand: cards('spades-A')}, {hand: []}];
    const result = dealCards(players, cards('clubs-2', 'clubs-3', 'clubs-4', 'clubs-5', 'clubs-6'), {totalCards: 2, faceUpCards: 1});

    expect(result.players[0].hand.map((c) => c.id)).toEqual(['clubs-2', 'clubs-4']);
    expect(result.players[1].hand.map((c) => c.id)).toEqual(['clubs-3', 'clubs-5']);
    expect(result.players.map((p) => p.canFlip)).toEqual([1, 1]);
    expect(result.deck.map((c) => c.id)).toEqual(['clubs-6']);
  });

  it('refuses to deal the whole deck', () => {
    expect(dealCards([{}, {}], createDeck(), {totalCards: 26})).toEqual({error: 'Not enough cards to deal'});
  });
});

describe('addPlayer', () => {
  beforeEach(() => seed({status: 'pending', players: [ann], deck: [], discardPile: [], turns: [], rounds: []}));

  it('adds a player with a trimmed name, a new id and a secret token', async() => {
    const data = {player: {name: '  Bob  '}};
    const game = await play('addPlayer', data);

    expect(game.players.map((p) => p.name)).toEqual(['Ann', 'Bob']);
    expect(data.player).toEqual({name: 'Bob', id: expect.any(String), token: expect.any(String)});
    expect(game.players[1]).toMatchObject(data.player);
  });

  it('rejects a taken or empty name', async() => {
    expect(await play('addPlayer', {player: {name: 'Ann'}})).toEqual({error: 'Player name "Ann" has already been taken'});
    expect(await play('addPlayer', {player: {name: '   '}})).toEqual({error: 'Player name is required'});
  });

  it('rejects joining a game that has started', async() => {
    seed();
    expect((await play('addPlayer', {player: {name: 'Cy'}})).error).toMatch(/already started/);
  });
});

describe('startGame', () => {
  beforeEach(() => seed({status: 'pending', deck: [], discardPile: [], turns: [], rounds: []}));

  it('deals, flips one discard and lets the player after the dealer go first', async() => {
    const game = await play('startGame', {player: ann, totalCards: 4, faceUpCards: 2});

    expect(game.status).toBe('in_progress');
    expect(game.players.map((p) => p.hand.length)).toEqual([4, 4]);
    expect(game.players.map((p) => p.canFlip)).toEqual([2, 2]);
    expect(game.deck).toHaveLength(52 - 8 - 1);
    expect(game.discardPile).toHaveLength(1);
    expect(game.turns).toHaveLength(1);
    expect(currentPlayerId(game)).toBe(bob.id);
  });

  it('gives cards random ids, so an id doesn’t give away the card', async() => {
    const game = await play('startGame', {player: ann});
    const ids = [...game.deck, ...game.players.flatMap((p) => p.hand)].map((c) => c.id);

    expect(new Set(ids).size).toBe(51);
    expect(ids.filter((id) => id in deckById)).toEqual([]);
  });

  // Two players can get 2 to 16 cards each, and can't peek at more cards than they get
  it.each([[1, 0], [17, 2], [2.5, 1], [-2, 0], [3, 5], [4, -1], ['four', 2]])('rejects dealing %s cards with %s peeks', async(totalCards, faceUpCards) => {
    expect(await play('startGame', {player: ann, totalCards, faceUpCards})).toEqual({error: 'Invalid number of cards to deal'});
  });

  it('deals as many cards as the limits allow', async() => {
    expect((await play('startGame', {player: ann, totalCards: 16, faceUpCards: 16})).status).toBe('in_progress');
  });

  it('only lets the Dutch Master deal the first round', async() => {
    expect(await play('startGame', {player: bob})).toEqual({error: 'It is Ann’s turn to deal'});
  });

  it('needs two players and no round in progress', async() => {
    seed({status: 'pending', players: [ann]});
    expect((await play('startGame', {player: ann})).error).toMatch(/two players/);
    seed();
    expect((await play('startGame', {player: ann})).error).toMatch(/already in progress/);
  });

  it('deals the next round from scratch and rotates the dealer', async() => {
    seed({status: 'round_over', knockerId: bob.id, turnsLeftAfterKnock: 0, rounds: [{totalCards: 4, faceUpCards: 2, winner: bob.id}]});
    expect(await play('startGame', {player: ann})).toEqual({error: 'It is Bob’s turn to deal'});

    const game = await play('startGame', {player: bob, totalCards: 3, faceUpCards: 1});

    expect(game.status).toBe('in_progress');
    expect(game.players.map((p) => p.hand.length)).toEqual([3, 3]);
    expect(game.knockerId).toBeUndefined();
    expect(game.rounds).toHaveLength(2);
    expect(game.turns[0].playerId).toBe(bob.id);
    expect(currentPlayerId(game)).toBe(ann.id);
  });
});

describe('drawing', () => {
  beforeEach(() => seed());

  it('only lets the current player draw', async() => {
    expect(await play('drawCard', {player: ann})).toEqual({error: 'It is not your turn'});
  });

  it('holds the top card of the deck', async() => {
    const game = await play('drawCard', {player: bob});

    expect(game.inProcess).toMatchObject({playerId: bob.id, fromDeck: true, card: {id: 'clubs-J'}});
    expect(game.deck).toHaveLength(2);
    expect(await play('drawCard', {player: bob})).toEqual({error: 'A player is already holding a card'});
  });

  it('shuffles the discard pile into a new deck when the deck runs out', async() => {
    seed({deck: [], discardPile: cards('diamonds-5', 'clubs-7', 'spades-8')});
    const game = await play('drawCard', {player: bob});

    expect(game.discardPile.map((c) => c.id)).toEqual(['diamonds-5']);
    expect(['clubs-7', 'spades-8']).toContain(game.inProcess.card.id);
    expect(game.deck).toHaveLength(1);
  });

  it('reports when there is nothing left to draw', async() => {
    seed({deck: []});
    expect(await play('drawCard', {player: bob})).toEqual({error: 'There are no cards left to draw'});
  });

  it('can take the top discard instead', async() => {
    const game = await play('takeDiscard', {player: bob});

    expect(game.inProcess).toMatchObject({playerId: bob.id, fromDeck: false, card: {id: 'diamonds-5'}});
    expect(game.discardPile).toHaveLength(0);
  });
});

describe('playCard', () => {
  beforeEach(() => seed());

  it('discards a drawn card and records the turn', async() => {
    seed({deck: cards('diamonds-4', 'clubs-7')});
    await play('drawCard', {player: bob});
    const game = await play('playCard', {player: bob, mode: 'dump'});

    expect(game.inProcess).toBeUndefined();
    expect(game.discardPile[0].id).toBe('diamonds-4');
    expect(game.turns.at(-1)).toMatchObject({playerId: bob.id, card: {id: 'diamonds-4'}});
    expect(currentPlayerId(game)).toBe(ann.id);
  });

  it('swaps a held card into the same position in the hand', async() => {
    await play('drawCard', {player: bob});
    const game = await play('playCard', {player: bob, mode: 'swap', card: {id: 'spades-J'}});

    expect(hand(game, bob)).toEqual(['clubs-3', 'hearts-5', 'clubs-J', 'hearts-K']);
    expect(game.discardPile[0].id).toBe('spades-J');
  });

  it('requires a card taken from the discard pile to be kept', async() => {
    await play('takeDiscard', {player: bob});
    expect((await play('playCard', {player: bob, mode: 'dump'})).error).toMatch(/must replace/);

    const game = await play('playCard', {player: bob, mode: 'swap', card: {id: 'clubs-3'}});

    expect(hand(game, bob)[0]).toBe('diamonds-5');
  });

  it('rejects swapping a card that is not in your hand', async() => {
    await play('drawCard', {player: bob});
    expect(await play('playCard', {player: bob, mode: 'swap', card: {id: 'hearts-2'}})).toEqual({error: 'That card is not in your hand'});
  });

  it('rejects playing when not holding a card', async() => {
    expect(await play('playCard', {player: bob, mode: 'dump'})).toEqual({error: 'You are not holding a card'});
  });
});

describe('matchCard', () => {
  beforeEach(() => seed());

  it('throws a matching card onto the pile, even out of turn', async() => {
    const game = await play('matchCard', {player: ann, card: {id: 'spades-5'}});
    const gap = game.players[0].hand[1];

    expect(gap).toMatchObject({gap: true, id: expect.stringMatching(/^gap-/)});
    expect(hand(game, ann)).toEqual(['hearts-2', gap.id, 'clubs-9', 'diamonds-K']);
    expect(handScore(game.players[0].hand)).toBe(21);
    expect(game.discardPile[0].id).toBe('spades-5');
  });

  it('gives a penalty card for a wrong match and keeps the card', async() => {
    const game = await play('matchCard', {player: ann, card: {id: 'clubs-9'}});

    expect(hand(game, ann)).toEqual(['hearts-2', 'spades-5', 'clubs-9', 'diamonds-K', 'clubs-J']);
    expect(game.discardPile[0].id).toBe('diamonds-5');
  });

  it('judges the card in your hand, not the one the client describes', async() => {
    const forged = {id: 'clubs-9', value: '5'};

    expect(hand(await play('matchCard', {player: ann, card: forged}), ann)).toHaveLength(5);
    expect(await play('matchCard', {player: ann, card: {id: 'hearts-5'}})).toEqual({error: 'That card is not in your hand'});
  });

  it('makes the current player finish their drawn card first', async() => {
    await play('drawCard', {player: bob});
    expect(await play('matchCard', {player: bob, card: {id: 'hearts-5'}})).toEqual({error: 'Finish playing your drawn card first'});
  });
});

describe('flipCard', () => {
  beforeEach(() => {
    seed();
    const game = saved();

    game.players.forEach((p) => {
      p.canFlip = 2;
    });
    store(game);
  });

  it('uses up the start-of-round peeks', async() => {
    expect((await play('flipCard', {player: bob, card: {id: 'clubs-3'}})).players[1].canFlip).toBe(1);
    expect((await play('flipCard', {player: bob, card: {id: 'hearts-5'}})).players[1].canFlip).toBe(0);
    expect(await play('flipCard', {player: bob, card: {id: 'spades-J'}})).toEqual({error: 'You have no peeks left'});
  });

  it('doesn’t use up another peek on a card that is already face up', async() => {
    await play('flipCard', {player: bob, card: {id: 'clubs-3'}});
    expect((await play('flipCard', {player: bob, card: {id: 'clubs-3'}})).players[1]).toMatchObject({canFlip: 1, peeking: ['clubs-3']});
  });

  it('holds up the first turn until everyone has used all their peeks', async() => {
    const peek = async(player, id) => {
      await play('flipCard', {player, card: {id}});
      await play('flipBack', {player, card: {id}});
    };

    await peek(bob, 'clubs-3');
    await peek(bob, 'hearts-5');
    await peek(ann, 'hearts-2');
    expect(await play('drawCard', {player: bob})).toEqual({error: 'Play waits until Ann finishes peeking'});

    await peek(ann, 'spades-5');
    expect((await play('drawCard', {player: bob})).inProcess.playerId).toBe(bob.id);
  });

  it('holds up play, but not other peeks, until every card is turned back over', async() => {
    const waiting = {error: 'Play waits until Ann finishes peeking'};
    const card = {id: 'hearts-2'};
    const game = saved();

    game.players.forEach((p) => {
      p.canFlip = 1;
    });
    store(game);
    await play('flipCard', {player: ann, card});
    expect(await play('drawCard', {player: bob})).toEqual(waiting);
    expect(await play('takeDiscard', {player: bob})).toEqual(waiting);
    expect(await play('matchCard', {player: bob, card: {id: 'hearts-5'}})).toEqual(waiting);
    expect(await play('playCard', {player: bob, mode: 'dump'})).toEqual(waiting);
    expect(await play('knock', {player: bob})).toEqual(waiting);
    expect((await play('flipCard', {player: bob, card: {id: 'clubs-3'}})).players[1].peeking).toEqual(['clubs-3']);

    // Only the peeker can turn a card back over
    await play('flipBack', {player: bob, card});
    expect(saved().players[0].peeking).toEqual(['hearts-2']);

    await play('flipBack', {player: bob, card: {id: 'clubs-3'}});
    await play('flipBack', {player: ann, card});
    expect((await play('drawCard', {player: bob})).inProcess.playerId).toBe(bob.id);
  });

  it('only peeks at your own cards', async() => {
    expect(await play('flipCard', {player: bob, card: {id: 'hearts-2'}})).toEqual({error: 'That card is not in your hand'});
  });
});

describe('useJack', () => {
  const swap = {player: bob, myCard: {id: 'clubs-3'}, theirPlayerId: ann.id, theirCard: {id: 'spades-5'}};

  beforeEach(() => seed());

  it('blind-swaps one of your cards with an opponent’s and ends the turn', async() => {
    await play('drawCard', {player: bob});
    await play('playCard', {player: bob, mode: 'dump'});
    const game = await play('useJack', swap);

    expect(hand(game, bob)[0]).toBe('spades-5');
    expect(hand(game, ann)[1]).toBe('clubs-3');
    expect(game.discardPile[0].id).toBe('clubs-J');
    expect(game.turns.at(-1)).toMatchObject({playerId: bob.id, card: {id: 'clubs-J'}});
  });

  it('works with a Jack swapped out of your hand', async() => {
    seed({deck: cards('diamonds-4', 'clubs-7')});
    await play('drawCard', {player: bob});
    await play('playCard', {player: bob, mode: 'swap', card: {id: 'spades-J'}});
    const game = await play('useJack', swap);

    expect(hand(game, bob)).toEqual(['spades-5', 'hearts-5', 'diamonds-4', 'hearts-K']);
    expect(game.turns.at(-1)).toMatchObject({playerId: bob.id, card: {id: 'spades-J'}});
    expect(game.inProcess).toBeUndefined();
  });

  it('only works once the Jack is discarded', async() => {
    await play('drawCard', {player: bob});
    expect((await play('useJack', swap)).error).toMatch(/just discarded a Jack/);
  });

  it('must swap with another player', async() => {
    await play('drawCard', {player: bob});
    await play('playCard', {player: bob, mode: 'dump'});
    expect((await play('useJack', {...swap, theirPlayerId: bob.id, theirCard: {id: 'hearts-5'}})).error).toMatch(/another player/);
  });
});

describe('useQueen', () => {
  beforeEach(() => seed({deck: cards('hearts-Q', 'clubs-J')}));

  it('discards the Queen and ends the turn', async() => {
    await play('drawCard', {player: bob});
    await play('playCard', {player: bob, mode: 'dump'});
    const game = await play('useQueen', {player: bob, theirPlayerId: ann.id, theirCard: {id: 'clubs-9'}});

    expect(game.discardPile[0].id).toBe('hearts-Q');
    expect(currentPlayerId(game)).toBe(ann.id);
    expect(game.players[1].peeking).toEqual(['clubs-9']);
    expect((await play('drawCard', {player: ann})).error).toMatch(/Bob finishes peeking/);
  });

  it('can peek at your own card', async() => {
    await play('drawCard', {player: bob});
    await play('playCard', {player: bob, mode: 'dump'});
    const game = await play('useQueen', {player: bob, theirPlayerId: bob.id, theirCard: {id: 'spades-J'}});

    expect(game.discardPile[0].id).toBe('hearts-Q');
    expect(currentPlayerId(game)).toBe(ann.id);
  });

  it('rejects any other discard', async() => {
    seed();
    await play('drawCard', {player: bob});
    await play('playCard', {player: bob, mode: 'dump'});
    expect((await play('useQueen', {player: bob, theirPlayerId: ann.id, theirCard: {id: 'clubs-9'}})).error).toMatch(/just discarded a Queen/);
  });
});

describe('a discarded Jack or Queen', () => {
  beforeEach(async() => {
    seed();
    await play('drawCard', {player: bob});
    await play('playCard', {player: bob, mode: 'dump'});
  });

  it('keeps the turn open until its power is used or skipped', async() => {
    expect(saved()).toMatchObject({inProcess: {playerId: bob.id, card: {id: 'clubs-J'}, discarded: true}});
    expect(saved().turns).toHaveLength(1);
    expect((await play('drawCard', {player: ann})).error).toBeTruthy();
    expect((await play('knock', {player: ann})).error).toBeTruthy();
    expect(await play('playCard', {player: bob, mode: 'dump'})).toEqual({error: 'You are not holding a card'});
    expect((await play('skipPower', {player: ann})).error).toMatch(/no Jack or Queen/);

    const game = await play('skipPower', {player: bob});

    expect(game.inProcess).toBeUndefined();
    expect(game.discardPile.map((c) => c.id)).toEqual(['clubs-J', 'diamonds-5']);
    expect(game.turns.at(-1)).toMatchObject({playerId: bob.id, card: {id: 'clubs-J'}});
    expect(currentPlayerId(game)).toBe(ann.id);
  });

  it('ends the round only after the last player’s power is resolved', async() => {
    seed({knockerId: ann.id, turnsLeftAfterKnock: 1});
    await play('drawCard', {player: bob});
    expect((await play('playCard', {player: bob, mode: 'dump'})).status).toBe('in_progress');
    expect((await play('skipPower', {player: bob})).status).toBe('round_over');
  });

  it('has no power when it was matched', async() => {
    seed({discardPile: cards('diamonds-J')});
    const game = await play('matchCard', {player: bob, card: {id: 'spades-J'}});

    expect(game.discardPile[0].id).toBe('spades-J');
    expect(game.inProcess).toBeUndefined();
  });
});

describe('knock', () => {
  beforeEach(() => seed({deck: cards('diamonds-4', 'clubs-7', 'spades-8')}));

  it('is not allowed before taking a real turn', async() => {
    expect((await play('knock', {player: ann})).error).toMatch(/right after your turn/);
  });

  it('gives everyone else one more turn, then the lowest score wins the round', async() => {
    await play('drawCard', {player: bob});
    await play('playCard', {player: bob, mode: 'dump'});
    let game = await play('knock', {player: bob});

    expect(game).toMatchObject({knockerId: bob.id, turnsLeftAfterKnock: 1, status: 'in_progress'});
    expect(await play('knock', {player: bob})).toEqual({error: 'Someone has already knocked'});

    await play('drawCard', {player: ann});
    game = await play('playCard', {player: ann, mode: 'dump'});

    expect(game.status).toBe('round_over');
    expect(game.rounds.at(-1).winner).toBe(bob.id);
    expect(await play('matchCard', {player: ann, card: {id: 'spades-5'}})).toEqual({error: 'Game is not in progress'});
  });

  it('is too late once the next player has drawn', async() => {
    await play('drawCard', {player: bob});
    await play('playCard', {player: bob, mode: 'dump'});
    await play('drawCard', {player: ann});
    expect((await play('knock', {player: bob})).error).toMatch(/Too late/);
  });
});

describe('rounds and the game winner', () => {
  // Bob (18 pts) knocks twice after one turn; Ann (26 pts) takes her last turn
  const playRoundWonByBob = async() => {
    await play('drawCard', {player: bob});
    await play('playCard', {player: bob, mode: 'dump'});
    await play('knock', {player: bob});
    await play('drawCard', {player: ann});

    return play('playCard', {player: ann, mode: 'dump'});
  };
  const deck = cards('diamonds-4', 'clubs-7');
  const roundTwo = (firstWinner) => seed({deck, rounds: [{winner: firstWinner}, {totalCards: 4, faceUpCards: 2}]});

  it('keeps playing until every player has dealt', async() => {
    seed({deck});
    expect((await playRoundWonByBob()).status).toBe('round_over');
  });

  it('ends once everyone has dealt and one player has won the most rounds', async() => {
    roundTwo(bob.id);
    const game = await playRoundWonByBob();

    expect(game.status).toBe('completed');
    expect(gameWinnerId(game)).toBe(bob.id);
    expect(await play('startGame', {player: ann})).toEqual({error: 'This game is over'});
  });

  it('leaves a tie for the Dutch Master to settle', async() => {
    roundTwo(ann.id);
    let game = await playRoundWonByBob();

    expect(game.status).toBe('round_over');
    expect(gameWinnerId(game)).toBeNull();

    // Another round: the deal keeps rotating, back to the Dutch Master
    game = await play('startGame', {player: ann, totalCards: 4, faceUpCards: 2});
    expect(game.rounds).toHaveLength(3);
    expect(game.turns[0].playerId).toBe(ann.id);
  });

  it('lets the Dutch Master end the game at any time', async() => {
    seed({inProcess: {playerId: bob.id, fromDeck: true, card: deckById['clubs-7']}});
    expect(await play('endGame', {player: bob})).toEqual({error: 'Only the Dutch Master can end the game'});

    const game = await play('endGame', {player: ann});

    expect(game.status).toBe('completed');
    expect(game.inProcess).toBeUndefined();
    expect(gameWinnerId(game)).toBeNull();
    expect(await play('endGame', {player: ann})).toEqual({error: 'This game is not being played'});
  });
});

describe('gaps left by matched cards', () => {
  beforeEach(() => {
    seed();
    const game = saved();

    game.players[1].hand[0] = {id: 'gap-1', gap: true};
    store(game);
  });

  it('can’t be matched, swapped, peeked at or Jack-swapped', async() => {
    const gap = {id: 'gap-1'};
    const notInHand = {error: 'That card is not in your hand'};

    expect(await play('matchCard', {player: bob, card: gap})).toEqual(notInHand);
    expect(await play('flipCard', {player: bob, card: gap})).toEqual(notInHand);
    await play('drawCard', {player: bob});
    expect(await play('playCard', {player: bob, mode: 'swap', card: gap})).toEqual(notInHand);

    seed({turns: [{playerId: bob.id}], players: [
      {...ann, hand: cards('hearts-2')},
      {...bob, hand: [{id: 'gap-1', gap: true}]},
    ]});
    await play('drawCard', {player: ann});
    await play('playCard', {player: ann, mode: 'dump'});
    expect(await play('useJack', {player: ann, myCard: {id: 'hearts-2'}, theirPlayerId: bob.id, theirCard: gap})).toEqual({error: 'Invalid cards for Jack swap'});
  });
});

describe('reorderHand', () => {
  beforeEach(() => seed());

  it('rearranges your own cards, gaps included', async() => {
    const order = ['hearts-K', 'clubs-3', 'spades-J', 'hearts-5'];
    const game = await play('reorderHand', {player: bob, order});

    expect(hand(game, bob)).toEqual(order);
    expect(game.players[1].hand[0].points).toBe(0);
  });

  it('rejects anything but a rearrangement of your hand', async() => {
    const error = {error: 'That is not a rearrangement of your cards'};

    expect(await play('reorderHand', {player: bob, order: ['clubs-3', 'hearts-5', 'spades-J']})).toEqual(error);
    expect(await play('reorderHand', {player: bob, order: ['clubs-3', 'clubs-3', 'spades-J', 'hearts-K']})).toEqual(error);
    expect(await play('reorderHand', {player: bob, order: ['hearts-2', 'hearts-5', 'spades-J', 'hearts-K']})).toEqual(error);
    expect(await play('reorderHand', {player: bob, order: 'clubs-3'})).toEqual(error);
  });

  it('only works during a round', async() => {
    seed({status: 'round_over'});
    expect(await play('reorderHand', {player: bob, order: ['hearts-K', 'clubs-3', 'spades-J', 'hearts-5']})).toEqual({error: 'Game is not in progress'});
  });
});
