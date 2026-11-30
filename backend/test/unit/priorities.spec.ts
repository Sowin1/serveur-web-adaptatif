import {
  SERVICES,
  cutService,
  isOnline,
  productionOrder,
  restartService,
  sortByPriorities,
  type Service,
} from '../../src/engine/priorities.js';

// Each test works on its own copy so tests do not depend on each other
function copy(): Service[] {
  return SERVICES.map((s) => ({ ...s }));
}

describe('isOnline', () => {
  it.each([
    [0, 1, false],
    [1, 1, true],
    [1, 2, false],
    [2, 2, true],
    [2, 3, false],
    [3, 3, true],
    [4, 3, true],
  ] as const)('level %i, priority %i -> %s', (level, priority, expected) => {
    expect(isOnline(level, priority)).toBe(expected);
  });
});

describe('service priorities', () => {
  it('sorts by priority, then by visits', () => {
    const mixed: Service[] = [
      { name: '/contact', priority: 2, visited: 30, online: true },
      { name: '/report', priority: 3, visited: 5, online: true },
      { name: '/catalog', priority: 2, visited: 80, online: true },
      { name: '/home', priority: 1, visited: 120, online: true },
    ];
    const names = sortByPriorities(mixed).map((s) => s.name);
    expect(names).toEqual(['/home', '/catalog', '/contact', '/report']);
  });

  it('does not change the original list when sorting', () => {
    const services = copy();
    const before = services.map((s) => s.name);
    sortByPriorities(services);
    expect(services.map((s) => s.name)).toEqual(before);
  });

  it('going down: cuts from the least to the most important', () => {
    const services = copy();
    expect(cutService(services, 3)).toEqual([]);
    expect(cutService(services, 2)).toEqual([
      '/monthly-report.pdf cut (priority 3)',
    ]);
    expect(cutService(services, 1)).toEqual([
      '/contact cut (priority 2)',
      '/catalog cut (priority 2)',
    ]);
    expect(cutService(services, 0)).toEqual(['/home cut (priority 1)']);
  });

  it('cuts nothing twice', () => {
    const services = copy();
    cutService(services, 1);
    expect(cutService(services, 1)).toEqual([]);
  });

  it('going up: restarts from the most to the least important', () => {
    const services = copy();
    cutService(services, 0);
    expect(restartService(services, 1)).toEqual([
      '/home restarted (priority 1)',
    ]);
    expect(restartService(services, 2)).toEqual([
      '/catalog restarted (priority 2)',
      '/contact restarted (priority 2)',
    ]);
    expect(restartService(services, 3)).toEqual([
      '/monthly-report.pdf restarted (priority 3)',
    ]);
  });

  it('production order: online services only, most important first', () => {
    const services = copy();
    cutService(services, 2);
    const names = productionOrder(services).map((s) => s.name);
    expect(names).toEqual(['/home', '/catalog', '/contact']);
  });
});
