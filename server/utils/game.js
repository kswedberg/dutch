import {nanoid} from 'nanoid';

/**
 * Deals cards from a shuffled deck to players in round-robin fashion
 * @param {Array} players - Array of player objects with name property
 * @param {Array} shuffledDeck - Array of card objects to deal from
 * @param {Object} round - Round object with totalCards property
 * @returns {Object} Object containing updated players array and remaining deck
 */
export const dealCards = (players, shuffledDeck, round) => {
  const deck = [...shuffledDeck];
  const {totalCards, faceUpCards} = round;

  if (totalCards * players.length >= deck.length) {
    return {error: 'Not enough cards to deal'};
  }

  const updatedPlayers = players;

  // Deal cards in round-robin fashion: one card to each player in turn
  for (let cardIndex = 0; cardIndex < totalCards; cardIndex++) {
    for (let playerIndex = 0; playerIndex < updatedPlayers.length; playerIndex++) {
      if (deck.length > 0) {
        updatedPlayers[playerIndex].canFlip = faceUpCards;
        updatedPlayers[playerIndex].hand = updatedPlayers[playerIndex].hand || [];
        updatedPlayers[playerIndex].hand.push(deck.shift());
      }
    }
  }

  return {
    players: updatedPlayers,
    deck,
  };
};

/** @param {Object} game */
const currentPlayerId = (game) => {
  const lastTurn = game.turns.at(-1);

  if (!lastTurn) {
    return null;
  }
  const index = game.players.findIndex((p) => p.id === lastTurn.playerId);
  const nextIndex = (index + 1) % game.players.length;

  return game.players[nextIndex]?.id ?? null;
};

/** @param {Object} game @param {string} playerId */
const assertTurn = (game, playerId) => {
  if (currentPlayerId(game) !== playerId) {
    return {error: 'Not your turn'};
  }
  if (game.inProcess?.playerId) {
    return {error: 'A player is already holding a card'};
  }

  return null;
};

/** @param {Object} player */
const handScore = (player) => {
  return (player.hand || []).reduce((sum, c) => sum + (c.points || 0), 0);
};

/** @param {Object} game */
const completeGame = (game) => {
  let winnerId = game.players[0]?.id;
  let best = Infinity;

  for (const player of game.players) {
    const score = handScore(player);

    if (score < best) {
      best = score;
      winnerId = player.id;
    }
  }

  const round = game.rounds.at(-1);

  if (round) {
    round.winner = winnerId;
  }
  game.status = 'completed';
  game.set('inProcess', undefined);
};

/** @param {Object} game @param {Object} player @param {Object} discardedCard */
const finishTurn = (game, player, discardedCard) => {
  game.set('inProcess', undefined);
  game.turns.push({
    playerId: player.id,
    card: discardedCard,
  });

  if (game.dutchCallerId != null && game.dutchTurnsLeft != null) {
    game.dutchTurnsLeft -= 1;
    if (game.dutchTurnsLeft <= 0) {
      completeGame(game);
    }
  }
};

/**
 * Game actions
 * @type {Object}
 */
export const gameActions = {
  /**
   * Add a player to the game
   * @param {string} roomId - The room id
   * @param {Object} data - The data
   * @returns {Object} The game
   */
  async addPlayer(roomId, data) {
    const game = await GameSchema.findOne({roomId});
    const playerName = data.player?.name;

    if (!game) {
      return {error: `Game not found for room ${roomId}`};
    }
    if (!playerName) {
      return {error: 'Player name is required'};
    }

    if (game.players.some((p) => p.name === playerName)) {
      return {error: `Player name "${playerName}" has already been taken`};
    }

    data.player.id = nanoid();

    try {
      game.players.push(data.player);
      await game.save();

      return game;
    } catch (error) {
      console.error('Error adding player to game:');
      console.error(error);

      return {error: 'Error adding player to game'};
    }
  },

  /**
   * Start a game
   * @param {string} roomId - The room id
   * @param {Object} data - The data
   * @returns {Object} The game
   */
  async startGame(roomId, data) {
    const game = await GameSchema.findOne({roomId});

    if (!game) {
      return {error: `Game not found for room ${roomId}`};
    }

    const newDeck = createDeck();
    const shuffledDeck = shuffle(newDeck);
    const {totalCards = 4, faceUpCards = 2} = data;

    const round = {
      totalCards,
      faceUpCards,
    };

    const dealt = dealCards(game.players, shuffledDeck, round);

    if (dealt.error) {
      return {error: dealt.error};
    }

    const {players, deck} = dealt;
    const discardCard = deck.shift();
    const roundsSoFar = game.rounds.length;
    const dealer = players[roundsSoFar % players.length];

    game.turns.push({
      playerId: dealer.id,
      card: discardCard,
    });

    game.deck = deck;
    game.players = players;
    game.discardPile = [discardCard];
    game.rounds.push(round);
    game.status = 'in_progress';

    return game.save();
  },

  async drawCard(roomId, data) {
    const game = await GameSchema.findOne({roomId});
    const {player} = data;

    if (!game || !player) {
      return {error: `Problem finding game component for room ${roomId}`};
    }
    if (game.status !== 'in_progress') {
      return {error: 'Game is not in progress'};
    }

    const turnError = assertTurn(game, player.id);

    if (turnError) {
      return turnError;
    }
    if (!game.deck.length) {
      return {error: 'Deck is empty'};
    }

    game.inProcess = {
      playerId: player.id,
      card: game.deck.shift(),
      fromDeck: true,
    };

    await game.save();

    return game;
  },

  async takeDiscard(roomId, data) {
    const game = await GameSchema.findOne({roomId});
    const {player} = data;

    if (!game || !player) {
      return {error: `Problem finding game component for room ${roomId}`};
    }
    if (game.status !== 'in_progress') {
      return {error: 'Game is not in progress'};
    }

    const turnError = assertTurn(game, player.id);

    if (turnError) {
      return turnError;
    }
    if (!game.discardPile.length) {
      return {error: 'Discard pile is empty'};
    }

    game.inProcess = {
      playerId: player.id,
      card: game.discardPile.shift(),
      fromDeck: false,
    };

    await game.save();

    return game;
  },

  async discardCard(roomId, data) {
    const game = await GameSchema.findOne({roomId});
    const {card, player} = data;

    if (!game || !player || !card) {
      return {error: `Problem finding game component for room ${roomId}`};
    }
    if (game.inProcess?.playerId === player.id) {
      return {error: 'Finish your drawn card first'};
    }
    if (!game.discardPile.length || card.value !== game.discardPile[0].value) {
      return {error: 'Card does not match the discard pile'};
    }

    const gamePlayer = game.players.find((p) => p.id === player.id);

    if (!gamePlayer?.hand.some((c) => c.id === card.id)) {
      return {error: 'Card is not in your hand'};
    }

    game.discardPile.unshift(card);
    gamePlayer.hand = gamePlayer.hand.filter((c) => c.id !== card.id);
    await game.save();

    return game;
  },

  /**
   * Flip a card
   * @param {string} roomId - The room id
   * @param {Object} data - The data
   * @returns {Object} The game
   */
  async flipCard(roomId, data) {
    const game = await GameSchema.findOne({roomId});
    const {card, player} = data;

    if (!game || !player || !card) {
      return {error: `Problem finding game component for room ${roomId}`};
    }

    game.players = game.players.map((p) => {
      if (p.name === player.name) {
        return {
          ...p,
          canFlip: p.canFlip - 1,
        };
      }

      return p;
    });
    await game.save();

    return game;
  },

  async addCardToHand(roomId, data) {
    const game = await GameSchema.findOne({roomId});
    const {player} = data;

    if (!game || !player) {
      return {error: `Problem finding game component for room ${roomId}`};
    }
    if (!game.deck.length) {
      return {error: 'Deck is empty'};
    }

    const cardToAdd = game.deck.shift();

    game.players = game.players.map((gamePlayer) => {
      if (gamePlayer.id === player.id) {
        gamePlayer.hand.push(cardToAdd);
      }

      return gamePlayer;
    });

    await game.save();

    return game;
  },

  /**
   * Resolve a held card: dump it or swap with a hand card
   * @param {string} roomId
   * @param {Object} data
   */
  async playCard(roomId, data) {
    const game = await GameSchema.findOne({roomId});
    const {player, mode, card} = data;

    if (!game || !player) {
      return {error: `Problem finding game component for room ${roomId}`};
    }
    if (game.inProcess?.playerId !== player.id) {
      return {error: 'You are not holding a card'};
    }

    const held = game.inProcess.card;

    if (mode === 'dump') {
      game.discardPile.unshift(held);
      finishTurn(game, player, held);
      await game.save();

      return game;
    }

    if (mode === 'swap') {
      if (!card) {
        return {error: 'Card to swap is required'};
      }

      const gamePlayer = game.players.find((p) => p.id === player.id);
      const handIndex = gamePlayer?.hand.findIndex((c) => c.id === card.id);

      if (handIndex == null || handIndex < 0) {
        return {error: 'Card is not in your hand'};
      }

      const swappedOut = gamePlayer.hand[handIndex];

      gamePlayer.hand[handIndex] = held;
      game.discardPile.unshift(swappedOut);
      finishTurn(game, player, swappedOut);
      await game.save();

      return game;
    }

    return {error: 'Invalid play mode'};
  },

  /**
   * Discard held Jack from deck and blind-swap one own card with one opponent card
   */
  async useJack(roomId, data) {
    const game = await GameSchema.findOne({roomId});
    const {player, myCard, theirPlayerId, theirCard} = data;

    if (!game || !player || !myCard || !theirPlayerId || !theirCard) {
      return {error: `Problem finding game component for room ${roomId}`};
    }
    if (game.inProcess?.playerId !== player.id || !game.inProcess.fromDeck) {
      return {error: 'You must be holding a Jack drawn from the deck'};
    }
    if (game.inProcess.card.value !== 'J') {
      return {error: 'Held card is not a Jack'};
    }
    if (theirPlayerId === player.id) {
      return {error: 'Pick another player\'s card'};
    }

    const me = game.players.find((p) => p.id === player.id);
    const them = game.players.find((p) => p.id === theirPlayerId);
    const myIndex = me?.hand.findIndex((c) => c.id === myCard.id);
    const theirIndex = them?.hand.findIndex((c) => c.id === theirCard.id);

    if (myIndex == null || myIndex < 0 || theirIndex == null || theirIndex < 0) {
      return {error: 'Invalid cards for Jack swap'};
    }

    const held = game.inProcess.card;
    const tmp = me.hand[myIndex];

    me.hand[myIndex] = them.hand[theirIndex];
    them.hand[theirIndex] = tmp;
    game.discardPile.unshift(held);
    finishTurn(game, player, held);
    await game.save();

    return game;
  },

  /**
   * Discard held Queen from deck and allow one peek
   */
  async useQueen(roomId, data) {
    const game = await GameSchema.findOne({roomId});
    const {player} = data;

    if (!game || !player) {
      return {error: `Problem finding game component for room ${roomId}`};
    }
    if (game.inProcess?.playerId !== player.id || !game.inProcess.fromDeck) {
      return {error: 'You must be holding a Queen drawn from the deck'};
    }
    if (game.inProcess.card.value !== 'Q') {
      return {error: 'Held card is not a Queen'};
    }

    const me = game.players.find((p) => p.id === player.id);

    if (!me) {
      return {error: 'Player not found'};
    }

    const held = game.inProcess.card;

    me.canFlip = (me.canFlip || 0) + 1;
    game.discardPile.unshift(held);
    finishTurn(game, player, held);
    await game.save();

    return game;
  },

  /**
   * Call Dutch after your turn — everyone else gets one more turn
   */
  async callDutch(roomId, data) {
    const game = await GameSchema.findOne({roomId});
    const {player} = data;

    if (!game || !player) {
      return {error: `Problem finding game component for room ${roomId}`};
    }
    if (game.status !== 'in_progress') {
      return {error: 'Game is not in progress'};
    }
    if (game.dutchCallerId) {
      return {error: 'Dutch has already been called'};
    }
    if (game.inProcess?.playerId) {
      return {error: 'Finish the current play first'};
    }
    if (game.turns.at(-1)?.playerId !== player.id) {
      return {error: 'You can only call Dutch right after your turn'};
    }

    game.dutchCallerId = player.id;
    game.dutchTurnsLeft = Math.max(game.players.length - 1, 0);

    if (game.dutchTurnsLeft <= 0) {
      completeGame(game);
    }

    await game.save();

    return game;
  },
};
