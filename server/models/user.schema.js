import {defineMongooseModel} from '#nuxt/mongoose';

/**
 * @typedef {Object} Player
 * @property {string} name - The player's display name
 * @property {import('mongoose').Types.ObjectId[]} games - References to games the player has participated in
 */

export const PlayerSchema = defineMongooseModel({
  name: 'User',
  schema: {
    username: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },
    password: {
      type: String,
      required: true,
      trim: true,
    },
  },
  options: {
    timestamps: true,
  },
});
