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

  // As someone watching would see it; players get their own view when their socket says hello
  return viewFor(game);
});
