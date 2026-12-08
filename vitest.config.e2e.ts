import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    root: './',
    fileParallelism: false,
    projects: [
      {
        plugins: [tsconfigPaths()],
        test: {
          name: 'user-service-e2e',
          globals: true,
          include: ['apps/user-service/test/e2e/**/*.e2e-spec.ts'],
          globalSetup: ['./apps/user-service/test/e2e/global-setup.ts'],
          fileParallelism: false,
          hookTimeout: 120_000,
          testTimeout: 30_000,
        },
      },
      {
        plugins: [tsconfigPaths()],
        test: {
          name: 'notification-service-e2e',
          globals: true,
          include: ['apps/notification-service/test/e2e/**/*.e2e-spec.ts'],
          globalSetup: ['./apps/notification-service/test/e2e/global-setup.ts'],
          fileParallelism: false,
          hookTimeout: 120_000,
          testTimeout: 30_000,
        },
      },
    ],
  },
});
