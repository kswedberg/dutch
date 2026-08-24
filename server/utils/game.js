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
    const newDeck = createDeck();
    const shuffledDeck = shuffle(newDeck);
    const {totalCards = 4, faceUpCards = 2} = data;

    const round = {
      totalCards,
      faceUpCards,
    };

    const {players, deck} = dealCards(game.players, shuffledDeck, round);
    const discardCard = deck.shift();
    const roundsSoFar = game.rounds.length;
    const dealer = players[roundsSoFar % players.length];
    const discardPile = [discardCard];


    game.turns.push({
      playerId: dealer.id,
      card: discardCard,
    });

    game.deck = deck;
    game.players = players;
    game.discardPile = discardPile;
    game.rounds.push(round);
    game.status = 'in_progress';

    const savedGame = await game.save();

    return savedGame;
  },
  async drawCard(roomId, data) {
    const game = await GameSchema.findOne({roomId});
    const {card, player} = data;

    if (!game || !player || !card) {
      return {error: `Problem finding game component for room ${roomId}`};
    }
    if (game.inProcess.playerId) {
      return {error: 'A player is already in process'};
    }

    game.inProcess = {
      playerId: player.id,
      card,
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

    game.discardPile.unshift(card);
    game.players = game.players.map((gamePlayer) => {
      if (gamePlayer.id === player.id) {
        gamePlayer.hand = gamePlayer.hand.filter((c) => c.id !== card.id);
      }

      return gamePlayer;
    });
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

    console.log('flipping card', card, player);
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
   * Play a card
   * @param {string} roomId - The room id
   * @param {Object} data - The data
   * @returns {Object} The game
   */
  async playCard(roomId, data) {
    const game = await GameSchema.findOne({roomId});
  },
};
