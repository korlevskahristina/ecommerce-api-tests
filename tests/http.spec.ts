import { test, expect } from '../src/fixtures';
import { expectSchema } from '../src/utils/schema';
import { errorSchema } from '../src/schemas';
import { env } from '../src/utils/env';

/** Robustness at the HTTP level: bad bodies, unknown routes, response headers. */
test.describe('HTTP robustness', () => {
  test('malformed JSON body is rejected with 400, not a server error', async ({ request }) => {
    const res = await request.post('/auth/login', {
      headers: { 'Content-Type': 'application/json' },
      data: '{"username":',
    });
    expect(res.status()).toBe(400);
    expectSchema(await res.json(), errorSchema);
  });

  test('form-encoded body is handled without a server error', async ({ request }) => {
    const res = await request.post('/auth/login', { form: { username: env.username, password: env.password } });
    expect(res.status()).toBeLessThan(500);
  });

  test('unknown route returns 404', async ({ request }) => {
    const res = await request.get('/no-such-route');
    expect(res.status()).toBe(404);
  });

  test('unknown route returns a JSON error body', async ({ request }) => {
    test.fail(true, 'BUG-013: unknown routes return an HTML page');
    const res = await request.get('/no-such-route');
    expect(res.headers()['content-type']).toContain('application/json');
  });

  test('unsupported method on a collection returns 404 or 405', async ({ request }) => {
    const res = await request.delete('/products');
    expect([404, 405]).toContain(res.status());
  });

  for (const path of ['/products', '/products/1', '/carts/1', '/users/1', '/products/categories']) {
    test(`GET ${path} sends JSON and security headers`, async ({ request }) => {
      const res = await request.get(path);
      const headers = res.headers();
      expect(headers['content-type']).toContain('application/json');
      expect(headers['x-content-type-options']).toBe('nosniff');
      expect(Number(headers['x-ratelimit-limit'])).toBeGreaterThan(0);
    });
  }
});
