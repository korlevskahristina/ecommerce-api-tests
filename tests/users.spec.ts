import { test, expect } from '../src/fixtures';
import { expectSchema } from '../src/utils/schema';
import { userSchema, userListSchema, errorSchema, sensitiveUserFields } from '../src/schemas';

const newUser = () => ({
  firstName: 'Ana',
  lastName: 'Tester',
  age: 29,
  email: `ana.tester+${Date.now()}@example.com`,
  username: `anatester${Date.now()}`,
  password: 'S3cure-pass!',
});

test.describe('Users', () => {
  test('create a user @smoke', async ({ users }) => {
    const data = newUser();
    const res = await users.add(data);

    expect(res.status()).toBe(201);
    const user = await res.json();
    expectSchema(user, userSchema);
    expect(user).toMatchObject({ firstName: data.firstName, lastName: data.lastName, email: data.email });
  });

  test('get user by id', async ({ users }) => {
    const res = await users.getById(1);
    expect(res.status()).toBe(200);
    expectSchema(await res.json(), userSchema);
  });

  test('user data does not expose the password or financial data', async ({ users }) => {
    test.fail(true, 'BUG-004: user objects include password, SSN and card details');
    const user = await (await users.getById(1)).json();
    for (const field of sensitiveUserFields) expect(user, `field "${field}"`).not.toHaveProperty(field);
  });

  test('user that does not exist returns 404', async ({ users }) => {
    const res = await users.getById(999_999);
    expect(res.status()).toBe(404);
  });

  test('PATCH updates the user', async ({ users }) => {
    const res = await users.update(1, { lastName: 'Updated' });
    expect(res.status()).toBe(200);
    expect((await res.json()).lastName).toBe('Updated');
  });

  test('DELETE marks the user as deleted', async ({ users }) => {
    const res = await users.remove(1);
    expect(res.status()).toBe(200);
    expect(await res.json()).toMatchObject({ id: 1, isDeleted: true });
  });

  test('PATCH on a user that does not exist returns 404', async ({ users }) => {
    const res = await users.update(999_999, { lastName: 'Nobody' });
    expect(res.status()).toBe(404);
    expectSchema(await res.json(), errorSchema);
  });

  test('DELETE on a user that does not exist returns 404', async ({ users }) => {
    const res = await users.remove(999_999);
    expect(res.status()).toBe(404);
  });

  test('search finds users by name', async ({ users }) => {
    const res = await users.search('emily');
    expect(res.status()).toBe(200);
    const body = await res.json();
    expectSchema(body, userListSchema);
    expect(body.users.length).toBeGreaterThan(0);
    for (const u of body.users) {
      expect(`${u.firstName} ${u.lastName} ${u.username} ${u.email}`.toLowerCase()).toContain('emily');
    }
  });

  test('search with no match returns an empty list', async ({ users }) => {
    const body = await (await users.search('zzz-no-such-user')).json();
    expect(body).toMatchObject({ users: [], total: 0 });
  });

  test('filter by a nested field returns only matching users', async ({ users }) => {
    const body = await (await users.filter('hair.color', 'Brown', { limit: 0, select: 'hair' })).json();
    expectSchema(body, userListSchema);
    expect(body.users.length).toBe(body.total);
    expect(body.total).toBeGreaterThan(0);
    for (const u of body.users) expect(u.hair.color).toBe('Brown');
  });

  /*
   * Known bug: the API accepts a user without any required fields and returns
   * 201 with empty strings. Expected: 400 with a validation message.
   * test.fail() documents the bug: the test passes while the bug exists and
   * will alert us (fail) once the bug is fixed. See BUGS.md (BUG-001).
   */
  test('creating a user with missing required fields is rejected', async ({ users }) => {
    test.fail(true, 'BUG-001: /users/add accepts empty body');
    const res = await users.add({});
    expect(res.status()).toBe(400);
  });

  test('creating a user with an invalid email is rejected', async ({ users }) => {
    test.fail(true, 'BUG-002: /users/add does not validate email format');
    const res = await users.add({ ...newUser(), email: 'not-an-email' });
    expect(res.status()).toBe(400);
  });

  test('creating a user with an existing username and email is rejected', async ({ users }) => {
    test.fail(true, 'BUG-010: /users/add accepts duplicate username and email');
    const existing = await (await users.getById(1)).json();
    const res = await users.add({ ...newUser(), username: existing.username, email: existing.email });
    expect(res.status()).toBe(400);
  });

  test('creating a user with a negative age is rejected', async ({ users }) => {
    test.fail(true, 'BUG-010: /users/add accepts a negative age');
    const res = await users.add({ ...newUser(), age: -4 });
    expect(res.status()).toBe(400);
  });
});
