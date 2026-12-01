import type {
  EnergyStatus,
  OptimizationTask,
  TaskSettings,
  Service,
  ServiceSettings,
  Site,
  SiteSettings,
} from './types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/innovant';

export type Action = 'start' | 'stop' | 'restart';

export type ServiceAction = Action | 'release';

const TOKEN_KEY = 'innovant-project-token';

export class UnauthorizedError extends Error {}

function readToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function storeToken(token: string | null) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {}
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = readToken();
  const headers = new Headers(init?.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(`${API_URL}${path}`, {
    cache: 'no-store',
    ...init,
    headers,
  });
  const data: unknown = await res.json().catch(() => null);
  if (res.status === 401) {
    storeToken(null);
    throw new UnauthorizedError('Connexion expirée, reconnectez-vous.');
  }
  if (!res.ok) {
    const message =
      data && typeof data === 'object' && 'message' in data
        ? String(data.message)
        : `Le serveur a répondu ${res.status}`;
    throw new Error(message);
  }
  return data as T;
}

function send<T>(method: string, path: string, body?: unknown): Promise<T> {
  return request<T>(path, {
    method,
    headers:
      body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export async function login(password: string): Promise<void> {
  try {
    const data = await send<{ access_token?: string }>(
      'POST',
      '/prj-auth/login',
      { password },
    );
    if (!data.access_token) throw new Error('Réponse au mauvais format');
    storeToken(data.access_token);
  } catch (e) {
    if (e instanceof UnauthorizedError) {
      throw new Error('Mot de passe incorrect.');
    }
    throw e;
  }
}

export function logout() {
  storeToken(null);
}

export async function fetchSites(): Promise<Site[]> {
  const data = await request<unknown>('/sites/status');
  if (!Array.isArray(data)) throw new Error('Réponse au mauvais format');
  return data as Site[];
}

export function fetchLevel(): Promise<EnergyStatus> {
  return request<EnergyStatus>('/sites/level');
}

export function updateSite(
  siteId: string,
  settings: SiteSettings,
): Promise<Site[]> {
  return send<Site[]>('POST', `/sites/${siteId}/settings`, settings);
}

export function runSiteAction(siteId: string, action: Action): Promise<Site> {
  return send<Site>('POST', `/sites/${siteId}/${action}`);
}

export function runServiceAction(
  siteId: string,
  serviceId: string,
  action: ServiceAction,
): Promise<Service> {
  return send<Service>(
    'POST',
    `/sites/${siteId}/services/${serviceId}/${action}`,
  );
}

export function updateServiceSettings(
  siteId: string,
  serviceId: string,
  settings: ServiceSettings,
): Promise<Service> {
  return send<Service>(
    'POST',
    `/sites/${siteId}/services/${serviceId}/settings`,
    settings,
  );
}

export function quarantineService(
  siteId: string,
  serviceId: string,
  reason: string,
): Promise<Service> {
  return send<Service>(
    'POST',
    `/sites/${siteId}/services/${serviceId}/quarantine`,
    { reason },
  );
}

export function quarantineSite(siteId: string, reason: string): Promise<Site> {
  return send<Site>('POST', `/sites/${siteId}/quarantine`, { reason });
}

export function releaseSite(siteId: string): Promise<Site> {
  return send<Site>('POST', `/sites/${siteId}/release`);
}

export type TaskAction = 'pause' | 'resume' | 'requeue' | 'force';

export async function fetchTasks(): Promise<OptimizationTask[]> {
  const data = await request<unknown>('/tasks');
  if (!Array.isArray(data)) throw new Error('Réponse au mauvais format');
  return data as OptimizationTask[];
}

export function updateTask(
  taskId: string,
  settings: TaskSettings,
): Promise<OptimizationTask[]> {
  return send<OptimizationTask[]>(
    'POST',
    `/tasks/${taskId}/settings`,
    settings,
  );
}

export function runTaskAction(
  taskId: string,
  action: TaskAction,
): Promise<OptimizationTask> {
  return send<OptimizationTask>('POST', `/tasks/${taskId}/${action}`);
}
