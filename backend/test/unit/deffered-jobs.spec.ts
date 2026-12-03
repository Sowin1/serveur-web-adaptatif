import { Logger } from '@nestjs/common';
import { DeferredJobs } from '../../src/engine/deferred-jobs.js';

describe('DeferredJobs', () => {
  beforeAll(() => {
    Logger.overrideLogger(false);
  });

  it('keeps jobs until flush', () => {
    const jobs = new DeferredJobs();
    jobs.defer('a', () => undefined);
    jobs.defer('b', () => undefined);
    expect(jobs.size).toBe(2);
  });

  it('runs the jobs one at a time, in order, then empties the queue', async () => {
    const jobs = new DeferredJobs();
    const order: string[] = [];
    jobs.defer('a', async () => {
      order.push('a');
    });
    jobs.defer('b', () => {
      order.push('b');
    });
    expect(await jobs.flush()).toEqual(['a', 'b']);
    expect(order).toEqual(['a', 'b']);
    expect(jobs.size).toBe(0);
  });

  it('keeps going when a job fails', async () => {
    const jobs = new DeferredJobs();
    jobs.defer('bad', () => {
      throw new Error('boom');
    });
    jobs.defer('good', () => undefined);
    expect(await jobs.flush()).toEqual(['good']);
  });
});
