import type { RaceRoom } from '@street-racing/shared-types';
import type { RoomManager } from './RoomManager';

export interface QueueEntry {
  uid: string;
  username: string;
  socketId: string;
  trackId: string;
  vehicleId: string;
  paintColor: string;
  enqueuedAt: number;
}

export class MatchmakingService {
  private queue: QueueEntry[] = [];

  public enqueue(entry: QueueEntry): number {
    this.remove(entry.uid);
    this.queue.push(entry);
    return this.queue.filter((q) => q.trackId === entry.trackId).length;
  }

  public remove(uid: string): void {
    this.queue = this.queue.filter((q) => q.uid !== uid);
  }

  public tryMatch(roomManager: RoomManager): RaceRoom[] {
    const createdRooms: RaceRoom[] = [];
    const byTrack = new Map<string, QueueEntry[]>();

    for (const entry of this.queue) {
      const list = byTrack.get(entry.trackId) ?? [];
      list.push(entry);
      byTrack.set(entry.trackId, list);
    }

    for (const [trackId, players] of byTrack.entries()) {
      // First check if a public waiting room already exists for this track
      const openRoom = roomManager
        .listPublicWaitingRooms()
        .find((r) => r.trackId === trackId && r.players.length < r.maxPlayers);

      if (openRoom && players.length >= 1) {
        while (players.length > 0 && openRoom.players.length < openRoom.maxPlayers) {
          const next = players.shift()!;
          this.remove(next.uid);
          roomManager.joinRoomByCode({
            roomCode: openRoom.roomCode,
            uid: next.uid,
            username: next.username,
            socketId: next.socketId,
            vehicleId: next.vehicleId,
            paintColor: next.paintColor,
          });
        }
        createdRooms.push(openRoom);
      }

      // Pair >= 2 queued players into a new public race room
      while (players.length >= 2) {
        const batch = players.splice(0, 8);
        for (const b of batch) this.remove(b.uid);

        const host = batch[0];
        const room = roomManager.createRoom({
          hostUid: host.uid,
          hostUsername: host.username,
          hostSocketId: host.socketId,
          trackId,
          vehicleId: host.vehicleId,
          paintColor: host.paintColor,
          maxPlayers: 8,
          isPrivate: false,
        });

        for (let i = 1; i < batch.length; i++) {
          const p = batch[i];
          roomManager.joinRoomByCode({
            roomCode: room.roomCode,
            uid: p.uid,
            username: p.username,
            socketId: p.socketId,
            vehicleId: p.vehicleId,
            paintColor: p.paintColor,
          });
        }
        createdRooms.push(room);
      }
    }

    return createdRooms;
  }
}
