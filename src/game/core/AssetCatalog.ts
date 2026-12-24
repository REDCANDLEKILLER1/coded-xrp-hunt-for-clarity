import type { AssetManifest } from './Types';

let request: Promise<AssetManifest> | null = null;

/** Deploy subpath (GitHub Pages serves under /coded-xrp-hunt-for-clarity/;
 * Vercel and local serve at root). Manifest entries stay canonical
 * /assets/... paths; they are prefixed with the base at load so the
 * catalog validation below still guards the real path. */
const BASE = (import.meta.env?.BASE_URL ?? '/').replace(/\/$/, '');

/** One source of asset paths; scene loaders choose how and when each type decodes. */
export function loadAssetCatalog(): Promise<AssetManifest> {
  request ??= fetch(`${BASE}/assets/manifest.json`, { cache: 'no-store' }).then(async (response) => {
    if (!response.ok) throw new Error(`asset registry HTTP ${response.status}`);
    const manifest = await response.json() as AssetManifest;
    for (const entries of Object.values(manifest)) {
      for (const entry of Object.values(entries)) {
        const src = typeof entry === 'string' ? entry : entry.src;
        if (!src.startsWith('/assets/') || src.includes('..')) throw new Error('Asset path must remain inside the runtime catalog');
        if (BASE && typeof entry !== 'string') entry.src = BASE + src;
        if (typeof entry !== 'string' && !['image', 'spritesheet', 'model', 'audio'].includes(entry.type ?? 'image')) throw new Error('Unknown runtime asset type');
      }
    }
    return manifest;
  }).catch((error) => { request = null; throw error; });
  return request;
}
