import type { ExecutionContext } from '@nestjs/common';
import { ServiceUnavailableException } from '@nestjs/common';
import type { EngineService } from '../../src/engine/engine.service.js';
import { SurvivalGuard } from '../../src/engine/survival.guard.js';

// A fake request context with a spy on the response header
function makeContext(url: string) {
  const header = vi.fn();
  const context = {
    switchToHttp: () => ({
      getRequest: () => ({ url }),
      getResponse: () => ({ header }),
    }),
  } as unknown as ExecutionContext;
  return { context, header };
}

function makeGuard(level: number | null) {
  const engine = { getLevel: () => level } as unknown as EngineService;
  return new SurvivalGuard(engine);
}

describe('SurvivalGuard', () => {
  it('lets everything through while the level is unknown', () => {
    const { context } = makeContext('/innovant/battery/list');
    expect(makeGuard(null).canActivate(context)).toBe(true);
  });

  it.each([2, 3, 4])('lets everything through at level %i', (level) => {
    const { context } = makeContext('/innovant/battery/list');
    expect(makeGuard(level).canActivate(context)).toBe(true);
  });

  it('lets essential routes through at level 1', () => {
    const { context } = makeContext('/innovant/sites/level');
    expect(makeGuard(1).canActivate(context)).toBe(true);
  });

  it('answers 503 with Retry-After on other routes at level 1', () => {
    const { context, header } = makeContext('/innovant/battery/list');
    expect(() => makeGuard(1).canActivate(context)).toThrow(
      ServiceUnavailableException,
    );
    expect(header).toHaveBeenCalledWith('Retry-After', '60');
  });

  it('also refuses other routes at level 0', () => {
    const { context } = makeContext('/innovant/monitoring-server/cpu');
    expect(() => makeGuard(0).canActivate(context)).toThrow(
      ServiceUnavailableException,
    );
  });
});
