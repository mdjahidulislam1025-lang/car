import fs from 'node:fs';
import path from 'node:path';
import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

interface AppletFirebaseConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function loadAppletConfig(): AppletFirebaseConfig {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const raw = fs.readFileSync(configPath, 'utf8');
      return JSON.parse(raw) as AppletFirebaseConfig;
    }
  } catch {
    // Ignore parse error; fallback to env vars
  }
  return {};
}

const appletConfig = loadAppletConfig();
const resolvedProjectId =
  process.env.FIREBASE_PROJECT_ID || appletConfig.projectId || '';

let adminApp: App | null = null;

export function getFirebaseAdminApp(): App | null {
  if (!resolvedProjectId || resolvedProjectId === 'remixed-project-id') {
    return null;
  }
  if (adminApp) return adminApp;
  adminApp = getApps().length
    ? getApp()
    : initializeApp({ projectId: resolvedProjectId });
  return adminApp;
}

export interface VerifiedCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  isGuest: boolean;
}

/**
 * Verifies a Firebase ID Token via Firebase Admin Auth.
 * Note: verifyIdToken(token) works on any project without IAM permissions.
 */
export async function verifyFirebaseIdToken(
  idToken: string,
): Promise<VerifiedCaller | null> {
  const app = getFirebaseAdminApp();
  if (!app || !idToken) return null;
  try {
    const decoded = await getAuth(app).verifyIdToken(idToken);
    return {
      uid: decoded.uid,
      email: decoded.email ?? '',
      emailVerified: Boolean(decoded.email_verified),
      name: (decoded.name as string | undefined) || decoded.email?.split('@')[0] || 'Racer',
      isGuest: false,
    };
  } catch {
    return null;
  }
}

/**
 * Server-side Firestore access via Admin SDK requires a user-owned GCP project
 * with roles/datastore.user granted to the runtime service account.
 * Controlled explicitly by ENABLE_ADMIN_FIRESTORE=true.
 */
export function getAdminFirestore(): Firestore | null {
  if (process.env.ENABLE_ADMIN_FIRESTORE !== 'true') return null;
  const app = getFirebaseAdminApp();
  if (!app) return null;
  const dbId = appletConfig.firestoreDatabaseId;
  if (dbId && dbId !== '(default)') {
    return getFirestore(app, dbId);
  }
  return getFirestore(app);
}
