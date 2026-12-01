import { sortByPriorities } from './priorities.js';
import type { Service } from './priorities.js';
import { isAllowed } from './rules.js';
import type { Level } from './rules.js';

export type SearchMode = 'off' | 'limited' | 'full';

/**
 * What the site may offer at a given level (project subject)
 */
export type Features = {
  images: boolean;
  videos: boolean;
  search: SearchMode;
  searchMaxResults: number;
  heavyJobs: boolean;
  compressionMax: boolean;
  offline: boolean;
};

/**
 * Search per level: [mode, maximum number of results]
 */
const SEARCH = {
  0: ['off', 0],
  1: ['off', 0],
  2: ['limited', 5],
  3: ['full', 20],
  4: ['full', 20],
} as const;

/**
 * Gives what the front end may display at a level.
 * heavyJobs, compressionMax and offline come from the rules table (`isAllowed`).
 * 
 * @param level Current energy level 
 * @returns The features available at this level
 */
export function getFeatures(level: Level): Features {
  const [search, searchMaxResults] = SEARCH[level];
  return {
    images: level >= 3,
    videos: level >= 3,
    search,
    searchMaxResults,
    heavyJobs: isAllowed(level, 'regenerate'),
    compressionMax: isAllowed(level, 'compressionMax'),
    offline: isAllowed(level, 'offline'),
  };
}

/**
 * Lists the sites the browser may keep to work without network.
 * Only when the offline mode is allowed (level 4), most important first.
 * 
 * @param level Current energy level
 * @param services all services, only the online ones are kept 
 * @returns The site names, or an empty array if offline mode is not allowed 
 */
export function getOfflinePages(level: Level, services: Service[]): string[] {
  if (!isAllowed(level, 'offline')) return [];
  return sortByPriorities(services.filter((s) => s.online)).map((s) => s.name);
}
