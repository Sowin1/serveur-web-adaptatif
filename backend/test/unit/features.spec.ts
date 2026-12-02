import { getFeatures } from '../../src/engine/features.js';
import { isAllowed } from '../../src/engine/rules.js';

describe('getFeatures', () => {
  it('level 2: no images, no videos, limited search, no heavy jobs', () => {
    expect(getFeatures(2)).toEqual({
      images: false,
      videos: false,
      search: 'limited',
      searchMaxResults: 5,
      heavyJobs: false,
    });
  });

  it.each([0, 1] as const)('level %i: nothing but the essentials', (level) => {
    const features = getFeatures(level);
    expect(features.images).toBe(false);
    expect(features.videos).toBe(false);
    expect(features.search).toBe('off');
    expect(features.searchMaxResults).toBe(0);
    expect(features.heavyJobs).toBe(false);
  });

  it.each([3, 4] as const)('level %i: everything is available', (level) => {
    expect(getFeatures(level)).toEqual({
      images: true,
      videos: true,
      search: 'full',
      searchMaxResults: 20,
      heavyJobs: true,
    });
  });

  it.each([0, 1, 2, 3, 4] as const)(
    'level %i: heavy jobs follow the rules table',
    (level) => {
      expect(getFeatures(level).heavyJobs).toBe(isAllowed(level, 'regenerate'));
    },
  );
});
