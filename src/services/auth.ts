import { api } from '@/lib/api';
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from '@shared/schemas/auth';
import type { SessionUser } from '@shared/types';

export interface SessionInfo {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  lastUsedAt: string;
  current: boolean;
}

export const authService = {
  me: () => api.get<{ user: SessionUser | null }>('/auth/me').then((r) => r.user),
  login: (input: LoginInput) =>
    api.post<{ user: SessionUser }>('/auth/login', input).then((r) => r.user),
  register: (input: RegisterInput) =>
    api.post<{ user: SessionUser }>('/auth/register', input).then((r) => r.user),
  logout: () => api.post<{ loggedOut: boolean }>('/auth/logout'),
  forgotPassword: (input: ForgotPasswordInput) =>
    api.post<{ message: string; devResetUrl?: string }>('/auth/forgot-password', input),
  resetPassword: (input: ResetPasswordInput) =>
    api.post<{ message: string }>('/auth/reset-password', input),
  changePassword: (input: ChangePasswordInput) =>
    api.post<{ message: string }>('/auth/change-password', input),
  sessions: () => api.get<SessionInfo[]>('/auth/sessions'),
  revokeSession: (id: string) => api.delete<{ revoked: boolean }>(`/auth/sessions/${id}`),
  revokeOthers: () => api.post<{ revoked: number }>('/auth/sessions/revoke-others'),
};
