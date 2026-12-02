const API_URL = '/api/sites';

async function request<T>(endpoint: string, method: string = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(`${API_URL}${endpoint}`, {
    method,
    headers: body !== undefined
      ? {
          'Content-Type': 'application/json',
        }
      : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Erreur API : ${response.status}`);
  }

  return response.json();
}


export function getHistory() {
  return request('/history');
}

export function addHistory(message: string) {
  return request('/history', 'POST', { message });
}

/**
 * Get all sites and their informations
 * @returns all sites and their informations
 */
export function getSitesStatus() {
  return request('/status');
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
export function getQuarantine() {
  return request('/quarantine');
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

// Start a service
export function startService(siteId: string, serviceId: string) {
  return request(`/${siteId}/services/${serviceId}/start`, 'POST');
}

// Stop a service
export function stopService(siteId: string, serviceId: string) {
  return request(`/${siteId}/services/${serviceId}/stop`, 'POST');
}

// Restart a service
export function restartService(siteId: string, serviceId: string) {
  return request(`/${siteId}/services/${serviceId}/restart`, 'POST');
}

// Put a service in quarantine
export function quarantineService(siteId: string, serviceId: string, body: unknown) {
  return request(`/${siteId}/services/${serviceId}/quarantine`, 'POST', body);
}

// Release a service from quarantine
export function releaseService(siteId: string, serviceId: string) {
  return request(`/${siteId}/services/${serviceId}/release`, 'POST');
}

// Modifie the parameter of a service
export function updateServiceSettings(siteId: string, serviceId: string, body: { minLevel: number }) {
  return request(`/${siteId}/services/${serviceId}/settings`, 'POST', body);
}

