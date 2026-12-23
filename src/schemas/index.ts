/** JSON schemas describing the API contract. A failing schema check means the API shape changed. */

export const productSchema = {
  type: 'object',
  required: ['id', 'title', 'price', 'category', 'stock', 'rating'],
  properties: {
    id: { type: 'integer', minimum: 1 },
    title: { type: 'string', minLength: 1 },
    description: { type: 'string' },
    category: { type: 'string' },
    price: { type: 'number', exclusiveMinimum: 0 },
    discountPercentage: { type: 'number' },
    rating: { type: 'number', minimum: 0, maximum: 5 },
    stock: { type: 'integer', minimum: 0 },
    tags: { type: 'array', items: { type: 'string' } },
    thumbnail: { type: 'string' },
  },
} as const;

export const productListSchema = {
  type: 'object',
  required: ['products', 'total', 'skip', 'limit'],
  properties: {
    products: { type: 'array', items: productSchema },
    total: { type: 'integer' },
    skip: { type: 'integer' },
    limit: { type: 'integer' },
  },
} as const;

export const loginSchema = {
  type: 'object',
  required: ['id', 'username', 'email', 'accessToken', 'refreshToken'],
  properties: {
    id: { type: 'integer' },
    username: { type: 'string' },
    email: { type: 'string' },
    accessToken: { type: 'string', pattern: '^[\\w-]+\\.[\\w-]+\\.[\\w-]+$' }, // JWT: header.payload.signature
    refreshToken: { type: 'string' },
  },
} as const;

const cartProductSchema = {
  type: 'object',
  required: ['id', 'title', 'price', 'quantity', 'total'],
  properties: {
    id: { type: 'integer' },
    title: { type: 'string' },
    price: { type: 'number' },
    quantity: { type: 'integer', minimum: 1 },
    total: { type: 'number' },
  },
} as const;

export const cartSchema = {
  type: 'object',
  required: ['id', 'products', 'total', 'userId', 'totalProducts', 'totalQuantity'],
  properties: {
    id: { type: 'integer' },
    products: { type: 'array', items: cartProductSchema },
    total: { type: 'number' },
    discountedTotal: { type: 'number' },
    userId: { type: 'integer' },
    totalProducts: { type: 'integer' },
    totalQuantity: { type: 'integer' },
  },
} as const;

export const userSchema = {
  type: 'object',
  required: ['id', 'firstName', 'lastName', 'email', 'username'],
  properties: {
    id: { type: 'integer' },
    firstName: { type: 'string' },
    lastName: { type: 'string' },
    email: { type: 'string' },
    username: { type: 'string' },
    age: { type: ['integer', 'null'] },
  },
} as const;

export const errorSchema = {
  type: 'object',
  required: ['message'],
  properties: { message: { type: 'string', minLength: 1 } },
} as const;

export const cartListSchema = {
  type: 'object',
  required: ['carts', 'total', 'skip', 'limit'],
  properties: {
    carts: { type: 'array', items: cartSchema },
    total: { type: 'integer' },
    skip: { type: 'integer' },
    limit: { type: 'integer' },
  },
} as const;

export const userListSchema = {
  type: 'object',
  required: ['users', 'total', 'skip', 'limit'],
  properties: {
    users: { type: 'array' },
    total: { type: 'integer' },
    skip: { type: 'integer' },
    limit: { type: 'integer' },
  },
} as const;

export const categoryListSchema = {
  type: 'array',
  minItems: 1,
  items: {
    type: 'object',
    required: ['slug', 'name', 'url'],
    properties: {
      slug: { type: 'string', pattern: '^[a-z0-9-]+$' },
      name: { type: 'string', minLength: 1 },
      url: { type: 'string' },
    },
  },
} as const;

/** Fields a public user endpoint must never return. */
export const sensitiveUserFields = ['password', 'ssn', 'bank'] as const;
