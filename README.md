# E-commerce API Tests

[![Tests](https://github.com/korlevskahristina/ecommerce-api-tests/actions/workflows/tests.yml/badge.svg)](https://github.com/korlevskahristina/ecommerce-api-tests/actions/workflows/tests.yml)

Automated API tests for an online shop REST API ([DummyJSON](https://dummyjson.com/docs)):
authentication, products, cart and users, with positive, negative and security scenarios.

**51 tests** · Playwright API testing · TypeScript · JSON schema validation · GitHub Actions

## What is tested

| Area | Scenarios |
|------|-----------|
| Authentication | valid login, invalid password, unknown user (same message, so no user enumeration), missing fields, refresh token |
| Products | list, get by id, product doesn't exist (404), pagination boundaries, invalid query parameters, sorting, field selection, search, category filter |
| Cart | add product, several products, update quantity, replace contents, remove cart, cart of a user, cart/user not found; **totals must add up** |
| Users | create, get, update, delete, missing required fields, invalid email |
| Token security | no token, malformed token, tampered signature, forged payload (other user id), **expired token**, SQL-injection-style login |
| HTTP methods | GET, POST, PUT, PATCH, DELETE |
| Response times | each key endpoint answers within 2 s (`MAX_RESPONSE_MS`), 10 parallel requests all succeed |

## Bugs found

The tests found 3 bugs in the API. Each is written up in [BUGS.md](BUGS.md) (steps, expected vs. actual, impact) and has a test
marked `test.fail()`: the suite stays green while the bug exists and fails once it is fixed, as a reminder to update the test.

| ID | Bug |
|----|-----|
| BUG-001 | `POST /users/add` accepts an empty body (201 instead of 400) |
| BUG-002 | `POST /users/add` accepts an invalid email |
| BUG-003 | A tampered access token causes `500` instead of `401` |

## How it's built

```
src/
  clients/       one API client per resource (AuthClient, ProductsClient, CartsClient, UsersClient)
  schemas/       JSON schemas of the API contract (validated with Ajv)
  utils/env.ts   environment variables: base URL and credentials
  fixtures.ts    gives every test ready-made clients and a fresh access token
tests/           *.spec.ts: one file per feature
BUGS.md          bug reports
```

- **Reusable API clients:** tests read like scenarios (`carts.add(userId, products)`), not raw HTTP calls.
- **Schema validation:** every response is checked against a JSON schema, so contract changes are caught.
- **Data-driven tests:** one table, one test per row (e.g. missing login fields).
- **Environment variables:** `BASE_URL`, `TEST_USERNAME`, `TEST_PASSWORD` (see [.env.example](.env.example)). Defaults are DummyJSON's public demo account.
- **Tags:** `@smoke` marks the quick health-check subset.

## Run it

Needs Node.js 20 or newer.

```bash
npm ci
npm test              # all tests
npm run test:smoke    # only @smoke tests
npm run report        # open the HTML report
```

## CI

[GitHub Actions](.github/workflows/tests.yml) runs on every push and pull request, and every night (to notice changes in the
public API): install → type check → smoke tests → all tests. The HTML report is uploaded as an artifact, and traces of failed tests too.
