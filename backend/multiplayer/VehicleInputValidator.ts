import type { VehicleControlInput } from '@street-racing/shared-types';
import { clamp } from '@street-racing/physics';

interface PlayerInputWindow {
  lastSequence: number;
  windowStartMs: number;
  countInWindow: number;
}

export class VehicleInputValidator {
  private windows = new Map<string, PlayerInputWindow>();

  public validate(
    uid: string,
    raw: unknown,
  ): { ok: true; input: VehicleControlInput } | { ok: false; reason: string } {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, reason: 'MALFORMED_INPUT' };
    }
    const payload = raw as Record<string, unknown>;
    const sequence = Number(payload.sequence);
    if (!Number.isInteger(sequence) || sequence <= 0) {
      return { ok: false, reason: 'INVALID_SEQUENCE' };
    }

    const now = Date.now();
    let win = this.windows.get(uid);
    if (!win) {
      win = { lastSequence: 0, windowStartMs: now, countInWindow: 0 };
      this.windows.set(uid, win);
    }

    // Reject stale or replayed inputs
    if (sequence <= win.lastSequence) {
      return { ok: false, reason: 'STALE_OR_REPLAYED_SEQUENCE' };
    }

    // Rate-limit: max 90 input packets per second
    if (now - win.windowStartMs > 1000) {
      win.windowStartMs = now;
      win.countInWindow = 0;
    }
    win.countInWindow += 1;
    if (win.countInWindow > 95) {
      return { ok: false, reason: 'INPUT_RATE_EXCEEDED' };
    }

    win.lastSequence = sequence;

    const throttle = clamp(Number(payload.throttle) || 0, 0, 1);
    const brake = clamp(Number(payload.brake) || 0, 0, 1);
    const steering = clamp(Number(payload.steering) || 0, -1, 1);

    return {
      ok: true,
      input: {
        sequence,
        throttle,
        brake,
        steering,
        handbrake: Boolean(payload.handbrake),
        nitro: Boolean(payload.nitro),
        timestampMs: now,
      },
    };
  }

  public clearPlayer(uid: string): void {
    this.windows.delete(uid);
  }
}
