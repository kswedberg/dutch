import {describe, expect, it} from 'vitest';
import {render} from '@nuxt/test-utils/browser';
import GameLog from '~/components/game-log.vue';

describe('game-log', () => {
  it('shows the six most recent events, newest first', async() => {
    const log = Array.from({length: 8}, (_, i) => `Event ${i + 1}`);
    const screen = await render(GameLog, {props: {log}});
    const items = screen.getByRole('listitem');

    await expect.element(items.first()).toHaveTextContent('Event 8');
    await expect.element(items.last()).toHaveTextContent('Event 3');
    expect(items.all()).toHaveLength(6);
  });

  it('renders nothing for an empty log', async() => {
    const screen = await render(GameLog, {props: {log: []}});

    await expect.element(screen.getByRole('list')).not.toBeInTheDocument();
  });
});
