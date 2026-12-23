import { BaseClient } from './BaseClient';

export class UsersClient extends BaseClient {
  search(q: string) {
    return this.request.get('/users/search', { params: { q } });
  }

  /** key may be nested, e.g. 'hair.color'. */
  filter(key: string, value: string, query: { limit?: number; select?: string } = {}) {
    return this.request.get('/users/filter', { params: { key, value, ...query } });
  }

  getById(id: number | string) {
    return this.request.get(`/users/${id}`);
  }

  add(user: Record<string, unknown>) {
    return this.request.post('/users/add', { data: user });
  }

  update(id: number, changes: Record<string, unknown>) {
    return this.request.patch(`/users/${id}`, { data: changes });
  }

  remove(id: number) {
    return this.request.delete(`/users/${id}`);
  }
}
