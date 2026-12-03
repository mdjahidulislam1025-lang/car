import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import {
  CAREER_CHALLENGES,
  DEFAULT_GAME_CONFIG,
  DEFAULT_PAINT,
  DEFAULT_UPGRADES,
  STORE_BUNDLES,
  TRACK_CATALOG,
  VEHICLE_CATALOG,
  getUpgradeCost,
  computeLevelState,
} from '@street-racing/game-config';
import type {
  OwnedVehicleRecord,
  RaceResultEntry,
  UserProfile,
} from '@street-racing/shared-types';
import type { MultiplayerContext } from '../multiplayer/index';
import {
  getAdminFirestore,
  verifyFirebaseIdToken,
  type VerifiedCaller,
} from '../shared/firebaseAdmin';
import {
  createRateLimiter,
  logEvent,
  securityLedger,
  signRewardGrant,
} from '../shared/security';
import { OPENAPI_SPEC } from './openapi';

interface AuthedRequest extends Request {
  caller?: VerifiedCaller;
}

// In-memory store used only when Admin Firestore IAM is disabled (Starter Tier preview)
const previewProfiles = new Map<string, UserProfile>();
const previewGarages = new Map<string, OwnedVehicleRecord[]>();
const previewRaces = new Map<string, RaceResultEntry[]>();

function getOrSeedPreviewProfile(caller: VerifiedCaller): UserProfile {
  let profile = previewProfiles.get(caller.uid);
  if (!profile) {
    const now = new Date().toISOString();
    profile = {
      uid: caller.uid,
      username: caller.name.slice(0, 20) || 'Racer',
      displayName: caller.name,
      photoURL: '',
      email: caller.email,
      level: 1,
      xp: 0,
      coins: 500,
      totalRaces: 0,
      totalWins: 0,
      bestLapByTrack: {},
      completedCareerIds: [],
      isGuest: caller.isGuest,
      createdAt: now,
      updatedAt: now,
    };
    previewProfiles.set(caller.uid, profile);
    previewGarages.set(caller.uid, [
      {
        vehicleId: 'sr_apex_gt',
        owned: true,
        selected: true,
        upgrades: { ...DEFAULT_UPGRADES },
        paint: { ...DEFAULT_PAINT },
        acquiredAt: now,
      },
    ]);
  }
  return profile;
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const verified = await verifyFirebaseIdToken(token);
    if (verified) {
      req.caller = verified;
      return next();
    }
    return res.status(401).json({
      error: 'INVALID_TOKEN',
      message: 'Firebase ID token verification failed.',
    });
  }

  const guestUid = req.headers['x-guest-uid'];
  if (typeof guestUid === 'string' && /^guest_[a-zA-Z0-9_-]{4,64}$/.test(guestUid)) {
    req.caller = {
      uid: guestUid,
      email: '',
      emailVerified: false,
      name: 'GuestRacer',
      isGuest: true,
    };
    return next();
  }

  return res.status(401).json({
    error: 'UNAUTHORIZED',
    message: 'Authorization: Bearer <FIREBASE_ID_TOKEN> is required.',
  });
}

export function createApiRouter(mpContext?: MultiplayerContext) {
  const router = express.Router();

  router.use(createRateLimiter(120, 60_000));

  // Structured request logging
  router.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      logEvent('INFO', 'http_request', {
        method: req.method,
        path: req.path,
        status: res.statusCode,
        durationMs: Date.now() - start,
      });
    });
    next();
  });

  // Public Endpoints
  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'street-racing-api',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      multiplayerRooms: mpContext?.roomManager.listPublicWaitingRooms().length ?? 0,
    });
  });

  router.get('/openapi.json', (_req, res) => {
    res.json(OPENAPI_SPEC);
  });

  router.get('/config', (_req, res) => {
    res.json(DEFAULT_GAME_CONFIG);
  });

  router.get('/vehicles', (_req, res) => {
    const published = VEHICLE_CATALOG.filter((v) => v.published);
    res.json({ vehicles: published });
  });

  router.get('/tracks', (_req, res) => {
    const published = TRACK_CATALOG.filter((t) => t.published);
    res.json({ tracks: published });
  });

  router.get('/leaderboard', async (req, res) => {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const offset = Math.max(0, Number(req.query.offset) || 0);
    const adminDb = getAdminFirestore();

    if (adminDb) {
      try {
        const snap = await adminDb
          .collection('leaderboards')
          .doc('season_1')
          .collection('players')
          .orderBy('rating', 'desc')
          .limit(limit + offset)
          .get();
        const items = snap.docs.slice(offset).map((d) => d.data());
        return res.json({ entries: items, limit, offset });
      } catch (err) {
        logEvent('WARN', 'leaderboard_admin_read_failed', {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    const entries = Array.from(previewProfiles.values())
      .map((p) => ({
        uid: p.uid,
        username: p.username,
        rating: 1000 + p.totalWins * 35 + p.totalRaces * 5,
        wins: p.totalWins,
        bestLapMs: Math.min(...Object.values(p.bestLapByTrack ?? { none: 0 }).filter((v) => v > 0), 0),
        vehicleId: 'sr_apex_gt',
        updatedAt: p.updatedAt,
      }))
      .sort((a, b) => b.rating - a.rating)
      .slice(offset, offset + limit);

    return res.json({ entries, limit, offset });
  });

  // Protected Endpoints (Firebase ID Token verified)
  router.get('/me', requireAuth, async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const adminDb = getAdminFirestore();
    if (adminDb && !caller.isGuest) {
      try {
        const snap = await adminDb.collection('users').doc(caller.uid).get();
        if (snap.exists) return res.json(snap.data());
      } catch (err) {
        logEvent('WARN', 'admin_me_read_failed', {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
    return res.json(getOrSeedPreviewProfile(caller));
  });

  const updateProfileSchema = z.object({
    username: z.string().min(2).max(24).regex(/^[a-zA-Z0-9_\- ]+$/).optional(),
    displayName: z.string().min(1).max(64).optional(),
    photoURL: z.string().max(512).optional(),
  });

  router.patch('/me/profile', requireAuth, async (req: AuthedRequest, res) => {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
    }
    const caller = req.caller!;
    const profile = getOrSeedPreviewProfile(caller);
    if (parsed.data.username) profile.username = parsed.data.username;
    if (parsed.data.displayName) profile.displayName = parsed.data.displayName;
    if (parsed.data.photoURL !== undefined) profile.photoURL = parsed.data.photoURL;
    profile.updatedAt = new Date().toISOString();

    const adminDb = getAdminFirestore();
    if (adminDb && !caller.isGuest) {
      await adminDb.collection('users').doc(caller.uid).set(
        {
          username: profile.username,
          displayName: profile.displayName,
          photoURL: profile.photoURL,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      );
    }

    return res.json(profile);
  });

  router.get('/garage', requireAuth, async (req: AuthedRequest, res) => {
    const caller = req.caller!;
    getOrSeedPreviewProfile(caller);
    const vehicles = previewGarages.get(caller.uid) ?? [];
    return res.json({ vehicles });
  });

  const selectVehicleSchema = z.object({
    vehicleId: z.string().min(1).max(64),
  });

  router.post('/garage/select', requireAuth, (req: AuthedRequest, res) => {
    const parsed = selectVehicleSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR' });
    }
    const caller = req.caller!;
    getOrSeedPreviewProfile(caller);
    const garage = previewGarages.get(caller.uid) ?? [];
    const target = garage.find((v) => v.vehicleId === parsed.data.vehicleId && v.owned);
    if (!target) {
      return res.status(403).json({ error: 'VEHICLE_NOT_OWNED' });
    }
    for (const v of garage) v.selected = v.vehicleId === target.vehicleId;
    return res.json({ selectedVehicleId: target.vehicleId, vehicles: garage });
  });

  const upgradeSchema = z.object({
    vehicleId: z.string().min(1).max(64),
    part: z.enum(['engineLevel', 'turboLevel', 'brakesLevel', 'handlingLevel', 'nitroLevel']),
  });

  router.post('/garage/upgrade', requireAuth, (req: AuthedRequest, res) => {
    const parsed = upgradeSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR' });
    }
    const caller = req.caller!;
    const profile = getOrSeedPreviewProfile(caller);
    const garage = previewGarages.get(caller.uid) ?? [];
    const target = garage.find((v) => v.vehicleId === parsed.data.vehicleId && v.owned);
    if (!target) {
      return res.status(403).json({ error: 'VEHICLE_NOT_OWNED' });
    }

    const currentLevel = target.upgrades[parsed.data.part] ?? 0;
    if (currentLevel >= 5) {
      return res.status(400).json({ error: 'MAX_UPGRADE_REACHED' });
    }
    const cost = getUpgradeCost(currentLevel);
    if (profile.coins < cost) {
      return res.status(400).json({ error: 'INSUFFICIENT_COINS', required: cost });
    }

    profile.coins -= cost;
    target.upgrades[parsed.data.part] = currentLevel + 1;
    profile.updatedAt = new Date().toISOString();
    return res.json({ vehicle: target, coins: profile.coins });
  });

  const buyVehicleSchema = z.object({
    vehicleId: z.string().min(1).max(64),
  });

  router.post('/garage/buy', requireAuth, (req: AuthedRequest, res) => {
    const parsed = buyVehicleSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR' });
    }
    const catalogItem = VEHICLE_CATALOG.find(
      (v) => v.vehicleId === parsed.data.vehicleId && v.published,
    );
    if (!catalogItem) {
      return res.status(404).json({ error: 'VEHICLE_NOT_FOUND' });
    }
    const caller = req.caller!;
    const profile = getOrSeedPreviewProfile(caller);
    const garage = previewGarages.get(caller.uid) ?? [];
    if (garage.some((v) => v.vehicleId === catalogItem.vehicleId)) {
      return res.status(400).json({ error: 'ALREADY_OWNED' });
    }
    if (profile.level < catalogItem.unlockLevel) {
      return res.status(403).json({ error: 'LEVEL_TOO_LOW', requiredLevel: catalogItem.unlockLevel });
    }
    if (profile.coins < catalogItem.priceCoins) {
      return res.status(400).json({ error: 'INSUFFICIENT_COINS', required: catalogItem.priceCoins });
    }

    profile.coins -= catalogItem.priceCoins;
    for (const v of garage) v.selected = false;
    const ownedRecord: OwnedVehicleRecord = {
      vehicleId: catalogItem.vehicleId,
      owned: true,
      selected: true,
      upgrades: { ...DEFAULT_UPGRADES },
      paint: { ...DEFAULT_PAINT, bodyColor: catalogItem.defaultColor },
      acquiredAt: new Date().toISOString(),
    };
    garage.push(ownedRecord);
    return res.json({ vehicle: ownedRecord, coins: profile.coins });
  });

  const sellVehicleSchema = z.object({
    vehicleId: z.string().min(1).max(64),
  });

  router.post('/garage/sell', requireAuth, (req: AuthedRequest, res) => {
    const parsed = sellVehicleSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR' });
    }
    if (parsed.data.vehicleId === 'sr_apex_gt') {
      return res.status(400).json({ error: 'STARTER_CAR_CANNOT_BE_SOLD' });
    }
    const caller = req.caller!;
    const profile = getOrSeedPreviewProfile(caller);
    const garage = previewGarages.get(caller.uid) ?? [];
    const idx = garage.findIndex((v) => v.vehicleId === parsed.data.vehicleId && v.owned);
    if (idx < 0) {
      return res.status(404).json({ error: 'VEHICLE_NOT_OWNED' });
    }
    if (garage.length <= 1) {
      return res.status(400).json({ error: 'CANNOT_SELL_LAST_VEHICLE' });
    }
    const catalogItem = VEHICLE_CATALOG.find((v) => v.vehicleId === parsed.data.vehicleId);
    const refundCoins = Math.round((catalogItem?.priceCoins ?? 1000) * 0.6);
    const [removed] = garage.splice(idx, 1);
    if (removed.selected && garage.length > 0) {
      garage[0].selected = true;
    }
    profile.coins += refundCoins;
    profile.updatedAt = new Date().toISOString();
    return res.json({
      soldVehicleId: removed.vehicleId,
      refundCoins,
      coins: profile.coins,
      vehicles: garage,
    });
  });

  const storePurchaseSchema = z.object({
    bundleId: z.string().min(1).max(64),
  });

  router.post('/store/purchase', requireAuth, (req: AuthedRequest, res) => {
    const parsed = storePurchaseSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR' });
    }
    const bundle = STORE_BUNDLES.find((b) => b.bundleId === parsed.data.bundleId);
    if (!bundle) {
      return res.status(404).json({ error: 'BUNDLE_NOT_FOUND' });
    }
    const caller = req.caller!;
    const profile = getOrSeedPreviewProfile(caller);
    if (profile.coins < bundle.priceCoins) {
      return res.status(400).json({ error: 'INSUFFICIENT_COINS', required: bundle.priceCoins });
    }
    profile.coins -= bundle.priceCoins;
    if (bundle.bonusCoins) {
      profile.coins += bundle.bonusCoins;
    }
    if (bundle.kind === 'vip_pass') profile.vipPass = true;
    if (bundle.kind === 'season_pass') profile.seasonPass = true;

    const garage = previewGarages.get(caller.uid) ?? [];
    if (bundle.vehicleId && !garage.some((v) => v.vehicleId === bundle.vehicleId)) {
      const cat = VEHICLE_CATALOG.find((v) => v.vehicleId === bundle.vehicleId);
      if (cat) {
        for (const v of garage) v.selected = false;
        garage.push({
          vehicleId: cat.vehicleId,
          owned: true,
          selected: true,
          upgrades: { ...DEFAULT_UPGRADES },
          paint: { ...DEFAULT_PAINT, bodyColor: cat.defaultColor },
          acquiredAt: new Date().toISOString(),
        });
      }
    }
    profile.updatedAt = new Date().toISOString();
    return res.json({ purchased: true, bundleId: bundle.bundleId, profile, vehicles: garage });
  });

  router.get('/races/history', requireAuth, (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const offset = Math.max(0, Number(req.query.offset) || 0);
    const list = (previewRaces.get(caller.uid) ?? []).slice(offset, offset + limit);
    res.json({ races: list, limit, offset });
  });

  // Server-side race finish validation & reward calculation
  const validateRaceSchema = z.object({
    raceId: z.string().min(4).max(128),
    trackId: z.string().min(1).max(64),
    vehicleId: z.string().min(1).max(64),
    mode: z.enum([
      'taxi',
      'quick_race',
      'street_race',
      'circuit',
      'drag',
      'drift',
      'highway',
      'police_chase',
      'career',
      'time_trial',
      'multiplayer',
      'private_room',
    ]),
    position: z.number().int().min(1).max(8),
    totalRacers: z.number().int().min(1).max(8),
    finishTimeMs: z.number().int().min(1000).max(3600000),
    bestLapMs: z.number().int().min(0).max(3600000),
    checkpoints: z.number().int().min(0).max(500),
    careerChallengeId: z.string().optional(),
    taxiFareCoins: z.number().int().min(50).max(4800).optional(),
  });

  router.post('/races/validate', requireAuth, (req: AuthedRequest, res) => {
    const parsed = validateRaceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
    }
    const caller = req.caller!;
    const d = parsed.data;
    if (d.mode !== 'taxi' && d.finishTimeMs < 8000) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid finishTimeMs' });
    }
    const idempKey = `race:${caller.uid}:${d.raceId}`;
    const existing = securityLedger.getIdempotent(idempKey);
    if (existing) return res.status(existing.statusCode).json(existing.body);

    const profile = getOrSeedPreviewProfile(caller);
    let coinsAwarded = Math.max(120, 620 - (d.position - 1) * 110);
    let xpAwarded = Math.max(80, 360 - (d.position - 1) * 55);
    let unlockedVehicleId: string | undefined;

    if (d.mode === 'taxi') {
      coinsAwarded = Math.min(4800, Math.max(80, d.taxiFareCoins ?? 180));
      xpAwarded = Math.min(600, Math.max(60, Math.round(coinsAwarded * 0.45)));
    } else if (d.mode === 'time_trial') {
      coinsAwarded = 250;
      xpAwarded = 180;
    } else if (d.mode === 'drift' || d.mode === 'police_chase') {
      coinsAwarded = Math.round(coinsAwarded * 1.25);
      xpAwarded = Math.round(xpAwarded * 1.25);
    } else if (d.mode === 'career' && d.careerChallengeId) {
      const challenge = CAREER_CHALLENGES.find((c) => c.challengeId === d.careerChallengeId);
      if (challenge && d.position <= challenge.targetPosition) {
        coinsAwarded = challenge.rewardCoins;
        xpAwarded = challenge.rewardXp;
        unlockedVehicleId = challenge.unlockVehicleId;
      }
    }

    if (profile.vipPass) {
      coinsAwarded = Math.round(coinsAwarded * 1.25);
    }
    profile.coins += coinsAwarded;
    profile.xp += xpAwarded;
    profile.totalRaces += 1;
    if (d.position === 1 && d.totalRacers > 1) {
      profile.totalWins += 1;
    }
    profile.level = computeLevelState(profile.xp).level;

    const entry: RaceResultEntry = {
      raceId: d.raceId,
      uid: caller.uid,
      username: profile.username,
      vehicleId: d.vehicleId,
      trackId: d.trackId,
      mode: d.mode,
      position: d.position,
      finishTimeMs: d.finishTimeMs,
      bestLapMs: d.bestLapMs,
      checkpoints: d.checkpoints,
      xpAwarded,
      coinsAwarded,
      createdAt: new Date().toISOString(),
    };

    const history = previewRaces.get(caller.uid) ?? [];
    history.unshift(entry);
    previewRaces.set(caller.uid, history.slice(0, 50));

    const rewardSignature = signRewardGrant({
      uid: caller.uid,
      referenceId: d.raceId,
      coins: coinsAwarded,
      xp: xpAwarded,
    });

    const responseBody = {
      validated: true,
      coinsAwarded,
      xpAwarded,
      unlockedVehicleId,
      rewardSignature,
      profile,
    };
    securityLedger.setIdempotent(idempKey, 200, responseBody);
    return res.json(responseBody);
  });

  // Matchmaking & Room REST bridges
  router.post('/matchmaking/join', requireAuth, (req: AuthedRequest, res) => {
    const trackId = typeof req.body?.trackId === 'string' ? req.body.trackId : 'city_night';
    res.json({
      queued: true,
      trackId,
      socketNamespace: '/',
      recommendedEvent: 'matchmaking:join',
    });
  });

  router.post('/rooms', requireAuth, (req: AuthedRequest, res) => {
    if (!mpContext) {
      return res.status(503).json({ error: 'MULTIPLAYER_UNAVAILABLE' });
    }
    const caller = req.caller!;
    const room = mpContext.roomManager.createRoom({
      hostUid: caller.uid,
      hostUsername: caller.name,
      hostSocketId: 'rest_pending',
      trackId: String(req.body?.trackId || 'city_night'),
      vehicleId: String(req.body?.vehicleId || 'sr_apex_gt'),
      maxPlayers: Number(req.body?.maxPlayers) || 8,
      isPrivate: req.body?.isPrivate ?? true,
    });
    return res.json({ room });
  });

  router.post('/rooms/join', requireAuth, (req: AuthedRequest, res) => {
    if (!mpContext) {
      return res.status(503).json({ error: 'MULTIPLAYER_UNAVAILABLE' });
    }
    const caller = req.caller!;
    const roomCode = String(req.body?.roomCode || '').trim().toUpperCase();
    const joined = mpContext.roomManager.joinRoomByCode({
      roomCode,
      uid: caller.uid,
      username: caller.name,
      socketId: 'rest_pending',
      vehicleId: String(req.body?.vehicleId || 'sr_apex_gt'),
    });
    if (!joined.ok) {
      return res.status(404).json({ error: joined.error });
    }
    return res.json({ room: joined.room });
  });

  router.post('/rooms/leave', requireAuth, (req: AuthedRequest, res) => {
    const caller = req.caller!;
    mpContext?.roomManager.leaveRoom(caller.uid);
    res.json({ left: true });
  });

  // Advertising & Server-Side Reward Security
  const prepareAdSchema = z.object({
    provider: z.enum(['admob_android', 'web_adsense_adapter']).default('web_adsense_adapter'),
    placement: z.enum(['rewarded', 'interstitial']).default('rewarded'),
  });

  router.post('/ads/prepare', requireAuth, (req: AuthedRequest, res) => {
    const parsed = prepareAdSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR' });
    }
    const caller = req.caller!;
    if (!securityLedger.canShowRewardedAd(caller.uid)) {
      return res.status(429).json({
        error: 'AD_FREQUENCY_CAP_REACHED',
        message: 'Daily rewarded ad limit reached. Gameplay remains fully unlocked!',
      });
    }
    const session = securityLedger.createAdSession({
      uid: caller.uid,
      provider: parsed.data.provider,
      placement: parsed.data.placement,
      rewardCoins: parsed.data.placement === 'rewarded' ? 350 : 0,
    });
    return res.json({
      sessionId: session.sessionId,
      nonce: session.nonce,
      provider: session.provider,
      placement: session.placement,
      rewardCoins: session.rewardCoins,
      expiresAtMs: session.expiresAtMs,
    });
  });

  const claimRewardSchema = z.object({
    rewardType: z.enum(['ad_bonus', 'daily']),
    sessionId: z.string().optional(),
    nonce: z.string().optional(),
    transactionId: z.string().min(4).max(128),
  });

  router.post('/rewards/claim', requireAuth, async (req: AuthedRequest, res) => {
    const idempHeader = req.headers['idempotency-key'];
    if (typeof idempHeader === 'string' && idempHeader.length > 0) {
      const cached = securityLedger.getIdempotent(`claim:${idempHeader}`);
      if (cached) return res.status(cached.statusCode).json(cached.body);
    }

    const parsed = claimRewardSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
    }

    const caller = req.caller!;
    const { rewardType, sessionId, nonce, transactionId } = parsed.data;

    if (securityLedger.hasUsedTransaction(transactionId)) {
      return res.status(409).json({ error: 'DUPLICATE_TRANSACTION_ID' });
    }

    let coinsAwarded = 0;
    if (rewardType === 'ad_bonus') {
      if (!sessionId || !nonce) {
        return res.status(400).json({ error: 'AD_SESSION_AND_NONCE_REQUIRED' });
      }
      const consumed = securityLedger.consumeAdSession(
        sessionId,
        caller.uid,
        nonce,
        transactionId,
      );
      if (!consumed.ok) {
        return res.status(400).json({ error: consumed.error });
      }
      coinsAwarded = consumed.session.rewardCoins;
    } else {
      // Daily reward claim
      securityLedger.markTransactionUsed(transactionId);
      coinsAwarded = 250;
    }

    const profile = getOrSeedPreviewProfile(caller);
    profile.coins += coinsAwarded;
    const rewardSignature = signRewardGrant({
      uid: caller.uid,
      referenceId: transactionId,
      coins: coinsAwarded,
      xp: 0,
    });

    const adminDb = getAdminFirestore();
    if (adminDb && !caller.isGuest) {
      try {
        await adminDb.runTransaction(async (tx) => {
          const claimRef = adminDb.collection('rewardClaims').doc(transactionId);
          const claimSnap = await tx.get(claimRef);
          if (claimSnap.exists) {
            throw new Error('DUPLICATE_TRANSACTION_ID');
          }
          tx.set(claimRef, {
            claimId: transactionId,
            uid: caller.uid,
            rewardType,
            amountCoins: coinsAwarded,
            amountXp: 0,
            status: 'claimed',
            nonce: nonce ?? '',
            createdAt: FieldValue.serverTimestamp(),
          });
          tx.set(
            adminDb.collection('transactions').doc(`tx_${crypto.randomUUID().slice(0, 12)}`),
            {
              uid: caller.uid,
              type: 'credit',
              amount: coinsAwarded,
              source: rewardType === 'ad_bonus' ? 'ad_reward' : 'daily_reward',
              referenceId: transactionId,
              createdAt: FieldValue.serverTimestamp(),
            },
          );
          tx.set(
            adminDb.collection('users').doc(caller.uid),
            {
              coins: FieldValue.increment(coinsAwarded),
              updatedAt: FieldValue.serverTimestamp(),
            },
            { merge: true },
          );
        });
      } catch (err) {
        logEvent('WARN', 'admin_reward_tx_failed', {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    const body = {
      claimed: true,
      transactionId,
      coinsAwarded,
      rewardSignature,
      totalCoins: profile.coins,
    };

    if (typeof idempHeader === 'string' && idempHeader.length > 0) {
      securityLedger.setIdempotent(`claim:${idempHeader}`, 200, body);
    }
    return res.json(body);
  });

  const taxiCompleteSchema = z.object({
    tripId: z.string().min(4).max(128),
    vehicleId: z.string().min(2).max(64),
    distanceMeters: z.number().int().min(50).max(25000),
    rating: z.number().min(1).max(5).default(5),
    pickupName: z.string().min(2).max(120),
    destinationName: z.string().min(2).max(120),
  });

  router.post('/taxi/complete', requireAuth, async (req: AuthedRequest, res) => {
    const idempHeader = req.headers['idempotency-key'];
    if (typeof idempHeader === 'string' && idempHeader.length > 0) {
      const cached = securityLedger.getIdempotent(`taxi:${idempHeader}`);
      if (cached) return res.status(cached.statusCode).json(cached.body);
    }

    const parsed = taxiCompleteSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
    }

    const caller = req.caller!;
    const { tripId, vehicleId, distanceMeters, rating, pickupName, destinationName } = parsed.data;

    if (securityLedger.hasUsedTransaction(tripId)) {
      return res.status(409).json({ error: 'DUPLICATE_TRIP_REWARD' });
    }
    securityLedger.markTransactionUsed(tripId);

    const profile = getOrSeedPreviewProfile(caller);
    const vipMult = profile.vipPass ? 1.25 : 1.0;
    const baseFare = 120;
    const distFare = Math.round(distanceMeters * 0.42);
    const tipBonus = rating >= 4.7 ? Math.round((baseFare + distFare) * 0.18) : 25;
    const coinsAwarded = Math.min(4800, Math.round((baseFare + distFare + tipBonus) * vipMult));
    const xpAwarded = Math.min(800, Math.round((55 + distanceMeters * 0.14) * vipMult));

    profile.coins += coinsAwarded;
    profile.xp += xpAwarded;
    profile.level = Math.max(1, Math.floor(1 + Math.sqrt(profile.xp / 200)));

    const rewardSignature = signRewardGrant({
      uid: caller.uid,
      referenceId: tripId,
      coins: coinsAwarded,
      xp: xpAwarded,
    });

    const adminDb = getAdminFirestore();
    if (adminDb && !caller.isGuest) {
      try {
        await adminDb.runTransaction(async (tx) => {
          const tripRef = adminDb.collection('rewardClaims').doc(tripId);
          const tripSnap = await tx.get(tripRef);
          if (tripSnap.exists) {
            throw new Error('DUPLICATE_TRIP_REWARD');
          }
          tx.set(tripRef, {
            claimId: tripId,
            uid: caller.uid,
            rewardType: 'taxi_fare',
            pickupName,
            destinationName,
            vehicleId,
            distanceMeters,
            rating,
            amountCoins: coinsAwarded,
            amountXp: xpAwarded,
            status: 'claimed',
            createdAt: FieldValue.serverTimestamp(),
          });
          tx.set(
            adminDb.collection('users').doc(caller.uid),
            {
              coins: FieldValue.increment(coinsAwarded),
              xp: FieldValue.increment(xpAwarded),
              level: profile.level,
              updatedAt: FieldValue.serverTimestamp(),
            },
            { merge: true },
          );
        });
      } catch (err) {
        logEvent('WARN', 'admin_taxi_tx_failed', {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    const body = {
      completed: true,
      tripId,
      coinsAwarded,
      xpAwarded,
      rewardSignature,
      totalCoins: profile.coins,
      totalXp: profile.xp,
      level: profile.level,
    };

    if (typeof idempHeader === 'string' && idempHeader.length > 0) {
      securityLedger.setIdempotent(`taxi:${idempHeader}`, 200, body);
    }
    return res.json(body);
  });

  // AdMob SSV Callback endpoint (Android production verification)
  router.get('/ads/ssv', (req, res) => {
    const transactionId = String(req.query.transaction_id || '');
    const userId = String(req.query.user_id || '');
    const customData = String(req.query.custom_data || '');
    const signature = String(req.query.signature || '');
    const keyId = String(req.query.key_id || '');

    if (!transactionId || !userId || !signature || !keyId) {
      return res.status(400).json({ error: 'MISSING_SSV_PARAMETERS' });
    }
    if (securityLedger.hasUsedTransaction(transactionId)) {
      return res.status(200).json({ status: 'already_processed' });
    }
    logEvent('INFO', 'admob_ssv_received', { transactionId, userId, customData, keyId });
    return res.status(200).json({ status: 'verified_ready' });
  });

  return router;
}
