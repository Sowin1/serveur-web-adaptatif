const API_URL = '/api/monitoring-server';

<<<<<<< HEAD
/**
 * Sends an HTTP GET request to the API with JWT authentication.
 * @param endpoint 
 * @param token JWT authentification
 * @returns 
 */
async function request<T>(
  endpoint: string,
  token: string
): Promise<T> {
=======
async function request<T>(endpoint: string, token: string): Promise<T> {
>>>>>>> 927e59674b3dd8dcc890e0ce76d43aca2b76df53
  const response = await fetch(`${API_URL}${endpoint}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Erreur API : ${response.status}`);
  }

  return response.json();
}

/**
 * Get CPU usage
 * @param token 
 * @returns CPU usage
 */
export function getCpuUsage(token: string) {
  return request('/cpu', token);
}

/**
 * Get RAM usage
 * @param token 
 * @returns RAM usage
 */
export function getRamUsage(token: string) {
  return request('/ram', token);
}

/**
 * Get all Processes
 * @param token 
 * @returns all processes
 */
export function getProcesses(token: string) {
  return request('/process', token);
}

/**
 * Get nginx stats
 * @param token 
 * @returns nginx stat
 */
export function getNginxNetwork(token: string) {
  return request('/nginx-network', token);
}
