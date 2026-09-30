import type { Role, UserStatus } from '@prisma/client';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: UserStatus;
  sellerProfileId: string | null;
}

export interface AppEnv {
  Variables: {
    user: AuthUser | null;
    sessionId: string | null;
    requestId: string;
  };
}
