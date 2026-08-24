export default defineEventHandler(async(event) => {
  const {roomId} = getRouterParams(event);
  const game = await GameSchema.findOne({roomId});

  if (!game) {
    throw createError({
      status: 404,
      statusText: `Game not found at room ${roomId}`,
      message: `Game not found at room ${roomId}`,
    });
  }

  return game;
});
