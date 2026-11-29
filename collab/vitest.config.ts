import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/__tests__/**/*.test.ts"],
    globalSetup: ["src/infrastructure/db/__tests__/helpers/global-setup.ts"],
  },
});
