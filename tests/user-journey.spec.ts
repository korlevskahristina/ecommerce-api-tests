import { test, expect } from '../src/fixtures';
import { expectSchema } from '../src/utils/schema';
import { cartSchema } from '../src/schemas';
import { env } from '../src/utils/env';

/** End to end: the calls a shopper's app makes, chained the way a real session does. */
test('shopper logs in, finds a product and adds it to a cart @smoke', async ({ auth, products, carts }) => {
  const login = await auth.login({ username: env.username, password: env.password });
  expect(login.status()).toBe(200);
  const { accessToken } = await login.json();

  const me = await (await auth.withToken(accessToken).me()).json();
  expect(me.username).toBe(env.username);

  const existing = await carts.ofUser(me.id);
  expect(existing.status()).toBe(200);

  const found = await (await products.search('phone')).json();
  expect(found.products.length).toBeGreaterThan(0);
  const product = found.products[0];

  const res = await carts.add(me.id, [{ id: product.id, quantity: 2 }]);
  expect(res.status()).toBe(201);
  const cart = await res.json();
  expectSchema(cart, cartSchema);
  expect(cart.userId).toBe(me.id);
  expect(cart.products).toEqual([expect.objectContaining({ id: product.id, price: product.price, quantity: 2 })]);
  expect(cart.total).toBeCloseTo(product.price * 2, 2);
});
