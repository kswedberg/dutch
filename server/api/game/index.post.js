import {GameSchema} from '../../models/game.schema.js';
import {nanoid} from 'nanoid';

/**
 * Creates a new game with the specified players
 * @param {Object} event - The H3 event object
 * @returns {Promise<Object>} The created game object with populated players
 */
export default defineEventHandler(async(event) => {
  const body = await readBody(event);
  const {player, design} = body;

  player.id = nanoid();
  console.log('player', player, 'design', design);
  // Validate that we have a player name
  if (!player) {
    throw createError({
      status: 400,
      statusText: 'A player name is required to create a game',
    });
  }

  // Create the game with the player references
  const game = await GameSchema.create({
    players: [player],
    rounds: [],
    design,
  });


  // Return the game with populated player data

  return game;
});
