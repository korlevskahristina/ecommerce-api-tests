import { test, expect } from '../src/fixtures';
import { expectSchema } from '../src/utils/schema';
import { cartSchema } from '../src/schemas';

/** Totals must add up: this is the business logic a shop cannot get wrong. */
function expectTotalsConsistent(cart: {
  products: { price: number; quantity: number; total: number }[];
  total: number;
  totalProducts: number;
  totalQuantity: number;
}) {
  for (const line of cart.products) {
    expect(line.total).toBeCloseTo(line.price * line.quantity, 2);
  }
  expect(cart.total).toBeCloseTo(cart.products.reduce((sum, l) => sum + l.total, 0), 2);
  expect(cart.totalProducts).toBe(cart.products.length);
  expect(cart.totalQuantity).toBe(cart.products.reduce((sum, l) => sum + l.quantity, 0));
}

test.describe('Cart', () => {
  test('add a product to a new cart @smoke', async ({ carts }) => {
    const res = await carts.add(1, [{ id: 1, quantity: 2 }]);

    expect(res.status()).toBe(201);
    const cart = await res.json();
    expectSchema(cart, cartSchema);
    expect(cart.userId).toBe(1);
    expect(cart.products).toEqual([expect.objectContaining({ id: 1, quantity: 2 })]);
    expectTotalsConsistent(cart);
  });

  test('cart with several products calculates totals correctly', async ({ carts }) => {
    const cart = await (await carts.add(1, [
      { id: 1, quantity: 1 },
      { id: 2, quantity: 3 },
      { id: 3, quantity: 2 },
    ])).json();

    expect(cart.totalProducts).toBe(3);
    expect(cart.totalQuantity).toBe(6);
    expectTotalsConsistent(cart);
  });

  test('update the quantity of a product in a cart', async ({ carts }) => {
    const before = await (await carts.getById(1)).json();
    const productId = before.products[0].id;

    const res = await carts.update(1, [{ id: productId, quantity: 7 }]);

    expect(res.status()).toBe(200);
    const after = await res.json();
    expect(after.products.find((p: { id: number }) => p.id === productId).quantity).toBe(7);
    expectTotalsConsistent(after);
  });

  test('replace the cart contents (merge=false) removes the other products', async ({ carts }) => {
    const after = await (await carts.update(1, [{ id: 5, quantity: 1 }], false)).json();
    expect(after.products).toHaveLength(1);
    expect(after.products[0].id).toBe(5);
  });

  test('remove (delete) a cart', async ({ carts }) => {
    const res = await carts.remove(1);
    expect(res.status()).toBe(200);
    expect(await res.json()).toMatchObject({ id: 1, isDeleted: true });
  });

  test("get a user's carts", async ({ carts }) => {
    const body = await (await carts.ofUser(33)).json();
    for (const cart of body.carts) expect(cart.userId).toBe(33);
  });

  test('cart that does not exist returns 404', async ({ carts }) => {
    const res = await carts.getById(999_999);
    expect(res.status()).toBe(404);
  });

  test('adding a cart for a user that does not exist is rejected', async ({ carts }) => {
    const res = await carts.add(999_999, [{ id: 1, quantity: 1 }]);
    expect(res.status()).toBe(404);
  });
});
