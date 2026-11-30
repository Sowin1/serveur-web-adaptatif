import { Test } from '@nestjs/testing';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { AppModule } from '../../src/app.module.js';
import { ENERGY_SOURCE } from '../../src/sites-status/energy-source.js';
import type { EnergyReading } from '../../src/sites-status/energy-source.js';
import { TASK_EXECUTOR } from '../../src/tasks/task-executor.js';
import type {
  TaskContext,
  TaskRef,
} from '../../src/tasks/task-executor.js';
import { expect } from 'vitest';

interface RunningTask {
  ctx: TaskContext;
  resolve: () => void;
  reject: (error: Error) => void;
}

describe('Optimization tasks', () => {
  let app: NestFastifyApplication;
  let reading: EnergyReading = {
    batteryId: 'test-battery',
    percentage: 60,
    charging: false,
  };
  const runs = new Map<string, RunningTask>();
  const startedWith = new Map<string, number>();

  const flush = () => new Promise((resolve) => setImmediate(resolve));

  const setBattery = async (percentage: number, charging = false) => {
    reading = { ...reading, percentage, charging };
    const result = await app.inject({
      method: 'POST',
      url: '/sites/level/refresh',
    });
    await flush();
    return result.json().level;
  };

  const getTasks = async () =>
    (await app.inject({ method: 'GET', url: '/tasks' })).json();

  const getTask = async (taskId: string) =>
    (await app.inject({ method: 'GET', url: `/tasks/${taskId}` })).json();

  const running = async () =>
    (await getTasks())
      .filter((task: any) => task.status === 'running')
      .map((task: any) => task.id);

  const action = (taskId: string, name: string) =>
    app.inject({ method: 'POST', url: `/tasks/${taskId}/${name}` });

  const settings = (taskId: string, body: unknown) =>
    app.inject({
      method: 'POST',
      url: `/tasks/${taskId}/settings`,
      headers: { 'content-type': 'application/json' },
      body: body as any,
    });

  const finish = async (taskId: string) => {
    runs.get(taskId)?.resolve();
    await flush();
  };
  
  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(ENERGY_SOURCE)
      .useValue({ read: async () => reading })
      .overrideProvider(TASK_EXECUTOR)
      .useValue({
        run: (task: TaskRef, ctx: TaskContext) =>
          new Promise<void>((resolve, reject) => {
            startedWith.set(task.id, ctx.progress);
            runs.set(task.id, { ctx, resolve, reject });
            ctx.signal.addEventListener('abort', () =>
              reject(new Error('aborted')),
            );
          }),
      })
      .compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter(),
    );

    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    await setBattery(60);
  });

  it(`Tasks, should return the queue sorted by priority`, async () => {
    const result = await app.inject({ method: 'GET', url: '/tasks' });
    expect(result.statusCode).toEqual(200);
    const tasks = result.json();
    expect(tasks.length).toBeGreaterThan(0);
    expect(tasks.map((task: any) => task.priority)).toEqual(
      tasks.map((_: any, index: number) => index + 1),
    );
    for (const task of tasks) {
      expect(task.id).toBeDefined();
      expect(task.name).toBeDefined();
      expect([0, 1, 2, 3, 4]).toContain(task.minLevel);
      expect(task.heavy).toBe(task.minLevel === 4);
      expect(typeof task.essential).toBe('boolean');
      expect(typeof task.progress).toBe('number');
    }
  });

  it(`Tasks, an unknown task should return 404`, () => {
    return app
      .inject({ method: 'GET', url: '/tasks/unknown' })
      .then((result) => {
        expect(result.statusCode).toEqual(404);
      });
  });

  it(`Tasks, at level 3 heavy tasks should wait and one task should run`, async () => {
    expect(await running()).toEqual(['sauvegarde']);
    expect((await getTask('cache')).status).toEqual('pending');
  });

  it(`Tasks, the next task should start when one finishes`, async () => {
    await finish('sauvegarde');
    const backup = await getTask('sauvegarde');
    expect(backup.status).toEqual('done');
    expect(backup.progress).toEqual(100);
    expect(backup.runs).toEqual(1);
    expect(await running()).toEqual(['journaux']);
  });

  it(`Tasks, heavy tasks should start at level 4 with the surplus`, async () => {
    expect(await setBattery(95, true)).toEqual(4);
    expect(await running()).toEqual(['cache', 'journaux']);
  });

  it(`Tasks, the progress reported by a task should be visible`, async () => {
    runs.get('cache')?.ctx.onProgress(40);
    expect((await getTask('cache')).progress).toEqual(40);
  });

  it(`Tasks, heavy tasks should be suspended when the level drops`, async () => {
    expect(await setBattery(60)).toEqual(3);
    const cache = await getTask('cache');
    expect(cache.status).toEqual('suspended');
    expect(cache.progress).toEqual(40);
    expect(await running()).toEqual(['journaux']);
  });

  it(`Tasks, a suspended task should resume from its progress`, async () => {
    await setBattery(95, true);
    expect((await getTask('cache')).status).toEqual('running');
    expect(startedWith.get('cache')).toEqual(40);
  });

  it(`Tasks, an essential task should keep running when the level drops`, async () => {
    const result = await settings('cache', { essential: true });
    expect(result.statusCode).toEqual(200);
    expect(await setBattery(30)).toEqual(2);
    expect((await getTask('cache')).status).toEqual('running');
    expect((await getTask('journaux')).status).toEqual('suspended');
  });

  it(`Tasks, every task should be suspended at level 0`, async () => {
    expect(await setBattery(3)).toEqual(0);
    expect(await running()).toEqual([]);
    expect((await getTask('cache')).status).toEqual('suspended');
  });

  it(`Tasks, the admin should pause a task`, async () => {
    await setBattery(95, true);
    const result = await action('cache', 'pause');
    expect(result.statusCode).toEqual(200);
    expect(result.json().status).toEqual('paused');
    expect(await running()).not.toContain('cache');
    await setBattery(95, true);
    expect((await getTask('cache')).status).toEqual('paused');
  });

  it(`Tasks, the admin should resume a paused task`, async () => {
    const result = await action('cache', 'resume');
    expect(result.statusCode).toEqual(200);
    expect(['running', 'suspended']).toContain(result.json().status);
  });

  it(`Tasks, a failed task should keep its error`, async () => {
    const id = (await running())[0];
    runs.get(id)?.reject(new Error('disk full'));
    await flush();
    const task = await getTask(id);
    expect(task.status).toEqual('failed');
    expect(task.lastError).toEqual('disk full');
  });

  it(`Tasks, the admin should run a finished task again`, async () => {
    const result = await action('sauvegarde', 'requeue');
    expect(result.statusCode).toEqual(200);
    expect(result.json().progress).toEqual(0);
    expect(['pending', 'running']).toContain(result.json().status);
  });

  it(`Tasks, the admin should change the priority of a task`, async () => {
    const result = await settings('audit', { priority: 1 });
    expect(result.statusCode).toEqual(200);
    expect(result.json()[0].id).toEqual('audit');
    expect(result.json()[0].priority).toEqual(1);
  });

  it(`Tasks, invalid settings should return 400`, async () => {
    for (const body of [
      {},
      { priority: 0 },
      { priority: 99 },
      { essential: 'yes' },
    ]) {
      expect((await settings('audit', body)).statusCode).toEqual(400);
    }
  });

  it(`Tasks, invalid actions should return 409`, async () => {
    expect((await action('documents', 'resume')).statusCode).toEqual(409);
    expect((await action('documents', 'requeue')).statusCode).toEqual(409);
    await action('documents', 'pause');
    expect((await action('documents', 'pause')).statusCode).toEqual(409);
  });

  afterAll(async () => {
    await app.close();
  });
});
