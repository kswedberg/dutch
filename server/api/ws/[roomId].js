const getRoomId = (url) => new URL(url, 'http://localhost').pathname.split('/').pop();

// Moves in one room run one at a time, so each reads the game the previous one saved
const queues = new Map();

const inTurn = (room, task) => {
  const run = (queues.get(room) ?? Promise.resolve()).then(task);
  // The next move waits for this one, whether or not it failed
  const done = run.catch(() => null);

  queues.set(room, done);
  done.then(() => queues.get(room) === done && queues.delete(room));

  return run;
};

const sendError = (peer, message) => peer.send(JSON.stringify({error: true, message}));

/** Each peer gets its own view of the game: see viewFor */
const broadcast = (sender, room, game, json) => {
  for (const peer of sender.peers) {
    if (!peer.topics.has(room)) {
      continue;
    }

    const view = viewFor(game, peer.context.playerId);

    // A new player learns their id and secret token from the reply to their own join
    if (peer === sender && json.action === 'addPlayer') {
      view.you = json.player;
    }
    peer.send(JSON.stringify({...view, action: json.action}));
  }
};

const handle = async(peer, room, json) => {
  // A browser says who it is when it connects: its token proves it, and it gets the game as that player sees it
  if (json.action === 'hello') {
    const game = await GameSchema.findOne({roomId: room});

    if (!game) {
      return sendError(peer, `Game not found for room ${room}`);
    }

    const player = game.players.find((p) => p.id === json.player?.id && p.token === json.player?.token);

    peer.context.playerId = player?.id;

    return peer.send(JSON.stringify(viewFor(game, player?.id)));
  }

  const action = Object.hasOwn(gameActions, json.action) && gameActions[json.action];

  if (!action) {
    return sendError(peer, 'Unknown action');
  }
  if (json.action !== 'addPlayer') {
    if (!peer.context.playerId) {
      return sendError(peer, 'Join the game to play');
    }
    // Act only as the player this connection proved to be
    json.player = {id: peer.context.playerId};
  }

  const result = await action(room, json);

  if (result?.error) {
    return sendError(peer, result.error);
  }
  if (json.action === 'addPlayer') {
    // eslint-disable-next-line require-atomic-updates -- a room's messages run one at a time (inTurn)
    peer.context.playerId = json.player.id;
  }
  broadcast(peer, room, result, json);
};

export default defineWebSocketHandler({
  open(peer) {
    peer.subscribe(getRoomId(peer.request.url));
  },

  async message(peer, message) {
    const room = getRoomId(peer.request.url);
    let json;

    try {
      json = message.json();
    } catch {
      return sendError(peer, 'That message could not be read');
    }

    try {
      await inTurn(room, () => handle(peer, room, json || {}));
    } catch (error) {
      console.error('[ws]', error);
      sendError(peer, 'Something went wrong. Please try again.');
    }
  },

  error(peer, error) {
    console.error('[ws] error', error);
  },
});
