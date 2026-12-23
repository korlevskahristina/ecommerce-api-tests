import { BaseClient } from './BaseClient';

export interface ProductQuery {
  limit?: number | string;
  skip?: number | string;
  sortBy?: string;
  order?: 'asc' | 'desc' | string;
  select?: string;
}

export class ProductsClient extends BaseClient {
  list(query: ProductQuery = {}) {
    return this.request.get('/products', { params: query as Record<string, string | number> });
  }

  getById(id: number | string) {
    return this.request.get(`/products/${id}`);
  }

  search(q: string) {
    return this.request.get('/products/search', { params: { q } });
  }

  /** Categories as objects: { slug, name, url }. */
  categories() {
    return this.request.get('/products/categories');
  }

  /** Category slugs only. */
  categoryList() {
    return this.request.get('/products/category-list');
  }

  byCategory(category: string) {
    return this.request.get(`/products/category/${category}`);
  }

  add(product: Record<string, unknown>) {
    return this.request.post('/products/add', { data: product });
  }

  update(id: number, changes: Record<string, unknown>) {
    return this.request.patch(`/products/${id}`, { data: changes });
  }

  replace(id: number, product: Record<string, unknown>) {
    return this.request.put(`/products/${id}`, { data: product });
  }

  remove(id: number) {
    return this.request.delete(`/products/${id}`);
  }
}
