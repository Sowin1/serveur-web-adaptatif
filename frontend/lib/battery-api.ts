const API_URL = "/api/battery";

export interface LoginResponse {
  access_token: string;
}

async function request<T>(
  endpoint: string,
  token: string
): Promise<T> {
  const response = await fetch(`${API_URL}${endpoint}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Erreur API : ${response.status}`);
  }

  return response.json();
}

// login
export async function login(password: string): Promise<string> {
  const response = await fetch(`${API_URL}/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ password }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Échec de la connexion à l'API batterie");
  }

  const data: LoginResponse = await response.json();

  return data.access_token;
}

// List of batteries
export function getBatteries(token: string) {
  return request("/list", token);
}

// Data for a battery
export function getBattery(id: string, token: string) {
  return request(`/${id}`, token);
}
