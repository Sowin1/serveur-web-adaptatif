const API_URL = "/api/monitoring-server";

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

// CPU
export function getCpuUsage(token: string) {
  return request("/cpu", token);
}

// RAM
export function getRamUsage(token: string) {
  return request("/ram", token);
}

// Processes
export function getProcesses(token: string) {
  return request("/process", token);
}

// Nginx network
export function getNginxNetwork(token: string) {
  return request("/nginx-network", token);
}