import {beforeEach, describe, expect, it, vi} from 'vitest';
import handler from '../../server/api/ws/[roomId].js';
import {ROOM, ann, bob, saved, seed} from './fake-game.js';

let everyone;

/** A fake connection: what it was sent, parsed */
const connect = (room = ROOM) => {
  const peer = {
    context: {},
    topics: new Set(),
    peers: everyone,
    request: {url: `http://localhost/api/ws/${room}`},
    received: [],
    send(message) {
      this.received.push(JSON.parse(message));
    },
    subscribe(topic) {
      this.topics.add(topic);
    },
  };

  everyone.add(peer);
  handler.open(peer);

  return peer;
};

const say = (peer, json) => handler.message(peer, {json: () => json});
const last = (peer) => peer.received.at(-1);

beforeEach(() => {
  everyone = new Set();
  seed();
});

describe('ws handler', () => {
  it('trusts a player only with the right token', async() => {
    const impostor = connect();

    await say(impostor, {action: 'hello', player: {id: bob.id, token: 'guess'}});
    await say(impostor, {action: 'drawCard', player: bob});
    expect(last(impostor)).toEqual({error: true, message: 'Join the game to play'});
    expect(saved().inProcess).toBeUndefined();

    const real = connect();

    await say(real, {action: 'hello', player: bob});
    await say(real, {action: 'drawCard'});
    expect(saved().inProcess.playerId).toBe(bob.id);
  });

  it('acts as the connected player, whoever the message names', async() => {
    const peer = connect();

    await say(peer, {action: 'hello', player: ann});
    // Ann's connection claiming to be Bob, whose turn it is
    await say(peer, {action: 'drawCard', player: bob});
    expect(last(peer)).toEqual({error: true, message: 'It is not your turn'});
  });

  it('sends each player in the room their own view', async() => {
    const [annPeer, bobPeer, elsewhere] = [connect(), connect(), connect('OTHER1')];

    await say(annPeer, {action: 'hello', player: ann});
    await say(bobPeer, {action: 'hello', player: bob});
    await say(bobPeer, {action: 'drawCard'});

    expect(last(bobPeer)).toMatchObject({action: 'drawCard', inProcess: {card: {id: 'clubs-J', value: 'J'}}});
    expect(last(annPeer).inProcess.card).toEqual({id: 'clubs-J'});
    expect(elsewhere.received).toEqual([]);
  });

  it('shows a peeked card only to the player who peeked', async() => {
    seed({players: [{...ann, canFlip: 1, hand: []}, {...bob, canFlip: 1, hand: [{id: 'c1', value: '7', suit: 'clubs'}]}]});
    const [annPeer, bobPeer] = [connect(), connect()];

    await say(annPeer, {action: 'hello', player: ann});
    await say(bobPeer, {action: 'hello', player: bob});
    await say(bobPeer, {action: 'flipCard', card: {id: 'c1'}});

    expect(last(bobPeer).players[1].hand[0]).toMatchObject({id: 'c1', value: '7'});
    expect(last(annPeer).players[1].hand[0]).toEqual({id: 'c1'});

    // Reloading the page doesn't lose the card
    const reloaded = connect();

    await say(reloaded, {action: 'hello', player: bob});
    expect(last(reloaded).players[1].hand[0].value).toBe('7');
  });

  it('gives a new player their token, and no one else', async() => {
    seed({status: 'pending', players: [ann]});
    const [annPeer, newcomer] = [connect(), connect()];

    await say(annPeer, {action: 'hello', player: ann});
    await say(newcomer, {action: 'hello'});
    await say(newcomer, {action: 'addPlayer', player: {name: 'Cy'}});

    expect(last(newcomer).you).toEqual({name: 'Cy', id: expect.any(String), token: expect.any(String)});
    expect(JSON.stringify(annPeer.received)).not.toContain(last(newcomer).you.token);
    expect(newcomer.context.playerId).toBe(last(newcomer).you.id);
  });

  it('runs moves in a room one at a time', async() => {
    seed({players: [{...ann, hand: [{id: 'a5', value: '5'}]}, {...bob, hand: [{id: 'b5', value: '5'}]}]});
    const [annPeer, bobPeer] = [connect(), connect()];

    await say(annPeer, {action: 'hello', player: ann});
    await say(bobPeer, {action: 'hello', player: bob});
    // Both match the 5♦ at the same moment: each 5 lands on the pile
    await Promise.all([say(annPeer, {action: 'matchCard', card: {id: 'a5'}}), say(bobPeer, {action: 'matchCard', card: {id: 'b5'}})]);

    expect(saved().discardPile.map((c) => c.id)).toEqual(['b5', 'a5', 'diamonds-5']);
  });

  // Including ones every object inherits
  it.each(['constructor', 'toString', 'nope'])('ignores the unknown action %s', async(action) => {
    const peer = connect();

    await say(peer, {action});
    expect(last(peer)).toEqual({error: true, message: 'Unknown action'});
  });

  it('logs unexpected errors and tells the player only that something went wrong', async() => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => null);
    const peer = connect();

    vi.spyOn(GameSchema, 'findOne').mockRejectedValueOnce(new Error('connection refused at 10.0.0.5'));
    await say(peer, {action: 'hello', player: bob});

    expect(last(peer)).toEqual({error: true, message: 'Something went wrong. Please try again.'});
    expect(log).toHaveBeenCalled();
  });

  it('answers a message that isn’t JSON', async() => {
    const peer = connect();

    await handler.message(peer, {json: () => JSON.parse('{oops')});
    expect(last(peer)).toEqual({error: true, message: 'That message could not be read'});
  });
});
