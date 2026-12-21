/**
 * @param {string} roomId
 * @param {Object} [options] - extra useWebSocket options
 */
export const useSocket = (roomId, options = {}) => {
  let socketPath = `/api/ws/${roomId}`;

  if (typeof location !== 'undefined') {
    socketPath = location.protocol.startsWith('https') ? `wss://${location.host}${socketPath}` : `ws://${location.host}${socketPath}`;
  }

  const socket = useWebSocket(socketPath, {autoReconnect: true, ...options});

  const prepSend = (data) => {
    return JSON.stringify({
      ...data,
      roomId,
    });
  };

  const send = (data) => {
    const message = prepSend(data);

    socket.send(message);
  };

  return {
    ...socket,
    send,
  };
};
