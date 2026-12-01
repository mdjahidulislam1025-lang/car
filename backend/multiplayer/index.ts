import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import type {
  ClientToServerEvents,
  RaceRoom,
  ServerToClientEvents,
} from '@street-racing/shared-types';
import { logEvent } from '../shared/security';
import { MatchmakingService } from './MatchmakingService';
import { RaceResultService } from './RaceResultService';
import { RaceSimulation } from './RaceSimulation';
import { RoomManager } from './RoomManager';
import {
  authenticateSocketPlayer,
  type AuthenticatedSocketData,
} from './SocketAuthentication';
import { VehicleInputValidator } from './VehicleInputValidator';

export interface MultiplayerContext {
  io: Server<ClientToServerEvents, ServerToClientEvents>;
  roomManager: RoomManager;
  matchmaking: MatchmakingService;
  shutdown: () => void;
}

export function attachMultiplayerServer(
  httpServer: HttpServer,
  allowedOrigins: string[] | boolean = true,
): MultiplayerContext {
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
    pingInterval: 10000,
    pingTimeout: 20000,
  });

  const roomManager = new RoomManager();
  const matchmaking = new MatchmakingService();
  const inputValidator = new VehicleInputValidator();
  const resultService = new RaceResultService();
  const activeSims = new Map<string, RaceSimulation>();
  const countdownTimers = new Map<string, NodeJS.Timeout>();

  const beginCountdownAndRace = (room: RaceRoom) => {
    if (room.status !== 'waiting') return;
    room.status = 'countdown';
    let seconds = 3;
    io.to(room.roomId).emit('race:countdown', {
      roomId: room.roomId,
      seconds,
      trackId: room.trackId,
    });

    const interval = setInterval(() => {
      seconds -= 1;
      if (seconds > 0) {
        io.to(room.roomId).emit('race:countdown', {
          roomId: room.roomId,
          seconds,
          trackId: room.trackId,
        });
      } else {
        clearInterval(interval);
        countdownTimers.delete(room.roomId);
        room.status = 'racing';
        room.startTime = Date.now();
        const sim = new RaceSimulation(room);
        activeSims.set(room.roomId, sim);
        io.to(room.roomId).emit('race:started', {
          roomId: room.roomId,
          startTimeMs: room.startTime,
          trackId: room.trackId,
        });
      }
    }, 1000);

    countdownTimers.set(room.roomId, interval);
  };

  // Server-controlled 20 Hz simulation tick
  const simTickMs = 50;
  const simInterval = setInterval(() => {
    for (const [roomId, sim] of activeSims.entries()) {
      const room = roomManager.getRoom(roomId);
      if (!room) {
        activeSims.delete(roomId);
        continue;
      }

      const { broadcast, allFinished } = sim.step(simTickMs / 1000);
      io.to(roomId).emit('race:state', broadcast);

      if (allFinished) {
        room.status = 'finished';
        activeSims.delete(roomId);
        const results = resultService.finalizeRaceResults(
          roomId,
          sim.getFinalStandings(),
        );
        io.to(roomId).emit('race:finished', {
          roomId,
          trackId: room.trackId,
          results,
        });
        logEvent('INFO', 'multiplayer_race_finished', {
          roomId,
          trackId: room.trackId,
          players: results.length,
        });
      }
    }
  }, simTickMs);

  // Room expiry & matchmaking cleanup loop
  const housekeepingInterval = setInterval(() => {
    const removed = roomManager.cleanupExpiredRooms();
    for (const id of removed) {
      activeSims.delete(id);
      const t = countdownTimers.get(id);
      if (t) {
        clearInterval(t);
        countdownTimers.delete(id);
      }
    }
  }, 15_000);

  io.on('connection', (socket: Socket<ClientToServerEvents, ServerToClientEvents>) => {
    const getAuth = () => (socket.data as AuthenticatedSocketData).caller;

    socket.on('player:authenticate', async (payload, ack) => {
      const res = await authenticateSocketPlayer(socket, payload);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      const { caller } = res;
      socket.emit('player:authenticated', { uid: caller.uid, username: caller.name });

      // Check reconnection into active room
      const reconnectedRoom = roomManager.reconnectPlayer(caller.uid, socket.id);
      if (reconnectedRoom) {
        void socket.join(reconnectedRoom.roomId);
        io.to(reconnectedRoom.roomId).emit('room:updated', { room: reconnectedRoom });
      }
      ack?.({ ok: true, uid: caller.uid });
    });

    socket.on('matchmaking:join', (payload) => {
      const caller = getAuth();
      if (!caller) {
        socket.emit('room:error', { code: 'UNAUTHENTICATED', message: 'Authenticate first.' });
        return;
      }
      const queuePos = matchmaking.enqueue({
        uid: caller.uid,
        username: caller.name,
        socketId: socket.id,
        trackId: payload.trackId || 'city_night',
        vehicleId: payload.vehicleId || 'sr_apex_gt',
        paintColor: payload.paintColor || '#E11D48',
        enqueuedAt: Date.now(),
      });
      socket.emit('matchmaking:searching', {
        trackId: payload.trackId || 'city_night',
        queuePosition: queuePos,
      });

      const matchedRooms = matchmaking.tryMatch(roomManager);
      for (const room of matchedRooms) {
        for (const p of room.players) {
          const targetSocket = io.sockets.sockets.get(p.socketId);
          if (targetSocket) {
            void targetSocket.join(room.roomId);
          }
        }
        io.to(room.roomId).emit('matchmaking:found', { room });
        io.to(room.roomId).emit('room:ready', { room });
      }
    });

    socket.on('matchmaking:leave', () => {
      const caller = getAuth();
      if (caller) matchmaking.remove(caller.uid);
    });

    socket.on('room:create', (payload, ack) => {
      const caller = getAuth();
      if (!caller) {
        ack?.({ ok: false, error: 'UNAUTHENTICATED' });
        return;
      }
      matchmaking.remove(caller.uid);
      const room = roomManager.createRoom({
        hostUid: caller.uid,
        hostUsername: caller.name,
        hostSocketId: socket.id,
        trackId: payload.trackId,
        vehicleId: payload.vehicleId,
        paintColor: payload.paintColor,
        maxPlayers: payload.maxPlayers,
        isPrivate: payload.isPrivate ?? true,
      });
      void socket.join(room.roomId);
      io.to(room.roomId).emit('room:updated', { room });
      ack?.({ ok: true, room });
    });

    socket.on('room:join', (payload, ack) => {
      const caller = getAuth();
      if (!caller) {
        ack?.({ ok: false, error: 'UNAUTHENTICATED' });
        return;
      }
      matchmaking.remove(caller.uid);
      const res = roomManager.joinRoomByCode({
        roomCode: payload.roomCode,
        uid: caller.uid,
        username: caller.name,
        socketId: socket.id,
        vehicleId: payload.vehicleId,
        paintColor: payload.paintColor,
      });
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      void socket.join(res.room.roomId);
      io.to(res.room.roomId).emit('room:updated', { room: res.room });
      ack?.({ ok: true, room: res.room });
    });

    socket.on('room:leave', () => {
      const caller = getAuth();
      if (!caller) return;
      const prevRoom = roomManager.getPlayerRoom(caller.uid);
      const updated = roomManager.leaveRoom(caller.uid);
      if (prevRoom) {
        void socket.leave(prevRoom.roomId);
        if (updated) {
          io.to(prevRoom.roomId).emit('room:updated', { room: updated });
        }
      }
    });

    socket.on('room:ready', ({ ready }) => {
      const caller = getAuth();
      if (!caller) return;
      const room = roomManager.setReady(caller.uid, ready);
      if (!room) return;
      io.to(room.roomId).emit('room:updated', { room });

      if (
        room.players.length >= 2 &&
        room.players.every((p) => p.ready) &&
        room.status === 'waiting'
      ) {
        beginCountdownAndRace(room);
      }
    });

    socket.on('room:start', () => {
      const caller = getAuth();
      if (!caller) return;
      const room = roomManager.getPlayerRoom(caller.uid);
      if (!room || room.hostUid !== caller.uid || room.status !== 'waiting') return;
      if (room.players.length < 2) {
        socket.emit('room:error', {
          code: 'MIN_PLAYERS_REQUIRED',
          message: 'At least 2 players are required to start an online race.',
        });
        return;
      }
      beginCountdownAndRace(room);
    });

    socket.on('vehicle:input', (rawInput) => {
      const caller = getAuth();
      if (!caller) return;
      const room = roomManager.getPlayerRoom(caller.uid);
      if (!room || room.status !== 'racing') return;

      const sim = activeSims.get(room.roomId);
      if (!sim) return;

      const validated = inputValidator.validate(caller.uid, rawInput);
      if (validated.ok) {
        sim.setPlayerInput(caller.uid, validated.input);
      }
    });

    socket.on('disconnect', () => {
      const caller = getAuth();
      if (!caller) return;
      matchmaking.remove(caller.uid);
      inputValidator.clearPlayer(caller.uid);
      const updated = roomManager.markDisconnected(caller.uid);
      if (updated) {
        io.to(updated.roomId).emit('room:updated', { room: updated });
      }
    });
  });

  return {
    io,
    roomManager,
    matchmaking,
    shutdown: () => {
      clearInterval(simInterval);
      clearInterval(housekeepingInterval);
      for (const t of countdownTimers.values()) clearInterval(t);
      io.close();
    },
  };
}
