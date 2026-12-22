/** A card with its face hidden: where it is stays public, what it is does not */
const faceDown = ({id, gap}) => (gap ? {id, gap} : {id});

/**
 * What one player may see of a game: no player tokens, and only face-up cards,
 * including the ones they are peeking at
 * @param {Object} game - a Game document
 * @param {string} [viewerId] - the player looking; none for someone watching
 */
export const viewFor = (game, viewerId) => {
  const view = game.toJSON();
  const peeking = view.players.find((p) => p.id === viewerId)?.peeking ?? [];

  for (const player of view.players) {
    delete player.token;
    if (view.status === 'in_progress') {
      player.hand = player.hand.map((card) => (peeking.includes(card.id) ? card : faceDown(card)));
    }
  }
  view.deck = view.deck.map(faceDown);
  view.discardPile = view.discardPile.map((card, i) => (i ? faceDown(card) : card));
  if (view.inProcess?.fromDeck && view.inProcess.playerId !== viewerId) {
    view.inProcess.card = faceDown(view.inProcess.card);
  }

  return view;
};
