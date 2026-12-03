import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  DEFAULT_PAINT,
  DEFAULT_UPGRADES,
  VEHICLE_CATALOG,
} from '@street-racing/game-config';
import type {
  DailyRewardState,
  LeaderboardEntry,
  OwnedVehicleRecord,
  RaceResultEntry,
  UserProfile,
} from '@street-racing/shared-types';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Mandatory startup connection probe
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export async function signInWithGooglePopup(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signInWithEmailPassword(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function signUpWithEmailPassword(
  email: string,
  password: string,
  username: string,
): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(cred.user, { displayName: username });
  return cred.user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function loadOrCreatePlayerProfile(user: User): Promise<{
  profile: UserProfile;
  garage: OwnedVehicleRecord[];
  dailyReward: DailyRewardState | null;
}> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const nowIso = new Date().toISOString();

  let profile: UserProfile | null = null;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      profile = {
        uid: user.uid,
        username: String(data.username || 'Racer'),
        displayName: String(data.displayName || user.displayName || 'Racer'),
        photoURL: String(data.photoURL || user.photoURL || ''),
        email: String(data.email || user.email || ''),
        level: Number(data.level || 1),
        xp: Number(data.xp || 0),
        coins: Number(data.coins || 0),
        totalRaces: Number(data.totalRaces || 0),
        totalWins: Number(data.totalWins || 0),
        bestLapByTrack: (data.bestLapByTrack as Record<string, number>) ?? {},
        completedCareerIds: (data.completedCareerIds as string[]) ?? [],
        vipPass: Boolean(data.vipPass),
        seasonPass: Boolean(data.seasonPass),
        claimedMissionIds: (data.claimedMissionIds as string[]) ?? [],
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  if (!profile) {
    const cleanName =
      (user.displayName || user.email?.split('@')[0] || 'Racer')
        .replace(/[^a-zA-Z0-9_\- ]/g, '')
        .slice(0, 20) || 'Racer';

    const starterProfilePayload = {
      uid: user.uid,
      username: cleanName,
      displayName: (user.displayName || cleanName).slice(0, 60),
      photoURL: (user.photoURL || '').slice(0, 500),
      email: (user.email || '').slice(0, 150),
      level: 1,
      xp: 0,
      coins: 0,
      totalRaces: 0,
      totalWins: 0,
      bestLapByTrack: {},
      completedCareerIds: [],
      vipPass: false,
      seasonPass: false,
      claimedMissionIds: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(userRef, starterProfilePayload);
      profile = {
        ...starterProfilePayload,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, userPath);
    }
  }

  // Load owned vehicles
  const vehiclesPath = `users/${user.uid}/vehicles`;
  let garage: OwnedVehicleRecord[] = [];
  try {
    const vSnap = await getDocs(collection(db, 'users', user.uid, 'vehicles'));
    garage = vSnap.docs.map((d) => {
      const data = d.data();
      const rawUpgrades = (data.upgrades as Partial<OwnedVehicleRecord['upgrades']>) ?? {};
      const rawPaint = (data.paint as Partial<OwnedVehicleRecord['paint']>) ?? {};
      return {
        vehicleId: String(data.vehicleId),
        owned: Boolean(data.owned),
        selected: Boolean(data.selected),
        upgrades: {
          ...DEFAULT_UPGRADES,
          ...rawUpgrades,
          turboLevel: Number(rawUpgrades.turboLevel ?? 0),
        },
        paint: {
          ...DEFAULT_PAINT,
          ...rawPaint,
        },
        acquiredAt: nowIso,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, vehiclesPath);
  }

  if (garage.length === 0) {
    const starterVehicle: OwnedVehicleRecord = {
      vehicleId: 'sr_apex_gt',
      owned: true,
      selected: true,
      upgrades: { ...DEFAULT_UPGRADES },
      paint: { ...DEFAULT_PAINT, bodyColor: VEHICLE_CATALOG[0].defaultColor },
      acquiredAt: nowIso,
    };
    const starterPath = `users/${user.uid}/vehicles/sr_apex_gt`;
    try {
      await setDoc(doc(db, 'users', user.uid, 'vehicles', 'sr_apex_gt'), {
        vehicleId: starterVehicle.vehicleId,
        owned: true,
        selected: true,
        upgrades: starterVehicle.upgrades,
        paint: starterVehicle.paint,
        acquiredAt: serverTimestamp(),
      });
      garage = [starterVehicle];
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, starterPath);
    }
  }

  // Load daily reward state
  let dailyReward: DailyRewardState | null = null;
  const dailyPath = `dailyRewards/${user.uid}`;
  try {
    const dSnap = await getDoc(doc(db, 'dailyRewards', user.uid));
    if (dSnap.exists()) {
      const d = dSnap.data();
      dailyReward = {
        uid: user.uid,
        lastClaimDate: String(d.lastClaimDate || ''),
        currentStreak: Number(d.currentStreak || 1),
        updatedAt: nowIso,
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, dailyPath);
  }

  return { profile, garage, dailyReward };
}

export async function updatePlayerProfileFirestore(
  uid: string,
  updates: { username: string; displayName: string },
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      username: updates.username.slice(0, 24),
      displayName: updates.displayName.slice(0, 64),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveVehicleInFirestore(
  uid: string,
  vehicle: OwnedVehicleRecord,
  isNewPurchase: boolean,
): Promise<void> {
  const path = `users/${uid}/vehicles/${vehicle.vehicleId}`;
  const ref = doc(db, 'users', uid, 'vehicles', vehicle.vehicleId);
  const sanitizedPaint: VehiclePaintConfig = {
    ...vehicle.paint,
    ...(vehicle.paint.weatherWear !== undefined
      ? { weatherWear: Math.max(0, Math.min(100, Math.round(vehicle.paint.weatherWear))) }
      : {}),
  };
  try {
    if (isNewPurchase) {
      await setDoc(ref, {
        vehicleId: vehicle.vehicleId,
        owned: true,
        selected: vehicle.selected,
        upgrades: vehicle.upgrades,
        paint: sanitizedPaint,
        acquiredAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        selected: vehicle.selected,
        upgrades: vehicle.upgrades,
        paint: sanitizedPaint,
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      isNewPurchase ? OperationType.CREATE : OperationType.UPDATE,
      path,
    );
  }
}

export async function sellVehicleInFirestore(
  uid: string,
  vehicleId: string,
): Promise<void> {
  const path = `users/${uid}/vehicles/${vehicleId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'vehicles', vehicleId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncBoundedProgressionFirestore(
  uid: string,
  profile: UserProfile,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      xp: Math.max(0, Math.round(profile.xp)),
      level: Math.max(1, Math.round(profile.level)),
      coins: Math.max(0, Math.round(profile.coins)),
      totalRaces: Math.max(0, Math.round(profile.totalRaces)),
      totalWins: Math.max(0, Math.round(profile.totalWins)),
      bestLapByTrack: profile.bestLapByTrack ?? {},
      completedCareerIds: (profile.completedCareerIds ?? []).slice(0, 50),
      vipPass: Boolean(profile.vipPass),
      seasonPass: Boolean(profile.seasonPass),
      claimedMissionIds: (profile.claimedMissionIds ?? []).slice(0, 50),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function recordRaceResultFirestore(params: {
  raceId: string;
  roomId: string;
  uid: string;
  username: string;
  vehicleId: string;
  trackId: string;
  mode: string;
  playerCount: number;
  position: number;
  finishTimeMs: number;
  bestLapMs: number;
  checkpoints: number;
  xpAwarded: number;
  coinsAwarded: number;
  updatedProfile: UserProfile;
}): Promise<void> {
  const racePath = `races/${params.raceId}`;
  const resultPath = `races/${params.raceId}/results/${params.uid}`;
  const lbPath = `leaderboards/season_1/players/${params.uid}`;

  try {
    await setDoc(doc(db, 'races', params.raceId), {
      raceId: params.raceId,
      roomId: params.roomId,
      trackId: params.trackId,
      mode: params.mode,
      playerCount: Math.max(1, Math.min(8, params.playerCount)),
      status: 'finished',
      startedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, racePath);
  }

  try {
    await setDoc(doc(db, 'races', params.raceId, 'results', params.uid), {
      raceId: params.raceId,
      uid: params.uid,
      username: params.username.slice(0, 24),
      vehicleId: params.vehicleId,
      trackId: params.trackId,
      mode: params.mode,
      position: params.position,
      finishTimeMs: Math.max(1000, Math.round(params.finishTimeMs)),
      bestLapMs: Math.max(0, Math.round(params.bestLapMs)),
      checkpoints: Math.max(0, Math.round(params.checkpoints)),
      xpAwarded: Math.min(5000, Math.max(0, Math.round(params.xpAwarded))),
      coinsAwarded: Math.min(6000, Math.max(0, Math.round(params.coinsAwarded))),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, resultPath);
  }

  try {
    const rating =
      1000 +
      params.updatedProfile.totalWins * 35 +
      params.updatedProfile.totalRaces * 5;
    await setDoc(doc(db, 'leaderboards', 'season_1', 'players', params.uid), {
      uid: params.uid,
      username: params.username.slice(0, 24),
      rating,
      wins: params.updatedProfile.totalWins,
      bestLapMs: Math.max(0, Math.round(params.bestLapMs)),
      vehicleId: params.vehicleId,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, lbPath);
  }

  await syncBoundedProgressionFirestore(params.uid, params.updatedProfile);
}

export async function recordRewardClaimFirestore(params: {
  uid: string;
  claimId: string;
  rewardType: string;
  amountCoins: number;
  nonce?: string;
  source: string;
  updatedProfile: UserProfile;
}): Promise<void> {
  const claimPath = `rewardClaims/${params.claimId}`;
  const txId = `tx_${params.claimId}`;
  const txPath = `transactions/${txId}`;

  try {
    await runTransaction(db, async (tx) => {
      const claimRef = doc(db, 'rewardClaims', params.claimId);
      const snap = await tx.get(claimRef);
      if (snap.exists()) {
        throw new Error('Reward already claimed');
      }
      tx.set(claimRef, {
        claimId: params.claimId,
        uid: params.uid,
        rewardType: params.rewardType,
        amountCoins: params.amountCoins,
        amountXp: 0,
        status: 'claimed',
        nonce: params.nonce ?? '',
        createdAt: serverTimestamp(),
      });
      tx.set(doc(db, 'transactions', txId), {
        transactionId: txId,
        uid: params.uid,
        type: 'credit',
        amount: params.amountCoins,
        source: params.source,
        referenceId: params.claimId,
        createdAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${claimPath} / ${txPath}`);
  }

  await syncBoundedProgressionFirestore(params.uid, params.updatedProfile);
}

export async function updateDailyRewardFirestore(
  uid: string,
  lastClaimDate: string,
  currentStreak: number,
): Promise<void> {
  const path = `dailyRewards/${uid}`;
  try {
    await setDoc(doc(db, 'dailyRewards', uid), {
      uid,
      lastClaimDate,
      currentStreak,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchLeaderboardFirestore(maxEntries = 20): Promise<LeaderboardEntry[]> {
  const path = 'leaderboards/season_1/players';
  try {
    const q = query(
      collection(db, 'leaderboards', 'season_1', 'players'),
      orderBy('rating', 'desc'),
      limit(maxEntries),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid),
        username: String(data.username),
        rating: Number(data.rating || 1000),
        wins: Number(data.wins || 0),
        bestLapMs: Number(data.bestLapMs || 0),
        vehicleId: String(data.vehicleId || 'sr_apex_gt'),
        updatedAt: new Date().toISOString(),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchRaceHistoryFirestore(
  uid: string,
  maxEntries = 15,
): Promise<RaceResultEntry[]> {
  const path = `races/*/results/${uid}`;
  try {
    const q = query(
      collectionGroup(db, 'results'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(maxEntries),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        raceId: String(data.raceId || d.ref.parent.parent?.id || ''),
        uid: String(data.uid),
        username: String(data.username),
        vehicleId: String(data.vehicleId),
        trackId: String(data.trackId),
        mode: (data.mode as RaceResultEntry['mode']) ?? 'quick_race',
        position: Number(data.position || 1),
        finishTimeMs: Number(data.finishTimeMs || 0),
        bestLapMs: Number(data.bestLapMs || 0),
        checkpoints: Number(data.checkpoints || 0),
        xpAwarded: Number(data.xpAwarded || 0),
        coinsAwarded: Number(data.coinsAwarded || 0),
        createdAt: new Date().toISOString(),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}
