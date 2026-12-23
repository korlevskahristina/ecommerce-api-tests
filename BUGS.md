# Bugs found

Bugs found while testing the DummyJSON API. Each one has a test marked with
`test.fail()`, so the suite stays green while the bug exists and turns red
the day it is fixed (the reminder to update the test).

| ID | Title | Severity | Test |
|----|-------|----------|------|
| BUG-001 | `POST /users/add` accepts an empty body | Medium | `tests/users.spec.ts` |
| BUG-002 | `POST /users/add` accepts an invalid email | Low | `tests/users.spec.ts` |
| BUG-003 | Tampered access token causes `500` instead of `401` | Medium | `tests/auth-security.spec.ts` |
| BUG-004 | User data exposes password, SSN and card details | **High** | `tests/users.spec.ts`, `tests/auth-security.spec.ts` |
| BUG-005 | Refresh and access tokens are interchangeable | **High** | `tests/auth-security.spec.ts` |
| BUG-006 | Cart accepts quantity 0 and negative quantities | **High** | `tests/carts.spec.ts` |
| BUG-007 | Cart silently drops a product that does not exist | Medium | `tests/carts.spec.ts` |
| BUG-008 | New cart rounds discounted totals to whole units | Medium | `tests/carts.spec.ts` |
| BUG-009 | `POST /products/add` accepts an invalid price | Medium | `tests/products.spec.ts` |
| BUG-010 | `POST /users/add` accepts duplicate username/email and negative age | Medium | `tests/users.spec.ts` |
| BUG-011 | Other invalid auth input causes `500` instead of `4xx` | Medium | `tests/auth.spec.ts`, `tests/auth-security.spec.ts` |
| BUG-012 | Unknown `sortBy` field is silently ignored | Low | `tests/products.spec.ts` |
| BUG-013 | Unknown routes return an HTML page instead of JSON | Low | `tests/http.spec.ts` |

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

## BUG-004: User data exposes password, SSN and card details

**Steps**
1. `GET /users/1` (no authentication needed), or `GET /auth/me` with a valid token.

**Expected:** public profile fields only; secrets are never returned.

**Actual:** `200` with `password` in plain text, `ssn`, and `bank` (card number, expiry, IBAN).

**Impact:** anyone can read every user's password and payment data. Passwords
also appear to be stored unhashed.

## BUG-005: Refresh and access tokens are interchangeable

**Steps**
1. Log in and take both `accessToken` and `refreshToken`.
2. `GET /auth/me` with `Authorization: Bearer <refreshToken>`.
3. `POST /auth/refresh` with `{"refreshToken": "<accessToken>"}`.

**Expected:** `401` in step 2 and `403` in step 3: each token type only works where it is meant to.

**Actual:** both return `200`.

**Impact:** refresh tokens are long-lived; if one leaks, it works directly as an
access token, and a short-lived access token can be turned into new tokens forever.

## BUG-006: Cart accepts quantity 0 and negative quantities

**Steps**
1. `POST /carts/add` with `{"userId": 1, "products": [{"id": 1, "quantity": -2}]}`
2. Repeat with `"quantity": 0`.

**Expected:** `400` with a validation message.

**Actual:** `201`. Quantity `-2` gives a line total and cart total of `-19.98`;
quantity `0` is silently changed to `1`.

**Impact:** negative totals could turn a purchase into a refund; silently changing
the quantity puts items in the cart the customer did not ask for.

## BUG-007: Cart silently drops a product that does not exist

**Steps**
1. `POST /carts/add` with `{"userId": 1, "products": [{"id": 999999, "quantity": 1}]}`

**Expected:** `404` (or `400`) naming the unknown product.

**Actual:** `201` with an empty cart (`products: []`, `total: 0`). An explicitly empty
product list is rejected with `400 "products can not be empty"`, so the behaviour is inconsistent.

**Impact:** the client is told the product was added when it was not.

## BUG-008: New cart rounds discounted totals to whole units

**Steps**
1. `POST /carts/add` with products `1` (quantity 2) and `5` (quantity 3).

**Expected:** like stored carts (`GET /carts/1`): each line has `discountedTotal` to the
cent, e.g. 19.98 × (1 − 10.48 %) = `17.89`, and the cart's `discountedTotal` is their sum (`41.77`).

**Actual:** lines have a differently named field `discountedPrice` with whole numbers
(`18`, `24`) and the cart's `discountedTotal` is `42`.

**Impact:** the customer is charged a different amount than the line items show
(here 0.23 too much); the field name differs between endpoints.

## BUG-009: `POST /products/add` accepts an invalid price

**Steps**
1. `POST /products/add` with `{"title": "x", "price": "abc"}`, then with `"price": -5`.

**Expected:** `400` with a validation message.
**Actual:** `201`, echoing the invalid price.

## BUG-010: `POST /users/add` accepts duplicate username/email and negative age

**Steps**
1. `POST /users/add` with the username and email of user 1 (`emilys`).
2. `POST /users/add` with a valid user but `"age": -4`.

**Expected:** `400` (or `409 Conflict` for the duplicate).
**Actual:** `201` in both cases.

**Impact:** duplicate usernames make login ambiguous.

## BUG-011: Other invalid auth input causes `500` instead of `4xx`

Same root cause as BUG-003: authentication errors are not handled.

| Request | Expected | Actual |
|---------|----------|--------|
| `GET /auth/me` with an unsigned token (`"alg": "none"`, empty signature) | `401` | `500 "jwt signature is required"` |
| `GET /auth/me` with `Authorization: bearer <valid token>` (lowercase scheme, allowed by RFC 7235) | `200` | `500 "invalid token"` |
| `POST /auth/login` with `"expiresInMins": -5` | `400` | `500 "Maximum access token expire time can be 43200 minutes"` (wrong message too) |

Access is correctly refused for the unsigned token; the problem is the status code.

## BUG-012: Unknown `sortBy` field is silently ignored

**Steps:** `GET /products?sortBy=no-such-field`

**Expected:** `400`, as for an invalid `order` (`"Invalid 'order' - should be either 'asc' or 'desc'"`).
**Actual:** `200`, unsorted.

## BUG-013: Unknown routes return an HTML page instead of JSON

**Steps:** `GET /no-such-route`

**Expected:** `404` with a JSON error body, like `/products/999999`.
**Actual:** `404` with an HTML page (`content-type: text/html`).

**Impact:** API clients that parse every error as JSON crash on these responses.
