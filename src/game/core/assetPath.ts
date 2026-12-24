/** Deploy subpath prefix for runtime asset URLs.
 * GitHub Pages serves the game under /coded-xrp-hunt-for-clarity/;
 * Vercel and local serve at root. Canonical asset paths in code and
 * manifests stay /assets/...; assetUrl() prefixes the deploy base
 * exactly once. No build-time string rewriting anywhere. */
export const ASSET_BASE = (import.meta.env?.BASE_URL ?? '/').replace(/\/$/, '');
export function assetUrl(path: string): string {
  return ASSET_BASE + path;
}
