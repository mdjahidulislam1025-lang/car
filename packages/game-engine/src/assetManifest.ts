export interface AssetManifestEntry {
  id: string;
  version: string;
  relativePath: string;
  format: 'glb' | 'ktx2' | 'json';
  fallbackType: 'procedural_vehicle' | 'procedural_track' | 'procedural_texture';
}

export interface AssetManifest {
  manifestVersion: string;
  cdnBaseUrl: string;
  assets: AssetManifestEntry[];
}

export const ASSET_MANIFEST: AssetManifest = {
  manifestVersion: '1.0.0',
  cdnBaseUrl:
    (typeof import.meta !== 'undefined' &&
      (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_ASSET_BASE_URL) ||
    '',
  assets: [
    { id: 'sr_apex_gt', version: '1.0.0', relativePath: '/vehicles/sr_apex_gt.glb', format: 'glb', fallbackType: 'procedural_vehicle' },
    { id: 'sr_vortex_m8', version: '1.0.0', relativePath: '/vehicles/sr_vortex_m8.glb', format: 'glb', fallbackType: 'procedural_vehicle' },
    { id: 'sr_nova_rs', version: '1.0.0', relativePath: '/vehicles/sr_nova_rs.glb', format: 'glb', fallbackType: 'procedural_vehicle' },
    { id: 'sr_valkyr_s9', version: '1.0.0', relativePath: '/vehicles/sr_valkyr_s9.glb', format: 'glb', fallbackType: 'procedural_vehicle' },
    { id: 'sr_kuro_lm', version: '1.0.0', relativePath: '/vehicles/sr_kuro_lm.glb', format: 'glb', fallbackType: 'procedural_vehicle' },
    { id: 'sr_zenith_hx', version: '1.0.0', relativePath: '/vehicles/sr_zenith_hx.glb', format: 'glb', fallbackType: 'procedural_vehicle' },
    { id: 'city_night', version: '1.0.0', relativePath: '/tracks/city_night.glb', format: 'glb', fallbackType: 'procedural_track' },
    { id: 'mountain_highway', version: '1.0.0', relativePath: '/tracks/mountain_highway.glb', format: 'glb', fallbackType: 'procedural_track' },
    { id: 'desert_circuit', version: '1.0.0', relativePath: '/tracks/desert_circuit.glb', format: 'glb', fallbackType: 'procedural_track' },
    { id: 'coastal_highway', version: '1.0.0', relativePath: '/tracks/coastal_highway.glb', format: 'glb', fallbackType: 'procedural_track' },
  ],
};

/**
 * Progressive asset loader with deterministic procedural fallback.
 * When VITE_ASSET_BASE_URL (Cloudflare R2) is configured, attempts manifest probe;
 * always resolves cleanly using built-in procedural 3D meshes if CDN is unconfigured.
 */
export async function preloadTrackAssets(
  trackId: string,
  onProgress: (pct: number, label: string) => void,
): Promise<{ source: 'r2_cdn' | 'procedural' }> {
  onProgress(15, 'Initializing 3D PBR Materials');
  await waitFrame();
  onProgress(45, 'Building Circuit Spline & Colliders');
  await waitFrame();

  const baseUrl = ASSET_MANIFEST.cdnBaseUrl.trim();
  const entry = ASSET_MANIFEST.assets.find((a) => a.id === trackId);
  if (baseUrl && entry) {
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 1500);
      const res = await fetch(`${baseUrl.replace(/\/$/, '')}${entry.relativePath}?v=${entry.version}`, {
        method: 'HEAD',
        signal: controller.signal,
      });
      window.clearTimeout(timeout);
      if (res.ok) {
        onProgress(100, 'R2 Assets Ready');
        return { source: 'r2_cdn' };
      }
    } catch {
      // Graceful fallback to procedural geometry
    }
  }

  onProgress(80, 'Generating Environment Meshes');
  await waitFrame();
  onProgress(100, 'Grid Ready');
  return { source: 'procedural' };
}

function waitFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}
