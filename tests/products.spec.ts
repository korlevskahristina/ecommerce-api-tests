import { test, expect } from '../src/fixtures';
import { expectSchema } from '../src/utils/schema';
import { productSchema, productListSchema, errorSchema } from '../src/schemas';

test.describe('Products', () => {
  test('get all products returns a valid, paginated list @smoke', async ({ products }) => {
    const res = await products.list();

    expect(res.status()).toBe(200);
    const body = await res.json();
    expectSchema(body, productListSchema);
    expect(body.products.length).toBe(body.limit);
    expect(body.total).toBeGreaterThan(body.products.length);
  });

  test('get product by id', async ({ products }) => {
    const res = await products.getById(1);

    expect(res.status()).toBe(200);
    const product = await res.json();
    expectSchema(product, productSchema);
    expect(product.id).toBe(1);
  });

  test('product that does not exist returns 404', async ({ products }) => {
    const res = await products.getById(999_999);

    expect(res.status()).toBe(404);
    const body = await res.json();
    expectSchema(body, errorSchema);
    expect(body.message).toContain('999999');
  });

  test('non-numeric product id is handled without a server error', async ({ products }) => {
    const res = await products.getById('abc');
    expect(res.status()).toBeLessThan(500);
  });

  test.describe('pagination (boundary values)', () => {
    test('limit=5&skip=10 returns products 11-15', async ({ products }) => {
      const body = await (await products.list({ limit: 5, skip: 10 })).json();
      expect(body.products.map((p: { id: number }) => p.id)).toEqual([11, 12, 13, 14, 15]);
    });

    test('limit=1 returns exactly one product', async ({ products }) => {
      const body = await (await products.list({ limit: 1 })).json();
      expect(body.products).toHaveLength(1);
    });

    test('skip beyond the last product returns an empty list', async ({ products }) => {
      const { total } = await (await products.list({ limit: 1 })).json();
      const body = await (await products.list({ skip: total })).json();
      expect(body.products).toEqual([]);
    });

    test('invalid limit is rejected with 400', async ({ products }) => {
      const res = await products.list({ limit: 'abc' });
      expect(res.status()).toBe(400);
      expectSchema(await res.json(), errorSchema);
    });
  });

  test('sort by price ascending', async ({ products }) => {
    const body = await (await products.list({ sortBy: 'price', order: 'asc', limit: 30 })).json();
    const prices: number[] = body.products.map((p: { price: number }) => p.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  test('select returns only the requested fields', async ({ products }) => {
    const body = await (await products.list({ limit: 3, select: 'title,price' })).json();
    for (const p of body.products) {
      expect(Object.keys(p).sort()).toEqual(['id', 'price', 'title']);
    }
  });

  test('search finds products by keyword', async ({ products }) => {
    const body = await (await products.search('phone')).json();
    expect(body.products.length).toBeGreaterThan(0);
    for (const p of body.products) {
      expect(`${p.title} ${p.description} ${p.category}`.toLowerCase()).toContain('phone');
    }
  });

  test('filter by category returns only that category', async ({ products }) => {
    const body = await (await products.byCategory('smartphones')).json();
    expect(body.products.length).toBeGreaterThan(0);
    expect(new Set(body.products.map((p: { category: string }) => p.category))).toEqual(new Set(['smartphones']));
  });

  test.describe('write operations (simulated by DummyJSON, nothing is saved)', () => {
    test('POST creates a product', async ({ products }) => {
      const res = await products.add({ title: 'QA Test Mug', price: 12.5, category: 'kitchen' });
      expect(res.status()).toBe(201);
      expect(await res.json()).toMatchObject({ id: expect.any(Number), title: 'QA Test Mug', price: 12.5 });
    });

    test('PUT replaces a product', async ({ products }) => {
      const res = await products.replace(1, { title: 'Replaced title' });
      expect(res.status()).toBe(200);
      expect((await res.json()).title).toBe('Replaced title');
    });

    test('PATCH updates one field and keeps the others', async ({ products }) => {
      const original = await (await products.getById(1)).json();
      const res = await products.update(1, { price: 1.23 });
      expect(res.status()).toBe(200);
      const updated = await res.json();
      expect(updated.price).toBe(1.23);
      expect(updated.title).toBe(original.title);
    });

    test('DELETE marks the product as deleted', async ({ products }) => {
      const res = await products.remove(1);
      expect(res.status()).toBe(200);
      expect(await res.json()).toMatchObject({ id: 1, isDeleted: true, deletedOn: expect.any(String) });
    });
  });
});
