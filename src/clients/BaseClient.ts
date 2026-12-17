import type { APIRequestContext } from '@playwright/test';

/**
 * Base class for API clients. Keeps the HTTP details (headers, auth) in one place
 * so that tests read like business scenarios.
 */
export abstract class BaseClient {
  constructor(
    protected readonly request: APIRequestContext,
    protected token?: string,
  ) {}

  /** Returns a copy of this client that sends the given Bearer token. */
  withToken(token: string | undefined): this {
    const Ctor = this.constructor as new (r: APIRequestContext, t?: string) => this;
    return new Ctor(this.request, token);
  }

  protected headers(extra: Record<string, string> = {}): Record<string, string> {
    return this.token ? { Authorization: `Bearer ${this.token}`, ...extra } : extra;
  }
}
