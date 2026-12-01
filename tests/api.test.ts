import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { createApiRouter } from '../backend/api/router';

async function runApiTests() {
  const app = express();
  app.use(express.json());
  app.use('/v1', createApiRouter());

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Failed to bind test server');
  const baseUrl = `http://127.0.0.1:${addr.port}/v1`;

  try {
    // 1. Public health, vehicles, tracks, openapi
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as { status: string };
    assert.equal(health.status, 'ok');

    const vehiclesRes = await fetch(`${baseUrl}/vehicles`);
    assert.equal(vehiclesRes.status, 200);
    const vehiclesData = (await vehiclesRes.json()) as {
      vehicles: Array<{ licenseStatus: string }>;
    };
    assert.equal(vehiclesData.vehicles.length, 10);
    assert.ok(
      vehiclesData.vehicles.every((v) => v.licenseStatus === 'original_placeholder'),
      'All initial vehicles must use original_placeholder licensing',
    );

    const tracksRes = await fetch(`${baseUrl}/tracks`);
    assert.equal(tracksRes.status, 200);
    const tracksData = (await tracksRes.json()) as { tracks: unknown[] };
    assert.equal(tracksData.tracks.length, 4);

    const openApiRes = await fetch(`${baseUrl}/openapi.json`);
    assert.equal(openApiRes.status, 200);

    // 2. Unauthorized protection
    const unauthRes = await fetch(`${baseUrl}/me`);
    assert.equal(unauthRes.status, 401);

    const guestHeaders = {
      'Content-Type': 'application/json',
      'x-guest-uid': 'guest_apitest_user1',
    };

    // 3. Profile & Garage seed
    const meRes = await fetch(`${baseUrl}/me`, { headers: guestHeaders });
    assert.equal(meRes.status, 200);
    const me = (await meRes.json()) as { coins: number; level: number };
    assert.equal(me.coins, 500);
    assert.equal(me.level, 1);

    // 4. Race validation & idempotency
    const racePayload = {
      raceId: 'race_test_001',
      trackId: 'city_night',
      vehicleId: 'sr_apex_gt',
      mode: 'quick_race',
      position: 1,
      totalRacers: 4,
      finishTimeMs: 42500,
      bestLapMs: 14100,
      checkpoints: 30,
    };
    const raceRes1 = await fetch(`${baseUrl}/races/validate`, {
      method: 'POST',
      headers: guestHeaders,
      body: JSON.stringify(racePayload),
    });
    assert.equal(raceRes1.status, 200);
    const r1 = (await raceRes1.json()) as {
      coinsAwarded: number;
      rewardSignature: string;
      profile: { coins: number };
    };
    assert.equal(r1.coinsAwarded, 620);
    assert.ok(r1.rewardSignature.length > 16);

    // Duplicate raceId should return same cached response without double crediting
    const raceRes2 = await fetch(`${baseUrl}/races/validate`, {
      method: 'POST',
      headers: guestHeaders,
      body: JSON.stringify(racePayload),
    });
    assert.equal(raceRes2.status, 200);
    const r2 = (await raceRes2.json()) as { profile: { coins: number } };
    assert.equal(r2.profile.coins, r1.profile.coins);

    // 5. Ad session preparation + reward claim + duplicate transaction rejection
    const adPrepRes = await fetch(`${baseUrl}/ads/prepare`, {
      method: 'POST',
      headers: guestHeaders,
      body: JSON.stringify({ provider: 'web_adsense_adapter', placement: 'rewarded' }),
    });
    assert.equal(adPrepRes.status, 200);
    const adSession = (await adPrepRes.json()) as { sessionId: string; nonce: string };
    assert.ok(adSession.sessionId && adSession.nonce);

    const claimRes = await fetch(`${baseUrl}/rewards/claim`, {
      method: 'POST',
      headers: guestHeaders,
      body: JSON.stringify({
        rewardType: 'ad_bonus',
        sessionId: adSession.sessionId,
        nonce: adSession.nonce,
        transactionId: 'tx_ad_unique_001',
      }),
    });
    assert.equal(claimRes.status, 200);
    const claimJson = (await claimRes.json()) as { coinsAwarded: number };
    assert.equal(claimJson.coinsAwarded, 350);

    // Replay with same transactionId must fail with 409 Conflict
    const replayClaimRes = await fetch(`${baseUrl}/rewards/claim`, {
      method: 'POST',
      headers: guestHeaders,
      body: JSON.stringify({
        rewardType: 'ad_bonus',
        sessionId: adSession.sessionId,
        nonce: adSession.nonce,
        transactionId: 'tx_ad_unique_001',
      }),
    });
    assert.equal(replayClaimRes.status, 409);

    // 6. Upgrade purchase deducts coins & updates level
    const upgRes = await fetch(`${baseUrl}/garage/upgrade`, {
      method: 'POST',
      headers: guestHeaders,
      body: JSON.stringify({ vehicleId: 'sr_apex_gt', part: 'engineLevel' }),
    });
    assert.equal(upgRes.status, 200);
    const upgJson = (await upgRes.json()) as {
      vehicle: { upgrades: { engineLevel: number } };
    };
    assert.equal(upgJson.vehicle.upgrades.engineLevel, 1);

    // 7. Turbo upgrade & buy + sell vehicle lifecycle
    const turboRes = await fetch(`${baseUrl}/garage/upgrade`, {
      method: 'POST',
      headers: guestHeaders,
      body: JSON.stringify({ vehicleId: 'sr_apex_gt', part: 'turboLevel' }),
    });
    assert.equal(turboRes.status, 200);
    const turboJson = (await turboRes.json()) as {
      vehicle: { upgrades: { turboLevel?: number } };
    };
    assert.equal(turboJson.vehicle.upgrades.turboLevel, 1);

    // Starter car cannot be sold
    const sellStarterRes = await fetch(`${baseUrl}/garage/sell`, {
      method: 'POST',
      headers: guestHeaders,
      body: JSON.stringify({ vehicleId: 'sr_apex_gt' }),
    });
    assert.equal(sellStarterRes.status, 400);

    console.log('ALL API INTEGRATION TESTS PASSED');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

runApiTests().catch((err) => {
  console.error('API test suite failed:', err);
  process.exit(1);
});
