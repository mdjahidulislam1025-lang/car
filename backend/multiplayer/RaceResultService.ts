import { signRewardGrant } from '../shared/security';

export interface ComputedRaceReward {
  uid: string;
  position: number;
  xpAwarded: number;
  coinsAwarded: number;
  rewardSignature: string;
}

export class RewardService {
  public calculateMultiplayerRewards(
    roomId: string,
    standings: Array<{ uid: string; position: number; finishTimeMs: number }>,
  ): ComputedRaceReward[] {
    const playerCount = standings.length;
    return standings.map((s) => {
      const baseCoins = Math.max(150, 900 - (s.position - 1) * 160) + playerCount * 40;
      const baseXp = Math.max(100, 500 - (s.position - 1) * 80) + playerCount * 25;
      const rewardSignature = signRewardGrant({
        uid: s.uid,
        referenceId: roomId,
        coins: baseCoins,
        xp: baseXp,
      });
      return {
        uid: s.uid,
        position: s.position,
        xpAwarded: baseXp,
        coinsAwarded: baseCoins,
        rewardSignature,
      };
    });
  }
}

export class RaceResultService {
  private rewardService = new RewardService();

  public finalizeRaceResults(
    roomId: string,
    standings: Array<{
      uid: string;
      username: string;
      vehicleId: string;
      position: number;
      finishTimeMs: number;
    }>,
  ) {
    const rewards = this.rewardService.calculateMultiplayerRewards(roomId, standings);
    return standings.map((s) => {
      const r = rewards.find((rw) => rw.uid === s.uid)!;
      return {
        uid: s.uid,
        username: s.username,
        vehicleId: s.vehicleId,
        position: s.position,
        finishTimeMs: s.finishTimeMs,
        xpAwarded: r.xpAwarded,
        coinsAwarded: r.coinsAwarded,
        rewardSignature: r.rewardSignature,
      };
    });
  }
}
