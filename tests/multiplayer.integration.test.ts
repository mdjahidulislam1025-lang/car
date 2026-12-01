import assert from 'node:assert/strict';
import http from 'node:http';
import { io as createClient, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  RaceRoom,
  RaceStateBroadcast,
  ServerToClientEvents,
} from '@street-racing/shared-types';
import { attachMultiplayerServer } from '../backend/multiplayer/index';

function waitForEvent<T>(
  socket: Socket<ServerToClientEvents, ClientToServerEvents>,
  event: keyof ServerToClientEvents,
  timeoutMs = 8000,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for socket event: ${String(event)}`));
    }, timeoutMs);
    socket.once(event as never, ((payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    }) as never);
  });
}

async function runMultiplayerTests() {
  const httpServer = http.createServer();
  const mpContext = attachMultiplayerServer(httpServer, true);

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const addr = httpServer.address();
  if (!addr || typeof addr === 'string') throw new Error('Failed to bind test server');
  const url = `http://127.0.0.1:${addr.port}`;

  const clientA: Socket<ServerToClientEvents, ClientToServerEvents> = createClient(url, {
    transports: ['websocket'],
  });
  const clientB: Socket<ServerToClientEvents, ClientToServerEvents> = createClient(url, {
    transports: ['websocket'],
  });

  try {
    await Promise.all([
      new Promise<void>((res) => clientA.once('connect', res)),
      new Promise<void>((res) => clientB.once('connect', res)),
    ]);

    // 1. Authenticate both players
    const authA = await new Promise<{ ok: boolean }>((res) =>
      clientA.emit(
        'player:authenticate',
        { guestUid: 'guest_mp_alpha1', username: 'AlphaRacer' },
        (ack) => res(ack),
      ),
    );
    const authB = await new Promise<{ ok: boolean }>((res) =>
      clientB.emit(
        'player:authenticate',
        { guestUid: 'guest_mp_bravo2', username: 'BravoRacer' },
        (ack) => res(ack),
      ),
    );
    assert.equal(authA.ok, true);
    assert.equal(authB.ok, true);

    // 2. Client A creates private room; Client B joins via 6-char roomCode
    const createRes = await new Promise<{ ok: boolean; room?: RaceRoom }>((res) =>
      clientA.emit(
        'room:create',
        {
          trackId: 'city_night',
          vehicleId: 'sr_apex_gt',
          paintColor: '#E11D48',
          isPrivate: true,
        },
        (ack) => res(ack),
      ),
    );
    assert.equal(createRes.ok, true);
    assert.ok(createRes.room?.roomCode);

    const joinRes = await new Promise<{ ok: boolean; room?: RaceRoom }>((res) =>
      clientB.emit(
        'room:join',
        {
          roomCode: createRes.room!.roomCode,
          vehicleId: 'sr_nova_rs',
          paintColor: '#0EA5E9',
        },
        (ack) => res(ack),
      ),
    );
    assert.equal(joinRes.ok, true);
    assert.equal(joinRes.room?.players.length, 2);

    // 3. Both mark ready -> triggers 3s countdown -> race:started
    const startedAPromise = waitForEvent<{ roomId: string; trackId: string }>(
      clientA,
      'race:started',
      7000,
    );
    const startedBPromise = waitForEvent<{ roomId: string; trackId: string }>(
      clientB,
      'race:started',
      7000,
    );

    clientA.emit('room:ready', { ready: true });
    clientB.emit('room:ready', { ready: true });

    const [startedA, startedB] = await Promise.all([startedAPromise, startedBPromise]);
    assert.equal(startedA.roomId, startedB.roomId);
    assert.equal(startedA.trackId, 'city_night');

    // 4. Send real-time vehicle:input packets & verify server-authoritative race:state
    for (let seq = 1; seq <= 8; seq++) {
      clientA.emit('vehicle:input', {
        sequence: seq,
        throttle: 1,
        brake: 0,
        steering: 0,
        handbrake: false,
        nitro: true,
      });
      clientB.emit('vehicle:input', {
        sequence: seq,
        throttle: 0.7,
        brake: 0,
        steering: 0.1,
        handbrake: false,
        nitro: false,
      });
      await new Promise((r) => setTimeout(r, 40));
    }

    // Also test stale sequence packet is safely ignored without crashing
    clientA.emit('vehicle:input', {
      sequence: 2,
      throttle: 0,
      brake: 1,
      steering: 0,
      handbrake: true,
      nitro: false,
    });

    const stateOnB = await waitForEvent<RaceStateBroadcast>(clientB, 'race:state', 3000);
    assert.equal(stateOnB.cars.length, 2);
    const carA = stateOnB.cars.find((c) => c.uid === 'guest_mp_alpha1');
    const carB = stateOnB.cars.find((c) => c.uid === 'guest_mp_bravo2');
    assert.ok(carA && carB, 'Both cars must appear in authoritative broadcast');
    assert.ok(carA.speedKmh > 5, `Expected AlphaRacer to accelerate, got ${carA.speedKmh} km/h`);

    console.log(
      `ALL MULTIPLAYER SOCKET.IO INTEGRATION TESTS PASSED (Alpha speed=${carA.speedKmh} km/h, Bravo speed=${carB.speedKmh} km/h)`,
    );
  } finally {
    clientA.disconnect();
    clientB.disconnect();
    mpContext.shutdown();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  }
}

runMultiplayerTests().catch((err) => {
  console.error('Multiplayer integration test failed:', err);
  process.exit(1);
});
