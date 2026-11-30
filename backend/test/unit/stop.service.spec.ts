import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Logger } from '@nestjs/common';
import { PAGES, StopService } from '../../src/stop/stop.service.js';
import type { EnergyLevelService } from '../../src/sites-status/energy-level.service.js';

// A StopService with a fake battery and a temporary save file
function makeStop() {
  const energy = {
    getStatus: () => ({ level: 3, percentage: 65 }),
  } as unknown as EnergyLevelService;
  const service = new StopService(energy);
  const folder = mkdtempSync(join(tmpdir(), 'stop-'));
  service.saveFile = join(folder, 'data', 'cache-save.json');
  return service;
}

describe('StopService', () => {
  beforeAll(() => {
    Logger.overrideLogger(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('does nothing at levels 1 to 4', () => {
    const kill = vi.spyOn(process, 'kill').mockImplementation(() => true);
    const service = makeStop();
    for (const level of [1, 2, 3, 4] as const) {
      service.checkLevel(level);
    }
    expect(kill).not.toHaveBeenCalled();
  });

  it('sends SIGTERM only once at level 0', () => {
    const kill = vi.spyOn(process, 'kill').mockImplementation(() => true);
    const service = makeStop();
    service.checkLevel(0);
    service.checkLevel(0);
    expect(kill).toHaveBeenCalledTimes(1);
    expect(kill).toHaveBeenCalledWith(process.pid, 'SIGTERM');
  });

  it('saves the cache then restores it', () => {
    const service = makeStop();
    const before = PAGES.map((p) => ({ ...p }));
    service.saveCache();
    PAGES.length = 0;
    service.loadCache();
    expect(PAGES).toEqual(before);
  });

  it('keeps the default cache when there is no saved file', () => {
    const service = makeStop();
    const before = PAGES.map((p) => ({ ...p }));
    service.loadCache();
    expect(PAGES).toEqual(before);
  });

  it('ignores a corrupted saved file', () => {
    const service = makeStop();
    service.saveCache();
    writeFileSync(service.saveFile, '{ not json');
    const before = PAGES.map((p) => ({ ...p }));
    expect(() => service.loadCache()).not.toThrow();
    expect(PAGES).toEqual(before);
  });
});
