export const useSocket = (roomId) => {
  let socketPath = `/api/ws/${roomId}`;

  if (typeof location !== 'undefined') {
    socketPath = location.protocol.startsWith('https') ? `wss://${location.host}${socketPath}` : `ws://${location.host}${socketPath}`;
  }

  console.log('socketPath', socketPath);
  const socket = useWebSocket(socketPath);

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
