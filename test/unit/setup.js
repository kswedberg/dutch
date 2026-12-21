// Stand-in for Nitro's auto-imports, which server/utils/game.js relies on
import * as cards from '../../shared/utils/cards.js';
import {GameSchema} from '../../server/models/game.schema.js';

Object.assign(globalThis, cards, {GameSchema});
