// Routes that stay available at level 1 (survival).
// From the project subject: home page, energy status, emergency
// information and the way to resume (re-read the battery level).
export const ESSENTIAL_ROUTES: string[] = [
  '/innovant', // home page
  '/innovant/sites/level', // energy status
  '/innovant/sites/level/refresh', // resume: read the battery again
  '/innovant/emergency', // emergency information
  '/innovant/energy/features', // what the frontend may show
];

// '/innovant/sites/level/?a=1' -> '/innovant/sites/level'
function cleanPath(url: string): string {
  const path = url.split('?')[0];
  if (path.length > 1 && path.endsWith('/')) return path.slice(0, -1);
  return path;
}

export function isEssential(url: string): boolean {
  return ESSENTIAL_ROUTES.includes(cleanPath(url));
}
