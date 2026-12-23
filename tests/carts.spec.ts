import { test, expect } from '../src/fixtures';
import { expectSchema } from '../src/utils/schema';
import { cartSchema, cartListSchema, errorSchema } from '../src/schemas';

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

/** Each line's discounted total = total minus its discount, to the cent; the cart's is the sum of the lines. */
function expectDiscountsConsistent(cart: {
  products: { id: number; total: number; discountPercentage: number; discountedTotal?: number }[];
  total: number;
  discountedTotal: number;
}) {
  for (const line of cart.products) {
    expect(line.discountedTotal, `discounted total of product ${line.id}`).toBeCloseTo(
      line.total * (1 - line.discountPercentage / 100),
      1,
    );
  }
  expect(cart.discountedTotal).toBeCloseTo(cart.products.reduce((sum, l) => sum + (l.discountedTotal ?? NaN), 0), 1);
  expect(cart.discountedTotal).toBeLessThanOrEqual(cart.total);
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

  test('list carts returns a valid, paginated list', async ({ carts }) => {
    const res = await carts.list({ limit: 5, skip: 5 });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expectSchema(body, cartListSchema);
    expect(body.carts.map((c: { id: number }) => c.id)).toEqual([6, 7, 8, 9, 10]);
    for (const cart of body.carts) expectTotalsConsistent(cart);
  });

  test('carts of a user that does not exist returns 404', async ({ carts }) => {
    const res = await carts.ofUser(999_999);
    expect(res.status()).toBe(404);
  });

  test('PUT on a cart that does not exist returns 404', async ({ carts }) => {
    const res = await carts.update(999_999, [{ id: 1, quantity: 1 }]);
    expect(res.status()).toBe(404);
    expectSchema(await res.json(), errorSchema);
  });

  test('DELETE on a cart that does not exist returns 404', async ({ carts }) => {
    const res = await carts.remove(999_999);
    expect(res.status()).toBe(404);
  });

  test.describe('consistency with the product catalog', () => {
    test('stored cart: discounted totals add up', async ({ carts }) => {
      expectDiscountsConsistent(await (await carts.getById(1)).json());
    });

    test('cart lines show the same title, price and discount as the product', async ({ carts, products }) => {
      const cart = await (await carts.add(1, [{ id: 1, quantity: 2 }, { id: 5, quantity: 3 }])).json();
      for (const line of cart.products) {
        const product = await (await products.getById(line.id)).json();
        expect(line).toMatchObject({
          title: product.title,
          price: product.price,
          discountPercentage: product.discountPercentage,
        });
      }
    });

    test('new cart: discounted totals are exact to the cent', async ({ carts }) => {
      test.fail(true, 'BUG-008: /carts/add rounds discounted totals to whole units (field "discountedPrice")');
      expectDiscountsConsistent(await (await carts.add(1, [{ id: 1, quantity: 2 }, { id: 5, quantity: 3 }])).json());
    });
  });

  test.describe('input validation', () => {
    test('empty product list is rejected with 400', async ({ carts }) => {
      const res = await carts.add(1, []);
      expect(res.status()).toBe(400);
      expectSchema(await res.json(), errorSchema);
    });

    for (const quantity of [0, -2]) {
      test(`quantity ${quantity} is rejected`, async ({ carts }) => {
        test.fail(true, 'BUG-006: /carts/add accepts quantity <= 0 (0 becomes 1, negative gives negative totals)');
        const res = await carts.add(1, [{ id: 1, quantity }]);
        expect(res.status()).toBe(400);
      });
    }

    test('product that does not exist is rejected', async ({ carts }) => {
      test.fail(true, 'BUG-007: unknown product is silently dropped, 201 with an empty cart');
      const res = await carts.add(1, [{ id: 999_999, quantity: 1 }]);
      expect(res.status()).toBe(404);
    });
  });
});
