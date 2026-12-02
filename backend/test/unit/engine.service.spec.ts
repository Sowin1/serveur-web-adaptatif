import { Logger } from '@nestjs/common';
import { DeferredJobs } from '../../src/engine/deferred-jobs.js';
import { EngineService } from '../../src/engine/engine.service.js';
import type { EnergyLevelService } from '../../src/sites-status/energy-level.service.js';

function makeEngine(level: number | null = 3) {
  const energy = {
    getStatus: () => ({ level }),
  } as unknown as EnergyLevelService;
  const deferred = new DeferredJobs();
  return { engine: new EngineService(energy, deferred), deferred };
}

describe('EngineService', () => {
  beforeAll(() => {
    Logger.overrideLogger(false);
  });

  it('does nothing while the battery has not been read', () => {
    const { engine } = makeEngine(null);
    engine.check();
    expect(engine.getServices().every((s) => s.online)).toBe(true);
  });

  it('cuts low priority services when the level goes down', () => {
    const { engine } = makeEngine();
    engine.handleLevel(3);
    expect(engine.handleLevel(2)).toEqual([
      '/monthly-report.pdf cut (priority 3)',
    ]);
  });

  it('restarts services when the level goes up', () => {
    const { engine } = makeEngine();
    engine.handleLevel(3);
    engine.handleLevel(1);
    expect(engine.handleLevel(3)).toEqual([
      '/catalog restarted (priority 2)',
      '/contact restarted (priority 2)',
      '/monthly-report.pdf restarted (priority 3)',
    ]);
  });

  it('does nothing when the level does not change', () => {
    const { engine } = makeEngine();
    engine.handleLevel(2);
    expect(engine.handleLevel(2)).toEqual([]);
  });

  it('remembers the current level', () => {
    const { engine } = makeEngine();
    expect(engine.getLevel()).toBe(null);
    engine.handleLevel(2);
    expect(engine.getLevel()).toBe(2);
  });

  it('defers a heavy job at level 2', async () => {
    const { engine, deferred } = makeEngine();
    engine.handleLevel(2);
    let ran = false;
    const result = await engine.runHeavy('compress', () => {
      ran = true;
    });
    expect(result).toBe('deferred');
    expect(ran).toBe(false);
    expect(deferred.size).toBe(1);
  });

  it('runs a heavy job right away at level 3', async () => {
    const { engine, deferred } = makeEngine();
    engine.handleLevel(3);
    let ran = false;
    const result = await engine.runHeavy('compress', () => {
      ran = true;
    });
    expect(result).toBe('done');
    expect(ran).toBe(true);
    expect(deferred.size).toBe(0);
  });

  it('runs the deferred jobs when the level goes back to 3', async () => {
    const { engine, deferred } = makeEngine();
    engine.handleLevel(2);
    let ran = false;
    await engine.runHeavy('compress', () => {
      ran = true;
    });
    engine.handleLevel(3);
    expect(deferred.size).toBe(0);
    expect(ran).toBe(true);
  });
});
