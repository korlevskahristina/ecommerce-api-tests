import { BaseClient } from './BaseClient';

export interface Credentials {
  username: string;
  password: string;
  expiresInMins?: number;
}

export class AuthClient extends BaseClient {
  login(credentials: Partial<Credentials>) {
    return this.request.post('/auth/login', { data: credentials });
  }

  /** Current user; needs a token (see withToken). */
  me() {
    return this.request.get('/auth/me', { headers: this.headers() });
  }

  refresh(refreshToken: string) {
    return this.request.post('/auth/refresh', { data: { refreshToken } });
  }
}
