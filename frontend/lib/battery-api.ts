const API_URL = '/api/battery';

export interface LoginResponse {
  access_token: string;
}

<<<<<<< HEAD
/**
 * Sends an HTTP GET request to the API with JWT authentication.
 * @param endpoint API
 * @param token JWT authentification
 * @returns 
 */
=======
>>>>>>> 927e59674b3dd8dcc890e0ce76d43aca2b76df53
async function request<T>(endpoint: string, token: string): Promise<T> {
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
 * Login for the battery
 * @param password 
 * @returns if you are connected or not
 */
export async function login(password: string): Promise<string> {
  const response = await fetch(`${API_URL}/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ password }),
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error("Échec de la connexion à l'API batterie");
  }

  const data: LoginResponse = await response.json();

  return data.access_token;
}

/**
 * Get list of all batteries
 * @param token 
 * @returns all batteries
 */
export function getBatteries(token: string) {
  return request('/list', token);
}

/**
 * Give all datas of a battery
 * @param id of the battery
 * @param token 
 * @returns all datas about battery
 */
export function getBattery(id: string, token: string) {
  return request(`/${id}`, token);
}
