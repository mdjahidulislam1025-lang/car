import ws from 'k6/ws';
import { check, sleep } from 'k6';

/**
 * k6 Load Test for STREET RACING Multiplayer Socket.IO Gateway.
 * Stages test 10 -> 25 -> 50 -> 100 simultaneous WebSocket connections.
 * Run: k6 run -e WS_URL=ws://localhost:3000 tests/load/k6-multiplayer.js
 */
export const options = {
  stages: [
    { duration: '20s', target: 10 },
    { duration: '30s', target: 25 },
    { duration: '30s', target: 50 },
    { duration: '45s', target: 100 },
    { duration: '15s', target: 0 },
  ],
  thresholds: {
    checks: ['rate>0.95'],
  },
};

const BASE_WS = (__ENV.WS_URL || 'ws://127.0.0.1:3000').replace(/^http/, 'ws');

export default function () {
  const url = `${BASE_WS}/socket.io/?EIO=4&transport=websocket`;
  const uid = `guest_k6_${__VU}_${__ITER}`;

  const res = ws.connect(url, {}, (socket) => {
    let seq = 0;

    socket.on('open', () => {
      // Engine.IO v4 namespace connect
      socket.send('40');
    });

    socket.on('message', (msg) => {
      if (msg.startsWith('40')) {
        // Authenticate as guest player
        socket.send(
          `420["player:authenticate",{"guestUid":"${uid}","username":"LoadRacer_${__VU}"}]`,
        );
      } else if (msg.includes('player:authenticated')) {
        // Join public matchmaking room (up to 8 players)
        socket.send(
          '42["matchmaking:join",{"trackId":"city_night","vehicleId":"sr_apex_gt","paintColor":"#E11D48"}]',
        );
      }
    });

    socket.setInterval(() => {
      seq += 1;
      // Mix normal input + occasional invalid out-of-bounds test input
      const throttle = seq % 20 === 0 ? 99 : 1;
      socket.send(
        `42["vehicle:input",{"sequence":${seq},"throttle":${throttle},"brake":0,"steering":0.1,"handbrake":false,"nitro":false}]`,
      );
    }, 100);

    socket.setTimeout(() => {
      socket.close();
    }, 8000);
  });

  check(res, {
    'websocket connected (status 101)': (r) => r && r.status === 101,
  });
  sleep(1);
}
