import { BaseClient } from './BaseClient';

export interface CartLine {
  id: number;
  quantity: number;
}

export class CartsClient extends BaseClient {
  list(query: { limit?: number; skip?: number } = {}) {
    return this.request.get('/carts', { params: query });
  }

  getById(id: number) {
    return this.request.get(`/carts/${id}`);
  }

  ofUser(userId: number) {
    return this.request.get(`/carts/user/${userId}`);
  }

  add(userId: number, products: CartLine[]) {
    return this.request.post('/carts/add', { data: { userId, products } });
  }

  /** merge=true keeps the existing products and adds/updates the given ones. */
  update(id: number, products: CartLine[], merge = true) {
    return this.request.put(`/carts/${id}`, { data: { merge, products } });
  }

  remove(id: number) {
    return this.request.delete(`/carts/${id}`);
  }
}
