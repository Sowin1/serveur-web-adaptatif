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

export function getFeatures(level: Level): Features {
  // These three follow the rules table
  const extra = {
    heavyJobs: isAllowed(level, 'regenerate'),
    compressionMax: isAllowed(level, 'compressionMax'),
    offline: isAllowed(level, 'offline'),
  };

  if (level <= 1) {
    return {
      images: false,
      videos: false,
      search: 'off',
      searchMaxResults: 0,
      ...extra,
    };
  }
  if (level === 2) {
    return {
      images: false,
      videos: false,
      search: 'limited',
      searchMaxResults: 5,
      ...extra,
    };
  }
  return {
    images: true,
    videos: true,
    search: 'full',
    searchMaxResults: 20,
    ...extra,
  };
}
