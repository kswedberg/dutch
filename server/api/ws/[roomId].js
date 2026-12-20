const getRoomId = (url) => {
  const urlParts = url.split('/');
  return urlParts.pop();
};

export default defineWebSocketHandler({
  open(peer) {
    const room = getRoomId(peer.request.url);

    console.log('[ws] opened', peer.request.url);
    peer.subscribe(room);
  },

  async message(peer, message) {
    const room = getRoomId(peer.request.url);

    const json = message.json() || {};

    const action = gameActions[json.action];

    if (action) {
      try {
        const response = await action(room, json);

        if (response?.error) {
          peer.send(JSON.stringify({
            error: true,
            message: response.error,
          }));

          return;
        }

        if (response) {
          const jsonResponse = response.toJSON();

          jsonResponse.action = json.action;
          jsonResponse.player = json.player;
          peer.send(JSON.stringify(jsonResponse));
          peer.publish(room, JSON.stringify(jsonResponse));
        }
      } catch (error) {
        const errorResponse = {
          error: true,
          message: error.message,
        };

        peer.send(JSON.stringify(errorResponse));
      }
    }

  },

  close(peer, event) {
    console.log('[ws] closed', peer.request.url);
  },

  error(peer, error) {
    console.log('[ws] error', error);
  },
});
