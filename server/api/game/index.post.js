import {GameSchema} from '../../models/game.schema.js';
import {nanoid} from 'nanoid';

/**
 * Creates a new game with the specified players
 * @param {Object} event - The H3 event object
 * @returns {Promise<Object>} The created game object with populated players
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

  const player = {name, id: nanoid()};
  const design = typeof body.design === 'string' ? body.design : undefined;

  // Create the game with the player references
  const game = await GameSchema.create({
    players: [player],
    rounds: [],
    design,
  });


  // Return the game with populated player data

  return game;
});
