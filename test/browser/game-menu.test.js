import {describe, expect, it, vi} from 'vitest';
import {render} from '@nuxt/test-utils/browser';
import GameMenu from '~/components/game-menu.vue';
import {ann, bob, makeGame} from './fixtures.js';

const setup = (game, currentPlayer, isOwner = false) => render(GameMenu, {props: {game, currentPlayer, isOwner}});
const sent = (screen) => (screen.emitted('update') || []).map(([payload]) => payload);

describe('game-menu', () => {
  it('opens the rules for any player, and closes them', async() => {
    const screen = await setup(makeGame({status: 'pending'}), bob);

    await screen.getByRole('button', {name: 'Game menu'}).click();
    await screen.getByRole('button', {name: 'Rules'}).click();

    const rules = screen.getByRole('dialog', {name: 'How to play Dutch!'});

    await expect.element(rules).toBeVisible();
    await expect.element(rules.getByText('King of hearts: 0 points')).toBeVisible();

    await rules.getByRole('button', {name: 'Close rules'}).click();
    expect(document.getElementById('rules-dialog').open).toBe(false);
  });

  it('only lets the Dutch Master quit, and only while the game is on', async() => {
    await expect.element((await setup(makeGame(), bob)).getByRole('button', {name: 'Quit Game', includeHidden: true})).not.toBeInTheDocument();
    await expect.element((await setup(makeGame({status: 'pending'}), ann, true)).getByRole('button', {name: 'Quit Game', includeHidden: true})).not.toBeInTheDocument();
    await expect.element((await setup(makeGame({status: 'completed'}), ann, true)).getByRole('button', {name: 'Quit Game', includeHidden: true})).not.toBeInTheDocument();
  });

  it('quits the game only after the Dutch Master confirms', async() => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    const screen = await setup(makeGame({status: 'round_over'}), ann, true);

    await screen.getByRole('button', {name: 'Game menu'}).click();
    await screen.getByRole('button', {name: 'Quit Game'}).click();
    expect(sent(screen)).toEqual([]);

    await screen.getByRole('button', {name: 'Quit Game'}).click();
    expect(sent(screen)).toEqual([{action: 'endGame', player: ann}]);
    expect(confirm).toHaveBeenCalledTimes(2);
    confirm.mockRestore();
  });
});
