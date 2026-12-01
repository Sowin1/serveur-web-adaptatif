/**
 * Routes that stay available at level 1 (survival), from the project subject:
 * - /innovant: home page
 * - /innovant/sites/level: energy status
 * - /innovant/sites/level/refresh: resume, reads the battery again
 * - /innovant/emergency: emergency information
 * - /innovant/energy/features: what the frontend may show
 */
export const ESSENTIAL_ROUTES: string[] = [
  '/innovant', 
  '/innovant/sites/level', 
  '/innovant/sites/level/refresh', 
  '/innovant/emergency', 
  '/innovant/energy/features',
];

/**
 * Removes the query string and the final slash.
 * Example: /innovant/sites/level/?a=1 becomes /innovant/sites/level.
 *
 * @param url The request URL
 * @returns The URL without query string and trailing slash (the root / is kept)
 */
function cleanPath(url: string): string {
  const path = url.split('?')[0];
  if (path.length > 1 && path.endsWith('/')) return path.slice(0, -1);
  return path;
}

/**
 * Tells if a URL stays reachable in survival mode.
 *
 * @param url The request URL, with or without query string
 * @returns true if the route is in `ESSENTIAL_ROUTES`
 */
export function isEssential(url: string): boolean {
  return ESSENTIAL_ROUTES.includes(cleanPath(url));
}
