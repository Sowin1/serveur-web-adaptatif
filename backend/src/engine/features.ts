import { sortByPriorities } from './priorities.js';
import type { Service } from './priorities.js';
import { isAllowed } from './rules.js';
import type { Level } from './rules.js';

export type SearchMode = 'off' | 'limited' | 'full';

// What the site may offer at a given level (project subject).
export type Features = {
  images: boolean;
  videos: boolean;
  search: SearchMode;
  searchMaxResults: number;
  heavyJobs: boolean;
  compressionMax: boolean;
  offline: boolean;
};

// Search per level: [mode, maximum number of results]
const SEARCH = {
  0: ['off', 0],
  1: ['off', 0],
  2: ['limited', 5],
  3: ['full', 20],
  4: ['full', 20],
} as const;

export function getFeatures(level: Level): Features {
  const [search, searchMaxResults] = SEARCH[level];
  return {
    images: level >= 3,
    videos: level >= 3,
    search,
    searchMaxResults,
    // These three follow the rules table
    heavyJobs: isAllowed(level, 'regenerate'),
    compressionMax: isAllowed(level, 'compressionMax'),
    offline: isAllowed(level, 'offline'),
  };
}

// Sites the browser may keep to work without network.
// Only when the energy is abundant (level 4), most important first.
export function getOfflinePages(level: Level, services: Service[]): string[] {
  if (!isAllowed(level, 'offline')) return [];
  return sortByPriorities(services.filter((s) => s.online)).map((s) => s.name);
}
