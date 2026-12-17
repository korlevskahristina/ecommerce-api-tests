import { BaseClient } from './BaseClient';

export class UsersClient extends BaseClient {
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
