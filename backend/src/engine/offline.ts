import { sortByPriorities } from './priorities.js';
import type { Service } from './priorities.js';
import { isAllowed } from './rules.js';
import type { Level } from './rules.js';

// Pages the browser may download to work without network.
// Only when the energy is abundant (level 4), most important first.
export function getOfflinePages(level: Level, services: Service[]): string[] {
  if (!isAllowed(level, 'offline')) return [];
  return sortByPriorities(services.filter((s) => s.online)).map((s) => s.name);
}
