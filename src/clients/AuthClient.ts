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

  /** /auth/me with a raw Authorization header value, for testing header parsing. */
  meWithAuthorization(value: string) {
    return this.request.get('/auth/me', { headers: { Authorization: value } });
  }

  refresh(refreshToken?: string) {
    return this.request.post('/auth/refresh', { data: refreshToken === undefined ? {} : { refreshToken } });
  }
}
