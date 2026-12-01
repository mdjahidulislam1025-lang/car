import type { AdPrepareResponse } from '@street-racing/shared-types';

export interface AdPlacementResult {
  completed: boolean;
  provider: 'admob_android' | 'web_adsense_adapter';
  sessionId: string;
  nonce: string;
  transactionId: string;
  error?: string;
}

/**
 * Platform-aware Advertising Service.
 * - Android (Capacitor): Uses native AdMob plugin bridge with test/production Ad IDs.
 * - Web Browser: Uses separate approved Web Ad Adapter (never assumes native AdMob works in browser).
 * - Never shows ads during active racing.
 * - Keeps gameplay 100% functional if ads are blocked or unavailable.
 */
class AdvertisingService {
  private lastInterstitialAt = 0;
  private readonly interstitialCooldownMs = 120_000; // Frequency cap: min 2 mins between interstitials
  private consentGranted = true;

  public isAndroidNative(): boolean {
    if (typeof window === 'undefined') return false;
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string } }).Capacitor;
    return Boolean(cap?.isNativePlatform?.() && cap?.getPlatform?.() === 'android');
  }

  public getProvider(): 'admob_android' | 'web_adsense_adapter' {
    return this.isAndroidNative() ? 'admob_android' : 'web_adsense_adapter';
  }

  public setUserConsent(granted: boolean): void {
    this.consentGranted = granted;
  }

  public getUserConsent(): boolean {
    return this.consentGranted;
  }

  public async prepareRewardedSession(authHeaders: Record<string, string>): Promise<AdPrepareResponse | null> {
    try {
      const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || '';
      const res = await fetch(`${apiBase}/v1/ads/prepare`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({
          provider: this.getProvider(),
          placement: 'rewarded',
        }),
      });
      if (!res.ok) return null;
      return (await res.json()) as AdPrepareResponse;
    } catch {
      return null;
    }
  }

  public async canShowInterstitial(isRacing: boolean): Promise<boolean> {
    if (isRacing || !this.consentGranted) return false;
    return Date.now() - this.lastInterstitialAt >= this.interstitialCooldownMs;
  }

  public markInterstitialShown(): void {
    this.lastInterstitialAt = Date.now();
  }

  public async showNativeAndroidRewarded(session: AdPrepareResponse): Promise<AdPlacementResult | null> {
    if (!this.isAndroidNative()) return null;
    try {
      const plugins = (window as unknown as { Capacitor?: { Plugins?: Record<string, unknown> } }).Capacitor?.Plugins;
      const admob = plugins?.AdMob as
        | {
            prepareRewardVideoAd: (opts: Record<string, unknown>) => Promise<void>;
            showRewardVideoAd: () => Promise<{ type: string; amount: number }>;
          }
        | undefined;
      if (!admob) return null;

      const adId =
        (import.meta.env.VITE_ADMOB_REWARDED_ID as string) ||
        'ca-app-pub-3940256099942544/5224354917'; // Official Google AdMob Test ID

      await admob.prepareRewardVideoAd({
        adId,
        isTesting: import.meta.env.DEV,
        ssv: {
          userId: session.sessionId,
          customData: session.nonce,
        },
      });
      await admob.showRewardVideoAd();
      return {
        completed: true,
        provider: 'admob_android',
        sessionId: session.sessionId,
        nonce: session.nonce,
        transactionId: `admob_${session.sessionId}_${Date.now()}`,
      };
    } catch (err) {
      return {
        completed: false,
        provider: 'admob_android',
        sessionId: session.sessionId,
        nonce: session.nonce,
        transactionId: '',
        error: err instanceof Error ? err.message : 'Ad unavailable',
      };
    }
  }
}

export const adsService = new AdvertisingService();
