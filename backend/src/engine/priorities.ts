import type { Level } from './rules.js';

/**
 * Priority scale: 1 = high, 2 = normal, 3 = low, minimal
 * high: never cut, except at level 0
 * normal: cut from level 1 (so online at levels 2, 3, 4)
 * low: cut from level 2 (so online at levels 3, 4)
 */
export type Priority = 1 | 2 | 3;
export type Service = {
  name: string;
  priority: Priority;
  visited: number;
  online: boolean;
};

/**
 * Single source of truth (hard-coded for now)
 */
export const SERVICES: Service[] = [
  { name: '/home', priority: 1, visited: 120, online: true },
  { name: '/catalog', priority: 2, visited: 80, online: true },
  { name: '/contact', priority: 2, visited: 30, online: true },
  { name: '/monthly-report.pdf', priority: 3, visited: 5, online: true },
];

/**
 * Tells if a service of a given priority stays online at a level.
 * Priority 1 stays on until level 0; priority 4 only runs at level 4.
 * 
 * @param level Current level
 * @param priority Services priority
 * @returns True if the service is on and false if not
 */
export function isOnline(level: Level, priority: Priority): boolean {
  if (level === 0) return false;
  if (priority === 1) return true;
  if (priority === 2) return level >= 2;
  return level >= 3;
}

/**
 * Highest priority first, then most visited first
 * 
 * @param services The services to sort
 * @returns A new sorted array 
 */
export function sortByPriorities(services: Service[]): Service[] {
  return [...services].sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    return b.visited - a.visited;
  });
}

/**
 * Cut services from the least important to the most important
 * 
 * @param services services to check
 * @param level new energy level
 * @returns one log line per service cut 
 */
export function cutService(services: Service[], level: Level): string[] {
  const logs: string[] = [];
  for (const s of sortByPriorities(services).reverse()) {
    if (s.online && !isOnline(level, s.priority)) {
      s.online = false;
      logs.push(`${s.name} cut (priority ${s.priority})`);
    }
  }
  return logs;
}

/**
 * Restart only ONE service: the most important one that is offline and allowed at this level.
 * 
 * @param services services to check 
 * @param level current energy level 
 * @returns a log line, or null if nothing had to be restarted 
 */
export function restartOne(services: Service[], level: Level): string | null {
  for (const s of sortByPriorities(services)) {
    if (!s.online && isOnline(level, s.priority)) {
      s.online = true;
      return `${s.name} restarted (priority ${s.priority})`;
    }
  }
  return null;
}
