import { test, expect } from '../src/fixtures';
import { expectSchema } from '../src/utils/schema';
import { loginSchema, errorSchema } from '../src/schemas';
import { env } from '../src/utils/env';

test.describe('Authentication', () => {
  test('valid login returns tokens and user data @smoke', async ({ auth }) => {
    const res = await auth.login({ username: env.username, password: env.password });

    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('application/json');
    const body = await res.json();
    expectSchema(body, loginSchema);
    expect(body.username).toBe(env.username);
    // The password must never be echoed back.
    expect(body).not.toHaveProperty('password');
  });

  test('token from login gives access to /auth/me', async ({ auth, accessToken }) => {
    const res = await auth.withToken(accessToken).me();

    expect(res.status()).toBe(200);
    expect((await res.json()).username).toBe(env.username);
  });

  test('invalid password is rejected', async ({ auth }) => {
    const res = await auth.login({ username: env.username, password: 'wrong-password' });

    expect(res.status()).toBe(400);
    const body = await res.json();
    expectSchema(body, errorSchema);
    expect(body.message).toBe('Invalid credentials');
    expect(body).not.toHaveProperty('accessToken');
  });

  test('unknown user is rejected with the same message (no user enumeration)', async ({ auth }) => {
    const res = await auth.login({ username: 'no-such-user-123', password: 'whatever' });

    expect(res.status()).toBe(400);
    expect((await res.json()).message).toBe('Invalid credentials');
  });

  // Data-driven negative tests: one test per row.
  const missing = [
    { name: 'missing password', data: { username: env.username } },
    { name: 'missing username', data: { password: env.password } },
    { name: 'empty body', data: {} },
  ];
  for (const { name, data } of missing) {
    test(`login with ${name} is rejected`, async ({ auth }) => {
      const res = await auth.login(data);
      expect(res.status()).toBe(400);
      expectSchema(await res.json(), errorSchema);
    });
  }

  test('refresh token returns a new access token', async ({ auth }) => {
    const login = await (await auth.login({ username: env.username, password: env.password })).json();

    const res = await auth.refresh(login.refreshToken);

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.accessToken).toEqual(expect.any(String));
  });
});
