/**
 * Environment configuration.
 * Values come from environment variables so the same tests can run against
 * another environment (e.g. staging) without code changes.
 * The defaults are the public demo credentials published in the DummyJSON docs.
 */
export const env = {
  baseUrl: process.env.BASE_URL ?? 'https://dummyjson.com',
  username: process.env.TEST_USERNAME ?? 'emilys',
  password: process.env.TEST_PASSWORD ?? 'emilyspass',
};
