import type {
  QuarantinedService,
  Service,
  ServiceSettings,
  Site,
} from '@/app/dashboard/services/_lib/types';

const API_URL = '/api/sites';

export type ServiceControlAction = 'start' | 'stop' | 'restart';

/**
 * Sends a request to the sites API and preserves backend error messages.
 * The JSON header is only added when a request body is provided.
 */
async function request<T>(
  endpoint: string,
  method: string = 'GET',
  body?: unknown,
): Promise<T> {
  const response = await fetch(`${API_URL}${endpoint}`, {
    method,
    headers:
      body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });

  const responseText = await response.text();
  let data: unknown;
  try {
    data = responseText ? JSON.parse(responseText) : null;
  } catch {
    data = responseText;
  }

  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'message' in data
        ? Array.isArray(data.message)
          ? data.message.join(', ')
          : String(data.message)
        : typeof data === 'string' && data
          ? data
          : response.statusText;
    throw new Error(
      `Erreur API (${response.status})${message ? ` : ${message}` : ''}`,
    );
  }

  if (data === null) {
    throw new Error('Réponse API vide ou invalide');
  }
  return data as T;
}

/** Fetches the sites and their current service status. */
export function getSitesStatus(): Promise<Site[]> {
  return request<Site[]>('/status');
}

export function getHistory(): Promise<
  Array<{ date: string; message: string }>
> {
  return request<Array<{ date: string; message: string }>>('/history');
}

export function addHistory(message: string) {
  return request('/history', 'POST', { message });
}

/**
 * Get energy level
 * @returns energy level
 */
export function getEnergyLevel() {
  return request('/level');
}

/**
 * Refresh the energy level
 * @returns the energy level
 */
export function refreshEnergyLevel() {
  return request('/level/refresh', 'POST');
}

/**
 * Get all sites and services in quarantine
 * @returns all sites and services in quarantine
 */
export function getQuarantine(): Promise<QuarantinedService[]> {
  return request<QuarantinedService[]>('/quarantine');
}

/**
 * Get a site and his stats
 * @param siteId
 * @returns a site and his stats
 */
export function getSite(siteId: string) {
  return request(`/${siteId}`);
}

// Update a site
export function updateSite(siteId: string, body: unknown) {
  return request(`/${siteId}/settings`, 'POST', body);
}

// Start all services of a site
export function startSite(siteId: string) {
  return request(`/${siteId}/start`, 'POST');
}

// Stop all services of a site
export function stopSite(siteId: string) {
  return request(`/${siteId}/stop`, 'POST');
}

// Restart all services of a site
export function restartSite(siteId: string) {
  return request(`/${siteId}/restart`, 'POST');
}

// Put a website in quarantine
export function quarantineSite(siteId: string, body: unknown) {
  return request(`/${siteId}/quarantine`, 'POST', body);
}

// Release a website of quarantine
export function releaseSite(siteId: string) {
  return request(`/${siteId}/release`, 'POST');
}

/** Requests that the backend starts a specific service. */
export function startService(siteId: string, serviceId: string) {
  return request<Service>(`/${siteId}/services/${serviceId}/start`, 'POST');
}

/** Requests that the backend stops a specific service. */
export function stopService(siteId: string, serviceId: string) {
  return request<Service>(`/${siteId}/services/${serviceId}/stop`, 'POST');
}

/** Requests that the backend restarts a specific service. */
export function restartService(siteId: string, serviceId: string) {
  return request<Service>(`/${siteId}/services/${serviceId}/restart`, 'POST');
}

// Put a service in quarantine
export function quarantineService(
  siteId: string,
  serviceId: string,
  body: unknown,
) {
  return request(`/${siteId}/services/${serviceId}/quarantine`, 'POST', body);
}

// Release a service from quarantine
export function releaseService(siteId: string, serviceId: string) {
  return request(`/${siteId}/services/${serviceId}/release`, 'POST');
}

// Modifie the parameter of a service
export function updateServiceSettings(
  siteId: string,
  serviceId: string,
  body: ServiceSettings,
): Promise<Service> {
  return request<Service>(
    `/${siteId}/services/${serviceId}/settings`,
    'POST',
    body,
  );
}
