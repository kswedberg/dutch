import {describe, expect, it} from 'vitest';
import {render} from '@nuxt/test-utils/browser';
import DutchCard from '~/components/dutch-card.vue';

const sevenOfHearts = {suit: 'hearts', value: '7', id: 'hearts-7', points: 7};

describe('dutch-card', () => {
  it('shows only the card back when face down', async() => {
    const screen = await render(DutchCard, {props: {card: sevenOfHearts}});

    await expect.element(screen.getByAltText('Card Back')).toBeVisible();
    await expect.element(screen.getByText('7♥')).not.toBeInTheDocument();
  });

  it('shows the face and an accessible label when face up', async() => {
    const screen = await render(DutchCard, {props: {card: sevenOfHearts, faceUp: true}});

    await expect.element(screen.getByText('7♥')).toBeInTheDocument();
    await expect.element(screen.getByAltText('Card Back')).not.toBeInTheDocument();
    expect(screen.container.firstElementChild.className).toContain('text-red-600');
  });

  it('is a button only when it can be selected', async() => {
    const plain = await render(DutchCard, {props: {card: sevenOfHearts}});

    await expect.element(plain.getByRole('button')).not.toBeInTheDocument();

    const selectable = await render(DutchCard, {props: {card: {suit: 'spades', value: 'K'}, faceUp: true, selectable: true}});

    await expect.element(selectable.getByRole('button', {name: 'K♠'})).toBeVisible();
    expect(selectable.container.firstElementChild.className).toContain('text-black');
  });
});
