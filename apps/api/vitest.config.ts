import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // Resolve @ember-olive/shared to its TypeScript source during tests.
    conditions: ['development'],
  },
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
    env: { NODE_ENV: 'test' },
    // Integration tests share one MySQL test database, so files run one at a time.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
