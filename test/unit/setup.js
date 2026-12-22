// Stand-in for Nitro's auto-imports, which the server code relies on
import * as cards from '../../shared/utils/cards.js';
import {GameSchema} from '../../server/models/game.schema.js';
import {gameActions} from '../../server/utils/game.js';
import {viewFor} from '../../server/utils/view.js';

Object.assign(globalThis, cards, {GameSchema, gameActions, viewFor, defineWebSocketHandler: (hooks) => hooks});
