import type { Socket } from 'socket.io';
import { verifyFirebaseIdToken, type VerifiedCaller } from '../shared/firebaseAdmin';

export interface AuthenticatedSocketData {
  caller?: VerifiedCaller;
  roomId?: string;
}

export async function authenticateSocketPlayer(
  socket: Socket,
  payload: { idToken?: string; guestUid?: string; username?: string },
): Promise<{ ok: true; caller: VerifiedCaller } | { ok: false; error: string }> {
  if (payload.idToken) {
    const verified = await verifyFirebaseIdToken(payload.idToken);
    if (!verified) {
      return { ok: false, error: 'INVALID_FIREBASE_TOKEN' };
    }
    const cleanName = (payload.username || verified.name || 'Racer')
      .replace(/[^a-zA-Z0-9_\- ]/g, '')
      .slice(0, 20) || 'Racer';
    const caller: VerifiedCaller = { ...verified, name: cleanName };
    (socket.data as AuthenticatedSocketData).caller = caller;
    return { ok: true, caller };
  }

  // Explicit guest mode or test client with valid guestUid
  if (payload.guestUid && /^guest_[a-zA-Z0-9_-]{4,64}$/.test(payload.guestUid)) {
    const cleanName = (payload.username || 'GuestRacer')
      .replace(/[^a-zA-Z0-9_\- ]/g, '')
      .slice(0, 20) || 'GuestRacer';
    const caller: VerifiedCaller = {
      uid: payload.guestUid,
      email: '',
      emailVerified: false,
      name: cleanName,
      isGuest: true,
    };
    (socket.data as AuthenticatedSocketData).caller = caller;
    return { ok: true, caller };
  }

  return { ok: false, error: 'AUTH_REQUIRED' };
}
