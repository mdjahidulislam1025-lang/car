# STREET RACING

Cross-platform 3D car racing game built with **Three.js**, **Rapier3D**, **React**, **TypeScript**, **Node.js / Express**, **Socket.IO**, and **Firebase (Authentication + Cloud Firestore)**. Designed for **Web Browsers** and **Android (Capacitor)** — no iOS target configuration is included.

---

## Architecture & Monorepo Packages

- `packages/shared-types`: Shared TypeScript contracts across frontend, physics, REST API, and Socket.IO multiplayer.
- `packages/game-config`: Original fictional placeholder vehicle catalog (`licenseStatus: "original_placeholder"`), 4 closed-loop 3D circuits, 6 career challenges, achievements, and XP/upgrade curves.
- `packages/physics`: Fixed-timestep vehicle physics, speed-dependent steering, drifting, nitro, elevation, barrier & car-to-car collisions, Rapier3D integration, and 4-tier AI drivers.
- `packages/vehicle-system`: Multi-part procedural 3D vehicle builder with steering front knuckles, spinning multi-spoke rims, customizable spoilers/calipers/finishes, brake light emissives, nitro cones, and grounded shadows.
- `packages/game-engine`: Three.js WebGL renderer (`RoomEnvironment`, `PMREMGenerator`, `ACESFilmicToneMapping`), 4 distinct track environments, particle pools, ghost car playback, Web Audio synthesizer, keyboard/gamepad/touch inputs, and R2 asset preloader.
- `packages/game-ui`: Carbon-black & racing-red HUD, interactive 3D Garage dock, Career/Time Trial selectors, Online Multiplayer lobby, Events/Leaderboard, and Driver Account/Settings modals.
- `backend/api`: Versioned REST API (`/v1/*`) with Zod validation, OpenAPI (`/v1/openapi.json`), rate limiting, idempotency keys, HMAC reward signing, and AdMob SSV support.
- `backend/multiplayer`: Socket.IO server with `MatchmakingService`, `RoomManager` (`IRoomStateAdapter` ready for Redis scaling), `VehicleInputValidator`, `CheckpointValidator`, `RaceSimulation` (20 Hz), and `RaceResultService`.
- `apps/android`: Android-only Capacitor configuration, landscape `AndroidManifest.template.xml`, and keystore/AAB release instructions.

---

## Local Development

```bash
npm install
npm run dev
```

The Express API, Socket.IO multiplayer gateway, and Vite dev server run together on port `3000`.

### Automated Tests & Rule Validation

```bash
npm run lint           # TypeScript type-check across workspace
npm run lint:rules     # Firebase Security Rules ESLint validation
npm run test:api       # Express /v1 integration suite
npm run test:multiplayer  # Real 2-client Socket.IO race synchronization test
npm run build          # Production Vite SPA build
```

---

## Firebase Console & Firestore Setup

1. Client configuration is read from `/firebase-applet-config.json`.
2. **Email/Password Sign-In**: Google Sign-In works immediately. If you enable Email/Password registration in production, open Firebase Console -> **Authentication -> Sign-in method** and enable **Email/Password**, plus configure **Firebase App Check** (reCAPTCHA v3 for Web, Play Integrity for Android).
3. Deploy Firestore rules & composite indexes:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```
4. Seed server catalogs (`vehicleCatalog`, `tracks`, `achievements`, `gameConfig`) when Admin credentials are configured:
   ```bash
   npx tsx scripts/seed-firestore.ts
   ```

---

## Cloud Run Hosting & Multiplayer Scaling Notes

- **API Service** (`infrastructure/Dockerfile.api`): Stateless Express server with `ENABLE_ADMIN_FIRESTORE=true`.
- **Multiplayer Service** (`infrastructure/Dockerfile.multiplayer`): Deployed via `infrastructure/deployment/cloudrun-deploy.sh` with `--session-affinity` and `--timeout 3600` (required for long-lived WebSocket connections on Cloud Run).
- **MVP Single-Instance Capacity**: Initial target of 50–100 concurrent connections runs on a single Cloud Run instance (`--min-instances 1 --max-instances 1`) using `InMemoryRoomAdapter`.
- **Horizontal Scaling Path (>100 Concurrent Connections)**: Implement `IRoomStateAdapter` in `backend/multiplayer/RoomManager.ts` backed by Memorystore Redis (`@socket.io/redis-adapter`) so multiple Cloud Run instances share room state and pub/sub broadcasts.

---

## Cloudflare R2 Asset Delivery & CORS

Upload optimized `.glb` models and `.ktx2`/`.webp` textures into Cloudflare R2 under `/assets/vehicles/*` and `/assets/tracks/*`, set `VITE_ASSET_CDN_URL` to your R2 custom domain, and apply a CORS policy allowing `GET, HEAD` from your Vercel web origin and `https://localhost` (Capacitor Android WebView).

---

## Web & Android Deployment

- **Web (Vercel)**: `vercel.json` configures Vite SPA routing and immutable asset caching.
- **Android (Capacitor)**: See `apps/android/README.md` for landscape manifest settings, AdMob test/prod IDs, and `./gradlew bundleRelease` signed `.aab` packaging.
