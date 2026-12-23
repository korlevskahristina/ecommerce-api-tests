import { test, expect } from '../src/fixtures';
import { env } from '../src/utils/env';
import { sensitiveUserFields } from '../src/schemas';

/** Builds an unsigned JWT ("alg": "none") with the given token's claims. */
function unsignedToken(token: string): string {
  const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  return `${header}.${token.split('.')[1]}.`;
}

/** Negative / security checks around the access token. */
test.describe('Access token security', () => {
  test('request without a token is rejected', async ({ auth }) => {
    const res = await auth.me();
    expect(res.status()).toBe(401);
    expect((await res.json()).message).toMatch(/token is required/i);
  });

  test('malformed token is rejected', async ({ auth }) => {
    const res = await auth.withToken('not-a-real-token').me();
    expect(res.status()).toBe(401);
  });

  test('token with a tampered signature is not accepted', async ({ auth, accessToken }) => {
    const [header, payload] = accessToken.split('.');
    const res = await auth.withToken(`${header}.${payload}.tamperedSignature`).me();
    // Security requirement (passes): the forged token never gives access.
    expect(res.ok()).toBe(false);
    expect(await res.json()).not.toHaveProperty('username');
  });

  test('token with a tampered signature returns 401, not a server error', async ({ auth, accessToken }) => {
    test.fail(true, 'BUG-003: tampered JWT causes 500 Internal Server Error');
    const [header, payload] = accessToken.split('.');
    const res = await auth.withToken(`${header}.${payload}.tamperedSignature`).me();
    expect(res.status()).toBe(401);
  });

  test('token with a modified payload (other user id) does not give access', async ({ auth, accessToken }) => {
    const [header, payload, signature] = accessToken.split('.');
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
    const forged = Buffer.from(JSON.stringify({ ...claims, id: 2 })).toString('base64url');
    const res = await auth.withToken(`${header}.${forged}.${signature}`).me();
    // We must NOT get user 2's data. (Status is 500 instead of 401: BUG-003.)
    expect(res.ok()).toBe(false);
    expect(await res.json()).not.toHaveProperty('username');
  });

  test('expired token is rejected', async ({ auth }) => {
    // Ask for a token that lives one minute, then wait until it has expired.
    test.slow(); // triples the timeout for this test
    const login = await (await auth.login({ username: env.username, password: env.password, expiresInMins: 1 })).json();
    const exp = JSON.parse(Buffer.from(login.accessToken.split('.')[1], 'base64url').toString()).exp;
    await new Promise((r) => setTimeout(r, Math.max(0, exp * 1000 - Date.now()) + 2_000));

    const res = await auth.withToken(login.accessToken).me();
    expect(res.status()).toBe(401);
    expect((await res.json()).message).toMatch(/expired/i);
  });

  test('unsigned token (alg: none) does not give access', async ({ auth, accessToken }) => {
    const res = await auth.withToken(unsignedToken(accessToken)).me();
    expect(res.ok()).toBe(false);
    expect(await res.json()).not.toHaveProperty('username');
  });

  test('unsigned token (alg: none) returns 401, not a server error', async ({ auth, accessToken }) => {
    test.fail(true, 'BUG-011: alg=none token causes 500');
    const res = await auth.withToken(unsignedToken(accessToken)).me();
    expect(res.status()).toBe(401);
  });

  test('refresh token cannot be used as an access token', async ({ auth }) => {
    test.fail(true, 'BUG-005: refresh token is accepted by /auth/me');
    const { refreshToken } = await (await auth.login({ username: env.username, password: env.password })).json();
    const res = await auth.withToken(refreshToken).me();
    expect(res.status()).toBe(401);
  });

  test('access token cannot be used as a refresh token', async ({ auth, accessToken }) => {
    test.fail(true, 'BUG-005: access token is accepted by /auth/refresh');
    const res = await auth.refresh(accessToken);
    expect(res.status()).toBe(403);
  });

  test('"bearer" scheme is case-insensitive (RFC 7235)', async ({ auth, accessToken }) => {
    test.fail(true, 'BUG-011: lowercase "bearer" causes 500');
    const res = await auth.meWithAuthorization(`bearer ${accessToken}`);
    expect(res.status()).toBe(200);
  });

  test('/auth/me does not expose the password or financial data', async ({ auth, accessToken }) => {
    test.fail(true, 'BUG-004: user objects include password, SSN and card details');
    const me = await (await auth.withToken(accessToken).me()).json();
    for (const field of sensitiveUserFields) expect(me, `field "${field}"`).not.toHaveProperty(field);
  });

  test('SQL-injection-style username does not log in', async ({ auth }) => {
    const res = await auth.login({ username: "' OR '1'='1", password: "' OR '1'='1" });
    expect(res.status()).toBe(400);
    expect(await res.json()).not.toHaveProperty('accessToken');
  });
});
