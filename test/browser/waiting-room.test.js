import {describe, expect, it} from 'vitest';
import {render} from '@nuxt/test-utils/browser';
import WaitingRoom from '~/components/waiting-room.vue';
import {ann, bob} from './fixtures.js';

const lobby = (players) => ({roomId: 'ROOM01', status: 'pending', players});
const sent = (screen) => (screen.emitted('update') || []).map(([payload]) => payload);

describe('waiting-room', () => {
  it('keeps the Dutch Master waiting until someone joins', async() => {
    const screen = await render(WaitingRoom, {props: {game: lobby([ann]), currentPlayer: ann, isOwner: true}});

    await expect.element(screen.getByRole('button', {name: 'Waiting for players…'})).toBeDisabled();
  });

  it('starts the game with the chosen settings', async() => {
    const screen = await render(WaitingRoom, {props: {game: lobby([ann, bob]), currentPlayer: ann, isOwner: true}});

    await screen.getByLabelText('Number of cards per player').fill('5');
    await screen.getByLabelText('Each player can view').fill('3');
    await screen.getByRole('button', {name: 'Start Game'}).click();

    expect(sent(screen)).toEqual([expect.objectContaining({action: 'startGame', totalCards: 5, faceUpCards: 3})]);
  });

  it('refuses to let players view more cards than they get', async() => {
    const screen = await render(WaitingRoom, {props: {game: lobby([ann, bob]), currentPlayer: ann, isOwner: true}});

    await screen.getByLabelText('Each player can view').fill('6');
    await screen.getByRole('button', {name: 'Start Game'}).click();

    expect(sent(screen)).toEqual([]);
    await expect.element(screen.getByLabelText('Each player can view')).toBeInvalid();
  });

  it('lets a visitor join with a trimmed name', async() => {
    const screen = await render(WaitingRoom, {props: {game: lobby([ann])}});

    await screen.getByLabelText('Your Name').fill('  Cy  ');
    await screen.getByRole('button', {name: 'Join game'}).click();

    expect(sent(screen)).toEqual([{action: 'addPlayer', player: {name: 'Cy'}}]);
  });

  it('tells a joined player to wait for the Dutch Master', async() => {
    const screen = await render(WaitingRoom, {props: {game: lobby([ann, bob]), currentPlayer: bob}});

    await expect.element(screen.getByText('Waiting for the Dutch Master to start the game')).toBeInTheDocument();
    await expect.element(screen.getByText('Bob (You)')).toBeInTheDocument();
  });
});
