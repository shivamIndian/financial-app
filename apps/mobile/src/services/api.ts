import Constants from 'expo-constants';
import { Platform } from 'react-native';
import type { ApiResponse, AuthResponse } from '@nemo/shared';
import { useAuthStore } from '../store/authStore';

function resolveDefaultApiUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl) return envUrl;

  if (Platform.OS === 'android') {
    const hostUri = Constants.expoConfig?.hostUri;
    if (hostUri) {
      const host = hostUri.split(':')[0];
      return `http://${host}:3001/api/v1`;
    }
    return 'http://10.0.2.2:3001/api/v1';
  }

  return 'http://localhost:3001/api/v1';
}

export const API_BASE_URL = resolveDefaultApiUrl();

export class ApiClientError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(message: string, status = 500, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let refreshPromise: Promise<string | null> | null = null;

export async function attemptTokenRefresh(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const { refreshToken, setSession, clearSession } = useAuthStore.getState();
    if (!refreshToken) {
      await clearSession();
      return null;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });

      if (!response.ok) {
        await clearSession();
        return null;
      }

      const json = (await response.json()) as ApiResponse<AuthResponse>;
      if (!json.success) {
        await clearSession();
        return null;
      }

      await setSession(json.data.user, json.data.tokens);
      return json.data.tokens.accessToken;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  isFormData?: boolean;
  skipAuth?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, isFormData = false, skipAuth = false } = options;
  const { accessToken } = useAuthStore.getState();

  const buildHeaders = (token?: string | null): Record<string, string> => {
    const headers: Record<string, string> = {};
    if (!isFormData) {
      headers['Content-Type'] = 'application/json';
    }
    if (!skipAuth && token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  };

  const execute = (token?: string | null) =>
    fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: buildHeaders(token),
      body: body
        ? isFormData
          ? (body as FormData)
          : JSON.stringify(body)
        : undefined,
    });

  let response = await execute(accessToken);

  if (response.status === 401 && !skipAuth) {
    const newToken = await attemptTokenRefresh();
    if (newToken) {
      response = await execute(newToken);
    }
  }

  let parsed: ApiResponse<T> | null = null;
  try {
    parsed = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new ApiClientError(
      `Request failed with status ${response.status}`,
      response.status,
      'NETWORK_PARSE_ERROR',
    );
  }

  if (!response.ok || !parsed.success) {
    const errorPayload = !parsed.success ? parsed.error : undefined;
    throw new ApiClientError(
      errorPayload?.message || 'Something went wrong. Please try again.',
      response.status,
      errorPayload?.code || 'API_ERROR',
      errorPayload?.details,
    );
  }

  return parsed.data;
}
