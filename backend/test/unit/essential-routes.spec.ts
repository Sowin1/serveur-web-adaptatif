import { isEssential } from '../../src/engine/essential-routes.js';

describe('isEssential', () => {
  it.each([
    ['/innovant', true],
    ['/innovant/', true],
    ['/innovant/sites/level', true],
    ['/innovant/sites/level?refresh=1', true],
    ['/innovant/sites/level/refresh', true],
    ['/innovant/emergency', true],
    ['/innovant/sites/status', false],
    ['/innovant/monitoring-server/cpu', false],
    ['/innovant/battery/list', false],
    ['/', false],
    ['/innovant/energy/features', true],
  ])('%s -> %s', (url, expected) => {
    expect(isEssential(url)).toBe(expected);
  });
});
