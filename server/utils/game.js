import {nanoid} from 'nanoid';

const MAX_LOG = 30;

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

  for (const player of players) {
    player.hand = [];
    player.canFlip = faceUpCards;
  }

  // Deal cards in round-robin fashion: one card to each player in turn
  for (let cardIndex = 0; cardIndex < totalCards; cardIndex++) {
    for (const player of players) {
      player.hand.push(deck.shift());
    }
  }

  return {players, deck};
};

const nameOf = (game, playerId) => game.players.find((p) => p.id === playerId)?.name ?? 'Someone';

/** Record a human-readable event that every player sees */
const addLog = (game, message) => {
  game.log.push(message);
  if (game.log.length > MAX_LOG) {
    game.log = game.log.slice(-MAX_LOG);
  }
};

/** Draw the top card, reshuffling the discard pile (minus its top card) into the deck when empty */
const drawFromDeck = (game) => {
  if (!game.deck.length && game.discardPile.length > 1) {
    game.deck = shuffle(game.discardPile.slice(1).map((c) => c.toObject()));
    game.discardPile = game.discardPile.slice(0, 1);
    addLog(game, 'The deck ran out, so the discard pile was shuffled into a new deck.');
  }

  return game.deck.shift();
};

/** @param {Object} game @param {string} playerId */
const assertTurn = (game, playerId) => {
  if (game.status !== 'in_progress') {
    return {error: 'Game is not in progress'};
  }
  if (currentPlayerId(game) !== playerId) {
    return {error: 'It is not your turn'};
  }
  if (game.inProcess?.playerId) {
    return {error: 'A player is already holding a card'};
  }

  return null;
};

/** @param {Object} game */
const completeGame = (game) => {
  let winner = game.players[0];

  for (const player of game.players) {
    if (handScore(player.hand) < handScore(winner.hand)) {
      winner = player;
    }
  }

  const round = game.rounds.at(-1);

  if (round) {
    round.winner = winner.id;
  }
  game.status = 'completed';
  game.set('inProcess', undefined);
  addLog(game, `${winner.name} wins with ${handScore(winner.hand)} points!`);
};

/** @param {Object} game @param {Object} player @param {Object} discardedCard */
const finishTurn = (game, player, discardedCard) => {
  // Record before clearing inProcess: discardedCard may be inProcess.card, which reads through to it
  game.turns.push({
    playerId: player.id,
    card: discardedCard,
  });
  game.set('inProcess', undefined);

  if (game.dutchCallerId != null && game.dutchTurnsLeft != null) {
    game.dutchTurnsLeft -= 1;
    if (game.dutchTurnsLeft <= 0) {
      completeGame(game);
    }
  }
};

/** Verify the player is holding a Jack/Queen they drew from the deck */
const assertHolding = (game, playerId, value) => {
  const {inProcess} = game;

  if (inProcess?.playerId !== playerId || !inProcess.fromDeck || inProcess.card.value !== value) {
    return {error: `You must be holding a ${value === 'J' ? 'Jack' : 'Queen'} drawn from the deck`};
  }

  return null;
};

/** Find a player and the index of one of their cards */
const findCard = (game, playerId, cardId) => {
  const player = game.players.find((p) => p.id === playerId);
  const index = player ? player.hand.findIndex((c) => c.id === cardId) : -1;

  return {player, index};
};

const findGame = async(roomId, data, ...required) => {
  const game = await GameSchema.findOne({roomId});

  if (!game || required.some((key) => !data[key])) {
    return {error: `Problem finding game component for room ${roomId}`};
  }

  return {game};
};

/**
 * Game actions. Each receives the room id and the client's message,
 * and returns either the saved game or {error}.
 * @type {Object}
 */
export const gameActions = {
  async addPlayer(roomId, data) {
    const game = await GameSchema.findOne({roomId});
    const playerName = data.player?.name?.trim();

    if (!game) {
      return {error: `Game not found for room ${roomId}`};
    }
    if (game.status !== 'pending') {
      return {error: 'This game has already started'};
    }
    if (!playerName) {
      return {error: 'Player name is required'};
    }
    if (game.players.some((p) => p.name === playerName)) {
      return {error: `Player name "${playerName}" has already been taken`};
    }

    data.player = {name: playerName, id: nanoid()};
    game.players.push(data.player);
    addLog(game, `${playerName} joined.`);

    return game.save();
  },

  /** Deal a new round. Also used to play again after a round is completed. */
  async startGame(roomId, data) {
    const game = await GameSchema.findOne({roomId});

    if (!game) {
      return {error: `Game not found for room ${roomId}`};
    }
    if (game.status === 'in_progress') {
      return {error: 'A round is already in progress'};
    }
    if (game.players.length < 2) {
      return {error: 'At least two players are needed'};
    }

    const totalCards = Number(data.totalCards) || 4;
    const faceUpCards = Math.min(Number(data.faceUpCards ?? 2) || 0, totalCards);
    const round = {totalCards, faceUpCards};
    const dealt = dealCards(game.players, shuffle(createDeck()), round);

    if (dealt.error) {
      return {error: dealt.error};
    }

    const {players, deck} = dealt;
    const discardCard = deck.shift();
    const dealer = players[game.rounds.length % players.length];

    game.players = players;
    game.deck = deck;
    game.discardPile = [discardCard];
    game.turns = [{playerId: dealer.id, card: discardCard}];
    game.set('inProcess', undefined);
    game.set('dutchCallerId', undefined);
    game.set('dutchTurnsLeft', undefined);
    game.rounds.push(round);
    game.status = 'in_progress';
    addLog(game, `Round ${game.rounds.length}: ${dealer.name} dealt. ${nameOf(game, currentPlayerId(game))} goes first.`);

    return game.save();
  },

  async drawCard(roomId, data) {
    const {game, error} = await findGame(roomId, data, 'player');
    const turnError = error ? {error} : assertTurn(game, data.player.id);

    if (turnError) {
      return turnError;
    }

    const card = drawFromDeck(game);

    if (!card) {
      return {error: 'There are no cards left to draw'};
    }

    game.inProcess = {playerId: data.player.id, card, fromDeck: true};
    addLog(game, `${nameOf(game, data.player.id)} drew from the deck.`);

    return game.save();
  },

  async takeDiscard(roomId, data) {
    const {game, error} = await findGame(roomId, data, 'player');
    const turnError = error ? {error} : assertTurn(game, data.player.id);

    if (turnError) {
      return turnError;
    }
    if (!game.discardPile.length) {
      return {error: 'Discard pile is empty'};
    }

    const card = game.discardPile.shift();

    game.inProcess = {playerId: data.player.id, card, fromDeck: false};
    addLog(game, `${nameOf(game, data.player.id)} took the ${cardLabel(card)} from the discard pile.`);

    return game.save();
  },

  /**
   * Throw a card from your hand onto a matching discard.
   * A wrong guess is a penalty: the card stays and you draw another one.
   */
  async matchCard(roomId, data) {
    const {game, error} = await findGame(roomId, data, 'player', 'card');

    if (error) {
      return {error};
    }
    if (game.status !== 'in_progress') {
      return {error: 'Game is not in progress'};
    }
    if (game.inProcess?.playerId === data.player.id) {
      return {error: 'Finish playing your drawn card first'};
    }

    const top = game.discardPile[0];
    const {player, index} = findCard(game, data.player.id, data.card.id);

    if (!top) {
      return {error: 'There is nothing to match'};
    }
    if (index < 0) {
      return {error: 'That card is not in your hand'};
    }

    const card = player.hand[index];

    if (card.value === top.value) {
      player.hand.splice(index, 1);
      game.discardPile.unshift(card);
      addLog(game, `${player.name} matched the ${cardLabel(top)} with the ${cardLabel(card)}!`);
    } else {
      const penalty = drawFromDeck(game);

      if (penalty) {
        player.hand.push(penalty);
      }
      addLog(game, `${player.name} tried to match the ${cardLabel(top)} with card ${index + 1}, but it was not a match. Penalty card!`);
    }

    return game.save();
  },

  /** Use one of the start-of-round peeks */
  async flipCard(roomId, data) {
    const {game, error} = await findGame(roomId, data, 'player', 'card');

    if (error) {
      return {error};
    }

    const {player, index} = findCard(game, data.player.id, data.card.id);

    if (index < 0) {
      return {error: 'That card is not in your hand'};
    }
    if (!(player.canFlip > 0)) {
      return {error: 'You have no peeks left'};
    }

    player.canFlip -= 1;

    return game.save();
  },

  /** Resolve a held card: dump it or swap with a hand card */
  async playCard(roomId, data) {
    const {game, error} = await findGame(roomId, data, 'player');
    const {player, mode, card} = data;

    if (error) {
      return {error};
    }
    if (game.inProcess?.playerId !== player.id) {
      return {error: 'You are not holding a card'};
    }

    const held = game.inProcess.card;
    const name = nameOf(game, player.id);

    if (mode === 'dump') {
      if (!game.inProcess.fromDeck) {
        return {error: 'A card taken from the discard pile must replace one of your cards'};
      }
      game.discardPile.unshift(held);
      addLog(game, `${name} discarded the ${cardLabel(held)}.`);
      finishTurn(game, player, held);

      return game.save();
    }

    if (mode === 'swap') {
      const {player: gamePlayer, index} = findCard(game, player.id, card?.id);

      if (index < 0) {
        return {error: 'That card is not in your hand'};
      }

      const swappedOut = gamePlayer.hand[index];

      gamePlayer.hand[index] = held;
      game.discardPile.unshift(swappedOut);
      addLog(game, `${name} replaced card ${index + 1} and discarded the ${cardLabel(swappedOut)}.`);
      finishTurn(game, player, swappedOut);

      return game.save();
    }

    return {error: 'Invalid play mode'};
  },

  /** Discard held Jack from deck and blind-swap one own card with one opponent card */
  async useJack(roomId, data) {
    const {game, error} = await findGame(roomId, data, 'player', 'myCard', 'theirPlayerId', 'theirCard');
    const {player, myCard, theirPlayerId, theirCard} = data;
    const holdError = error ? {error} : assertHolding(game, player.id, 'J');

    if (holdError) {
      return holdError;
    }
    if (theirPlayerId === player.id) {
      return {error: 'Pick another player\'s card'};
    }

    const mine = findCard(game, player.id, myCard.id);
    const theirs = findCard(game, theirPlayerId, theirCard.id);

    if (mine.index < 0 || theirs.index < 0) {
      return {error: 'Invalid cards for Jack swap'};
    }

    const held = game.inProcess.card;
    const tmp = mine.player.hand[mine.index];

    mine.player.hand[mine.index] = theirs.player.hand[theirs.index];
    theirs.player.hand[theirs.index] = tmp;
    game.discardPile.unshift(held);
    addLog(game, `${mine.player.name} used a Jack to swap their card ${mine.index + 1} with ${theirs.player.name}'s card ${theirs.index + 1}.`);
    finishTurn(game, player, held);

    return game.save();
  },

  /** Discard held Queen from deck and peek at any one card (the client reveals it) */
  async useQueen(roomId, data) {
    const {game, error} = await findGame(roomId, data, 'player', 'theirPlayerId', 'theirCard');
    const {player, theirPlayerId, theirCard} = data;
    const holdError = error ? {error} : assertHolding(game, player.id, 'Q');

    if (holdError) {
      return holdError;
    }

    const target = findCard(game, theirPlayerId, theirCard.id);

    if (target.index < 0) {
      return {error: 'Invalid card for Queen peek'};
    }

    const held = game.inProcess.card;
    const name = nameOf(game, player.id);
    const owner = theirPlayerId === player.id ? 'their own' : `${target.player.name}'s`;

    game.discardPile.unshift(held);
    addLog(game, `${name} used a Queen to peek at ${owner} card ${target.index + 1}.`);
    finishTurn(game, player, held);

    return game.save();
  },

  /** Call Dutch after your turn — everyone else gets one more turn */
  async callDutch(roomId, data) {
    const {game, error} = await findGame(roomId, data, 'player');
    const {player} = data;

    if (error) {
      return {error};
    }
    if (game.status !== 'in_progress') {
      return {error: 'Game is not in progress'};
    }
    if (game.dutchCallerId) {
      return {error: 'Dutch has already been called'};
    }
    if (game.inProcess?.playerId) {
      return {error: 'Too late: the next player has already drawn'};
    }
    // turns[0] is the deal, not a real turn
    if (game.turns.length < 2 || game.turns.at(-1).playerId !== player.id) {
      return {error: 'You can only call Dutch right after your turn'};
    }

    game.dutchCallerId = player.id;
    game.dutchTurnsLeft = Math.max(game.players.length - 1, 0);
    addLog(game, `${nameOf(game, player.id)} called Dutch! Everyone else gets one more turn.`);

    if (game.dutchTurnsLeft <= 0) {
      completeGame(game);
    }

    return game.save();
  },
};
