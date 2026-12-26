import {defineMongooseModel} from '#nuxt/mongoose';
import {customAlphabet} from 'nanoid';

const chars = Array.from({length: 36}, (_, i) => i.toString(36).toUpperCase());
const nanoid = customAlphabet(chars.join(''), 6);

/**
 * @typedef {Object} Round
 * @property {number} roundNumber - The round number within the game
 */

/**
 * @typedef {Object} Card
 * @property {string} side - The side of the card (front or back)
 * @property {string} suit - The suit of the card (hearts, diamonds, clubs, spades)
 * @property {string} value - The value of the card (2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K, A)
 * @property {string} id - The id of the card (suit-value)
 * @property {string} color - The color of the card (red or black)
 * @property {number} points - The points of the card
 */
const card = {
  side: {type: String},
  suit: {type: String},
  value: {type: String},
  id: {type: String},
  color: {type: String},
  points: {type: Number},
  playerId: {type: String},
  // An empty spot left in a hand by a matched card
  gap: {type: Boolean},
};

/**
 * @typedef {Object} InProcess
 * @property {string} playerId - The id of the player who is in process
 * @property {Card} card - The card that the player is in process of playing
 * @property {boolean} fromDeck - Whether they drew it from the deck
 * @property {boolean} discarded - The card is a Jack or Queen they discarded, and they have yet to use or skip its power
 */
const inProcess = {
  playerId: {type: String},
  card: card,
  fromDeck: {type: Boolean},
  discarded: {type: Boolean},
};

/**
 * @typedef {Object} Game
 * @property {import('mongoose').Types.ObjectId[]} players - References to players in this game
 * @property {Round[]} rounds - Array of rounds played in this game
 */

export const GameSchema = defineMongooseModel({
  name: 'Game',
  schema: {
    status: {
      type: String,
      required: true,
      enum: ['pending', 'in_progress', 'round_over', 'completed'],
      default: 'pending',
    },
    roomId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      default: () => nanoid(),
    },
    players: [{
      id: {type: String},
      name: {type: String},
      // Secret proof of identity, known only to this player's browser; never sent to anyone else
      token: {type: String},
      hand: [card],
      canFlip: {type: Number, default: 0},
      // Ids of the cards this player has turned face up to look at; play waits until they turn them back over
      peeking: [String],
    }],
    deck: [card],
    design: {type: String, default: 'super-waves'},
    discardPile: [card],
    turns: [{
      playerId: {
        type: String,
        required: true,
      },
      card: card,
    }],
    inProcess: inProcess,
    knockerId: {type: String},
    turnsLeftAfterKnock: {type: Number},
    rounds: [{
      totalCards: {type: Number},
      faceUpCards: {type: Number},
      winner: {type: String},
    }],
  },
  options: {
    timestamps: true,
  },
});
