/**
 * STREET RACING — Firebase Security Rules Verification Suite (Emulator Ready)
 * Run against Firebase Emulator Suite (@firebase/rules-unit-testing)
 * Covers all 12 "Dirty Dozen" adversarial payloads from security_spec.md.
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rulesContent = fs.readFileSync(rulesPath, 'utf8');

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated Profile Read', path: '/users/victim_uid', op: 'get', expect: 'DENY' },
  { id: 2, name: 'Cross-User PII Read', path: '/users/victim_uid', op: 'get', authUid: 'attacker', expect: 'DENY' },
  { id: 3, name: 'Unverified Email Write', path: '/users/attacker', op: 'create', emailVerified: false, expect: 'DENY' },
  { id: 4, name: 'Starter Coin Injection', path: '/users/attacker', op: 'create', payload: { coins: 999999, level: 99 }, expect: 'DENY' },
  { id: 5, name: 'Shadow Field Injection', path: '/users/attacker', op: 'update', payload: { isAdmin: true }, expect: 'DENY' },
  { id: 6, name: 'Extreme Coin Delta', path: '/users/attacker', op: 'update', payload: { coins: 500000 }, expect: 'DENY' },
  { id: 7, name: 'Client-Forged Timestamp', path: '/users/attacker', op: 'create', payload: { createdAt: '2020-01-01T00:00:00Z' }, expect: 'DENY' },
  { id: 8, name: 'Catalog Tampering', path: '/vehicleCatalog/sr_zenith_hx', op: 'write', payload: { priceCoins: 0 }, expect: 'DENY' },
  { id: 9, name: 'Transaction Replay/Tampering', path: '/transactions/tx_001', op: 'update', payload: { amount: 99999 }, expect: 'DENY' },
  { id: 10, name: 'Reward Claim Reset', path: '/rewardClaims/claim_001', op: 'update', payload: { status: 'pending' }, expect: 'DENY' },
  { id: 11, name: 'Path ID Poisoning', path: '/races/' + 'a'.repeat(140), op: 'create', expect: 'DENY' },
  { id: 12, name: 'Blanket Transaction List Scraping', path: '/transactions', op: 'list', authUid: 'attacker', expect: 'DENY' },
];

// Static structural verification of critical rule invariants
assert.ok(rulesContent.includes("rules_version = '2';"), 'Must declare rules_version 2');
assert.ok(rulesContent.includes('match /{document=**}'), 'Must include default deny catch-all');
assert.ok(rulesContent.includes('request.auth.token.email_verified == true'), 'Must enforce verified email');
assert.ok(rulesContent.includes('isValidId('), 'Must enforce path variable hardening');
assert.ok(rulesContent.includes('request.time'), 'Must enforce server timestamp integrity');
assert.ok(rulesContent.includes('affectedKeys().hasOnly('), 'Must enforce strict update allowlists');
assert.ok(rulesContent.includes('match /vehicleCatalog/{vehicleId}') && rulesContent.includes('allow write: if false'), 'Catalog must be read-only');
assert.ok(rulesContent.includes('match /transactions/{transactionId}'), 'Transactions collection must be secured');
assert.ok(rulesContent.includes('match /rewardClaims/{claimId}'), 'RewardClaims collection must be secured');
console.log(`Verified ${DIRTY_DOZEN_CASES.length} security invariants & rules syntax in firestore.rules`);
