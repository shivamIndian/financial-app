import type { AuthResponse, UserSummary } from '@nemo/shared';
import { useAuthStore } from '../store/authStore';
import { apiRequest } from './api';

export const authService = {
  async register(input: { email: string; password: string; fullName: string }): Promise<AuthResponse> {
    const res = await apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: input,
      skipAuth: true,
    });
    await useAuthStore.getState().setSession(res.user, res.tokens);
    return res;
  },

  async login(input: { email: string; password: string }): Promise<AuthResponse> {
    const res = await apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: input,
      skipAuth: true,
    });
    await useAuthStore.getState().setSession(res.user, res.tokens);
    return res;
  },

  async fetchMe(): Promise<UserSummary> {
    const user = await apiRequest<UserSummary>('/auth/me');
    await useAuthStore.getState().updateUser(user);
    return user;
  },

  async logout(): Promise<void> {
    const refreshToken = useAuthStore.getState().refreshToken;
    try {
      await apiRequest('/auth/logout', {
        method: 'POST',
        body: { refreshToken },
      });
    } catch {
      // Clear local credentials even if token was already expired
    }
    await useAuthStore.getState().clearSession();
  },
};
