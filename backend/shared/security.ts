import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const REWARD_SECRET =
  process.env.REWARD_SIGNING_SECRET && process.env.REWARD_SIGNING_SECRET.length >= 16
    ? process.env.REWARD_SIGNING_SECRET
    : crypto.randomBytes(32).toString('hex');

export function logEvent(
  level: 'INFO' | 'WARN' | 'ERROR',
  event: string,
  meta?: Record<string, unknown>,
): void {
  const payload = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(meta ?? {}),
  };
  if (level === 'ERROR') {
    console.error(JSON.stringify(payload));
  } else {
    console.log(JSON.stringify(payload));
  }
}

export function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip || req.headers['x-forwarded-for']?.toString() || 'local';
    const now = Date.now();
    const bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (bucket.count >= maxRequests) {
      return res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Too many requests. Please slow down.',
        retryAfterMs: bucket.resetAt - now,
      });
    }

    bucket.count += 1;
    return next();
  };
}

export function signRewardGrant(payload: {
  uid: string;
  referenceId: string;
  coins: number;
  xp: number;
}): string {
  const canonical = `${payload.uid}:${payload.referenceId}:${payload.coins}:${payload.xp}`;
  return crypto.createHmac('sha256', REWARD_SECRET).update(canonical).digest('hex');
}

export function verifyRewardGrant(
  payload: { uid: string; referenceId: string; coins: number; xp: number },
  signature: string,
): boolean {
  const expected = signRewardGrant(payload);
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

export interface AdRewardSession {
  sessionId: string;
  uid: string;
  nonce: string;
  provider: 'admob_android' | 'web_adsense_adapter';
  placement: 'rewarded' | 'interstitial';
  rewardCoins: number;
  createdAtMs: number;
  expiresAtMs: number;
  consumed: boolean;
}

class SecurityLedger {
  private idempotencyResults = new Map<string, { statusCode: number; body: unknown; expiresAt: number }>();
  private usedTransactions = new Set<string>();
  private adSessions = new Map<string, AdRewardSession>();
  private adDailyCounts = new Map<string, { date: string; count: number }>();

  public getIdempotent(key: string): { statusCode: number; body: unknown } | null {
    const entry = this.idempotencyResults.get(key);
    if (!entry) return null;
    if (entry.expiresAt < Date.now()) {
      this.idempotencyResults.delete(key);
      return null;
    }
    return { statusCode: entry.statusCode, body: entry.body };
  }

  public setIdempotent(key: string, statusCode: number, body: unknown): void {
    this.idempotencyResults.set(key, {
      statusCode,
      body,
      expiresAt: Date.now() + 1000 * 60 * 60,
    });
  }

  public hasUsedTransaction(txId: string): boolean {
    return this.usedTransactions.has(txId);
  }

  public markTransactionUsed(txId: string): void {
    this.usedTransactions.add(txId);
  }

  public canShowRewardedAd(uid: string, maxPerDay = 12): boolean {
    const today = new Date().toISOString().slice(0, 10);
    const rec = this.adDailyCounts.get(uid);
    if (!rec || rec.date !== today) return true;
    return rec.count < maxPerDay;
  }

  public createAdSession(params: {
    uid: string;
    provider: 'admob_android' | 'web_adsense_adapter';
    placement: 'rewarded' | 'interstitial';
    rewardCoins: number;
  }): AdRewardSession {
    const now = Date.now();
    const session: AdRewardSession = {
      sessionId: `ad_${crypto.randomUUID()}`,
      uid: params.uid,
      nonce: crypto.randomBytes(16).toString('hex'),
      provider: params.provider,
      placement: params.placement,
      rewardCoins: params.rewardCoins,
      createdAtMs: now,
      expiresAtMs: now + 1000 * 60 * 5,
      consumed: false,
    };
    this.adSessions.set(session.sessionId, session);
    return session;
  }

  public consumeAdSession(
    sessionId: string,
    uid: string,
    nonce: string,
    transactionId: string,
  ): { ok: true; session: AdRewardSession } | { ok: false; error: string } {
    if (this.usedTransactions.has(transactionId)) {
      return { ok: false, error: 'DUPLICATE_TRANSACTION_ID' };
    }
    const session = this.adSessions.get(sessionId);
    if (!session) return { ok: false, error: 'INVALID_AD_SESSION' };
    if (session.uid !== uid) return { ok: false, error: 'SESSION_UID_MISMATCH' };
    if (session.nonce !== nonce) return { ok: false, error: 'INVALID_NONCE' };
    if (session.consumed) return { ok: false, error: 'SESSION_ALREADY_CLAIMED' };
    if (Date.now() > session.expiresAtMs) return { ok: false, error: 'SESSION_EXPIRED' };

    session.consumed = true;
    this.usedTransactions.add(transactionId);

    const today = new Date().toISOString().slice(0, 10);
    const rec = this.adDailyCounts.get(uid);
    if (!rec || rec.date !== today) {
      this.adDailyCounts.set(uid, { date: today, count: 1 });
    } else {
      rec.count += 1;
    }

    return { ok: true, session };
  }
}

export const securityLedger = new SecurityLedger();
