# Bugs found

Bugs found while testing the DummyJSON API. Each one has a test marked with
`test.fail()`, so the suite stays green while the bug exists and turns red
the day it is fixed (the reminder to update the test).

| ID | Title | Severity | Test |
|----|-------|----------|------|
| BUG-001 | `POST /users/add` accepts an empty body | Medium | `tests/users.spec.ts` |
| BUG-002 | `POST /users/add` accepts an invalid email | Low | `tests/users.spec.ts` |
| BUG-003 | Tampered access token causes `500` instead of `401` | Medium | `tests/auth-security.spec.ts` |

## BUG-001: `POST /users/add` accepts an empty body

**Steps**
1. `POST https://dummyjson.com/users/add` with body `{}`

**Expected:** `400 Bad Request` with a message naming the missing fields
(firstName, lastName, email, …).

**Actual:** `201 Created`; the user is "created" with empty strings and `null` age.

**Impact:** without server-side validation, incomplete records can enter the system.

## BUG-002: `POST /users/add` accepts an invalid email

**Steps**
1. `POST /users/add` with a valid user but `"email": "not-an-email"`

**Expected:** `400` with a validation message.
**Actual:** `201 Created`.

## BUG-003: Tampered access token causes `500` instead of `401`

**Steps**
1. Log in with `POST /auth/login` and take the `accessToken`.
2. Replace the token's signature part (after the second `.`) with any other text.
3. `GET /auth/me` with header `Authorization: Bearer <tampered token>`

**Expected:** `401 Unauthorized`, like for a missing or expired token.

**Actual:** `500 Internal Server Error` with `{"message":"invalid signature"}`.

**Impact:** access is correctly refused, but a 500 means an unhandled error on the
server. It also tells an attacker which check failed, and monitoring would count
these as server faults instead of rejected logins.
