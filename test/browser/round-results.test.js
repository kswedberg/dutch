import {describe, expect, it} from 'vitest';
import {render} from '@nuxt/test-utils/browser';
import RoundResults from '~/components/round-results.vue';
import {ann, bob, makeGame} from './fixtures.js';

const setup = (game, currentPlayer = bob, props = {}) => render(RoundResults, {props: {game, currentPlayer, ...props}});
const lastSent = (screen) => screen.emitted('update').at(-1)[0];

describe('round-results: between rounds', () => {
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

describe('round-results: a tie after everyone has dealt', () => {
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

describe('round-results: game over', () => {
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
