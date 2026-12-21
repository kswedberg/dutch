import {describe, expect, it} from 'vitest';
import {userEvent} from 'vitest/browser';
import {render} from '@nuxt/test-utils/browser';
import DutchGame from '~/components/dutch-game.vue';
import {ann, bob, cards, makeGame} from './fixtures.js';

const setup = (game, currentPlayer = bob, props = {}) => {
  return render(DutchGame, {
    props: {game, currentPlayer, ...props},
    // Vue Test Utils stubs transitions by default; the animations are part of what we test
    global: {stubs: {transition: false, 'transition-group': false}},
  });
};

const status = (screen) => screen.getByRole('status');
const myCards = (screen) => screen.getByRole('region', {name: 'Your cards'});
const cardsOf = (screen, player) => screen.getByRole('region', {name: `${player.name}’s cards`});
const myCard = (screen, index) => myCards(screen).getByRole('button').nth(index);
const theirCard = (screen, player, index) => cardsOf(screen, player).getByRole('button').nth(index);

/** The `update` payloads the component emitted, in order */
const sent = (screen) => (screen.emitted('update') || []).map(([payload]) => payload);
const lastSent = (screen) => sent(screen).at(-1);

describe('dutch-game: start of a round', () => {
  it('lets you peek at your cards, without risking a match penalty', async() => {
    const game = makeGame();

    game.players[1].canFlip = 2;
    const screen = await setup(game);

    await expect.element(status(screen)).toHaveTextContent('Memorize! Click 2 of your cards to peek at them.');

    await myCard(screen, 0).click();

    expect(sent(screen)).toEqual([expect.objectContaining({action: 'flipCard', card: expect.objectContaining({id: 'clubs-3'})})]);
    await expect.element(myCards(screen).getByText('3♣')).toBeInTheDocument();
  });

  it('keeps your cards inert once the peeks are used up', async() => {
    const screen = await setup(makeGame());

    await expect.element(status(screen)).toHaveTextContent('Your turn! Draw from the deck or take the top discard.');
    await expect.element(myCards(screen).getByRole('button')).not.toBeInTheDocument();
  });
});

describe('dutch-game: your turn', () => {
  it('draws from the deck or takes the top discard', async() => {
    const screen = await setup(makeGame());

    await screen.getByRole('button', {name: 'Card Back'}).click();
    expect(lastSent(screen)).toMatchObject({action: 'drawCard', player: bob});

    await screen.getByRole('button', {name: '5♦'}).click();
    expect(lastSent(screen)).toMatchObject({action: 'takeDiscard', player: bob});
  });

  it('can discard a card drawn from the deck or swap it into your hand', async() => {
    const screen = await setup(makeGame({inProcess: {playerId: bob.id, fromDeck: true, card: cards('clubs-7')[0]}}));

    await expect.element(status(screen)).toHaveTextContent('Click one of your cards to swap it for this one, or discard it.');
    await expect.element(screen.getByText('7♣')).toBeInTheDocument();

    await screen.getByRole('button', {name: 'Discard it'}).click();
    expect(lastSent(screen)).toMatchObject({action: 'playCard', mode: 'dump'});

    await myCard(screen, 2).click();
    expect(lastSent(screen)).toMatchObject({action: 'playCard', mode: 'swap', card: {id: 'spades-J'}});
  });

  it('must keep a card taken from the discard pile', async() => {
    const screen = await setup(makeGame({inProcess: {playerId: bob.id, fromDeck: false, card: cards('diamonds-5')[0]}}));

    await expect.element(status(screen)).toHaveTextContent('Click one of your cards to replace it with this one.');
    await expect.element(screen.getByRole('button', {name: 'Discard it'})).not.toBeInTheDocument();
  });

  it('uses a Jack to blind-swap with an opponent', async() => {
    const screen = await setup(makeGame({inProcess: {playerId: bob.id, fromDeck: true, card: cards('clubs-J')[0]}}));

    await screen.getByRole('button', {name: 'Use Jack: blind swap'}).click();
    await expect.element(status(screen)).toHaveTextContent('Jack: pick one of your cards to give away.');
    await expect.element(cardsOf(screen, ann).getByRole('button')).not.toBeInTheDocument();

    await myCard(screen, 0).click();
    await expect.element(status(screen)).toHaveTextContent('Jack: now pick an opponent’s card to take in exchange.');

    await theirCard(screen, ann, 1).click();
    expect(lastSent(screen)).toMatchObject({
      action: 'useJack',
      myCard: {id: 'clubs-3'},
      theirPlayerId: ann.id,
      theirCard: {id: 'spades-5'},
    });
  });

  it('uses a Queen to peek at any player’s card', async() => {
    const screen = await setup(makeGame({inProcess: {playerId: bob.id, fromDeck: true, card: cards('hearts-Q')[0]}}));

    await screen.getByRole('button', {name: 'Use Queen: peek at a card'}).click();
    await expect.element(status(screen)).toHaveTextContent('Queen: click any card to peek at it.');

    await theirCard(screen, ann, 2).click();
    expect(lastSent(screen)).toMatchObject({action: 'useQueen', theirPlayerId: ann.id, theirCard: {id: 'clubs-9'}});
    await expect.element(cardsOf(screen, ann).getByText('9♣')).toBeInTheDocument();
  });

  it('offers Knock Knock only right after a real turn of your own', async() => {
    const afterDeal = await setup(makeGame(), ann);

    await expect.element(afterDeal.getByRole('button', {name: 'Knock Knock'})).not.toBeInTheDocument();

    const game = makeGame({turns: [{playerId: ann.id}, {playerId: bob.id}]});
    const screen = await setup(game);

    await screen.getByRole('button', {name: 'Knock Knock'}).click();
    expect(lastSent(screen)).toMatchObject({action: 'knock', player: bob});
  });
});

describe('dutch-game: matching', () => {
  it('needs an explicit Match, then a card', async() => {
    const screen = await setup(makeGame(), ann);

    await expect.element(status(screen)).toHaveTextContent('Waiting for Bob to play…');
    await screen.getByRole('button', {name: 'Match the 5'}).click();
    await expect.element(status(screen)).toHaveTextContent('Click the card you think is a 5. Wrong guess = penalty card!');

    await myCard(screen, 1).click();
    expect(lastSent(screen)).toMatchObject({action: 'matchCard', player: ann, card: {id: 'spades-5'}});
    await expect.element(status(screen)).toHaveTextContent('Waiting for Bob to play…');
  });

  it('can be cancelled with Escape', async() => {
    const screen = await setup(makeGame(), ann);

    await screen.getByRole('button', {name: 'Match the 5'}).click();
    await userEvent.keyboard('{Escape}');

    await expect.element(status(screen)).toHaveTextContent('Waiting for Bob to play…');
    expect(sent(screen)).toEqual([]);
  });
});

describe('dutch-game: other players', () => {
  it('hides the card another player drew from the deck', async() => {
    const screen = await setup(makeGame({inProcess: {playerId: bob.id, fromDeck: true, card: cards('clubs-7')[0]}}), ann);

    await expect.element(status(screen)).toHaveTextContent('Bob is deciding what to do with their card…');
    await expect.element(screen.getByText('Bob’s card')).toBeInTheDocument();
    await expect.element(screen.getByText('7♣')).not.toBeInTheDocument();
  });

  it('announces a Dutch call', async() => {
    const screen = await setup(makeGame({knockerId: ann.id, turnsLeftAfterKnock: 1}));

    await expect.element(screen.getByText(/Ann knocked twice! 1 turn left\./)).toBeInTheDocument();
  });

  it('lets visitors watch without a hand', async() => {
    const screen = await setup(makeGame(), {});

    await expect.element(status(screen)).toHaveTextContent('Watching. It is Bob’s turn.');
    await expect.element(screen.getByText('You are watching this game.')).toBeInTheDocument();
    await expect.element(screen.getByRole('button', {name: /Match/})).not.toBeInTheDocument();
  });
});

describe('dutch-game: between rounds', () => {
  const afterRound1 = () => makeGame({status: 'round_over', rounds: [{totalCards: 4, faceUpCards: 2, winner: bob.id}]});

  it('shows the round winner, who dealt and won each round, and every hand face up', async() => {
    const screen = await setup(afterRound1());

    await expect.element(screen.getByRole('heading', {name: 'Bob wins round 1!'})).toBeInTheDocument();
    await expect.element(screen.getByRole('row', {name: '1 Ann Bob'})).toBeInTheDocument();
    await expect.element(screen.getByText(/Rounds won:\s*Bob 1 · Ann 0/)).toBeInTheDocument();

    const hands = screen.getByRole('listitem');

    await expect.element(hands.first()).toMatchTextContent('Bob: 18 pts');
    await expect.element(hands.nth(1)).toMatchTextContent('Ann: 26 pts');
    await expect.element(screen.getByText('K♦')).toBeInTheDocument();
  });

  it('lets the next dealer deal the next round with the same settings', async() => {
    const screen = await setup(afterRound1(), bob);

    await screen.getByRole('button', {name: 'Deal round 2'}).click();
    expect(lastSent(screen)).toMatchObject({action: 'startGame', totalCards: 4, faceUpCards: 2});
  });

  it('tells everyone else who deals next', async() => {
    const screen = await setup(afterRound1(), ann, {isOwner: true});

    await expect.element(screen.getByText('Waiting for Bob to deal round 2…')).toBeInTheDocument();
    await expect.element(screen.getByRole('button', {name: 'Deal round 2'})).not.toBeInTheDocument();
  });
});

describe('dutch-game: a tie after everyone has dealt', () => {
  const tied = () => makeGame({status: 'round_over', rounds: [{winner: ann.id}, {totalCards: 4, faceUpCards: 2, winner: bob.id}]});

  it('lets the Dutch Master play another round or end in a draw', async() => {
    const screen = await setup(tied(), ann, {isOwner: true});

    await screen.getByRole('button', {name: 'Play another round'}).click();
    expect(lastSent(screen)).toMatchObject({action: 'startGame', totalCards: 4, faceUpCards: 2});

    await screen.getByRole('button', {name: 'End in a draw'}).click();
    expect(lastSent(screen)).toMatchObject({action: 'endGame', player: ann});
  });

  it('tells everyone else to wait for the Dutch Master', async() => {
    const screen = await setup(tied(), bob);

    await expect.element(screen.getByText(/Tied! Waiting for the Dutch Master/)).toBeInTheDocument();
    await expect.element(screen.getByRole('button', {name: 'Play another round'})).not.toBeInTheDocument();
  });
});

describe('dutch-game: game over', () => {
  const over = (...winners) => makeGame({status: 'completed', rounds: winners.map((winner) => ({winner}))});

  it('names the player who won the most rounds', async() => {
    const screen = await setup(over(bob.id, bob.id), ann, {isOwner: true});

    await expect.element(screen.getByRole('heading', {name: 'Bob wins the game!'})).toBeInTheDocument();
    await expect.element(screen.getByRole('link', {name: 'Start a new game'})).toBeInTheDocument();
  });

  it('reports a draw', async() => {
    const screen = await setup(over(ann.id, bob.id));

    await expect.element(screen.getByRole('heading', {name: 'The game ended in a draw.'})).toBeInTheDocument();
  });

  it('reports a game the Dutch Master quit early', async() => {
    const screen = await setup(over(bob.id, undefined));

    await expect.element(screen.getByRole('heading', {name: 'The Dutch Master ended the game.'})).toBeInTheDocument();
  });
});

describe('dutch-game: round label', () => {
  it('shows the round and dealer during play', async() => {
    const screen = await setup(makeGame());

    await expect.element(screen.getByText('Round 1 of 2 · Ann dealt')).toBeInTheDocument();
  });
});

describe('dutch-game: matched cards leave a gap', () => {
  const withGap = () => {
    const game = makeGame();

    game.players[1].hand[1] = {id: 'gap-1', gap: true};

    return game;
  };

  it('shows an empty spot that can’t be picked', async() => {
    const screen = await setup(withGap());

    await screen.getByRole('button', {name: 'Match the 5'}).click();
    await expect.element(myCards(screen).getByText('Empty spot')).toBeInTheDocument();
    expect(myCards(screen).getByRole('button').all()).toHaveLength(3);
  });

  it('offers no match when only gaps are left', async() => {
    const game = withGap();

    game.players[1].hand = [{id: 'gap-1', gap: true}];
    const screen = await setup(game);

    await expect.element(screen.getByRole('button', {name: /Match/})).not.toBeInTheDocument();
  });
});

describe('dutch-game: rearranging your cards', () => {
  const myListItems = (screen) => myCards(screen).getByRole('listitem');

  it('moves a card with Alt and the arrow keys', async() => {
    const screen = await setup(makeGame());

    const firstCard = myListItems(screen).first();

    firstCard.element().focus();
    await userEvent.keyboard('{Alt>}{ArrowRight}{/Alt}');

    expect(lastSent(screen)).toMatchObject({action: 'reorderHand', order: ['hearts-5', 'clubs-3', 'spades-J', 'hearts-K']});
  });

  it('doesn’t move past either end', async() => {
    const screen = await setup(makeGame());

    const firstCard = myListItems(screen).first();

    firstCard.element().focus();
    await userEvent.keyboard('{Alt>}{ArrowLeft}{/Alt}');

    expect(sent(screen)).toEqual([]);
  });

  it('moves a card by dragging it', async() => {
    const screen = await setup(makeGame());

    await userEvent.dragAndDrop(myListItems(screen).first(), myListItems(screen).nth(2));

    expect(lastSent(screen)).toMatchObject({action: 'reorderHand', order: ['hearts-5', 'spades-J', 'clubs-3', 'hearts-K']});
  });
});

describe('dutch-game: animations', () => {
  const cardElements = (locator) => [...locator.element().querySelectorAll('.aspect-7\\/10')];

  it('animates a card dropped into another player’s hand, and only that card', async() => {
    const game = makeGame();
    const screen = await setup(game, ann);
    const swapped = structuredClone(game);

    swapped.players[1].hand[2] = cards('clubs-J')[0];
    await screen.rerender({game: swapped});

    await expect.poll(() => cardElements(cardsOf(screen, bob))[2].className).toContain('card-enter-active');
    expect(cardElements(cardsOf(screen, bob))[1].className).not.toContain('card-enter-active');
  });

  it('animates the new top of the discard pile', async() => {
    const game = makeGame();
    const screen = await setup(game, ann);

    await screen.rerender({game: {...game, discardPile: cards('clubs-J', 'diamonds-5')}});

    await expect.poll(() => screen.getByText('J♣').element().closest('.aspect-7\\/10').className).toContain('card-enter-active');
  });
});
