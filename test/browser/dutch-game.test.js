import {describe, expect, it} from 'vitest';
import {userEvent} from 'vitest/browser';
import {render} from '@nuxt/test-utils/browser';
import DutchGame from '~/components/dutch-game.vue';
import {ann, bob, cards, makeGame} from './fixtures.js';

const setup = (game, currentPlayer = bob, props = {}) => {
  return render(DutchGame, {props: {game, currentPlayer, ...props}});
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

  it('offers Dutch only right after a real turn of your own', async() => {
    const afterDeal = await setup(makeGame(), ann);

    await expect.element(afterDeal.getByRole('button', {name: 'Call Dutch!'})).not.toBeInTheDocument();

    const game = makeGame({turns: [{playerId: ann.id}, {playerId: bob.id}]});
    const screen = await setup(game);

    await screen.getByRole('button', {name: 'Call Dutch!'}).click();
    expect(lastSent(screen)).toMatchObject({action: 'callDutch', player: bob});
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
    const screen = await setup(makeGame({dutchCallerId: ann.id, dutchTurnsLeft: 1}));

    await expect.element(screen.getByText(/Ann called Dutch! 1 turn left\./)).toBeInTheDocument();
  });

  it('lets visitors watch without a hand', async() => {
    const screen = await setup(makeGame(), {});

    await expect.element(status(screen)).toHaveTextContent('Watching. It is Bob’s turn.');
    await expect.element(screen.getByText('You are watching this game.')).toBeInTheDocument();
    await expect.element(screen.getByRole('button', {name: /Match/})).not.toBeInTheDocument();
  });
});

describe('dutch-game: game over', () => {
  const finished = () => makeGame({status: 'completed', rounds: [{totalCards: 4, faceUpCards: 2, winner: bob.id}]});

  it('ranks players by score with every card face up', async() => {
    const screen = await setup(finished());

    await expect.element(screen.getByRole('heading', {name: 'Bob wins!'})).toBeInTheDocument();

    const rows = screen.getByRole('listitem');

    await expect.element(rows.first()).toMatchTextContent('Bob: 18 pts');
    await expect.element(rows.nth(1)).toMatchTextContent('Ann: 26 pts');
    await expect.element(screen.getByText('K♦')).toBeInTheDocument();
  });

  it('lets the Dutch Master deal another round with the same settings', async() => {
    const screen = await setup(finished(), ann, {isOwner: true});

    await screen.getByRole('button', {name: 'Deal another round'}).click();
    expect(lastSent(screen)).toMatchObject({action: 'startGame', totalCards: 4, faceUpCards: 2});
  });

  it('tells everyone else to wait', async() => {
    const screen = await setup(finished());

    await expect.element(screen.getByText('Waiting for the Dutch Master to deal another round…')).toBeInTheDocument();
  });
});
