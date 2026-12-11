import type { Credentials } from "@/lib/types";

const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim();

if (process.env.NODE_ENV === "production" && !configuredApiUrl) {
  throw new Error("NEXT_PUBLIC_API_URL must be set for production builds.");
}

export const API_URL = (configuredApiUrl || "http://localhost:8000/api/v1").replace(/\/$/, "");
export const TOKEN_KEY = "studyflow.access_token";
export const REFRESH_TOKEN_KEY = "studyflow.refresh_token";

let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(failedAccessToken: string): Promise<string | null> {
  const currentAccessToken = window.localStorage.getItem(TOKEN_KEY);
  if (currentAccessToken && currentAccessToken !== failedAccessToken) return currentAccessToken;

  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const refreshToken = window.localStorage.getItem(REFRESH_TOKEN_KEY);
      if (!refreshToken) {
        window.localStorage.removeItem(TOKEN_KEY);
        return null;
      }

      let response: Response;
      try {
        response = await fetch(`${API_URL}/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
      } catch {
        throw new Error("Не удалось связаться с сервером. Проверь, запущен ли бэк.");
      }
      if (!response.ok) {
        window.localStorage.removeItem(TOKEN_KEY);
        window.localStorage.removeItem(REFRESH_TOKEN_KEY);
        return null;
      }
      const credentials = await response.json() as Credentials;
      window.localStorage.setItem(TOKEN_KEY, credentials.access_token);
      window.localStorage.setItem(REFRESH_TOKEN_KEY, credentials.refresh_token);
      return credentials.access_token;
    })().finally(() => { refreshInFlight = null; });
  }

  return refreshInFlight;
}

export async function authenticatedFetch(path: string, token?: string, init: RequestInit = {}): Promise<Response> {
  const request = async (accessToken?: string) => {
    const headers = new Headers(init.headers);
    if (typeof init.body === "string") headers.set("Content-Type", "application/json");
    if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
    try {
      return await fetch(`${API_URL}${path}`, { ...init, headers });
    } catch {
      throw new Error("Не удалось связаться с сервером. Проверь, запущен ли бэк.");
    }
  };

  const response = await request(token);
  if (response.status !== 401 || !token || path === "/auth/refresh") return response;

  const refreshedToken = await refreshAccessToken(token);
  return refreshedToken ? request(refreshedToken) : response;
}

export async function apiRequest<T>(path: string, token?: string, init: RequestInit = {}): Promise<T> {
  const response = await authenticatedFetch(path, token, init);
  if (!response.ok) {
    let message = "Не получилось выполнить запрос. Попробуй ещё раз.";
    try {
      const data = await response.json();
      if (typeof data.detail === "string") message = data.detail;
    } catch {
      // Keep the readable fallback for non-JSON responses.
    }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
