import { test, expect } from '../src/fixtures';
import { expectSchema } from '../src/utils/schema';
import { userSchema } from '../src/schemas';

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
});
