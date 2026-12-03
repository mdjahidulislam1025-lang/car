import type { NavigationTelemetryState } from '@street-racing/shared-types';
import type { RacingAudioEngine } from './audio';

export interface VoiceManagerOptions {
  enabled?: boolean;
  volume?: number; // 0..1
  muted?: boolean;
  audio?: RacingAudioEngine;
}

/**
 * Turn-by-turn voice & chime guidance manager with per-turn deduplication
 * so upcoming maneuvers and arrival cues only announce once per turn key.
 */
export class NavigationVoiceManager {
  private enabled: boolean;
  private volume: number;
  private muted: boolean;
  private audio?: RacingAudioEngine;
  private lastSpokenKey = '';
  private lastRecalcCount = 0;

  constructor(options?: VoiceManagerOptions) {
    this.enabled = options?.enabled ?? true;
    this.volume = Math.max(0, Math.min(1, options?.volume ?? 0.8));
    this.muted = options?.muted ?? false;
    this.audio = options?.audio;
  }

  public configure(patch: {
    enabled?: boolean;
    volume?: number;
    muted?: boolean;
  }): void {
    if (patch.enabled !== undefined) this.enabled = patch.enabled;
    if (patch.volume !== undefined) {
      this.volume = Math.max(0, Math.min(1, patch.volume));
    }
    if (patch.muted !== undefined) this.muted = patch.muted;
  }

  public reset(): void {
    this.lastSpokenKey = '';
    this.lastRecalcCount = 0;
  }

  public getLastSpokenKey(): string {
    return this.lastSpokenKey;
  }

  public maybeAnnounce(nav: NavigationTelemetryState | null | undefined): string | null {
    if (!nav || nav.targetType === 'none' || !nav.turnKey || nav.turnKey === 'idle') {
      return null;
    }

    if (nav.recalculationCount > this.lastRecalcCount) {
      this.lastRecalcCount = nav.recalculationCount;
      if (this.enabled && !this.muted) {
        this.audio?.playNavTone('recalculate', this.volume);
        this.speakText('Recalculating route.');
      }
      return 'recalculate';
    }

    if (nav.turnKey === this.lastSpokenKey) {
      return null;
    }

    // Only speak upcoming turn when within 260m or upon arrival / U-turn
    const shouldSpeak =
      nav.nextTurnType === 'arrived' ||
      nav.nextTurnType === 'destination_ahead' ||
      nav.nextTurnType === 'uturn' ||
      nav.nextTurnDistanceMeters <= 260;

    if (!shouldSpeak) {
      return null;
    }

    this.lastSpokenKey = nav.turnKey;

    if (!this.enabled || this.muted || this.volume <= 0.02) {
      return null;
    }

    if (nav.nextTurnType === 'arrived') {
      this.audio?.playNavTone('arrived', this.volume);
    } else {
      this.audio?.playNavTone('turn', this.volume);
    }

    const spoken = formatSpokenPhrase(nav.nextTurnText);
    this.speakText(spoken);
    return spoken;
  }

  private speakText(phrase: string): void {
    if (typeof window === 'undefined') return;
    const synth = window.speechSynthesis;
    const Utterance = window.SpeechSynthesisUtterance;
    if (!synth || !Utterance) return;

    try {
      synth.cancel();
      const utt = new Utterance(phrase);
      utt.volume = this.volume;
      utt.rate = 1.05;
      utt.pitch = 1.0;
      synth.speak(utt);
    } catch {
      // ignore SpeechSynthesis errors on restricted webviews
    }
  }
}

export function formatSpokenPhrase(text: string): string {
  return text
    .replace(/\b(\d+)\s*m\b/gi, '$1 meters')
    .replace(/\b(\d+(?:\.\d+)?)\s*km\b/gi, '$1 kilometers');
}
