import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { StorageService } from '../../src/storage/storage.service.js';

describe('StorageService', () => {
  let previousPath: string | undefined;

  beforeEach(() => {
    previousPath = process.env.STORAGE_FILE_PATH;
    process.env.STORAGE_FILE_PATH = join(
      mkdtempSync(join(tmpdir(), 'adaptive-storage-')),
      'state.json',
    );
  });

  afterEach(() => {
    if (previousPath === undefined) delete process.env.STORAGE_FILE_PATH;
    else process.env.STORAGE_FILE_PATH = previousPath;
  });

  it('stores a default once and reloads it after a restart', () => {
    const first = new StorageService();
    expect(first.get('settings', { mode: 2 })).toEqual({ mode: 2 });
    first.setNow('settings', { mode: 4, enabled: true });

    const restarted = new StorageService();
    expect(restarted.get('settings', { mode: 0 })).toEqual({
      mode: 4,
      enabled: true,
    });
  });

  it('persists arrays and recursive compatibility updates', async () => {
    const storage = new StorageService();
    storage.setNow('calendar', { periods: [{ name: 'winter' }] });
    await storage.writingCrData('name', 'summer');

    expect(await storage.retrieveData('name')).toBe('summer');
    const file = JSON.parse(
      readFileSync(process.env.STORAGE_FILE_PATH!, 'utf8'),
    );
    expect(file.calendar.periods).toEqual([{ name: 'summer' }]);
  });
});
