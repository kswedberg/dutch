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

  for (const player of players) {
    player.hand = [];
    player.canFlip = faceUpCards;
    player.peeking = [];
  }

  // Deal cards in round-robin fashion: one card to each player in turn
  for (let cardIndex = 0; cardIndex < totalCards; cardIndex++) {
    for (const player of players) {
      player.hand.push(deck.shift());
    }
  }

  return {players, deck};
};

/** Draw the top card, reshuffling the discard pile (minus its top card) into the deck when empty */
const drawFromDeck = (game) => {
  if (!game.deck.length && game.discardPile.length > 1) {
    game.deck = shuffle(game.discardPile.slice(1).map((c) => c.toObject()));
    game.discardPile = game.discardPile.slice(0, 1);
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

/** Score the round; the game ends once someone has won the most rounds after everyone has dealt */
const completeRound = (game) => {
  let winner = game.players[0];

  for (const player of game.players) {
    if (handScore(player.hand) < handScore(winner.hand)) {
      winner = player;
    }
  }

  game.rounds.at(-1).winner = winner.id;
  game.status = gameWinnerId(game) ? 'completed' : 'round_over';
  game.set('inProcess', undefined);
};

/** @param {Object} game @param {Object} player @param {Object} discardedCard */
const finishTurn = (game, player, discardedCard) => {
  // Record before clearing inProcess: discardedCard may be inProcess.card, which reads through to it
  game.turns.push({
    playerId: player.id,
    card: discardedCard,
  });
  game.set('inProcess', undefined);

  if (game.knockerId != null && game.turnsLeftAfterKnock != null) {
    game.turnsLeftAfterKnock -= 1;
    if (game.turnsLeftAfterKnock <= 0) {
      completeRound(game);
    }
  }
};

/** Put a card on the discard pile. A Jack or Queen keeps the turn open until its power is used or skipped */
const discard = (game, player, card) => {
  game.discardPile.unshift(card);

  if (['J', 'Q'].includes(card.value)) {
    // Copy the pile's card: `card` may be inProcess.card, which is being replaced
    game.inProcess = {playerId: player.id, card: game.discardPile[0].toObject(), discarded: true};
  } else {
    finishTurn(game, player, card);
  }
};

/** Verify the player has just discarded a Jack/Queen and not yet used or skipped it */
const assertPower = (game, playerId, value) => {
  const {inProcess} = game;

  if (inProcess?.playerId !== playerId || !inProcess.discarded || inProcess.card.value !== value) {
    return {error: `You must have just discarded a ${value === 'J' ? 'Jack' : 'Queen'}`};
  }

  return null;
};

/** Find a player and the index of one of their cards (never an empty gap) */
const findCard = (game, playerId, cardId) => {
  const player = game.players.find((p) => p.id === playerId);
  const index = player ? player.hand.findIndex((c) => c.id === cardId && !c.gap) : -1;

  return {player, index};
};

const findGame = async(roomId, data, ...required) => {
  const game = await GameSchema.findOne({roomId});

  if (!game || required.some((key) => !data[key])) {
    return {error: `Problem finding game component for room ${roomId}`};
  }

  return {game};
};

/** findGame for moves that have to wait until everyone has used their peeks and every card is face down again */
const findGameInPlay = async(...args) => {
  const {game, error} = await findGame(...args);
  const [peeker] = game ? playersPeeking(game) : [];

  return peeker ? {error: `Play waits until ${peeker.name} finishes peeking`} : {game, error};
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

    data.player = {name: playerName, id: nanoid(), token: nanoid()};
    game.players.push(data.player);

    return game.save();
  },

  /** Deal the next round */
  async startGame(roomId, data) {
    const {game, error} = await findGame(roomId, data, 'player');

    if (error) {
      return {error};
    }
    if (game.status === 'in_progress') {
      return {error: 'A round is already in progress'};
    }
    if (game.status === 'completed') {
      return {error: 'This game is over'};
    }
    if (game.players.length < 2) {
      return {error: 'At least two players are needed'};
    }


    const decider = dealsNext(game);

    if (data.player.id !== decider.id) {
      return {error: `It is ${decider.name}’s turn to deal`};
    }

    const round = {totalCards: Number(data.totalCards ?? 4), faceUpCards: Number(data.faceUpCards ?? 2)};

    if (!isValidDeal(round, game.players.length)) {
      return {error: 'Invalid number of cards to deal'};
    }

    // Random ids, so a card's id doesn't give away its suit and value
    const shuffled = shuffle(createDeck()).map((card) => ({...card, id: nanoid()}));
    const {players, deck} = dealCards(game.players, shuffled, round);
    const discardCard = deck.shift();
    const dealer = nextDealer(game);

    game.players = players;
    game.deck = deck;
    game.discardPile = [discardCard];
    game.turns = [{playerId: dealer.id, card: discardCard}];
    game.set('inProcess', undefined);
    game.set('knockerId', undefined);
    game.set('turnsLeftAfterKnock', undefined);
    game.rounds.push(round);
    game.status = 'in_progress';

    return game.save();
  },

  async drawCard(roomId, data) {
    const {game, error} = await findGameInPlay(roomId, data, 'player');
    const turnError = error ? {error} : assertTurn(game, data.player.id);

    if (turnError) {
      return turnError;
    }

    const card = drawFromDeck(game);

    if (!card) {
      return {error: 'There are no cards left to draw'};
    }

    game.inProcess = {playerId: data.player.id, card, fromDeck: true};

    return game.save();
  },

  async takeDiscard(roomId, data) {
    const {game, error} = await findGameInPlay(roomId, data, 'player');
    const turnError = error ? {error} : assertTurn(game, data.player.id);

    if (turnError) {
      return turnError;
    }
    if (!game.discardPile.length) {
      return {error: 'Discard pile is empty'};
    }

    const card = game.discardPile.shift();

    game.inProcess = {playerId: data.player.id, card, fromDeck: false};

    return game.save();
  },

  /**
   * Throw a card from your hand onto a matching discard.
   * A wrong guess is a penalty: the card stays and you draw another one.
   */
  async matchCard(roomId, data) {
    const {game, error} = await findGameInPlay(roomId, data, 'player', 'card');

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
      // Leave an empty spot so the other cards keep their positions
      player.hand[index] = {id: `gap-${nanoid()}`, gap: true};
      game.discardPile.unshift(card);
    } else {
      const penalty = drawFromDeck(game);

      if (penalty) {
        player.hand.push(penalty);
      }
    }

    return game.save();
  },

  /** Use one of the start-of-round peeks; the card stays face up until flipBack */
  async flipCard(roomId, data) {
    const {game, error} = await findGame(roomId, data, 'player', 'card');

    if (error) {
      return {error};
    }

    const {player, index} = findCard(game, data.player.id, data.card.id);

    if (index < 0) {
      return {error: 'That card is not in your hand'};
    }
    // A repeated click must not use up another peek
    if (player.peeking.includes(data.card.id)) {
      return game;
    }
    if (!(player.canFlip > 0)) {
      return {error: 'You have no peeks left'};
    }

    player.canFlip -= 1;
    player.peeking.push(data.card.id);

    return game.save();
  },

  /** Turn a card you are peeking at face down again */
  async flipBack(roomId, data) {
    const {game, error} = await findGame(roomId, data, 'player', 'card');

    if (error) {
      return {error};
    }

    game.players.find((p) => p.id === data.player.id)?.peeking.pull(data.card.id);

    return game.save();
  },

  /** Resolve a held card: dump it or swap with a hand card */
  async playCard(roomId, data) {
    const {game, error} = await findGameInPlay(roomId, data, 'player');
    const {player, mode, card} = data;

    if (error) {
      return {error};
    }
    if (game.inProcess?.playerId !== player.id || game.inProcess.discarded) {
      return {error: 'You are not holding a card'};
    }

    const held = game.inProcess.card;

    if (mode === 'dump') {
      if (!game.inProcess.fromDeck) {
        return {error: 'A card taken from the discard pile must replace one of your cards'};
      }
      discard(game, player, held);

      return game.save();
    }

    if (mode === 'swap') {
      const {player: gamePlayer, index} = findCard(game, player.id, card?.id);

      if (index < 0) {
        return {error: 'That card is not in your hand'};
      }

      const swappedOut = gamePlayer.hand[index];

      gamePlayer.hand[index] = held;
      discard(game, player, swappedOut);

      return game.save();
    }

    return {error: 'Invalid play mode'};
  },

  /** After discarding a Jack, blind-swap one own card with one opponent card */
  async useJack(roomId, data) {
    const {game, error} = await findGameInPlay(roomId, data, 'player', 'myCard', 'theirPlayerId', 'theirCard');
    const {player, myCard, theirPlayerId, theirCard} = data;
    const holdError = error ? {error} : assertPower(game, player.id, 'J');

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

    const tmp = mine.player.hand[mine.index];

    mine.player.hand[mine.index] = theirs.player.hand[theirs.index];
    theirs.player.hand[theirs.index] = tmp;
    finishTurn(game, player, game.inProcess.card);

    return game.save();
  },

  /** After discarding a Queen, peek at any one card, face up until flipBack */
  async useQueen(roomId, data) {
    const {game, error} = await findGameInPlay(roomId, data, 'player', 'theirPlayerId', 'theirCard');
    const {player, theirPlayerId, theirCard} = data;
    const holdError = error ? {error} : assertPower(game, player.id, 'Q');

    if (holdError) {
      return holdError;
    }

    const target = findCard(game, theirPlayerId, theirCard.id);

    if (target.index < 0) {
      return {error: 'Invalid card for Queen peek'};
    }

    game.players.find((p) => p.id === player.id).peeking.push(theirCard.id);
    finishTurn(game, player, game.inProcess.card);

    return game.save();
  },

  /** End the turn without using the discarded Jack or Queen */
  async skipPower(roomId, data) {
    const {game, error} = await findGameInPlay(roomId, data, 'player');

    if (error) {
      return {error};
    }
    if (game.inProcess?.playerId !== data.player.id || !game.inProcess.discarded) {
      return {error: 'You have no Jack or Queen to skip'};
    }

    finishTurn(game, data.player, game.inProcess.card);

    return game.save();
  },

  /** Knock twice after your turn — everyone else gets one more turn */
  async knock(roomId, data) {
    const {game, error} = await findGameInPlay(roomId, data, 'player');
    const {player} = data;

    if (error) {
      return {error};
    }
    if (game.status !== 'in_progress') {
      return {error: 'Game is not in progress'};
    }
    if (game.knockerId) {
      return {error: 'Someone has already knocked'};
    }
    if (game.inProcess?.playerId) {
      return {error: 'Too late: the next player has already drawn'};
    }
    // turns[0] is the deal, not a real turn
    if (game.turns.length < 2 || game.turns.at(-1).playerId !== player.id) {
      return {error: 'You can only knock right after your turn'};
    }

    game.knockerId = player.id;
    game.turnsLeftAfterKnock = Math.max(game.players.length - 1, 0);

    if (game.turnsLeftAfterKnock <= 0) {
      completeRound(game);
    }

    return game.save();
  },

  /** Rearrange your own cards; order is every card id in your hand, gaps included */
  async reorderHand(roomId, data) {
    const {game, error} = await findGame(roomId, data, 'player', 'order');

    if (error) {
      return {error};
    }
    if (game.status !== 'in_progress') {
      return {error: 'Game is not in progress'};
    }

    const player = game.players.find((p) => p.id === data.player.id);
    const byId = new Map(player?.hand.map((c) => [c.id, c]));
    const {order} = data;

    if (!player || !Array.isArray(order) || order.length !== byId.size || new Set(order).size !== order.length || !order.every((id) => byId.has(id))) {
      return {error: 'That is not a rearrangement of your cards'};
    }

    player.hand = order.map((id) => byId.get(id));

    return game.save();
  },

  /** The Dutch Master quits the game, or settles a tie as a draw */
  async endGame(roomId, data) {
    const {game, error} = await findGame(roomId, data, 'player');

    if (error) {
      return {error};
    }
    if (data.player.id !== game.players[0].id) {
      return {error: 'Only the Dutch Master can end the game'};
    }
    if (!['in_progress', 'round_over'].includes(game.status)) {
      return {error: 'This game is not being played'};
    }

    game.status = 'completed';
    game.set('inProcess', undefined);

    return game.save();
  },
};
