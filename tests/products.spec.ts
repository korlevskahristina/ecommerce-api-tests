import { test, expect } from '../src/fixtures';
import { expectSchema } from '../src/utils/schema';
import { productSchema, productListSchema, errorSchema, categoryListSchema } from '../src/schemas';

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

    test('limit=0 returns the whole catalog', async ({ products }) => {
      const body = await (await products.list({ limit: 0, select: 'id' })).json();
      expect(body.products).toHaveLength(body.total);
    });

    for (const query of [{ limit: -1 }, { skip: -1 }]) {
      test(`negative ${Object.keys(query)[0]} is rejected with 400`, async ({ products }) => {
        const res = await products.list(query);
        expect(res.status()).toBe(400);
        expectSchema(await res.json(), errorSchema);
      });
    }

    test('walking all pages returns every product exactly once', async ({ products }) => {
      const pageSize = 50;
      const { total } = await (await products.list({ limit: 1 })).json();
      const pages = await Promise.all(
        Array.from({ length: Math.ceil(total / pageSize) }, (_, i) =>
          products.list({ limit: pageSize, skip: i * pageSize, select: 'id' }).then((r) => r.json()),
        ),
      );
      const ids: number[] = pages.flatMap((p) => p.products.map((x: { id: number }) => x.id));
      expect(ids).toHaveLength(total);
      expect(new Set(ids).size).toBe(total);
    });
  });

  test('catalog data is valid for every product', async ({ products }) => {
    const body = await (await products.list({ limit: 0 })).json();
    // Schema covers price > 0, 0 <= rating <= 5, stock >= 0 for every item.
    expectSchema(body, productListSchema);
    const ids = body.products.map((p: { id: number }) => p.id);
    expect(new Set(ids).size, 'product ids are unique').toBe(ids.length);
    for (const p of body.products) {
      expect(p.discountPercentage, `discount of product ${p.id}`).toBeGreaterThanOrEqual(0);
      expect(p.discountPercentage, `discount of product ${p.id}`).toBeLessThanOrEqual(100);
    }
  });

  test('sort by price ascending', async ({ products }) => {
    const body = await (await products.list({ sortBy: 'price', order: 'asc', limit: 30 })).json();
    const prices: number[] = body.products.map((p: { price: number }) => p.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  test('sort by price descending', async ({ products }) => {
    const body = await (await products.list({ sortBy: 'price', order: 'desc', limit: 30 })).json();
    const prices: number[] = body.products.map((p: { price: number }) => p.price);
    expect(prices).toEqual([...prices].sort((a, b) => b - a));
  });

  test('sort by title ascending', async ({ products }) => {
    const body = await (await products.list({ sortBy: 'title', order: 'asc', limit: 30, select: 'title' })).json();
    const titles: string[] = body.products.map((p: { title: string }) => p.title);
    expect(titles).toEqual([...titles].sort((a, b) => a.localeCompare(b)));
  });

  test('invalid sort order is rejected with 400', async ({ products }) => {
    const res = await products.list({ sortBy: 'price', order: 'sideways' });
    expect(res.status()).toBe(400);
    expectSchema(await res.json(), errorSchema);
  });

  test('unknown sortBy field is rejected with 400', async ({ products }) => {
    test.fail(true, 'BUG-012: unknown sortBy is silently ignored');
    const res = await products.list({ sortBy: 'no-such-field' });
    expect(res.status()).toBe(400);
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

  test('search ignores case', async ({ products }) => {
    const lower = await (await products.search('phone')).json();
    const upper = await (await products.search('PHONE')).json();
    expect(upper.total).toBe(lower.total);
  });

  test('search with no match returns an empty list', async ({ products }) => {
    const body = await (await products.search('zzz-no-such-product')).json();
    expect(body).toMatchObject({ products: [], total: 0 });
  });

  for (const q of ['a&b', '100%', '<script>', "' OR 1=1 --"]) {
    test(`search with special characters (${q}) is handled without a server error`, async ({ products }) => {
      const res = await products.search(q);
      expect(res.status()).toBe(200);
      expectSchema(await res.json(), productListSchema);
    });
  }

  test.describe('categories', () => {
    test('category list is valid and matches the slug list', async ({ products }) => {
      const categories = await (await products.categories()).json();
      expectSchema<{ slug: string }[]>(categories, categoryListSchema);
      const slugs = await (await products.categoryList()).json();
      expect(categories.map((c) => c.slug)).toEqual(slugs);
    });

    test('every product belongs to exactly one listed category', async ({ products }) => {
      const slugs: string[] = await (await products.categoryList()).json();
      const { total } = await (await products.list({ limit: 1 })).json();
      const perCategory = await Promise.all(slugs.map((s) => products.byCategory(s).then((r) => r.json())));
      for (const [i, body] of perCategory.entries()) {
        expect(body.total, `products in "${slugs[i]}"`).toBeGreaterThan(0);
      }
      expect(perCategory.reduce((sum, b) => sum + b.total, 0)).toBe(total);
    });

    test('unknown category returns an empty list', async ({ products }) => {
      const res = await products.byCategory('no-such-category');
      expect(res.status()).toBe(200);
      expect(await res.json()).toMatchObject({ products: [], total: 0 });
    });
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

    test('PATCH on a product that does not exist returns 404', async ({ products }) => {
      const res = await products.update(999_999, { price: 1 });
      expect(res.status()).toBe(404);
      expectSchema(await res.json(), errorSchema);
    });

    test('DELETE on a product that does not exist returns 404', async ({ products }) => {
      const res = await products.remove(999_999);
      expect(res.status()).toBe(404);
    });

    for (const price of ['abc', -5]) {
      test(`POST with an invalid price (${JSON.stringify(price)}) is rejected`, async ({ products }) => {
        test.fail(true, 'BUG-009: /products/add does not validate price');
        const res = await products.add({ title: 'QA Test Mug', price, category: 'kitchen' });
        expect(res.status()).toBe(400);
      });
    }
  });
});
