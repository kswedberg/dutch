import {GameSchema} from '../../models/game.schema.js';
import {nanoid} from 'nanoid';

/**
 * Creates a new game, with the creator as its first player (the Dutch Master)
 * @returns {Promise<{roomId: string, player: Object}>} the room, and the creator's id and secret token
 */
export default defineEventHandler(async(event) => {
  const body = await readBody(event);
  const name = body?.player?.name?.trim();

  if (!name) {
    throw createError({
      status: 400,
      statusText: 'A player name is required to create a game',
    });
  }

  const player = {name, id: nanoid(), token: nanoid()};
  const design = typeof body.design === 'string' ? body.design : undefined;
  const game = await GameSchema.create({
    players: [player],
    rounds: [],
    design,
  });

  return {roomId: game.roomId, player};
});
