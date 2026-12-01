import dotenv from 'dotenv';
import {
  ACHIEVEMENTS_CATALOG,
  DEFAULT_GAME_CONFIG,
  TRACK_CATALOG,
  VEHICLE_CATALOG,
} from '@street-racing/game-config';
import { getAdminFirestore } from '../backend/shared/firebaseAdmin';

dotenv.config();

async function seedFirestoreCatalogs() {
  process.env.ENABLE_ADMIN_FIRESTORE = 'true';
  const db = getAdminFirestore();
  if (!db) {
    console.error(
      'Admin Firestore unavailable. Ensure GOOGLE_APPLICATION_CREDENTIALS or Cloud Run service account is configured.',
    );
    process.exit(1);
  }

  const batch = db.batch();

  for (const v of VEHICLE_CATALOG) {
    batch.set(db.collection('vehicleCatalog').doc(v.vehicleId), v);
  }

  for (const t of TRACK_CATALOG) {
    batch.set(db.collection('tracks').doc(t.trackId), t);
  }

  for (const a of ACHIEVEMENTS_CATALOG) {
    batch.set(db.collection('achievements').doc(a.achievementId), a);
  }

  batch.set(db.collection('gameConfig').doc('global'), DEFAULT_GAME_CONFIG);

  await batch.commit();
  console.log(
    `Seeded ${VEHICLE_CATALOG.length} vehicles, ${TRACK_CATALOG.length} tracks, ${ACHIEVEMENTS_CATALOG.length} achievements, and global gameConfig.`,
  );
}

seedFirestoreCatalogs().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
