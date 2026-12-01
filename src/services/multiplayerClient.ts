import { io, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  RaceFinishedBroadcast,
  RaceRoom,
  RaceStateBroadcast,
  ServerToClientEvents,
  VehicleControlInput,
} from '@street-racing/shared-types';

export type SocketConnectionStatus = 'disconnected' | 'connecting' | 'connected';

export interface MultiplayerListenerCallbacks {
  onStatusChange: (status: SocketConnectionStatus) => void;
  onRoomUpdated: (room: RaceRoom | null) => void;
  onCountdown: (seconds: number, trackId: string) => void;
  onRaceStarted: (roomId: string, trackId: string) => void;
  onRaceState: (state: RaceStateBroadcast) => void;
  onRaceFinished: (result: RaceFinishedBroadcast) => void;
  onError: (msg: string) => void;
}

export class MultiplayerClient {
  private socket: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;
  private callbacks: MultiplayerListenerCallbacks;
  private lastInputEmitMs = 0;

  constructor(callbacks: MultiplayerListenerCallbacks) {
    this.callbacks = callbacks;
  }

  public connectAndAuthenticate(authPayload: {
    idToken?: string;
    guestUid?: string;
    username: string;
  }): Promise<boolean> {
    return new Promise((resolve) => {
      if (this.socket?.connected) {
        this.socket.emit('player:authenticate', authPayload, (ack) => {
          resolve(Boolean(ack?.ok));
        });
        return;
      }

      this.callbacks.onStatusChange('connecting');
      const socketUrl = (import.meta.env.VITE_SOCKET_URL as string) || '';
      this.socket = io(socketUrl || undefined, {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 8,
        reconnectionDelay: 1000,
      });

      this.socket.on('connect', () => {
        this.callbacks.onStatusChange('connected');
        this.socket?.emit('player:authenticate', authPayload, (ack) => {
          resolve(Boolean(ack?.ok));
        });
      });

      this.socket.on('disconnect', () => {
        this.callbacks.onStatusChange('disconnected');
      });

      this.socket.on('connect_error', () => {
        this.callbacks.onStatusChange('disconnected');
        resolve(false);
      });

      this.socket.on('matchmaking:found', ({ room }) => {
        this.callbacks.onRoomUpdated(room);
      });

      this.socket.on('room:updated', ({ room }) => {
        this.callbacks.onRoomUpdated(room);
      });

      this.socket.on('room:ready', ({ room }) => {
        this.callbacks.onRoomUpdated(room);
      });

      this.socket.on('race:countdown', ({ seconds, trackId }) => {
        this.callbacks.onCountdown(seconds, trackId);
      });

      this.socket.on('race:started', ({ roomId, trackId }) => {
        this.callbacks.onRaceStarted(roomId, trackId);
      });

      this.socket.on('race:state', (state) => {
        this.callbacks.onRaceState(state);
      });

      this.socket.on('race:finished', (res) => {
        this.callbacks.onRaceFinished(res);
      });

      this.socket.on('room:error', (err) => {
        this.callbacks.onError(err.message);
      });
    });
  }

  public joinMatchmaking(trackId: string, vehicleId: string, paintColor: string): void {
    this.socket?.emit('matchmaking:join', { trackId, vehicleId, paintColor });
  }

  public leaveMatchmaking(): void {
    this.socket?.emit('matchmaking:leave');
  }

  public createRoom(params: {
    trackId: string;
    vehicleId: string;
    paintColor: string;
    isPrivate: boolean;
  }): Promise<{ ok: boolean; room?: RaceRoom; error?: string }> {
    return new Promise((resolve) => {
      if (!this.socket?.connected) {
        resolve({ ok: false, error: 'Not connected to multiplayer server' });
        return;
      }
      this.socket.emit('room:create', params, (res) => resolve(res));
    });
  }

  public joinRoom(params: {
    roomCode: string;
    vehicleId: string;
    paintColor: string;
  }): Promise<{ ok: boolean; room?: RaceRoom; error?: string }> {
    return new Promise((resolve) => {
      if (!this.socket?.connected) {
        resolve({ ok: false, error: 'Not connected to multiplayer server' });
        return;
      }
      this.socket.emit('room:join', params, (res) => resolve(res));
    });
  }

  public leaveRoom(): void {
    this.socket?.emit('room:leave');
    this.callbacks.onRoomUpdated(null);
  }

  public setReady(ready: boolean): void {
    this.socket?.emit('room:ready', { ready });
  }

  public startRoomRace(): void {
    this.socket?.emit('room:start');
  }

  public sendVehicleInput(input: VehicleControlInput): void {
    const now = performance.now();
    if (now - this.lastInputEmitMs < 32) return; // ~30Hz network send rate
    this.lastInputEmitMs = now;
    this.socket?.emit('vehicle:input', input);
  }

  public disconnect(): void {
    this.socket?.disconnect();
    this.socket = null;
    this.callbacks.onStatusChange('disconnected');
  }
}
