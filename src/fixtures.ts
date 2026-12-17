import { test as base, expect } from '@playwright/test';
import { AuthClient } from './clients/AuthClient';
import { ProductsClient } from './clients/ProductsClient';
import { CartsClient } from './clients/CartsClient';
import { UsersClient } from './clients/UsersClient';
import { env } from './utils/env';

interface Fixtures {
  auth: AuthClient;
  products: ProductsClient;
  carts: CartsClient;
  users: UsersClient;
  /** A fresh access token for the default test user. */
  accessToken: string;
}

/** Tests import `test` from here and get ready-made API clients as fixtures. */
export const test = base.extend<Fixtures>({
  auth: async ({ request }, use) => use(new AuthClient(request)),
  products: async ({ request }, use) => use(new ProductsClient(request)),
  carts: async ({ request }, use) => use(new CartsClient(request)),
  users: async ({ request }, use) => use(new UsersClient(request)),
  accessToken: async ({ auth }, use) => {
    const res = await auth.login({ username: env.username, password: env.password });
    expect(res.status(), 'login for accessToken fixture').toBe(200);
    await use((await res.json()).accessToken);
  },
});

export { expect };
