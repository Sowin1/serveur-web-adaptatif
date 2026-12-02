import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { AppModule } from '../../src/app.module.js';
import { ENERGY_SOURCE } from '../../src/sites-status/energy-source.js';
import type { EnergyReading } from '../../src/sites-status/energy-source.js';
import { TASK_EXECUTOR } from '../../src/tasks/task-executor.js';
import type { TaskContext, TaskRef } from '../../src/tasks/task-executor.js';
import { expect } from 'vitest';

interface RunningTask {
  ctx: TaskContext;
  resolve: () => void;
  reject: (error: Error) => void;
}

describe('Optimization tasks', () => {
  let app: NestFastifyApplication;
  let token = '';

  const api = (options: {
    method: 'GET' | 'POST';
    url: string;
    headers?: Record<string, string>;
    body?: any;
  }) =>
    app.inject({
      ...options,
      headers: { ...options.headers, authorization: `Bearer ${token}` },
    });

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
    const result = await api({
      method: 'POST',
      url: '/sites/level/refresh',
    });
    await flush();
    return result.json().level;
  };

  const getTasks = async () =>
    (await api({ method: 'GET', url: '/tasks' })).json();

  const getTask = async (taskId: string) =>
    (await api({ method: 'GET', url: `/tasks/${taskId}` })).json();

  const running = async () =>
    (await getTasks())
      .filter((task: any) => task.status === 'running')
      .map((task: any) => task.id);

  const action = (taskId: string, name: string) =>
    api({ method: 'POST', url: `/tasks/${taskId}/${name}` });

  const settings = (taskId: string, body: unknown) =>
    api({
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
    const login = await app.inject({
      method: 'POST',
      url: '/prj-auth/login',
      headers: { 'content-type': 'application/json' },
      body: {
        password: `${moduleRef.get(ConfigService).get<string>('AUTH_PROJECT') ?? ''}`,
      },
    });
    token = login.json().access_token;
    await setBattery(60);
  });

  it(`Tasks, heavy tasks should start at level 4 with the surplus`, async () => {
    if ((await getTask('sauvegarde')).status === 'running') {
      await finish('sauvegarde');
    }
    expect(await setBattery(95, true)).toEqual(4);
    const ids = await running();
    expect(ids).toContain('compression');
    expect(ids.length).toBeLessThanOrEqual(2);
  });

  it(`Tasks, the progress reported by a task should be visible`, async () => {
    runs.get('compression')?.ctx.onProgress(40);
    expect((await getTask('compression')).progress).toEqual(40);
  });

  it(`Tasks, every task should be suspended at level 0`, async () => {
    expect(await setBattery(3)).toEqual(0);
    expect(await running()).toEqual([]);
    expect((await getTask('compression')).status).toEqual('suspended');
  });

  it(`Tasks, the admin should resume a paused task`, async () => {
    if ((await getTask('compression')).status !== 'paused') {
      await action('compression', 'pause');
    }
    const result = await action('compression', 'resume');
    expect(result.statusCode).toEqual(200);
    expect(['pending', 'running', 'suspended']).toContain(result.json().status);
  });

  it(`Tasks, the admin should be able to run a finished task again`, async () => {
    await setBattery(60);
    const backup = await getTask('sauvegarde');
    if (backup.status !== 'done' && backup.status !== 'failed') {
      if (backup.status !== 'running') await action('sauvegarde', 'force');
      await finish('sauvegarde');
    }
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

  it(`Tasks, forcing should be refused at level 0`, async () => {
    expect(await setBattery(3)).toEqual(0);
    expect((await action('audit', 'force')).statusCode).toEqual(409);
  });

  it(`Tasks, the routes should return 401 without a token`, async () => {
    for (const [method, url] of [
      ['GET', '/tasks'],
      ['GET', '/tasks/compression'],
      ['POST', '/tasks/compression/pause'],
      ['POST', '/tasks/compression/force'],
      ['POST', '/tasks/compression/settings'],
    ] as const) {
      const result = await app.inject({ method, url });
      expect(result.statusCode).toEqual(401);
    }
  });

  afterAll(async () => {
    await app.close();
  });
});
