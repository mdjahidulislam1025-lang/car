import crypto from 'node:crypto';
import type { RacePlayer, RaceRoom } from '@street-racing/shared-types';
import { TRACK_CATALOG, VEHICLE_CATALOG } from '@street-racing/game-config';

/**
 * Shared Room State Adapter Interface.
 * MVP uses InMemoryRoomAdapter on a single Cloud Run instance (max-instances=1).
 * Future multi-instance scaling (500-1000+ players) can swap in a Redis-backed
 * implementation without changing RoomManager consumers.
 */
export interface IRoomStateAdapter {
  getRoom(roomId: string): RaceRoom | undefined;
  getRoomByCode(roomCode: string): RaceRoom | undefined;
  setRoom(room: RaceRoom): void;
  deleteRoom(roomId: string): void;
  listRooms(): RaceRoom[];
}

export class InMemoryRoomAdapter implements IRoomStateAdapter {
  private rooms = new Map<string, RaceRoom>();
  private codeToId = new Map<string, string>();

  getRoom(roomId: string): RaceRoom | undefined {
    return this.rooms.get(roomId);
  }

  getRoomByCode(roomCode: string): RaceRoom | undefined {
    const id = this.codeToId.get(roomCode.toUpperCase());
    return id ? this.rooms.get(id) : undefined;
  }

  setRoom(room: RaceRoom): void {
    this.rooms.set(room.roomId, room);
    this.codeToId.set(room.roomCode.toUpperCase(), room.roomId);
  }

  deleteRoom(roomId: string): void {
    const existing = this.rooms.get(roomId);
    if (existing) {
      this.codeToId.delete(existing.roomCode.toUpperCase());
    }
    this.rooms.delete(roomId);
  }

  listRooms(): RaceRoom[] {
    return Array.from(this.rooms.values());
  }
}

export class RoomManager {
  private adapter: IRoomStateAdapter;
  private uidToRoomId = new Map<string, string>();

  constructor(adapter: IRoomStateAdapter = new InMemoryRoomAdapter()) {
    this.adapter = adapter;
  }

  private generateRoomCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars[crypto.randomInt(0, chars.length)];
    }
    return code;
  }

  public createRoom(params: {
    hostUid: string;
    hostUsername: string;
    hostSocketId: string;
    trackId: string;
    vehicleId: string;
    paintColor?: string;
    maxPlayers?: number;
    isPrivate?: boolean;
  }): RaceRoom {
    // Leave previous room if already in one
    this.leaveRoom(params.hostUid);

    const validTrack =
      TRACK_CATALOG.find((t) => t.trackId === params.trackId)?.trackId ?? 'city_night';
    const validVehicle =
      VEHICLE_CATALOG.find((v) => v.vehicleId === params.vehicleId)?.vehicleId ??
      'sr_apex_gt';

    const roomId = `room_${crypto.randomUUID().slice(0, 8)}`;
    let roomCode = this.generateRoomCode();
    while (this.adapter.getRoomByCode(roomCode)) {
      roomCode = this.generateRoomCode();
    }

    const hostPlayer: RacePlayer = {
      uid: params.hostUid,
      username: params.hostUsername,
      socketId: params.hostSocketId,
      vehicleId: validVehicle,
      paintColor: params.paintColor || '#E11D48',
      ready: false,
      connected: true,
      checkpointIndex: 0,
      lap: 1,
      progress: 0,
    };

    const room: RaceRoom = {
      roomId,
      roomCode,
      trackId: validTrack,
      hostUid: params.hostUid,
      isPrivate: Boolean(params.isPrivate),
      status: 'waiting',
      maxPlayers: Math.min(8, Math.max(2, params.maxPlayers ?? 8)),
      players: [hostPlayer],
      createdAt: Date.now(),
    };

    this.adapter.setRoom(room);
    this.uidToRoomId.set(params.hostUid, room.roomId);
    return room;
  }

  public joinRoomByCode(params: {
    roomCode: string;
    uid: string;
    username: string;
    socketId: string;
    vehicleId: string;
    paintColor?: string;
  }): { ok: true; room: RaceRoom; reconnected: boolean } | { ok: false; error: string } {
    const room = this.adapter.getRoomByCode(params.roomCode);
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };

    const validVehicle =
      VEHICLE_CATALOG.find((v) => v.vehicleId === params.vehicleId)?.vehicleId ??
      'sr_apex_gt';

    // Reconnection check
    const existingPlayer = room.players.find((p) => p.uid === params.uid);
    if (existingPlayer) {
      existingPlayer.socketId = params.socketId;
      existingPlayer.connected = true;
      this.uidToRoomId.set(params.uid, room.roomId);
      return { ok: true, room, reconnected: true };
    }

    if (room.status !== 'waiting') {
      return { ok: false, error: 'RACE_ALREADY_IN_PROGRESS' };
    }
    if (room.players.length >= room.maxPlayers) {
      return { ok: false, error: 'ROOM_FULL' };
    }

    this.leaveRoom(params.uid);

    room.players.push({
      uid: params.uid,
      username: params.username,
      socketId: params.socketId,
      vehicleId: validVehicle,
      paintColor: params.paintColor || '#38BDF8',
      ready: false,
      connected: true,
      checkpointIndex: 0,
      lap: 1,
      progress: 0,
    });

    this.uidToRoomId.set(params.uid, room.roomId);
    return { ok: true, room, reconnected: false };
  }

  public reconnectPlayer(uid: string, newSocketId: string): RaceRoom | null {
    const roomId = this.uidToRoomId.get(uid);
    if (!roomId) return null;
    const room = this.adapter.getRoom(roomId);
    if (!room) {
      this.uidToRoomId.delete(uid);
      return null;
    }
    const player = room.players.find((p) => p.uid === uid);
    if (!player) return null;
    player.socketId = newSocketId;
    player.connected = true;
    return room;
  }

  public setReady(uid: string, ready: boolean): RaceRoom | null {
    const room = this.getPlayerRoom(uid);
    if (!room || room.status !== 'waiting') return null;
    const player = room.players.find((p) => p.uid === uid);
    if (!player) return null;
    player.ready = ready;
    return room;
  }

  public markDisconnected(uid: string): RaceRoom | null {
    const room = this.getPlayerRoom(uid);
    if (!room) return null;
    const player = room.players.find((p) => p.uid === uid);
    if (player) {
      player.connected = false;
    }
    if (room.status === 'waiting') {
      return this.leaveRoom(uid);
    }
    return room;
  }

  public leaveRoom(uid: string): RaceRoom | null {
    const roomId = this.uidToRoomId.get(uid);
    if (!roomId) return null;
    this.uidToRoomId.delete(uid);

    const room = this.adapter.getRoom(roomId);
    if (!room) return null;

    room.players = room.players.filter((p) => p.uid !== uid);
    if (room.players.length === 0) {
      this.adapter.deleteRoom(roomId);
      return null;
    }

    if (room.hostUid === uid) {
      room.hostUid = room.players[0].uid;
    }
    return room;
  }

  public getRoom(roomId: string): RaceRoom | undefined {
    return this.adapter.getRoom(roomId);
  }

  public getPlayerRoom(uid: string): RaceRoom | undefined {
    const roomId = this.uidToRoomId.get(uid);
    return roomId ? this.adapter.getRoom(roomId) : undefined;
  }

  public listPublicWaitingRooms(): RaceRoom[] {
    return this.adapter
      .listRooms()
      .filter((r) => !r.isPrivate && r.status === 'waiting' && r.players.length < r.maxPlayers);
  }

  public cleanupExpiredRooms(maxAgeMs = 1000 * 60 * 30): string[] {
    const now = Date.now();
    const removed: string[] = [];
    for (const room of this.adapter.listRooms()) {
      const anyConnected = room.players.some((p) => p.connected);
      const age = now - room.createdAt;
      if (!anyConnected && age > 60_000) {
        for (const p of room.players) this.uidToRoomId.delete(p.uid);
        this.adapter.deleteRoom(room.roomId);
        removed.push(room.roomId);
      } else if (age > maxAgeMs) {
        for (const p of room.players) this.uidToRoomId.delete(p.uid);
        this.adapter.deleteRoom(room.roomId);
        removed.push(room.roomId);
      }
    }
    return removed;
  }
}
