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

  test('/auth/me returns the user named in the token', async ({ auth, accessToken }) => {
    const claims = JSON.parse(Buffer.from(accessToken.split('.')[1], 'base64url').toString());
    const me = await (await auth.withToken(accessToken).me()).json();
    expect(me.id).toBe(claims.id);
    expect(me.username).toBe(claims.username);
  });

  // Documents current behaviour: usernames are case-insensitive, whitespace is not trimmed.
  test('username is case-insensitive', async ({ auth }) => {
    const res = await auth.login({ username: env.username.toUpperCase(), password: env.password });
    expect(res.status()).toBe(200);
    expect((await res.json()).username).toBe(env.username);
  });

  test('username with surrounding whitespace is rejected', async ({ auth }) => {
    const res = await auth.login({ username: ` ${env.username} `, password: env.password });
    expect(res.status()).toBe(400);
  });

  test('very long credentials are rejected without a server error', async ({ auth }) => {
    const long = 'a'.repeat(10_000);
    const res = await auth.login({ username: long, password: long });
    expect(res.status()).toBe(400);
    expectSchema(await res.json(), errorSchema);
  });

  test('negative token lifetime is rejected with 400', async ({ auth }) => {
    test.fail(true, 'BUG-011: expiresInMins=-5 causes 500 with a misleading message');
    const res = await auth.login({ username: env.username, password: env.password, expiresInMins: -5 });
    expect(res.status()).toBe(400);
  });

  test.describe('refresh token errors', () => {
    test('missing refresh token is rejected with 401', async ({ auth }) => {
      const res = await auth.refresh();
      expect(res.status()).toBe(401);
      expectSchema(await res.json(), errorSchema);
    });

    test('invalid refresh token is rejected with 403', async ({ auth }) => {
      const res = await auth.refresh('garbage');
      expect(res.status()).toBe(403);
      expect(await res.json()).not.toHaveProperty('accessToken');
    });

    test('refresh token with a tampered signature is rejected with 403', async ({ auth }) => {
      const { refreshToken } = await (await auth.login({ username: env.username, password: env.password })).json();
      const [header, payload] = refreshToken.split('.');
      const res = await auth.refresh(`${header}.${payload}.tamperedSignature`);
      expect(res.status()).toBe(403);
    });
  });
});
