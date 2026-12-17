import { test, expect } from '../src/fixtures';
import { env } from '../src/utils/env';
import type { ProductsClient } from '../src/clients/ProductsClient';

/**
 * Basic response-time checks. These are not load tests: they catch an endpoint
 * that suddenly becomes much slower. The limit can be changed with MAX_RESPONSE_MS.
 */
const MAX_MS = Number(process.env.MAX_RESPONSE_MS ?? 2_000);

async function timed<T>(call: () => Promise<T>): Promise<{ result: T; ms: number }> {
  const start = performance.now();
  const result = await call();
  return { result, ms: Math.round(performance.now() - start) };
}

test.describe('Response times', () => {
  const endpoints: { name: string; call: (products: ProductsClient) => Promise<unknown> }[] = [
    { name: 'product list', call: (p) => p.list() },
    { name: 'product by id', call: (p) => p.getById(1) },
    { name: 'product search', call: (p) => p.search('phone') },
  ];

  for (const endpoint of endpoints) {
    test(`${endpoint.name} responds within the limit`, async ({ products }) => {
      const { ms } = await timed(() => endpoint.call(products));
      test.info().annotations.push({ type: 'response time', description: `${ms} ms` });
      expect(ms, `${endpoint.name} took ${ms} ms`).toBeLessThan(MAX_MS);
    });
  }

  test('login responds within the limit', async ({ auth }) => {
    const { result, ms } = await timed(() => auth.login({ username: env.username, password: env.password }));
    test.info().annotations.push({ type: 'response time', description: `${ms} ms` });
    expect(result.status()).toBe(200);
    expect(ms).toBeLessThan(MAX_MS);
  });

  test('10 parallel product requests all succeed within the limit', async ({ products }) => {
    const { result, ms } = await timed(() => Promise.all(Array.from({ length: 10 }, (_, i) => products.getById(i + 1))));
    test.info().annotations.push({ type: 'total time for 10 requests', description: `${ms} ms` });
    for (const res of result) expect(res.status()).toBe(200);
    expect(ms).toBeLessThan(MAX_MS * 2);
  });
});
